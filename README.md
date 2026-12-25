<div align="center">
  <img src="images/icon.png" alt="antigravity-usage logo" width="120" height="120">
  <h1>Antigravity Quota & AI Usage Dashboard</h1>
  <p>
    A unified, lightweight CLI tool and modern <strong>Electron Desktop GUI</strong> to monitor <strong>Antigravity</strong> multi-account quotas alongside local usage from <strong>OpenCode</strong>, <strong>Claude Code</strong>, and <strong>Codex</strong> — all in one place.
  </p>
  <p>
    <img src="https://img.shields.io/badge/version-v0.3.0-blue.svg" alt="Version v0.3.0" />
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/Electron-Desktop%20GUI-47848F?logo=electron&logoColor=white" alt="Electron GUI" />
    <img src="https://img.shields.io/badge/Windows-Portable%20.exe-0078D6?logo=windows&logoColor=white" alt="Windows Portable" />
  </p>
</div>

<div align="center">
  <img src="images/gui-screenshot.png" alt="Antigravity Quota Desktop GUI" width="900">
</div>

---

## ✨ Features

### 🖥️ Unified Desktop Dashboard (Electron GUI)
* **5 Dedicated Tabs**:
  * **Overview**: Combined tokens, messages, estimated cost, comparative tool cards (`OpenCode` / `Claude` / `Codex`), combined daily activity chart, and recommended best Antigravity account.
  * **Antigravity**: Multi-account quota monitor with animated circular SVG gauges, smooth progress bars, exact reset timers (`6d 23h 41m`), search/filter/sort, and autocomplete model toggle.
  * **OpenCode**: Read-only analytics directly from `~/.local/share/opencode/opencode.db` (`node:sqlite`, zero native deps).
  * **Claude Code**: Read-only JSONL analytics from `~/.claude/projects/**/*.jsonl` with automatic `message.id` deduplication.
  * **Codex**: Read-only JSONL analytics from `~/.codex/sessions/**/*.jsonl` with automatic `token_count` deduplication and model tracking.
* **Full In-App Account Management**:
  * **`+ Add Account`**: Built-in Google OAuth login with automatic browser launch, manual link fallback, and cancel button.
  * **`Set Active`**, single-account **`Refresh`**, and **`Remove`** buttons directly on each account card.
* **System Tray & Smart Alerts**:
  * Minimize/close to the Windows system tray (`Open Dashboard` / `Refresh All` / `Quit`).
  * Native notifications when an account drops below **15%** or **resets back to >= 90%**.
  * Configurable **Auto-Refresh** (`Off`, `5m`, `15m`, `30m`).
* **Modern Frameless Dark UI**: Glassmorphic cards, ambient aurora background, spotlight hover glow, shimmer skeletons, one-click email copy, toast notifications, and completely hidden scrollbars.

### ⌨️ CLI Enhancements
* Shorthand **`antigravity-usage quota all`** command (in addition to `--all`).
* **Per-account detailed tables** under the overview table showing remaining quota and exact `Resets In` time per model.
* Automatic **`d h m` time formatting** (`6d 23h 59m`) when reset time exceeds 24 hours.
* Direct email argument support: `antigravity-usage quota <email>`.

---

## 📦 Download & Run

### Option 1: Windows Portable `.exe` (No Node.js Required)
Download **`Antigravity-Quota-0.3.0-portable.exe`** from the [Releases](https://github.com/2xx0/antigravity-usage/releases) page and double-click to run.

### Option 2: Run from Source
```bash
git clone https://github.com/2xx0/antigravity-usage.git
cd antigravity-usage
npm install
npm run build
npm link

# Launch Desktop GUI
npm run electron

# Build Windows Portable .exe
npm run dist:win
```

---

## 🧭 CLI Command Reference

| Command | Description |
| :--- | :--- |
| `antigravity-usage` | Show quota for the currently active account |
| `antigravity-usage quota all` | Show overview and per-account details for all accounts |
| `antigravity-usage quota all --refresh` | Force refresh from Google API (bypass cache) |
| `antigravity-usage quota <email>` | Show quota details for a specific account |
| `antigravity-usage quota all --all-models` | Include autocomplete models in the display |
| `antigravity-usage quota all --json` | Output quota data as JSON |
| `antigravity-usage login` | Authenticate and add a new Google account |
| `antigravity-usage login --manual` | Manual OAuth flow (headless / SSH) |
| `antigravity-usage logout [email]` | Remove stored credentials |
| `antigravity-usage accounts list` | List all configured accounts |
| `antigravity-usage accounts add` | Add a new account (OAuth login) |
| `antigravity-usage accounts switch <email>` | Switch active account |
| `antigravity-usage accounts remove <email>` | Remove an account |
| `antigravity-usage accounts current` | Show current active account |
| `antigravity-usage accounts refresh [email]` | Refresh account tokens |
| `antigravity-usage status` | Show current authentication status |
| `antigravity-usage doctor` | Run diagnostics and show configuration |
| `antigravity-usage wakeup` | Auto wake-up and warm up AI models |

---

## 🗂️ GUI Structure

```text
electron/
├── main.js          # Frameless window, System Tray, IPC (quota, accounts, OAuth, OpenCode/Claude/Codex readers)
├── preload.cjs      # Secure contextBridge preload script
├── server.js        # Optional local Express web server
└── renderer/
    ├── index.html   # 5-tab layout, KPIs, toolbars, and Add Account modal
    ├── style.css    # Dark glassmorphic theme, charts, animations, hidden scrollbars
    └── app.js       # Overview, account management, auto-refresh, notifications, local analytics
.github/
└── ISSUE_TEMPLATE/
    ├── bug_report.md
    └── feature_request.md
```

---

## 🔒 Privacy
All OAuth tokens, cache files, OpenCode SQLite reads, and Claude/Codex JSONL reads stay **100% local on your machine** in read-only mode. No usage data is ever sent to any third-party server. The screenshot above uses demo data to protect user privacy.

---

## 🤝 Contributing
Contributions, bug reports, and feature ideas are very welcome!

Areas open for contribution:
* macOS (`.dmg`) & Linux (`.AppImage`) packaging configs
* Export usage snapshots to CSV / JSON from the GUI
* Cost estimation table for models reporting `$0.00`
* Light / custom theme options

If you find this useful, consider giving the repo a ⭐ or opening an [Issue](https://github.com/2xx0/antigravity-usage/issues) with your feature idea or bug report!
