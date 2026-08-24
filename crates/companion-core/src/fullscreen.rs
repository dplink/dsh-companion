//! 全屏判定（纯几何逻辑，M4）。
//!
//! Windows API 只在挂件壳（src-tauri）调用；这里只做可测的矩形覆盖判断，
//! 避免最大化窗口（任务栏遮一条边）被误判为全屏。

/// 屏幕矩形（left/top/right/bottom，虚拟屏坐标系，像素）。
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Rect {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

/// 前台窗口覆盖整个虚拟屏幕（含容差）即视为全屏。
///
/// 容差用于吸收无边框窗口的边框阴影/取整误差（默认 8px）；
/// 最大化窗口因任务栏遮挡 typically 差 40px+，不会误判。
pub fn is_fullscreen(win: Rect, screen: Rect, tolerance: i32) -> bool {
    win.left <= screen.left + tolerance
        && win.top <= screen.top + tolerance
        && win.right >= screen.right - tolerance
        && win.bottom >= screen.bottom - tolerance
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: Rect = Rect { left: 0, top: 0, right: 1920, bottom: 1080 };

    #[test]
    fn exact_cover_is_fullscreen() {
        let win = Rect { left: 0, top: 0, right: 1920, bottom: 1080 };
        assert!(is_fullscreen(win, SCREEN, 8));
    }

    #[test]
    fn within_tolerance_is_fullscreen() {
        // 阴影/取整误差：四周各溢出或缩进 4px
        let win = Rect { left: -4, top: -4, right: 1924, bottom: 1084 };
        assert!(is_fullscreen(win, SCREEN, 8));
        let win2 = Rect { left: 4, top: 4, right: 1916, bottom: 1076 };
        assert!(is_fullscreen(win2, SCREEN, 8));
    }

    #[test]
    fn maximized_with_taskbar_gap_is_not_fullscreen() {
        // 最大化窗口：底部被任务栏挡住 48px
        let win = Rect { left: 0, top: 0, right: 1920, bottom: 1032 };
        assert!(!is_fullscreen(win, SCREEN, 8));
    }

    #[test]
    fn partial_cover_is_not_fullscreen() {
        let win = Rect { left: 0, top: 0, right: 960, bottom: 540 };
        assert!(!is_fullscreen(win, SCREEN, 8));
    }

    #[test]
    fn negative_origin_virtual_screen_works() {
        // 双屏虚拟屏：副屏在主屏左侧，原点为负
        let screen = Rect { left: -1920, top: 0, right: 1920, bottom: 1080 };
        let win = Rect { left: -1920, top: 0, right: 1920, bottom: 1080 };
        assert!(is_fullscreen(win, screen, 8));
        let win2 = Rect { left: -1924, top: 0, right: 1924, bottom: 1080 };
        assert!(is_fullscreen(win2, screen, 8));
    }
}
