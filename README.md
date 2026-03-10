# cc-sync

[English](./README_EN.md) | 简体中文

将 `~/.claude/` 配置通过 Git 私有仓库同步到多台机器，推送时自动置空密钥，拉取时智能保留本地密钥。

支持 **GitHub** / **Gitee** / **GitLab**。

---

## 快速开始

### 前置要求

- Node.js >= 18
- Git 已安装

### 安装

```bash
npm install -g @automati/cc-sync
```

### 1. 登录

配置平台 Personal Access Token：

```bash
cc-sync login --platform github
```

PAT 获取方式：

| 平台 | 地址 |
|------|------|
| GitHub | Settings → Developer settings → Personal access tokens |
| Gitee | 设置 → 私人令牌 |
| GitLab | Preferences → Access Tokens |

### 2. 初始化

自动在平台上创建名为 `claude-config` 的私有仓库并克隆到本地：

```bash
cc-sync init --platform github
```

如果仓库已存在（比如在另一台机器上创建过），会自动发现并提示连接：

```bash
cc-sync init
```

### 3. 推送配置

```bash
cc-sync push
```

动态扫描 `~/.claude/` 下的文件，JSON 中的密钥字段（`*_KEY` / `*_TOKEN` / `*_SECRET` 等）**自动置空**后推送。

### 4. 拉取配置（另一台机器）

```bash
cc-sync login --platform github
cc-sync init
cc-sync pull
```

拉取时**智能合并**：远程密钥字段为空且本地非空时，保留本地值。

---

## 命令一览

| 命令 | 说明 |
|------|------|
| `cc-sync login --platform <p>` | 配置平台 PAT |
| `cc-sync init [--platform <p>]` | 创建或连接私有仓库 |
| `cc-sync push` | 推送配置（敏感字段自动置空） |
| `cc-sync pull` | 拉取配置（智能保留本地密钥） |
| `cc-sync status` | 查看同步状态与文件差异 |
| `cc-sync config list` | 列出当前配置 |
| `cc-sync config ignore <path>` | 添加忽略规则 |

---

## 忽略规则

在 `~/.claude/.cc-sync-ignore` 中定义不需要同步的内容（语法同 `.gitignore`）：

```
projects/
*.log
statsig/
```

默认已忽略 `projects/`、`*.log`、`statsig/`。

---

## 安全设计

- **密钥不入库**：推送时自动检测并置空所有匹配 `*_KEY`、`*_TOKEN`、`*_SECRET`、`*password` 等模式的字段
- **私有仓库**：`init` 创建的仓库默认私有
- **PAT 本地存储**：保存在 `~/.cc-sync/credentials.json`，文件权限 `600`
- **PAT 不同步**：工具自身配置目录 `~/.cc-sync/` 与同步内容完全隔离

---

## 数据目录

```
~/.cc-sync/
├── config.json          # 平台、仓库地址等配置
├── credentials.json     # PAT（权限 600）
└── repo/                # 本地 Git 仓库缓存
```

---

## 开发

```bash
git clone https://github.com/GCShao/cc-sync.git
cd cc-sync
npm install
npm test          # 运行测试
npm run build     # 构建
npm run dev -- status   # 本地运行
```

## License

MIT
