use soroban_sdk::{contracttype, Address, String};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum TripStatus {
    Open,
    Closed,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Trip {
    pub id: u64,
    pub organizer: Address,
    pub operator: Address,
    pub token: Address,
    pub quote: i128,
    pub capacity: u32,
    pub max_pledges: u32,
    pub lock_time: u64,
    pub deadline: u64,
    pub title: String,
    pub status: TripStatus,
    pub seated: u32,
    pub next_order: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pledge {
    pub rider: Address,
    pub cap: i128,
    pub order: u32,
    pub active: bool,
    pub seated: bool,
    pub charge: i128,
    pub refund: i128,
    pub claimed: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Preview {
    pub active_pledges: u32,
    pub seated_if_closed_now: u32,
    pub max_share_if_closed_now: i128,
    pub unlock_cap: Option<i128>,
    pub unlock_seated: u32,
    pub full: bool,
}
