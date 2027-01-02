**English** | [All languages](./docs/i18n/README.md)

# Sparklet v0.2.2 （Vapor · 水蒸气）

## Features

- **Quick Note Creation** - One-click note creation with full support for title and content editing
- **Color Tagging** - Add color labels to notes for easy categorization and management
- **Recycle Bin** - Secure note deletion with restore and permanent delete options
- **Theme Switching** - Full support for light and dark theme modes, synchronized across all windows
- **Multi-language Support** - Built-in support for 9 languages (Chinese, English, Spanish, French, German, Portuguese, Russian, Japanese, Korean)
- **Settings Management** - Personalized preferences, including language, theme, update behavior, check frequency, integrity check switch
- **Window Controls** - Native-style traffic light window buttons with fully customizable window control logic
- **Local Storage** - Secure data persistence powered by Electron Store. Notes / global config / system config stored independently. All data is saved offline locally with no server upload.
- **Auto Update System** - Full GitHub Releases integration: version check → **full ZIP package download** with progress callbacks → SHA256 integrity verification → external updater (asar-safe, applies after main process quits) → automatic restart
- **Update Package Cache** - Downloaded update ZIPs are persisted in `userData/update_cache/`. Supports rollback from cached ZIP when integrity check fails. Retention policy: successfully launched versions kept for N days (user-configurable 7~30); unused versions kept for 30 days; max 2 versions cached.
- **Startup Integrity Check** - SHA256-based multi-layer verification on every launch: executable hash (`exeHash`) + installed files combined hash (`filesHash`). Cloud manifest fallback when local manifest is missing. Failed checks trigger rollback dialog.
- **Independent Config System** - Three candidate config folders + `fs.watch` real-time monitoring (handles both `change` and `rename` events) + config change broadcast across all windows. Debounced to prevent duplicate broadcasts. Self-write detection avoids redundant notifications.
- **Official URL Copy** - One-click copy of the project GitHub URL from the settings panel, with a hint about using an accelerator for GitHub access in mainland China.
- **Toast Notification System** - Toast feedback supported on both the main window and the settings panel.
- **Dev Environment Detection** - Automatically disables the update system, locks the UI update section, and shows a 10-second Toast reminder when running from source.
- **Open Official Site Button** - One-click access to the GitHub project page from the settings panel.

## Get Started

### System Requirements

**Windows 10 / 11 only**
No macOS or Linux builds are available at this time.

### Current Project Status

