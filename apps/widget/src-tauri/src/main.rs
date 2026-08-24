// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! dsh-companion 挂件壳：M0 窗口 + M2 采集/调度/护栏 + M3 点击触发命令。
//! 【实机编译验证点】沙箱无 tauri 编译环境，主人本机 `pnpm tauri dev` 验证。

mod collector;
mod runtime;
mod state;

use companion_core::CollectionMode;
use runtime::RuntimeShared;
use state::CompanionState;
use std::sync::Arc;
use tauri::{AppHandle, Manager};

#[tauri::command]
fn set_mode(state: tauri::State<'_, Arc<CompanionState>>, mode: String) -> Result<(), String> {
    let mode = match mode.as_str() {
        "dormant" => CollectionMode::Dormant,
        "privacy" => CollectionMode::Privacy,
        "yandere" => CollectionMode::Yandere,
        other => return Err(format!("unknown mode: {other}")),
    };
    state.set_mode(mode);
    Ok(())
}

#[tauri::command]
fn set_stopped(state: tauri::State<'_, Arc<CompanionState>>, stopped: bool) {
    state.set_stopped(stopped);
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

fn main() {
    let companion_state = Arc::new(CompanionState::new());
    let runtime_shared = Arc::new(RuntimeShared::new(companion_state.mode()));

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(companion_state.clone())
        .manage(runtime_shared.clone())
        .invoke_handler(tauri::generate_handler![set_mode, set_stopped, invoke_popup])
        .setup(move |app| {
            let handle = app.handle().clone();
            runtime::spawn(handle, companion_state.clone(), runtime_shared.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
