# dsh-companion

Windows 桌面陪伴挂件：Tauri 2 常驻小卡片 + DeepSeek Harness (DSH) 人设后端。

- 分档收集用户行为：休眠（不读取）/ 隐私（仅活动窗口标题）/ 病娇（截图+视觉理解，V2）
- 随机化 + 点击触发，依据 soul-md 人设提供建议/陪伴/吐槽
- 一键停止、冷却窗口、全屏静默、每日上限
- 降级断路器：DSH 不可用时本地兜底，60s 探测自动恢复
- 观察日志：触发/抑制/模式切换环形记录，`get_trace` 命令可查

## 仓库结构

```
apps/widget/        Tauri 2 挂件（前端 vanilla TS + Rust 壳）
crates/companion-core/  纯逻辑核心：调度/护栏/采集/标题历史（零依赖，Rust TDD）
plugins/dsh-companion/  DSH 插件：人设解析 + LLM 代理 + HTTP 端点（M1）
```

## 开发

```bash
pnpm install
pnpm test          # Vitest：挂件 + 插件（沙箱可跑）
pnpm widget:check  # 仅挂件测试

# Rust 核心纯逻辑测试（任何平台可跑，无需 Windows）
cd crates/companion-core && cargo test

# 挂件壳类型检查（Linux 需 pkg-config + libwebkit2gtk-4.1-dev 等，见 Tauri 官方 Prerequisites）
cd apps/widget/src-tauri && cargo check

# Windows 实机（挂件窗口 + 采集/调度循环）
cd apps/widget
pnpm tauri dev

# DSH 插件实机集成（M1 后）
dsh web --patch plugins/dsh-companion/cordis.patch.yml
```

## 环境要求

- Node >= 22.16，pnpm >= 10
- 挂件实机：Windows 10+、Rust 工具链、WebView2
- DSH 插件测试：本机已装 `@deepseek-ai/dsh`（建议 Node >= 22.19）

## 相关文档

- 需求 Spec：`../.claude/artifacts/designs/desktop-companion-widget.md`
- 实施计划：`../.claude/artifacts/plans/desktop-companion-widget.md`
- 可行性报告：`../docs/feasibility-report.md`
