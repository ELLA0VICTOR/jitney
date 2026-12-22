use soroban_sdk::contracterror;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// A value is missing, too long, out of range or out of order.
    BadTerms = 1,
    /// This step's time has passed.
    Closed = 2,
    /// This step's time has not come.
    NotYet = 3,
    /// Already done: agreed, paid or settled.
    Used = 4,
    /// No such answer, ticket or person.
    Nobody = 5,
    /// The round already has a pick, was cancelled, or ran out of time to pick.
    Decided = 6,
    /// The sealed ticket holds a point that is not on the curve.
    BadSeal = 7,
    /// The key does not belong to this round.
    BadKey = 8,
    /// The same answer is already listed.
    Listed = 9,
    /// The picked person never agreed to be listed.
    Unsigned = 10,
    /// The prize has no room for more tickets.
    Full = 11,
}
