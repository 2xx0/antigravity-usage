<div align="center">
  <img src="images/icon.png" alt="antigravity-usage logo" width="120" height="120">
  <h1>Antigravity Usage + Desktop GUI</h1>
  <p>
    A fast, lightweight CLI tool and modern <strong>Electron Desktop GUI</strong> to monitor your <strong>Antigravity</strong> model quotas and reset timers across multiple Google accounts.
  </p>
  <p>
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License: MIT" />
    <img src="https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg" alt="Node.js >= 18" />
    <img src="https://img.shields.io/badge/Electron-Desktop%20GUI-47848F?logo=electron&logoColor=white" alt="Electron GUI" />
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  </p>
</div>

<div align="center">
  <img src="images/gui-screenshot.png" alt="Antigravity Quota Desktop GUI" width="900">
</div>

---

## ✨ Features & Enhancements

### 🖥️ Modern Electron Desktop GUI
* **Frameless Dark Glassmorphism UI** with a custom draggable title bar and minimize/maximize/close controls.
* **Ambient Aurora Background** with subtle animated light orbs, smooth entrance animations, and mouse-tracking spotlight hover glow on cards.
* **Top KPI Summary Bar** showing Total Accounts, Healthy accounts, Low/Unknown accounts, and Soonest Reset time.
* **Rich Visual Indicators**:
  * Animated circular SVG quota gauges per account.
  * Smooth gradient progress bars for every model with exact reset countdowns (`6d 23h 41m`).
* **Built-in `+ Add Account` Flow**: Starts Google OAuth login directly inside the app, opens your browser automatically (with manual link & cancel options), and refreshes accounts on completion.
* **Instant Search, Filter & Sort**: Filter by `All`, `Active`, `Healthy`, or `Low`; sort by `Highest Quota`, `Soonest Reset`, or `Email (A–Z)`; toggle autocomplete models (`Gemini 2.5`) on/off.
* **One-Click Copy Email** with toast notifications and shimmer skeleton loading cards.
* **Hidden Scrollbar** for a clean dashboard look while keeping smooth mouse-wheel scrolling.

### ⌨️ CLI Enhancements
* Shorthand **`antigravity-usage quota all`** command (in addition to `--all`).
* **Per-account detailed tables** displayed under the overview table, showing exact remaining quota and `Resets In` time for every model.
* Automatic **`d h m` time formatting** (`6d 23h 59m`) whenever reset time exceeds 24 hours.
* Direct email argument support: `antigravity-usage quota <email>`.

---

## 📦 Installation & Usage

### 1. Clone and install dependencies
```bash
git clone https://github.com/2xx0/antigravity-usage.git
cd antigravity-usage
npm install
```

### 2. Build and link the CLI globally
```bash
npm run build
npm link
```

### 3. Launch the Desktop GUI
```bash
npm run electron
```

> **Optional Web Dashboard:** You can also run the local Express server instead of the Electron window:
> ```bash
> node electron/server.js
> # Open http://localhost:3000
> ```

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
├── main.js          # Electron main process, frameless window, IPC (quota + OAuth login)
├── preload.cjs      # Secure contextBridge preload script
├── server.js        # Optional local Express web server
└── renderer/
    ├── index.html   # Layout, KPIs, toolbar, and Add Account modal
    ├── style.css    # Dark glassmorphic theme, animations, and hidden scrollbar
    └── app.js       # Rendering, search/filter/sort, SVG gauges, and copy actions
images/
└── gui-screenshot.png  # Anonymized GUI screenshot
```

---

## 🔒 Privacy
All OAuth tokens and cache files are stored **locally on your machine only** and are never sent to any third-party server. The screenshot above uses demo accounts to protect user privacy.

---

## 🙏 Credits
Built on top of the open-source [antigravity-usage](https://github.com/skainguyen1412/antigravity-usage) project by **skainguyen1412** under the **MIT** License.
