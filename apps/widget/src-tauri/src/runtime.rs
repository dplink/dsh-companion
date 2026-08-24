//! 陪伴循环：采样（按档位）+ 随机调度 + 护栏裁决 → 弹出事件。
//!
//! 【实机编译验证点】依赖 tauri Emitter；核心算法全部来自已测的 companion-core。
//! sampler/guards/source/trace 通过 RuntimeShared 共享给 tauri 命令（点击触发/观察日志）。

use crate::collector::foreground_source;
use crate::fullscreen::foreground_is_fullscreen;
use crate::state::CompanionState;
use companion_core::{
    CollectionMode, FireDecision, GuardPolicy, GuardState, IntervalPolicy, Sampler,
    SuppressReason, TraceKind, TraceLog,
};
use rand::Rng;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

/// 采样节奏：每 5 秒读一次前台窗口（仅隐私/病娇档真正采集）。
const SAMPLE_INTERVAL: Duration = Duration::from_secs(5);
/// 标题历史容量（随请求发给插件）。
const HISTORY_CAP: usize = 5;
/// 观察日志容量（环形，只保留最近 N 条关键事件）。
const TRACE_CAP: usize = 200;

/// 序列化 DTO（core 保持零依赖，不引 serde）。
#[derive(Clone, serde::Serialize)]
pub struct TitleDto {
    pub app: String,
    pub title: String,
}

#[derive(Clone, serde::Serialize)]
pub struct PopupSignal {
    pub trigger: &'static str,
    pub mode: &'static str,
    pub recent_titles: Vec<TitleDto>,
}

#[derive(Clone, serde::Serialize)]
pub struct TraceDto {
    pub at_ms: u64,
    pub kind: &'static str,
    pub detail: String,
}

/// 循环线程与 tauri 命令共享的运行时状态。
pub struct RuntimeShared {
    pub sampler: Mutex<Sampler>,
    pub guards: Mutex<GuardState>,
    source: Mutex<Box<dyn companion_core::ForegroundSource + Send>>,
    trace: Mutex<TraceLog>,
}

impl RuntimeShared {
    pub fn new(mode: CollectionMode) -> Self {
        Self {
            sampler: Mutex::new(Sampler::new(HISTORY_CAP, mode)),
            guards: Mutex::new(GuardState::new()),
            source: Mutex::new(foreground_source()),
            trace: Mutex::new(TraceLog::new(TRACE_CAP)),
        }
    }

    /// 追加一条观察日志（锁失败时静默丢弃，不影响主流程）。
    pub fn trace(&self, at_ms: u64, kind: TraceKind, detail: impl Into<String>) {
        if let Ok(mut log) = self.trace.lock() {
            log.push(at_ms, kind, detail);
        }
    }

    /// 最近 n 条观察日志（旧 → 新），供 `get_trace` 命令查询。
    pub fn recent_trace(&self, n: usize) -> Vec<TraceDto> {
        self.trace
            .lock()
            .map(|log| {
                log.recent(n)
                    .into_iter()
                    .map(|e| TraceDto {
                        at_ms: e.at_ms,
                        kind: trace_kind_name(e.kind),
                        detail: e.detail,
                    })
                    .collect()
            })
            .unwrap_or_default()
    }
}

fn trace_kind_name(kind: TraceKind) -> &'static str {
    match kind {
        TraceKind::Fired => "fired",
        TraceKind::ClickFire => "click-fire",
        TraceKind::Suppressed => "suppressed",
        TraceKind::ModeChanged => "mode-changed",
        TraceKind::StopToggled => "stop-toggled",
    }
}

fn suppress_reason_name(reason: SuppressReason) -> &'static str {
    match reason {
        SuppressReason::Stopped => "stopped",
        SuppressReason::Fullscreen => "fullscreen",
        SuppressReason::DailyCap => "daily-cap",
        SuppressReason::Cooldown => "cooldown",
    }
}

fn mode_name(mode: CollectionMode) -> &'static str {
    match mode {
        CollectionMode::Dormant => "dormant",
        CollectionMode::Privacy => "privacy",
        CollectionMode::Yandere => "yandere",
    }
}

fn titles_dto(shared: &RuntimeShared) -> Vec<TitleDto> {
    shared
        .sampler
        .lock()
        .expect("sampler lock poisoned")
        .recent_titles()
        .into_iter()
        .map(|t| TitleDto { app: t.app, title: t.title })
        .collect()
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn rng_roll() -> f64 {
    rand::thread_rng().gen::<f64>()
}

/// 点击召唤：用户显式请求，只受「停止开关」约束（冷却/日上限不拦），
/// 但仍记入当日计数与冷却基线。
pub fn emit_click_popup(app: &AppHandle, state: &CompanionState, shared: &RuntimeShared) {
    if state.stopped() {
        shared.trace(now_ms(), TraceKind::Suppressed, suppress_reason_name(SuppressReason::Stopped));
        return;
    }
    let mode = state.mode();
    if let Ok(mut guards) = shared.guards.lock() {
        guards.record_fire(now_ms(), &GuardPolicy::default());
    }
    shared.trace(now_ms(), TraceKind::ClickFire, mode_name(mode));
    let _ = app.emit(
        "companion://popup",
        PopupSignal { trigger: "click", mode: mode_name(mode), recent_titles: titles_dto(shared) },
    );
}

/// 启动陪伴循环线程。随机触发时机由 IntervalPolicy 决定，四道护栏裁决是否真正弹出。
pub fn spawn(app: AppHandle, state: Arc<CompanionState>, shared: Arc<RuntimeShared>) {
    std::thread::spawn(move || {
        let interval = IntervalPolicy::default();
        let guard_policy = GuardPolicy::default();
        let mut next_due = now_ms() + (interval.next_interval_seconds(rng_roll()) as u64) * 1000;

        loop {
            std::thread::sleep(SAMPLE_INTERVAL);
            let now = now_ms();

            let mode = state.mode();
            {
                let mut sampler = shared.sampler.lock().expect("sampler lock poisoned");
                sampler.set_mode(mode);
                let mut source = shared.source.lock().expect("source lock poisoned");
                sampler.tick(source.as_mut());
            }

            if now >= next_due {
                let fullscreen = foreground_is_fullscreen();
                let decision = {
                    let mut guards = shared.guards.lock().expect("guards lock poisoned");
                    guards.stopped = state.stopped();
                    let d = guards.should_fire(now, fullscreen, &guard_policy);
                    if d == FireDecision::Fire {
                        guards.record_fire(now, &guard_policy);
                    }
                    d
                };
                match decision {
                    FireDecision::Fire => {
                        shared.trace(now, TraceKind::Fired, mode_name(mode));
                        let _ = app.emit(
                            "companion://popup",
                            PopupSignal {
                                trigger: "random",
                                mode: mode_name(mode),
                                recent_titles: titles_dto(&shared),
                            },
                        );
                    }
                    FireDecision::Suppress(reason) => {
                        shared.trace(now, TraceKind::Suppressed, suppress_reason_name(reason));
                    }
                }
                next_due = now + (interval.next_interval_seconds(rng_roll()) as u64) * 1000;
            }
        }
    });
}
