//! 随机触发间隔策略：把均匀随机数映射为带上下限的间隔秒数。

/// 触发间隔策略（秒）。min/max 可由用户配置。
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct IntervalPolicy {
    pub min_s: f64,
    pub max_s: f64,
}

impl Default for IntervalPolicy {
    fn default() -> Self {
        Self::new(600.0, 2700.0)
    }
}

impl IntervalPolicy {
    /// 构造策略；min > max 时自动交换（用户配置容错）。
    pub fn new(min_s: f64, max_s: f64) -> Self {
        let (min_s, max_s) = if min_s <= max_s { (min_s, max_s) } else { (max_s, min_s) };
        Self { min_s, max_s }
    }

    /// 把均匀随机 roll∈[0,1) 映射为 [min,max] 内的间隔秒数。
    pub fn next_interval_seconds(&self, roll: f64) -> f64 {
        let clamped = roll.clamp(0.0, 1.0);
        self.min_s + clamped * (self.max_s - self.min_s)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roll_0_5_maps_to_midpoint() {
        let p = IntervalPolicy::new(600.0, 2700.0);
        assert!((p.next_interval_seconds(0.5) - 1650.0).abs() < 1e-9);
    }

    #[test]
    fn roll_bounds_map_to_min_and_max() {
        let p = IntervalPolicy::new(600.0, 2700.0);
        assert!((p.next_interval_seconds(0.0) - 600.0).abs() < 1e-9);
        assert!((p.next_interval_seconds(0.999) - 2697.9).abs() < 1e-9);
    }

    #[test]
    fn swapped_min_max_is_normalized() {
        let p = IntervalPolicy::new(1800.0, 600.0);
        assert!(p.min_s <= p.max_s);
        assert!((p.min_s - 600.0).abs() < 1e-9);
        assert!((p.max_s - 1800.0).abs() < 1e-9);
    }

    #[test]
    fn default_policy_is_sane() {
        let p = IntervalPolicy::default();
        assert!(p.min_s >= 60.0, "默认最短间隔不小于 1 分钟（防骚扰）");
        assert!(p.max_s >= p.min_s);
    }
}
