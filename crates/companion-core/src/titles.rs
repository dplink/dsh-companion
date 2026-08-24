//! 窗口标题历史与打码（Behavior 9 实现）。

/// 敏感应用关键词（小写子串匹配 app 或 title，与插件侧同规则：纵深防御）。
pub const SENSITIVE_KEYWORDS: [&str; 7] = [
    "1password",
    "bitwarden",
    "keepass",
    "enpass",
    "lastpass",
    "proton pass",
    "dashlane",
];

/// 一条活动窗口记录（进入历史前先经过 redact）。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct TitleEntry {
    pub app: String,
    pub title: String,
}

/// 敏感应用标题打码：命中关键词 → title 替换为 [已打码:{app}]。
pub fn redact(entry: &TitleEntry) -> TitleEntry {
    let hit = SENSITIVE_KEYWORDS.iter().any(|kw| {
        let kw = kw.to_lowercase();
        entry.app.to_lowercase().contains(&kw) || entry.title.to_lowercase().contains(&kw)
    });
    if hit {
        TitleEntry { app: entry.app.clone(), title: format!("[已打码:{}]", entry.app) }
    } else {
        entry.clone()
    }
}

/// 活动窗口环形历史：连续重复去重，容量上限，recent() 新→旧。
#[derive(Debug, Clone)]
pub struct TitleHistory {
    cap: usize,
    entries: Vec<TitleEntry>,
}

impl TitleHistory {
    pub fn new(cap: usize) -> Self {
        let cap = cap.max(1);
        Self { cap, entries: Vec::new() }
    }

    pub fn push(&mut self, entry: TitleEntry) {
        if self.entries.last().is_some_and(|last| *last == entry) {
            return;
        }
        self.entries.push(entry);
        if self.entries.len() > self.cap {
            self.entries.remove(0);
        }
    }

    /// 最近窗口（从新到旧），已打码。
    pub fn recent(&self) -> Vec<TitleEntry> {
        self.entries.iter().rev().map(redact).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(app: &str, title: &str) -> TitleEntry {
        TitleEntry { app: app.to_string(), title: title.to_string() }
    }

    #[test]
    fn sensitive_title_is_redacted() {
        let out = redact(&entry("Bitwarden", "我的密码库 - Bitwarden"));
        assert!(out.title.contains("已打码"));
        assert!(!out.title.contains("我的密码库"));
    }

    #[test]
    fn keyword_match_is_case_insensitive() {
        let out = redact(&entry("1PASSWORD", "Vault"));
        assert!(out.title.contains("已打码"));
    }

    #[test]
    fn normal_title_untouched() {
        let e = entry("Code", "main.ts - VSCode");
        assert_eq!(redact(&e), e);
    }

    #[test]
    fn consecutive_duplicates_are_dropped() {
        let mut h = TitleHistory::new(3);
        h.push(entry("Code", "main.ts"));
        h.push(entry("Code", "main.ts"));
        h.push(entry("Chrome", "docs"));
        assert_eq!(h.recent().len(), 2);
    }

    #[test]
    fn capacity_keeps_newest_entries() {
        let mut h = TitleHistory::new(3);
        for i in 0..5 {
            h.push(entry("App", &format!("t{i}")));
        }
        let titles: Vec<String> = h.recent().iter().map(|e| e.title.clone()).collect();
        assert_eq!(titles, vec!["t4", "t3", "t2"]);
    }
}
