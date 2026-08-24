//! 共享运行状态：收集档位 + 停止开关。
//!
//! 【实机编译验证点】依赖 tauri（serde 序列化给前端），实机编译验证。

use companion_core::CollectionMode;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

#[derive(Default)]
pub struct CompanionState {
    mode: Mutex<CollectionMode>,
    stopped: AtomicBool,
}

impl CompanionState {
    /// 默认隐私档（读窗口标题），停止开关关闭。
    pub fn new() -> Self {
        Self {
            mode: Mutex::new(CollectionMode::Privacy),
            stopped: AtomicBool::new(false),
        }
    }

    pub fn mode(&self) -> CollectionMode {
        *self.mode.lock().expect("mode lock poisoned")
    }

    pub fn set_mode(&self, mode: CollectionMode) {
        *self.mode.lock().expect("mode lock poisoned") = mode;
    }

    pub fn stopped(&self) -> bool {
        self.stopped.load(Ordering::Relaxed)
    }

    pub fn set_stopped(&self, stopped: bool) {
        self.stopped.store(stopped, Ordering::Relaxed);
    }
}
