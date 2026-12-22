use soroban_sdk::{contractevent, Address, BytesN, Vec};

#[contractevent]
pub struct Opened {
    #[topic]
    pub creator: Address,
    pub prize: i64,
    pub grant: i64,
    pub ticket: i64,
    pub answers: u32,
}

#[contractevent]
pub struct Agreed {
    #[topic]
    pub answer: u32,
}

#[contractevent]
pub struct Added {
    #[topic]
    pub by: Address,
    pub answer: u32,
    pub ticket: u32,
}

#[contractevent]
pub struct Backed {
    #[topic]
    pub who: Address,
    pub first_ticket: u32,
    pub count: u32,
}

#[contractevent]
pub struct Raised {
    pub more: i64,
    pub prize: i64,
}

#[contractevent]
pub struct Picked {
    pub answers: Vec<u32>,
    pub key: BytesN<32>,
}

#[contractevent]
pub struct Unsealed {
    pub opened: u32,
    pub tickets: u32,
}

#[contractevent]
pub struct Paid {
    #[topic]
    pub who: Address,
    pub ticket: u32,
    pub amount: i64,
}

#[contractevent]
pub struct Cancelled {}

#[contractevent]
pub struct Settled {
    pub returned: i64,
    pub destroyed: i64,
}
