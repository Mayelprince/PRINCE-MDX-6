#!/usr/bin/env node
'use strict';

const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { promisify } = require('util');
const axios = require('axios');

const execFileAsync = promisify(execFile);
const ROOT = path.resolve(__dirname, '..');
const REMOTE_REPO = process.env.REMOTE_REPO || '';
const REMOTE_BRANCH = process.env.REMOTE_BRANCH || 'main';
const REMOTE_TIMEOUT = Number(process.env.REMOTE_TIMEOUT || 30000);
const DRY_RUN = process.argv.includes('--check') && !process.argv.includes('--apply');
const FILES = ['index.js'];

function fail(message) {
  throw new Error(message);
}

function normalizeRepo(value) {
  const repo = String(value || '')
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) {
    fail('REMOTE_REPO must be in the form owner/repository or a GitHub repository URL.');
  }
  return repo;
}

function isAllowedFile(filePath) {
  return FILES.includes(filePath) || /^Cmds\/[A-Za-z0-9_.-]+\.js$/.test(filePath);
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function getRemoteTree(repo, branch) {
  const url = `https://api.github.com/repos/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`;
  const response = await axios.get(url, {
    timeout: REMOTE_TIMEOUT,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'PRINCE-MDX-V6-remote-sync'
    }
  });

  if (response.data?.truncated) {
    fail('GitHub returned a truncated file tree; refusing to perform a partial update.');
  }

  const files = (response.data?.tree || [])
    .filter(item => item.type === 'blob' && isAllowedFile(item.path))
    .map(item => ({ path: item.path, sha: item.sha, size: item.size }));

  if (!files.some(item => item.path === 'index.js')) {
    fail('The remote repository does not contain a root index.js file.');
  }

  const commandFiles = files.filter(item => item.path.startsWith('Cmds/'));
  if (!commandFiles.length) {
    fail('The remote repository does not contain any Cmds/*.js files.');
  }

  return files;
}

async function downloadFile(repo, branch, file) {
  const url = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${file.path}`;
  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: REMOTE_TIMEOUT,
    headers: { 'User-Agent': 'PRINCE-MDX-V6-remote-sync' }
  });
  const buffer = Buffer.from(response.data);

  if (!buffer.length) fail(`Remote file is empty: ${file.path}`);
  if (file.size !== undefined && buffer.length !== file.size) {
    fail(`Size mismatch while downloading ${file.path}.`);
  }

  return buffer;
}

async function validateJavaScript(stagingDir, relativePath) {
  const filePath = path.join(stagingDir, relativePath);
  try {
    await execFileAsync(process.execPath, ['--check', filePath], { cwd: ROOT });
  } catch (error) {
    const detail = String(error.stderr || error.stdout || error.message).trim();
    fail(`Syntax validation failed for ${relativePath}:\n${detail}`);
  }
}

async function getLocalCommandFiles() {
  const entries = await fs.readdir(path.join(ROOT, 'Cmds'), { withFileTypes: true });
  return entries
    .filter(entry => entry.isFile() && entry.name.endsWith('.js'))
    .map(entry => `Cmds/${entry.name}`);
}

async function main() {
  if (!REMOTE_REPO) {
    fail('Set REMOTE_REPO before running, for example REMOTE_REPO=Mayelprince/PRINCE-MDX-REMOTE');
  }

  const repo = normalizeRepo(REMOTE_REPO);
  const files = await getRemoteTree(repo, REMOTE_BRANCH);
  const remotePaths = new Set(files.map(file => file.path));
  const staleFiles = (await getLocalCommandFiles()).filter(filePath => !remotePaths.has(filePath));
  const stamp = new Date().toISOString().replace(/[.:]/g, '-');
  const tempDir = path.join(ROOT, `.remote-sync-${process.pid}-${Date.now()}`);
  const backupDir = path.join(ROOT, 'backups', `remote-sync-${stamp}`);

  try {
    await fs.mkdir(tempDir, { recursive: true });

    for (const file of files) {
      const buffer = await downloadFile(repo, REMOTE_BRANCH, file);
      const target = path.join(tempDir, file.path);
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, buffer);
      console.log(`Downloaded ${file.path} (${sha256(buffer).slice(0, 12)})`);
    }

    for (const file of files) {
      await validateJavaScript(tempDir, file.path);
    }
    console.log(`Validated ${files.length} JavaScript files.`);

    if (DRY_RUN) {
      console.log('Check completed; no files were changed.');
      return;
    }

    await fs.mkdir(path.join(backupDir, 'Cmds'), { recursive: true });
    for (const filePath of [...files.map(file => file.path), ...staleFiles]) {
      const current = path.join(ROOT, filePath);
      try {
        await fs.access(current);
        const backup = path.join(backupDir, filePath);
        await fs.mkdir(path.dirname(backup), { recursive: true });
        await fs.copyFile(current, backup);
      } catch (_) {
        // New remote files do not need a backup.
      }
    }

    for (const file of files) {
      const staged = path.join(tempDir, file.path);
      const destination = path.join(ROOT, file.path);
      await fs.mkdir(path.dirname(destination), { recursive: true });
      await fs.copyFile(staged, destination);
    }

    for (const filePath of staleFiles) {
      await fs.rm(path.join(ROOT, filePath), { force: true });
      console.log(`Removed stale local file ${filePath}`);
    }

    await fs.writeFile(
      path.join(backupDir, 'manifest.json'),
      JSON.stringify({
        repository: repo,
        branch: REMOTE_BRANCH,
        updatedAt: new Date().toISOString(),
        files: files.map(file => ({ path: file.path, sha: file.sha })),
        removed: staleFiles
      }, null, 2) + '\n'
    );

    console.log(`Installed ${files.length} files from ${repo}@${REMOTE_BRANCH}.`);
    console.log(`Backup saved at ${path.relative(ROOT, backupDir)}.`);
    console.log('Restart the bot after reviewing the update.');
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }
}

main().catch(error => {
  console.error(`Remote sync failed: ${error.message}`);
  process.exitCode = 1;
});
