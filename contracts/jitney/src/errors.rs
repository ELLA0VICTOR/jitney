use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    TripNotFound = 1,
    TripClosed = 2,
    TripStillOpen = 3,
    TooEarlyToClose = 4,
    JoinWindowOver = 5,
    AlreadyPledged = 6,
    TripFull = 7,
    InvalidCap = 8,
    InvalidQuote = 9,
    InvalidCapacity = 10,
    InvalidTimes = 11,
    TitleTooLong = 12,
    NoPledge = 13,
    NothingToClaim = 14,
    AlreadyClaimed = 15,
    Overflow = 16,
}
