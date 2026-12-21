use soroban_sdk::{contractevent, Address, String};

#[contractevent(topics = ["jitney", "trip_created"])]
pub struct TripCreated {
    #[topic]
    pub trip_id: u64,
    pub organizer: Address,
    pub operator: Address,
    pub token: Address,
    pub quote: i128,
    pub capacity: u32,
    pub lock_time: u64,
    pub deadline: u64,
    pub title: String,
}

#[contractevent(topics = ["jitney", "pledged"])]
pub struct Pledged {
    #[topic]
    pub trip_id: u64,
    pub rider: Address,
    pub cap: i128,
    pub order: u32,
}

#[contractevent(topics = ["jitney", "withdrawn"])]
pub struct Withdrawn {
    #[topic]
    pub trip_id: u64,
    pub rider: Address,
    pub cap: i128,
    pub order: u32,
}

#[contractevent(topics = ["jitney", "closed"])]
pub struct Closed {
    #[topic]
    pub trip_id: u64,
    pub seated: u32,
    pub base_share: i128,
    pub remainder: u32,
}

#[contractevent(topics = ["jitney", "claimed"])]
pub struct Claimed {
    #[topic]
    pub trip_id: u64,
    pub rider: Address,
    pub refund: i128,
}
