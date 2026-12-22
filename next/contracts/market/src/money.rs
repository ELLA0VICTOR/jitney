//! The money rule, with no storage and no token. Whole numbers only, rounded down.
//! `terms::MAX_MONEY` keeps every product inside 64 bits. `packages/core` repeats these sums, so the order of the divisions matters.

/// Early tickets count for more.
const WEIGHTS: [i64; 3] = [3, 2, 1];

/// A round once every ticket is open.
#[derive(Clone, Copy, Debug)]
pub struct Sums {
    pub ticket: i64,
    pub prize: i64,
    /// Opening answers that count for the limit on winnings.
    pub base: i64,
    pub picked: i64,
    pub tickets: i64,
    /// Tickets on the crowd's favourite.
    pub favourite: i64,
    /// Winning tickets by period.
    pub won: [i64; 3],
}

impl Sums {
    /// What a wrong ticket gets back.
    pub fn half_back(&self) -> i64 {
        self.ticket / 2
    }

    /// What a wrong ticket loses.
    pub fn half_lost(&self) -> i64 {
        self.ticket - self.half_back()
    }

    fn wrong(&self) -> i64 {
        self.tickets - self.won.iter().sum::<i64>()
    }

    /// The most a right ticket can earn on top of its price, with `picked` answers picked.
    /// It makes backing every opening answer lose at least a tenth.
    pub fn limit(&self, picked: i64) -> i64 {
        let covered = self.ticket * self.base * 9 / 10;
        let halves = self.half_back() * (self.base - picked);
        ((covered - halves - self.ticket * picked) / picked).max(0)
    }

    /// What a right ticket from `period` earns on top of its price.
    pub fn extra(&self, period: usize) -> i64 {
        let shares: i64 = self.won.iter().zip(WEIGHTS).map(|(won, w)| won * w).sum();
        if shares == 0 {
            return 0;
        }
        // Each wrong ticket costs the prize as much as it cost its buyer.
        let pot = self.prize - self.wrong() * self.half_lost();
        (pot * WEIGHTS[period] / shares).min(self.limit(self.picked))
    }

    fn extras(&self) -> i64 {
        (0..3)
            .map(|period| self.won[period] * self.extra(period))
            .sum()
    }

    /// What the creator pays: the price of picking the crowd's favourite, whatever was picked.
    pub fn bill(&self) -> i64 {
        let above_half = (self.limit(1) - self.half_lost()).max(0);
        let favourite = self.half_lost() * self.tickets + above_half * self.favourite;
        let actual = self.wrong() * self.half_lost() + self.extras();
        favourite.max(actual).min(self.prize)
    }

    /// The part of the prize that goes back to the creator.
    pub fn returned(&self) -> i64 {
        self.prize - self.bill()
    }

    /// The lost halves, and whatever part of the prize nobody receives.
    pub fn destroyed(&self) -> i64 {
        self.wrong() * self.half_lost() + self.bill() - self.extras()
    }
}
