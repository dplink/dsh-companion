<div align="center">

# dsh-companion

**桌面陪伴挂件** · 由 DeepSeek Harness (DSH) 人设后端驱动的 Windows 桌面小卡片

一个会"看着你干活"、偶尔冒出来陪你说话/吐槽/给建议的桌面挂件。

</div>

---

## ✨ 功能特性

- **分档收集用户行为**（隐私可调，见下方"隐私说明"）
  - `休眠模式`：完全不读取用户信息，只依据人设给出反馈
  - `隐私模式`：仅读取当前活动窗口标题（轻量、低侵入）
  - `病娇模式`（V2）：随机读取屏幕截图 + 视觉模型理解（需用户显式确认授权）
- **多种触发时机**：随机间隔 + 点击召唤，病娇模式预留事件驱动增量触发
- **人设驱动**：默认跟随当前 DSH 会话的 `agent.md` / `soul.md`，可切换自定义人设
- **防骚扰护栏**：一键停止开关、冷却窗口、全屏静默、每日触发上限
- **优雅降级**：DSH 后端不可用时本地兜底台词，60s 自动探测恢复
- **观察日志**：环形记录触发/抑制/模式切换等关键事件，便于调试

## 🏗️ 架构

Monorepo 结构，三层分离：

```
dsh-companion/
├── apps/widget/              Tauri 2 挂件（前端 vanilla TS + Rust 壳）
│   └── src-tauri/            Rust 壳：窗口、采集、调度、护栏、全屏检测
├── crates/companion-core/    纯逻辑核心（零依赖，Rust TDD）
│   ├── scheduler.rs          随机间隔调度
│   ├── guards.rs             护栏裁决（停止/全屏/日上限/冷却）
│   ├── collector.rs          模式门控采样 + 标题历史
│   ├── fullscreen.rs         全屏几何判定
│   └── trace.rs              观察日志环形缓冲
└── plugins/dsh-companion/    DSH 插件（人设解析 + LLM 代理 + HTTP 端点）
```

核心设计原则：**纯逻辑全部收敛到 `companion-core`**（零外部依赖、可单测），
平台相关的 Windows API 隔离在挂件壳的 `cfg(windows)` 模块中，便于跨平台开发与测试。

## 🚀 快速开始

### 环境要求

- Node >= 22.16，pnpm >= 10
- 挂件实机：Windows 10+、Rust 工具链、WebView2
- DSH 插件：本机已装 `@deepseek-ai/dsh`

### 安装依赖

```bash
pnpm install
```

### 运行测试（任何平台可跑）

```bash
pnpm test                    # 全部：挂件 + 插件（Vitest）

# Rust 核心纯逻辑测试（无需 Windows）
cd crates/companion-core && cargo test

# 挂件壳类型检查（Linux 需 pkg-config + libwebkit2gtk-4.1-dev 等 Tauri 依赖）
cd apps/widget/src-tauri && cargo check
```

### Windows 实机运行挂件

```bash
cd apps/widget
pnpm tauri dev
```

### 集成 DSH 插件

```bash
dsh web --patch plugins/dsh-companion/cordis.patch.yml
```

插件提供 HTTP 端点（默认 `127.0.0.1:3080`），挂件通过它请求人设台词：

| 端点 | 说明 |
| --- | --- |
| `GET /health` | 健康检查 |
| `POST /popup` | 触发一次陪伴台词（携带档位 + 标题上下文） |

## 🔒 隐私说明

本项目将信息收集力度显式分为三档，尊重用户知情与授权：

1. **休眠模式**：不读取任何用户信息，仅依据人设反馈
2. **隐私模式**：仅读取当前活动窗口标题，且标题经过敏感信息打码（如密码/密钥等关键词）
3. **病娇模式**（V2）：随机屏幕截图 + 视觉理解，**必须**在用户确认隐私政策并显式开启后才生效，且可一键停止/屏蔽

所有采集数据仅在本机内存中流转，用于生成陪伴台词，**不落盘、不上传**。

## 🧪 测试覆盖

| 模块 | 框架 | 覆盖点 |
| --- | --- | --- |
| `companion-core` | Rust (cargo test) | 调度、护栏、采集、标题打码、全屏判定、观察日志 |
| 挂件前端 | Vitest | 拖拽、气泡、状态、API 客户端、降级断路器 |
| DSH 插件 | Vitest | 人设解析链、LLM 代理、HTTP 路由 |

## 🗺️ 里程碑

- [x] M0 脚手架 + 可拖动卡片
- [x] M1 dsh-companion 插件（人设解析 + LLM 代理 + HTTP 端点）
- [x] M2 采集/调度/护栏 + 标题历史（Rust TDD）
- [x] M3 端到端集成（触发 → 采集 → LLM → 气泡弹出）
- [x] M4 降级模式 + 防骚扰护栏 + 观察日志
- [ ] V2 病娇模式（屏幕截图 + 视觉理解）
- [ ] 挂件对话能力（点击卡片后与挂件聊天）

## 📄 许可证

[MIT](./LICENSE)
