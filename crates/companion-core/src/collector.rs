//! 采集器抽象（Behavior 10）：模式门控采样 + 可替换的前台窗口源。
//!
//! ForegroundSource 的 Windows 实现在挂件壳（src-tauri）的 cfg(windows) 模块，
//! 测试用 MockSource 注入。

/// 信息收集档位。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default)]
pub enum CollectionMode {
    Dormant,
    /// 默认档：仅读活动窗口标题。
    #[default]
    Privacy,
    Yandere,
}

/// 前台窗口源：Windows 实现在 src-tauri 的 cfg(windows) 模块，测试用 MockSource。
pub trait ForegroundSource {
    /// 返回当前前台窗口（app 名 + 标题）；取不到返回 None。
    fn current(&mut self) -> Option<TitleEntry>;
}

/// 模式门控采样器：按档位决定是否采集，输出打码后的新→旧标题。
pub struct Sampler {
    mode: CollectionMode,
    history: TitleHistory,
}

impl Sampler {
    pub fn new(history_cap: usize, mode: CollectionMode) -> Self {
        Self { mode, history: TitleHistory::new(history_cap) }
    }

    pub fn mode(&self) -> CollectionMode {
        self.mode
    }

    pub fn set_mode(&mut self, mode: CollectionMode) {
        self.mode = mode;
    }

    /// 一次采样：仅隐私/病娇档采集（病娇档标题仍采集，截图为 V2 扩展）。
    pub fn tick(&mut self, source: &mut dyn ForegroundSource) {
        match self.mode {
            CollectionMode::Dormant => {}
            CollectionMode::Privacy | CollectionMode::Yandere => {
                if let Some(entry) = source.current() {
                    self.history.push(entry);
                }
            }
        }
    }

    /// 行为上下文标题（新→旧，已打码）；休眠档恒为空。
    pub fn recent_titles(&self) -> Vec<TitleEntry> {
        match self.mode {
            CollectionMode::Dormant => Vec::new(),
            CollectionMode::Privacy | CollectionMode::Yandere => self.history.recent(),
        }
    }
}

use crate::titles::{TitleEntry, TitleHistory};

#[cfg(test)]
mod tests {
    use super::*;
    use crate::titles::TitleEntry;

    struct MockSource {
        entries: Vec<Option<TitleEntry>>,
        i: usize,
    }
    impl MockSource {
        fn new(entries: Vec<Option<TitleEntry>>) -> Self {
            Self { entries, i: 0 }
        }
    }
    impl ForegroundSource for MockSource {
        fn current(&mut self) -> Option<TitleEntry> {
            let e = self.entries.get(self.i).cloned().flatten();
            self.i += 1;
            e
        }
    }

    fn e(app: &str, title: &str) -> TitleEntry {
        TitleEntry { app: app.into(), title: title.into() }
    }

    #[test]
    fn default_mode_is_privacy() {
        assert_eq!(CollectionMode::default(), CollectionMode::Privacy);
    }

    #[test]
    fn dormant_tick_collects_nothing() {
        let mut src = MockSource::new(vec![Some(e("Code", "main.ts"))]);
        let mut s = Sampler::new(3, CollectionMode::Dormant);
        s.tick(&mut src);
        assert!(s.recent_titles().is_empty());
    }

    #[test]
    fn privacy_tick_collects_entries() {
        let mut src = MockSource::new(vec![Some(e("Code", "main.ts")), Some(e("Chrome", "docs"))]);
        let mut s = Sampler::new(3, CollectionMode::Privacy);
        s.tick(&mut src);
        s.tick(&mut src);
        let recent = s.recent_titles();
        let titles: Vec<&str> = recent.iter().map(|t| t.title.as_str()).collect();
        assert_eq!(titles, vec!["docs", "main.ts"]);
    }

    #[test]
    fn none_source_tick_is_noop() {
        let mut src = MockSource::new(vec![None, None]);
        let mut s = Sampler::new(3, CollectionMode::Privacy);
        s.tick(&mut src);
        s.tick(&mut src);
        assert!(s.recent_titles().is_empty());
    }

    #[test]
    fn switching_to_dormant_stops_collection_and_clears_context() {
        let mut src = MockSource::new(vec![Some(e("Code", "main.ts")), Some(e("Chrome", "x"))]);
        let mut s = Sampler::new(3, CollectionMode::Privacy);
        s.tick(&mut src);
        s.set_mode(CollectionMode::Dormant);
        s.tick(&mut src); // 休眠后不采集
        assert!(s.recent_titles().is_empty());
    }
}
