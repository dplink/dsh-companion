//! 前台窗口源：Windows 实现与非 Windows 桩。
//!
//! 【实机编译验证点】沙箱无 Windows 目标与 tauri 依赖，本文件在主人本机
//! `pnpm tauri dev` 时编译验证；纯逻辑已由 companion-core 的 MockSource 测试覆盖。

use companion_core::{ForegroundSource, TitleEntry};

/// 按平台构造前台窗口源。
pub fn foreground_source() -> Box<dyn ForegroundSource + Send> {
    #[cfg(windows)]
    {
        Box::new(WindowsForegroundSource)
    }
    #[cfg(not(windows))]
    {
        Box::new(StubForegroundSource)
    }
}

// ---------------------------------------------------------------------------
// Windows 实现：GetForegroundWindow + GetWindowTextW + 进程映像名
// ---------------------------------------------------------------------------
#[cfg(windows)]
mod win {
    use super::*;
    use windows_sys::Win32::Foundation::{CloseHandle, HWND};
    use windows_sys::Win32::System_Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
    };

    pub struct WindowsForegroundSource;

    impl ForegroundSource for WindowsForegroundSource {
        fn current(&mut self) -> Option<TitleEntry> {
            unsafe {
                let hwnd: HWND = GetForegroundWindow();
                if hwnd.is_null() {
                    return None;
                }
                let len = GetWindowTextLengthW(hwnd);
                if len <= 0 {
                    return None;
                }
                let mut buf = vec![0u16; len as usize + 1];
                let copied = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
                if copied <= 0 {
                    return None;
                }
                let title = String::from_utf16_lossy(&buf[..copied as usize]);
                let app = process_image_name(hwnd).unwrap_or_else(|| "unknown".to_string());
                Some(TitleEntry { app, title })
            }
        }
    }

    /// 由窗口句柄取进程可执行文件名（去路径），取不到返回 None。
    unsafe fn process_image_name(hwnd: HWND) -> Option<String> {
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let mut buf = [0u16; 512];
        let mut len: u32 = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, PROCESS_NAME_WIN32, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 {
            return None;
        }
        let full = String::from_utf16_lossy(&buf[..len as usize]);
        let name = full.rsplit('\\').next().unwrap_or(full.as_str());
        Some(name.to_string())
    }
}

#[cfg(windows)]
pub use win::WindowsForegroundSource;

// ---------------------------------------------------------------------------
// 非 Windows 桩：永远返回 None（Linux/macOS 开发模式下降级运行）
// ---------------------------------------------------------------------------
#[cfg(not(windows))]
pub struct StubForegroundSource;

#[cfg(not(windows))]
impl ForegroundSource for StubForegroundSource {
    fn current(&mut self) -> Option<TitleEntry> {
        None
    }
}
