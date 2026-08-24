// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

//! dsh-companion 挂件壳：M0 窗口 + M2 采集/调度/护栏接线。
//! 【实机编译验证点】沙箱无 tauri 编译环境，主人本机 `pnpm tauri dev` 验证。

mod collector;
mod runtime;
mod state;

use companion_core::CollectionMode;
use state::CompanionState;
use std::sync::Arc;
use tauri::Manager;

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

fn main() {
    let companion_state = Arc::new(CompanionState::new());

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .manage(companion_state.clone())
        .invoke_handler(tauri::generate_handler![set_mode, set_stopped])
        .setup(move |app| {
            let handle = app.handle().clone();
            runtime::spawn(handle, companion_state.clone());
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
