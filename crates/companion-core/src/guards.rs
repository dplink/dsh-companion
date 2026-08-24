//! 触发护栏（Behavior 8 实现）。

use std::time::Duration;

const DAY_MS: u64 = 86_400_000;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum SuppressReason {
    Stopped,
    Fullscreen,
    DailyCap,
    Cooldown,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum FireDecision {
    Fire,
    Suppress(SuppressReason),
}

/// 护栏策略：冷却窗口与每日上限（用户可配置）。
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct GuardPolicy {
    pub cooldown: Duration,
    pub daily_cap: u32,
}

impl Default for GuardPolicy {
    fn default() -> Self {
        Self { cooldown: Duration::from_secs(120), daily_cap: 30 }
    }
}

/// 护栏状态。day 为自 epoch 起的天序号（本地时区无关，仅用于日翻转重置）。
#[derive(Debug, Clone)]
pub struct GuardState {
    pub stopped: bool,
    day: u64,
    fires_today: u32,
    last_fire_ms: Option<u64>,
}

impl Default for GuardState {
    fn default() -> Self {
        Self::new()
    }
}

impl GuardState {
    pub fn new() -> Self {
        Self { stopped: false, day: 0, fires_today: 0, last_fire_ms: None }
    }

    /// 裁决是否放行一次触发。顺序：停止 > 全屏 > 日上限 > 冷却。
    pub fn should_fire(&self, now_ms: u64, fullscreen: bool, policy: &GuardPolicy) -> FireDecision {
        if self.stopped {
            return FireDecision::Suppress(SuppressReason::Stopped);
        }
        if fullscreen {
            return FireDecision::Suppress(SuppressReason::Fullscreen);
        }
        let day = now_ms / DAY_MS;
        let fires_today = if day == self.day { self.fires_today } else { 0 };
        if fires_today >= policy.daily_cap {
            return FireDecision::Suppress(SuppressReason::DailyCap);
        }
        if let Some(last) = self.last_fire_ms {
            let elapsed = now_ms.saturating_sub(last);
            if elapsed < policy.cooldown.as_millis() as u64 {
                return FireDecision::Suppress(SuppressReason::Cooldown);
            }
        }
        FireDecision::Fire
    }

    /// 记录一次实际触发（跨天自动重置当日计数）。
    pub fn record_fire(&mut self, now_ms: u64, _policy: &GuardPolicy) {
        let day = now_ms / DAY_MS;
        if day != self.day {
            self.day = day;
            self.fires_today = 0;
        }
        self.fires_today += 1;
        self.last_fire_ms = Some(now_ms);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const POLICY: GuardPolicy = GuardPolicy { cooldown: Duration::from_millis(120_000), daily_cap: 30 };

    #[test]
    fn fresh_state_not_fullscreen_fires() {
        let s = GuardState::new();
        assert_eq!(s.should_fire(1_000, false, &POLICY), FireDecision::Fire);
    }

    #[test]
    fn stopped_beats_everything() {
        let mut s = GuardState::new();
        s.stopped = true;
        assert_eq!(
            s.should_fire(1_000, true, &POLICY),
            FireDecision::Suppress(SuppressReason::Stopped)
        );
    }

    #[test]
    fn fullscreen_suppresses() {
        let s = GuardState::new();
        assert_eq!(
            s.should_fire(1_000, true, &POLICY),
            FireDecision::Suppress(SuppressReason::Fullscreen)
        );
    }

    #[test]
    fn cooldown_blocks_until_window_passes() {
        let mut s = GuardState::new();
        s.record_fire(1_000, &POLICY);
        // 冷却期内 → 抑制
        assert_eq!(
            s.should_fire(1_000 + 119_999, false, &POLICY),
            FireDecision::Suppress(SuppressReason::Cooldown)
        );
        // 冷却窗口刚过 → 放行
        assert_eq!(s.should_fire(1_000 + 120_000, false, &POLICY), FireDecision::Fire);
    }

    #[test]
    fn daily_cap_blocks_the_31st_fire_same_day() {
        let mut s = GuardState::new();
        // 同一天连发 30 次（每次都推过冷却窗口）
        for i in 0..30 {
            let t = 1_000 + i as u64 * 121_000;
            assert_eq!(s.should_fire(t, false, &POLICY), FireDecision::Fire);
            s.record_fire(t, &POLICY);
        }
        let t31 = 1_000 + 30 * 121_000;
        assert_eq!(
            s.should_fire(t31, false, &POLICY),
            FireDecision::Suppress(SuppressReason::DailyCap)
        );
    }

    #[test]
    fn day_rollover_resets_daily_cap() {
        let mut s = GuardState::new();
        for i in 0..30 {
            let t = 1_000 + i as u64 * 121_000;
            s.record_fire(t, &POLICY);
        }
        // 下一天同一时刻（day+1 起始，冷却早已过）
        let next_day = DAY_MS + 2_000;
        assert_eq!(s.should_fire(next_day, false, &POLICY), FireDecision::Fire);
    }
}
