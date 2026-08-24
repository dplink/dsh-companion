//! 观察日志（环形缓冲，M4）。
//!
//! 记录触发/抑制/模式变化等关键事件，供 `get_trace` 命令查询与调试，
//! 不落盘、零依赖；时间戳由调用方注入便于测试。

use std::collections::VecDeque;

/// 事件类别（刻意少而精，避免每 5s 的采样刷爆缓冲）。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TraceKind {
    /// 随机触发放行
    Fired,
    /// 点击触发（不受冷却/日上限约束）
    ClickFire,
    /// 触发被护栏抑制
    Suppressed,
    /// 模式切换
    ModeChanged,
    /// 停止开关切换
    StopToggled,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TraceEvent {
    pub at_ms: u64,
    pub kind: TraceKind,
    /// 人类可读细节，如 "cooldown" / "privacy"。
    pub detail: String,
}

/// 固定容量环形日志，满后挤掉最旧事件。
pub struct TraceLog {
    events: VecDeque<TraceEvent>,
    cap: usize,
}

impl TraceLog {
    pub fn new(cap: usize) -> Self {
        Self { events: VecDeque::with_capacity(cap.max(1)), cap: cap.max(1) }
    }

    pub fn push(&mut self, at_ms: u64, kind: TraceKind, detail: impl Into<String>) {
        if self.events.len() == self.cap {
            self.events.pop_front();
        }
        self.events.push_back(TraceEvent { at_ms, kind, detail: detail.into() });
    }

    /// 最近 n 条，旧 → 新返回（便于顺序渲染）。
    pub fn recent(&self, n: usize) -> Vec<TraceEvent> {
        self.events.iter().rev().take(n).rev().cloned().collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn empty_log_returns_empty() {
        let log = TraceLog::new(4);
        assert!(log.recent(10).is_empty());
    }

    #[test]
    fn push_and_recent_in_chronological_order() {
        let mut log = TraceLog::new(4);
        log.push(100, TraceKind::Fired, "random");
        log.push(200, TraceKind::Suppressed, "cooldown");
        let recent = log.recent(10);
        assert_eq!(recent.len(), 2);
        assert_eq!(recent[0].at_ms, 100);
        assert_eq!(recent[0].kind, TraceKind::Fired);
        assert_eq!(recent[1].detail, "cooldown");
    }

    #[test]
    fn capacity_evicts_oldest() {
        let mut log = TraceLog::new(3);
        for i in 0..5 {
            log.push(i * 10, TraceKind::Fired, "x");
        }
        let recent = log.recent(10);
        assert_eq!(recent.len(), 3);
        assert_eq!(recent[0].at_ms, 20); // 0/10 被挤出
        assert_eq!(recent[2].at_ms, 40);
    }

    #[test]
    fn recent_n_limits_output() {
        let mut log = TraceLog::new(8);
        for i in 0..5 {
            log.push(i, TraceKind::ModeChanged, "privacy");
        }
        let recent = log.recent(2);
        assert_eq!(recent.len(), 2);
        assert_eq!(recent[0].at_ms, 3);
        assert_eq!(recent[1].at_ms, 4);
    }
}
