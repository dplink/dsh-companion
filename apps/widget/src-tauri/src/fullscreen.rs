//! 全屏检测：前台窗口矩形 vs 虚拟屏矩形（M4）。
//!
//! 【实机编译验证点】Windows API 仅在本机 `pnpm tauri dev` 时编译；
//! 几何判定逻辑已由 companion-core::fullscreen 的测试覆盖。

/// 判定当前前台窗口是否全屏。非 Windows / 取不到窗口时返回 false（宽松降级）。
pub fn foreground_is_fullscreen() -> bool {
    #[cfg(windows)]
    {
        win::detect()
    }
    #[cfg(not(windows))]
    {
        false
    }
}

#[cfg(windows)]
mod win {
    use companion_core::{is_fullscreen, Rect};

    /// 全屏判定的阴影/取整容差（px）。
    const TOLERANCE: i32 = 8;
    use windows_sys::Win32::Foundation::RECT;
    use windows_sys::Win32::Graphics::Gdi::{
        GetSystemMetrics, SM_CXVIRTUALSCREEN, SM_CYVIRTUALSCREEN, SM_XVIRTUALSCREEN,
        SM_YVIRTUALSCREEN,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowRect};

    pub fn detect() -> bool {
        unsafe {
            let hwnd = GetForegroundWindow();
            if hwnd.is_null() {
                return false;
            }
            let mut rect = RECT { left: 0, top: 0, right: 0, bottom: 0 };
            if GetWindowRect(hwnd, &mut rect) == 0 {
                return false;
            }
            let vx = GetSystemMetrics(SM_XVIRTUALSCREEN);
            let vy = GetSystemMetrics(SM_YVIRTUALSCREEN);
            let vw = GetSystemMetrics(SM_CXVIRTUALSCREEN);
            let vh = GetSystemMetrics(SM_CYVIRTUALSCREEN);
            if vx == 0 && vy == 0 && vw == 0 && vh == 0 {
                return false;
            }
            let win = Rect {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
            };
            let screen = Rect { left: vx, top: vy, right: vx + vw, bottom: vy + vh };
            is_fullscreen(win, screen, TOLERANCE)
        }
    }
}
