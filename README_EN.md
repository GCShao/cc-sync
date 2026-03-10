# cc-sync

简体中文 | [English](./README_EN.md)

Sync your `~/.claude/` configuration across multiple machines via a private Git repository. Automatically strips sensitive keys during push and intelligently preserves local keys during pull.

Supports **GitHub**, **Gitee**, and **GitLab**.

---

## Quick Start

### Prerequisites

- Node.js >= 18
- Git installed

### Installation

```bash
npm install -g @automati/cc-sync
```

### 1. Login

Configure your platform's Personal Access Token (PAT):

```bash
cc-sync login --platform github
```

How to get a PAT:

| Platform | URL |
|----------|-----|
| GitHub   | Settings → Developer settings → Personal access tokens |
| Gitee    | Settings → Personal Access Tokens |
| GitLab   | Preferences → Access Tokens |

### 2. Initialize

Automatically create a private repository named `claude-config` on your chosen platform and clone it locally:

```bash
cc-sync init --platform github
```

If the repository already exists (e.g., created on another machine), it will be automatically detected and connected:

```bash
cc-sync init
```

### 3. Push Configuration

```bash
cc-sync push
```

Dynamically scans files under `~/.claude/`. Sensitive fields in JSON files (matching `*_KEY`, `*_TOKEN`, `*_SECRET`, etc.) are **automatically cleared** before pushing.

### 4. Pull Configuration (on another machine)

```bash
cc-sync login --platform github
cc-sync init
cc-sync pull
```

**Smart Merge** during pull: If a remote sensitive field is empty and the local one is not, the local value is preserved.

---

## Command Overview

| Command | Description |
|---------|-------------|
| `cc-sync login --platform <p>` | Configure platform PAT |
| `cc-sync init [--platform <p>]` | Create or connect to a private repository |
| `cc-sync push` | Push configuration (sensitive fields cleared) |
| `cc-sync pull` | Pull configuration (local keys preserved) |
| `cc-sync status` | View sync status and file differences |
| `cc-sync config list` | List current configuration |
| `cc-sync config ignore <path>` | Add an ignore rule |

---

## Ignore Rules

Define content that should not be synced in `~/.claude/.cc-sync-ignore` (uses `.gitignore` syntax):

```
projects/
*.log
statsig/
```

By default, `projects/`, `*.log`, and `statsig/` are ignored.

---

## Security Design

- **Keys Stay Local**: Automatically detects and clears fields matching `*_KEY`, `*_TOKEN`, `*_SECRET`, `*password`, etc., before pushing.
- **Private Repository**: Repositories created via `init` are private by default.
- **Secure PAT Storage**: Stored in `~/.cc-sync/credentials.json` with `600` file permissions.
- **Isolation**: The tool's own configuration directory `~/.cc-sync/` is completely isolated from the synced content.

---

## Data Directory

```
~/.cc-sync/
├── config.json          # Platform and repository configuration
├── credentials.json     # PAT (permission 600)
└── repo/                # Local Git repository cache
```

---

## Development

```bash
git clone https://github.com/GCShao/cc-sync.git
cd cc-sync
npm install
npm test          # Run tests
npm run build     # Build
npm run dev -- status   # Run locally
```

## License

MIT
