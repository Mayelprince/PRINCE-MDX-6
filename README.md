

## Remote GitHub bootstrap

The bot starts through `bootstrap.js`. It checks whether `index.js` and `Cmds/` exist locally. If they are missing, it recursively downloads them from a public GitHub repository using the GitHub Contents API, then loads `index.js`.

Configure the public source repository with environment variables:

```bash
export REMOTE_GITHUB_USER=Mayelprince
export REMOTE_GITHUB_REPO=PRINCE-MDX-REMOTE
export REMOTE_GITHUB_BRANCH=main
export REMOTE_GITHUB_FOLDER=
```

The remote repository should contain:

```text
index.js
Cmds/
  Ai.js
  Download.js
  Menu.js
  ...
```

If the files already exist, startup skips the download. To intentionally overwrite local files from the remote source, use:

```bash
export REMOTE_FORCE_UPDATE=true
npm start
```

Do not place session IDs, passwords, database URLs, or API keys in the public source repository. Anyone who can modify the remote JavaScript can execute code with the bot's permissions.
