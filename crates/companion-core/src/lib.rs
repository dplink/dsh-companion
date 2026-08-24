//! companion-core：挂件纯逻辑（调度 / 护栏 / 标题历史）。
//!
//! 零外部依赖、仅 std，Windows API 隔离在挂件壳（src-tauri）的 cfg(windows) 模块中。

pub mod collector;
pub mod fullscreen;
pub mod guards;
pub mod scheduler;
pub mod titles;
pub mod trace;

pub use collector::{CollectionMode, ForegroundSource, Sampler};
pub use fullscreen::{is_fullscreen, Rect};

pub use guards::{FireDecision, GuardPolicy, GuardState, SuppressReason};
pub use scheduler::IntervalPolicy;
pub use titles::{redact, TitleEntry, TitleHistory, SENSITIVE_KEYWORDS};
pub use trace::{TraceEvent, TraceKind, TraceLog};
