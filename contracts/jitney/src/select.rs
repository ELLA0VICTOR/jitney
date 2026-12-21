pub const MAX_CAPACITY: usize = 8;
pub const MAX_PLEDGES: usize = 2 * MAX_CAPACITY;

#[derive(Debug, Eq, PartialEq)]
pub struct Selection {
    pub seated: u32,
    pub base_share: i128,
    pub remainder: u32,
    pub charges: [i128; MAX_PLEDGES],
    pub seats: [bool; MAX_PLEDGES],
}

// Dividing first avoids overflow even at i128::MAX.
pub fn ceil_share(quote: i128, seats: u32) -> i128 {
    let seats = i128::from(seats);
    quote / seats + i128::from(quote % seats != 0)
}

pub fn select(quote: i128, caps: &[i128], capacity: u32) -> Selection {
    let mut result = Selection {
        seated: 0,
        base_share: 0,
        remainder: 0,
        charges: [0; MAX_PLEDGES],
        seats: [false; MAX_PLEDGES],
    };
    for seats in (1..=(capacity.min(caps.len() as u32))).rev() {
        let limit = ceil_share(quote, seats);
        if caps.iter().filter(|&&cap| cap >= limit).count() < seats as usize {
            continue;
        }
        result.seated = seats;
        result.base_share = quote / i128::from(seats);
        result.remainder = (quote % i128::from(seats)) as u32;
        let qualified = caps.iter().enumerate().filter(|(_, &cap)| cap >= limit);
        for (rank, (index, _)) in qualified.take(seats as usize).enumerate() {
            result.charges[index] =
                result.base_share + i128::from(rank < result.remainder as usize);
            result.seats[index] = true;
        }
        break;
    }
    result
}

pub fn unlock(quote: i128, caps: &[i128], capacity: u32, seated: u32) -> Option<(i128, u32)> {
    for seats in ((seated + 1)..=capacity).rev() {
        let need = ceil_share(quote, seats);
        if caps.iter().filter(|&&cap| cap >= need).count() + 1 >= seats as usize {
            return Some((need, seats));
        }
    }
    None
}