Starting from **v0.2.2**, official Windows release builds are published to the
[Releases](https://github.com/TRR-a/sparklet/releases) page.

Current release file name: **`sparklet-v0.2.2-win-x86_64.zip`**
Build output directory: `release/v0.2.2/`

### Download & Run ZIP (Recommended for Users)

Release file: **`sparklet-v0.2.2-win-x86_64.zip`** (ZIP Portable / Green / No-install version)

1. Open the [Releases](https://github.com/TRR-a/sparklet/releases) page
2. Download the latest `sparklet-v0.2.2-win-x86_64.zip`
3. **CRITICAL — NEVER double-click Sparklet.exe inside the Explorer ZIP preview window!** The correct way: right-click the ZIP → **"Extract All…"** → choose a destination folder that contains **NO Chinese characters or spaces** (e.g. `D:\Apps\Sparklet\`). Running directly from inside the compressed preview will cause update failures, missing config files, and other bizarre issues.
4. After extraction, open the unzipped folder. You will see `Sparklet.exe` plus a bunch of `*.dll` files, a `resources/` folder, etc.
5. **Double-click Sparklet.exe** to launch.
   - If Windows Defender SmartScreen warns "unrecognized app", click **"More info" → "Run anyway"**. The warning appears because the package is not digitally signed; the app itself is clean and safe to use.
6. *(Optional)* Right-click `Sparklet.exe` → **"Send to" → "Desktop (create shortcut)"** so you can launch it from the desktop later.

From v0.2.2 onward, the app has a built-in updater that performs automatic **full-package updates** (it downloads the complete ZIP each time, then uses an external updater to safely replace all files after the main process quits — no need to manually re-download and re-extract).

### Run from Source Code

1. Clone the project source code to your local machine
2. Install Node.js 18+ environment
3. Open the project folder and install dependencies (`npm install`)
4. Launch the application (`npm start`)

```bash
# Clone the repository
git clone https://github.com/TRR-a/sparklet.git
cd sparklet

# Install dependencies
npm install

# Launch the application
npm start

# If you get an error during app startup, install Electron globally first
npm install -g electron

# Then install project dependencies again
npm install

# Then start the app again
npm start
```

### First Launch

The app automatically creates a default note on first launch — you can start writing right away.
In development mode (running from source), a 10-second Toast will remind you that the update feature is disabled.

## Usage Guide

### Create a Note

1. Click the "+ New Note" button in the bottom left corner of the main interface
2. Enter your note title and content
3. Optional: Select a color label for categorization
4. Your note is auto-saved in real time

### Edit a Note

- Click any note in the left note list to load and edit it
- All changes to the title or content are auto-saved instantly

### Delete a Note

- Click the delete button on the right side of the note
- The note will be moved to the Recycle Bin, where you can restore it or permanently delete it

### Switch Theme

- Click the theme toggle button on the right side of the title bar
- Switch between light and dark mode. All windows (main, settings, about) stay in sync.

### Language Settings

1. Click the settings button to open the settings window
2. Select your preferred language from the dropdown menu
3. Settings take effect immediately across all windows

### Update Settings (New in v0.2.2)

1. Open the settings window
2. **Update Behavior**: Choose from
   - `Auto` — Automatically download updates and prompt to restart
   - `Notify Only` — Only check and notify, no auto-download
   - `Disabled` — Disable auto-update entirely
3. **Check Frequency**: On Startup / 30 min / 1 hour / 1 day / 1 week
4. **Integrity Check**: Toggle SHA256 integrity check on application startup
5. **Check Now**: Manually trigger an immediate update check
6. **Open Official Site**: Visit the GitHub project page in your default browser
7. **Update Cache**: View cached update package info, configure retention days (7~30), refresh or clear cache

### Precautions

- After installing v0.2.2, if you have previously installed an older version (v0.1.0, v0.2.0 or v0.2.1), please open the older version first, manually migrate your note content and custom configurations to v0.2.2, and then delete the old version.

- **If you fail to save your data following this author-verified procedure, the author shall not be held liable for any data loss or corruption.**

## Development

### Environment Requirements

- Node.js 18+
- npm or yarn
- Windows 10 / 11 (For building Windows release ZIPs)

### Tech Stack

Electron + Vanilla JavaScript

### Project Structure

```
sparklet/
├── src/
│   ├── main/                 # Main process (Electron)
│   │   ├── index.js          # Entry: window creation, IPC registration, updater init
│   │   ├── preload/          # contextBridge preload scripts
│   │   └── updater/          # Auto update module (v0.2.2+)
│   │       ├── index.js          # Updater orchestration entry
│   │       ├── check.js          # GitHub Releases version check
│   │       ├── download.js       # ZIP download + progress
│   │       ├── installer.js      # External updater dispatch (asar-safe)
│   │       ├── verify.js         # SHA256 multi-layer integrity verification
│   │       ├── cache-manager.js  # Update package persistent cache + rollback
│   │       ├── config-manager.js # Persistent user config storage + fs.watch
│   │       ├── manifest-helper.js# manifest.current / manifest.releases reader
│   │       ├── temp-manager.js   # Temporary directory management
│   │       ├── constants.js      # Shared constants & defaults
│   │       └── _integrity-rules.js # Shared file filtering rules (used by both
│   │                              #   generate-manifest.js and verify.js)
│   └── renderer/             # Renderer process (pure HTML/CSS/JS)
│       └── modules/note/     # Note module (namespace for future multi-tab v0.2.6+)
│           ├── popup/        # Main interface window
│           ├── settings/     # Settings window (updater section included)
│           ├── about/        # About window
│           └── shared/       # i18n locales + common utilities
├── assets/                   # Icons and static assets (icon256.ico with sizes 256/128/64/48/32/16)
├── resources/                # Extra runtime resources (updater.js for external updates)
├── scripts/                  # Helper scripts (generate-manifest.js)
├── release/                  # Build output (release/v0.2.2/)
├── .husky/                   # Git hooks (commit-msg for commitlint)
├── commitlint.config.js      # Conventional Commits rules (effective from v0.2.3)
├── RELEASE.md                # Version changelog
└── package.json              # Project configuration
```

### Build Commands

```bash
# Pack into directory (unpacked only, no ZIP or installer)
npm run pack

# Build distribution ZIP
npm run dist

# Generate SHA256 manifest files (manifest.current.json + manifest.releases.json)
npm run generate-manifest
```

### Commit Convention

Starting from **v0.2.3**, all commits must follow the Conventional Commits standard:

```
feat:     New feature
fix:      Bug fix
docs:     Documentation
style:    Formatting only (no code change)
refactor: Refactoring (no feature / fix)
perf:     Performance
test:     Tests
build:    Build system / dependencies
ci:       CI config
chore:    Misc
revert:   Revert commit
```

The project uses `commitlint` + `husky` to enforce the format automatically on commit.

## License

This project is licensed under the MIT License.

## Acknowledgements

- [Electron](https://electronjs.org/) - Cross-platform desktop application framework
- [electron-store](https://github.com/sindresorhus/electron-store) - Lightweight local data persistence solution
- [fs-extra](https://github.com/jprichardson/node-fs-extra) - Enhanced file system utilities
- [unzipper](https://github.com/ZJONSSON/node-unzipper) - Streaming ZIP extraction
- [commitlint](https://commitlint.js.org/) / [husky](https://typicode.github.io/husky/) - Commit message quality
- [Visual Studio Code](https://code.visualstudio.com/) - Development and editing support

---

**Sparklet** - Make note-taking simpler
