//! 陪伴循环：采样（按档位）+ 随机调度 + 护栏裁决 → 弹出事件。
//!
//! 【实机编译验证点】依赖 tauri Emitter；核心算法全部来自已测的 companion-core。
//! M3 将把弹出事件接到前端 → 插件 /api/companion/popup 的完整链路。

use crate::collector::foreground_source;
use crate::state::CompanionState;
use companion_core::{CollectionMode, FireDecision, GuardPolicy, GuardState, IntervalPolicy, Sampler};
use rand::Rng;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

/// 采样节奏：每 5 秒读一次前台窗口（仅隐私/病娇档真正采集）。
const SAMPLE_INTERVAL: Duration = Duration::from_secs(5);
/// 标题历史容量（随请求发给插件）。
const HISTORY_CAP: usize = 5;

/// 序列化 DTO（core 保持零依赖，不引 serde）。
#[derive(Clone, serde::Serialize)]
struct TitleDto {
    app: String,
    title: String,
}

#[derive(Clone, serde::Serialize)]
struct PopupSignal {
    trigger: &'static str,
    mode: &'static str,
    recent_titles: Vec<TitleDto>,
}

fn mode_name(mode: CollectionMode) -> &'static str {
    match mode {
        CollectionMode::Dormant => "dormant",
        CollectionMode::Privacy => "privacy",
        CollectionMode::Yandere => "yandere",
    }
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

/// 启动陪伴循环线程。随机触发时机由 IntervalPolicy 决定，四道护栏裁决是否真正弹出。
pub fn spawn(app: AppHandle, state: Arc<CompanionState>) {
    std::thread::spawn(move || {
        let mut source = foreground_source();
        let mut sampler = Sampler::new(HISTORY_CAP, state.mode());
        let interval = IntervalPolicy::default();
        let guard_policy = GuardPolicy::default();
        let mut guards = GuardState::new();
        let mut next_due = now_ms() + (interval.next_interval_seconds(rng_roll()) as u64) * 1000;

        loop {
            std::thread::sleep(SAMPLE_INTERVAL);
            let now = now_ms();

            let mode = state.mode();
            sampler.set_mode(mode);
            sampler.tick(source.as_mut());

            // 停止开关镜像到护栏（硬停：任何触发都不放行）
            guards.stopped = state.stopped();

            if now >= next_due {
                // TODO(M4)：全屏检测接入后替换 false
                if guards.should_fire(now, false, &guard_policy) == FireDecision::Fire {
                    guards.record_fire(now, &guard_policy);
                    let titles = sampler
                        .recent_titles()
                        .into_iter()
                        .map(|t| TitleDto { app: t.app, title: t.title })
                        .collect();
                    let _ = app.emit(
                        "companion://popup",
                        PopupSignal { trigger: "random", mode: mode_name(mode), recent_titles: titles },
                    );
                }
                next_due = now + (interval.next_interval_seconds(rng_roll()) as u64) * 1000;
            }
        }
    });
}

// Mutex 导入保留给 M3（点击触发命令将共享 GuardState）。
#[allow(unused_imports)]
use Mutex as _KeepMutex;
