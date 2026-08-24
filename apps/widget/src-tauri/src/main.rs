// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! dsh-companion 挂件壳：M0 窗口 + M2 采集/调度/护栏 + M3 点击触发 + M4 全屏检测/观察日志。
//! 【实机编译验证点】沙箱无 tauri 编译环境，主人本机 `pnpm tauri dev` 验证。

mod collector;
mod fullscreen;
mod runtime;
mod state;

use companion_core::{CollectionMode, TraceKind};
use runtime::{RuntimeShared, TraceDto};
use state::CompanionState;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::AppHandle;

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[tauri::command]
fn set_mode(
    state: tauri::State<'_, Arc<CompanionState>>,
    shared: tauri::State<'_, Arc<RuntimeShared>>,
    mode: String,
) -> Result<(), String> {
    let mode = match mode.as_str() {
        "dormant" => CollectionMode::Dormant,
        "privacy" => CollectionMode::Privacy,
        "yandere" => CollectionMode::Yandere,
        other => return Err(format!("unknown mode: {other}")),
    };
    let old = state.mode();
    state.set_mode(mode);
    if old != mode {
        shared.trace(now_ms(), TraceKind::ModeChanged, format!("{old:?} -> {mode:?}"));
    }
    Ok(())
}

#[tauri::command]
fn set_stopped(
    state: tauri::State<'_, Arc<CompanionState>>,
    shared: tauri::State<'_, Arc<RuntimeShared>>,
    stopped: bool,
) {
    let old = state.stopped();
    state.set_stopped(stopped);
    if old != stopped {
        shared.trace(now_ms(), TraceKind::StopToggled, format!("stopped={stopped}"));
    }
}

/// 点击召唤：绕过冷却/日上限（用户显式请求），仅受停止开关约束。
#[tauri::command]
fn invoke_popup(
    app: AppHandle,
    state: tauri::State<'_, Arc<CompanionState>>,
    shared: tauri::State<'_, Arc<RuntimeShared>>,
) {
    runtime::emit_click_popup(&app, &state, &shared);
}

/// 观察日志查询：返回最近 n 条关键事件（触发/抑制/模式切换/停止开关）。
#[tauri::command]
fn get_trace(
    shared: tauri::State<'_, Arc<RuntimeShared>>,
    n: Option<usize>,
) -> Vec<TraceDto> {
    shared.recent_trace(n.unwrap_or(50).min(200))
}

fn main() {
    let companion_state = Arc::new(CompanionState::new());
    let runtime_shared = Arc::new(RuntimeShared::new(companion_state.mode()));

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(companion_state.clone())
        .manage(runtime_shared.clone())
        .invoke_handler(tauri::generate_handler![
            set_mode,
            set_stopped,
            invoke_popup,
            get_trace
        ])
        .setup(move |app| {
            let handle = app.handle().clone();
            runtime::spawn(handle, companion_state.clone(), runtime_shared.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
