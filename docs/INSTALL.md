# dsh-companion 安装指南

本指南面向想要使用 **dsh-companion**（桌面陪伴挂件）的用户，覆盖三部分：安装 DSH 本体、安装 dsh-companion 插件、安装桌面挂件。

> 适用平台：macOS / Linux（DSH + 插件）；Windows（DSH + 插件 + 桌面挂件）。

---

## 一、安装 DSH（DeepSeek Harness）

dsh-companion 的"大脑"运行在 DSH 里，先把它装好。

### 1.1 检查 Node.js 版本

DSH 要求 Node.js `^22.19 || >=24`，**Node 23 等奇数版本不支持**，会直接启动失败。

```bash
node -v
```

版本不符时，安装 Node 24：

```bash
# macOS（Homebrew）
brew install node@24
brew link --overwrite --force node@24
```

Windows 用户请从 [nodejs.org](https://nodejs.org) 下载 Node 24 LTS 安装包。

### 1.2 安装 DSH

任选一种方式：

```bash
# 方式 A：一键启动（无需全局安装，适合先体验）
npx @deepseek-ai/dsh web

# 方式 B：全局安装（日常使用推荐，固定版本）
npm install -g @deepseek-ai/dsh
dsh web
```

### 1.3 启动 DSH

在终端执行 `dsh web`，浏览器会自动打开操作界面：

```
dsh web: http://127.0.0.1:3080
```

首次运行会在 `~/.dsh` 下自动初始化配置（profile、凭证、设置都在这）。

### 1.4 配置模型

打开 **Settings → Models**，在 DeepSeek 卡片里填入你的 API Key 并保存：

1. 前往 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建 API Key（只显示一次，注意保存）
2. 粘贴到 Models 页面，保存后立即生效，无需重启

默认模型 `deepseek-v4-pro`（旗舰）与 `deepseek-v4-flash`（更快更省）二选一即可。

### 1.5 选择工作区

点 **Choose workspace**，把项目目录加进来并选中。未选择工作区时输入框不可用，选好后即可开始会话。

---

## 二、安装 dsh-companion 插件

插件为 DSH 提供陪伴台词生成能力（人设解析 + LLM 代理 + HTTP 端点）。

### 2.1 获取插件

```bash
git clone https://github.com/dplink/dsh-companion.git
cd dsh-companion
```

### 2.2 安装依赖并构建插件

```bash
# 安装 monorepo 依赖（pnpm 10+）
pnpm install

# 构建插件（输出到 plugins/dsh-companion/lib/）
pnpm --dir plugins/dsh-companion build
```

### 2.3 安装到 DSH

用 `dsh plugin` 命令把插件注册进 `web` profile（本质是转发给 pnpm 在 profile 目录安装，并自动把插件写入 `dsh.profile.bundles`）：

```bash
dsh plugin --profile web add /绝对路径/dsh-companion/plugins/dsh-companion
```

> 插件发布到 npm 后，可直接 `dsh plugin --profile web add dsh-companion`。

### 2.4 验证插件

重启 DSH 后，插件会注册两个 HTTP 端点（默认 `127.0.0.1:3080`）：

```bash
curl http://127.0.0.1:3080/health
```

返回 `{"ok":true,...}` 即插件加载成功。

---

## 三、安装桌面挂件（Windows）

挂件是 Tauri 2 桌面应用，负责采集窗口信息、触发随机陪伴、弹出气泡。

### 3.1 环境要求

- Windows 10+
- Rust 工具链（[rustup.rs](https://rustup.rs) 安装）
- WebView2（Win11 自带，Win10 通常已装；缺失时安装包会自动引导）

### 3.2 开发模式运行

```bash
cd dsh-companion/apps/widget
pnpm tauri dev
```

会弹出一个可拖动的小卡片挂件。点击卡片可召唤一次陪伴；随机触发由 DSH 后端驱动。

### 3.3 打包安装（分发给其他用户）

```bash
cd dsh-companion/apps/widget
pnpm tauri build
```

构建产物在 `src-tauri/target/release/bundle/`，生成 `.msi` 和 `.exe`（NSIS）安装包，直接分发给其他用户双击安装即可。

---

## 四、快速验收

装好后按顺序检查：

1. `dsh web` 启动，浏览器能打开 `http://127.0.0.1:3080`
2. `curl http://127.0.0.1:3080/health` 返回 `ok`
3. 挂件卡片出现在桌面，可拖动
4. 点击卡片，出现一条人设台词气泡
5. 等待随机触发（默认间隔随机），或切换模式观察不同行为

---

## 五、常见问题

### 启动报错提示 Node 版本不对？

DSH 要求 `^22.19 || >=24`，Node 23 等奇数版本不支持。安装 Node 24 即可。

### 3080 端口被占用？

换端口启动：

```bash
dsh web --port 8080
```

### 插件装了但 /health 不通？

确认插件已构建（`plugins/dsh-companion/lib/` 存在），且用 `dsh plugin --profile web add` 安装的是**插件目录**（含 `package.json` 和 `cordis.patch.yml`），不是仓库根目录。

### 挂件连不上后端？

挂件默认请求 `127.0.0.1:3080`。确认 DSH 已启动；若换了端口，需同步修改挂件里的 `PLUGIN_BASE`。

### Windows 上 DSH 部分能力受限？

DSH 的持久终端（PTY）依赖 POSIX 环境，Windows 上部分能力受限，但 Web UI 和本插件所需的 HTTP 服务可正常运行。

---

## 参考

- [DeepSeek Harness 官方仓库](https://github.com/deepseek-ai/deepseek-harness)
- [DSH CLI 文档（@deepseek-ai/dsh）](https://github.com/deepseek-ai/deepseek-harness/blob/master/apps/cli/README.md)
- [dsh-companion 项目](https://github.com/dplink/dsh-companion)
