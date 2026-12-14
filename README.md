<h1 align="center">PRINCE-MDX-V6</h1>

<div style="text-align: center;">
  <a href="https://apiskeith.top">
    <img src="https://files.manuscdn.com/user_upload_by_module/session_file/310519664048213234/inzPZtQtIQGnZJsC.png" alt="PRINCE-MDX-V6" border="0" /></a>
  <hr style="margin-top: 20px; margin-bottom: 20px;"/>
</div>

<table align="center" cellpadding="10" border="1">
  <tr>
    <td align="center">
      <b>FORK</b><br>
      Fork the repository to customize and use the bot for your needs.
      <br><br>
      <a href="https://github.com/Mayelprince/PRINCE-MDX-V6/fork">
        <img src="https://img.shields.io/badge/FORK-this%20repo-purple" alt="FORK ALPHA" width="150">
      </a>
    </td>
    <td align="center">
      <b>SESSION</b><br>
      Link your session ID to start using the bot. Follow steps if issues arise.
      <br><br>
      <a href="https://session.princetechn.com">
        <img src="https://img.shields.io/badge/Pair%20session%20code-white" alt="𝐏𝐚𝐢𝐫%20𝐬𝐞𝐬𝐬𝐢𝐨𝐧%20𝐜𝐨𝐝𝐞" width="300">
      </a>
    </td>
  </tr>
  <tr>
    <td align="center">
      <b>download zip</b><br>
      Download the latest PRINCE-MDX-V6 zip.
      <br><br>
      <a href="https://github.com/Mayelprince/PRINCE-MDX-V6/archive/refs/heads/main.zip">
        <img src="https://img.shields.io/badge/Download-ZIP-blue" alt="Download zip" width="200">
      </a>
    </td>
    <td align="center">
      <b>DEPLOY</b><br>
      Deploy the bot to your server or platform of choice using the button below.
      <br><br>
      <a href="https://host.princetechn.com">
        <img src="https://www.herokucdn.com/deploy/button.svg" alt="Deploy to Heroku">
      </a>
    </td>
  </tr>
  <!-- New row for Prince Hosting -->
  <tr>
    <td colspan="2" align="center">
      <b>PRINCE HOSTING</b><br>
      Host your bot on Prince's official hosting platform.
      <br><br>
      <a href="https://host.princetechn.com">
        <img src="https://img.shields.io/badge/Host%20Now-host.princetechn.com-brightgreen" alt="Prince Hosting" width="300">
      </a>
    </td>
  </tr>
</table>

---

## PRINCE-MDX-V6 Architecture & Data Flow

```mermaid
flowchart TD
    A["WhatsApp WebSocket\nMessaging connection layer"] --> B["Session loader\nSession code\nDatabase lookup"]
    B --> C["Baileys event bus"]

    C --> C1["messages.upsert"]
    C --> C2["connection.update"]
    C --> C3["call"]
    C --> C4["group events"]
    C --> C5["lid-mapping.update"]

    C1 --> D["Message normalizer\ntext, captions, media type\nchat JID and sender"]
    D --> E["Identity resolver\nphone JID, LID, alternate JID\nusername, quoted user, mentions"]
    E --> F["Context builder\nDM/group, group metadata\nadmins, superusers, bot admin"]

    F --> G{"Guards and routing"}

    G -->|Blocked or warned| H["Moderation\ndelete, warn, kick, notify"]
    G -->|Command| I["Prefix and argument parser"]
    G -->|Normal message| J["Automatic feature handlers"]
    G -->|Chatbot trigger| K["Text-only PRINCE-MDX-V6 chatbot"]

    I --> L["commandHandler.js\nCmds/*.js plugin dispatcher"]
    L --> M["Command execution\nowner, sudo, admin, group checks"]

    J --> N["Auto features\nread, presence, react, greet\nautobio, status, active users"]

    K --> O["Chatbot history\nconversation context"]
    O --> P["External API\ntext response service"]
    P --> Q["Text response\noptional safe group mention\nsave conversation"]

    M --> R["Feature databases\nsettings and conversation data"]
    N --> R
    Q --> R
    M --> S["External APIs and media tools\ndownloads, stickers\naudio, video, image utilities"]

    H --> T["Outgoing message builder"]
    M --> T
    N --> T
    Q --> T
    C2 --> T
    C3 --> T
    C4 --> T

    T --> U["Encrypted message delivery\nreplies, presence, reactions\nand group actions"]
    U --> A
```


## Remote source synchronization

The optional `scripts/remote-sync.js` script downloads `index.js` and all `Cmds/*.js` files from a public GitHub repository. It validates every downloaded JavaScript file before changing the local bot and saves the previous files under `backups/remote-sync-<timestamp>/`.

The remote repository must contain this layout:

```text
index.js
Cmds/
  Ai.js
  Download.js
  ...
```

Configure the source repository and branch in the environment:

```bash
export REMOTE_REPO=Mayelprince/PRINCE-MDX-REMOTE
export REMOTE_BRANCH=main
```

Run a validation-only check first:

```bash
npm run remote-sync -- --check
```

Apply the validated files:

```bash
npm run remote-sync -- --apply
```

The script never downloads passwords, session IDs, database files, or environment files. Restart the bot after applying an update, and keep write access to the public source repository protected because its JavaScript will run with the bot's permissions.
