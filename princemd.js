const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Configure these with environment variables when deploying the bot.
const user = process.env.REMOTE_GITHUB_USER || 'princemaye';
const repo = process.env.REMOTE_GITHUB_REPO || 'Testm';
const branch = process.env.REMOTE_GITHUB_BRANCH || 'main';
const githubFolderPath = (process.env.REMOTE_GITHUB_FOLDER || '').replace(/^\/+|\/+$/g, '');
const localBasePath = __dirname;
const forceUpdate = process.env.REMOTE_FORCE_UPDATE === 'true';

const requiredFiles = [
  'index.js',
  'Cmds',
  'lib',
  'database'
];

function relativeRemotePath(remotePath) {
  const prefix = githubFolderPath ? `${githubFolderPath}/` : '';
  if (!remotePath.startsWith(prefix)) {
    throw new Error(`Remote file is outside the configured folder: ${remotePath}`);
  }
  return remotePath.slice(prefix.length);
}

// Recursively download a public GitHub folder using the Contents API.
async function downloadFolder(folderPath, saveTo) {
  const apiUrl = `https://api.github.com/repos/${user}/${repo}/contents/${folderPath}?ref=${encodeURIComponent(branch)}`;

  const { data: items } = await axios.get(apiUrl, {
    timeout: 30000,
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'PRINCE-MDX-V6-bootstrap'
    }
  });

  if (!Array.isArray(items)) {
    throw new Error(`GitHub did not return a directory listing for ${folderPath || 'repository root'}.`);
  }

  for (const item of items) {
    const relativePath = relativeRemotePath(item.path);
    const localPath = path.join(saveTo, relativePath);

    if (item.type === 'file') {
      if (!forceUpdate && fs.existsSync(localPath)) {
        continue;
      }

      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      const { data: fileText } = await axios.get(item.download_url, {
        responseType: 'text',
        timeout: 30000,
        headers: { 'User-Agent': 'PRINCE-MDX-V6-bootstrap' }
      });
      fs.writeFileSync(localPath, fileText, 'utf8');
      console.log(`✅ Saved: ${relativePath}`);
    } else if (item.type === 'dir') {
      fs.mkdirSync(localPath, { recursive: true });
      await downloadFolder(item.path, saveTo);
    }
  }
}

function filesAreReady() {
  return requiredFiles.every(file => fs.existsSync(path.join(localBasePath, file)));
}

async function start() {
  try {
    // Download the complete remote tree when a required file or folder is
    // missing. Existing files are skipped by downloadFolder(). Set
    // REMOTE_FORCE_UPDATE=true to overwrite existing files as well.
    if (!filesAreReady() || forceUpdate) {
      console.log(`📥 Remote files: downloading from ${user}/${repo}@${branch}`);
      await downloadFolder(githubFolderPath, localBasePath);
      console.log('📦 Remote files: download complete');
    } else {
      console.log('🛡️ Required remote files and folders already exist — skipping download');
    }

    if (!fs.existsSync(path.join(localBasePath, 'index.js'))) {
      throw new Error('index.js was not found locally or in the remote repository.');
    }

    require('./index.js');
  } catch (error) {
    console.error('❌ Remote bootstrap failed:', error.message);
    process.exitCode = 1;
  }
}

start();
