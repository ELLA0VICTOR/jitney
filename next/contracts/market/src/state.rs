use shared::Terms;
use soroban_sdk::{
    contracttype, token::TokenClient, vec, Address, BytesN, Env, IntoVal, String, Val, Vec,
};

use crate::Error;

/// Stored data outlives the round by this many seconds.
const KEEP: u64 = 60 * 86_400;
/// Ledgers close about every five seconds. Counting four leaves a margin.
const SECONDS_PER_LEDGER: u64 = 4;
const LEDGERS_PER_DAY: u32 = 17_280;

#[contracttype]
pub enum Key {
    Round,
    State,
    Texts,
    Answer(u32),
    /// The hash of a tidied title, so the same answer can't be listed twice.
    Title(BytesN<32>),
    Ticket(u32),
    /// How many opened tickets back an answer.
    Heat(u32),
}

/// What was fixed when the round opened. Only `prize` can grow.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Round {
    pub creator: Address,
    pub token: Address,
    pub key: BytesN<96>,
    pub nonce: BytesN<32>,
    pub ticket: i128,
    pub prize: i128,
    pub grant: i128,
    pub openings: u32,
    pub opened_at: u64,
    pub closes: Vec<u64>,
    pub decide_by: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct State {
    pub answers: u32,
    /// Opening answers that count for the limit on winnings.
    pub base: u32,
    pub tickets: u32,
    pub picked: Vec<u32>,
    pub revealed: Option<BytesN<32>>,
    pub cancelled: bool,
    /// How many tickets have been unsealed.
    pub opened: u32,
    /// Winning tickets bought in each period.
    pub won: Vec<u32>,
    /// Tickets on the crowd's favourite.
    pub favourite: u32,
    pub paid: u32,
    pub settled: bool,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Texts {
    pub question: String,
    pub about: String,
    pub creator_name: String,
    pub kind: String,
    pub photo: String,
}

impl Round {
    pub fn new(env: &Env, creator: Address, token: Address, terms: &Terms) -> Self {
        Self {
            creator,
            token,
            key: terms.key.clone(),
            nonce: terms.nonce.clone(),
            ticket: terms.ticket,
            prize: terms.prize,
            grant: terms.grant,
            openings: terms.answers.len(),
            opened_at: env.ledger().timestamp(),
            closes: terms.closes.clone(),
            decide_by: terms.decide_by,
        }
    }

    pub fn close(&self, period: u32) -> u64 {
        self.closes.get_unchecked(period)
    }

    /// Whether `count` more tickets fit under the prize.
    pub fn has_room(&self, tickets: u32, count: u32) -> bool {
        (tickets as i128 + count as i128) * self.ticket <= self.prize
    }

    pub fn token<'a>(&self, env: &'a Env) -> TokenClient<'a> {
        TokenClient::new(env, &self.token)
    }

    pub fn send(&self, env: &Env, to: &Address, amount: i128) {
        if amount > 0 {
            self.token(env)
                .transfer(&env.current_contract_address(), to, &amount);
        }
    }

    pub fn receive(&self, env: &Env, from: &Address, amount: i128) {
        self.token(env)
            .transfer(from, env.current_contract_address(), &amount);
    }

    pub fn save(&self, env: &Env) {
        env.storage().instance().set(&Key::Round, self);
    }

    /// Saves one entry and renews it for the rest of the round and 60 days more.
    pub fn put<V: IntoVal<Env, Val>>(&self, env: &Env, key: &Key, value: &V) {
        let ttl = self.lifetime(env);
        let storage = env.storage().persistent();
        storage.set(key, value);
        storage.extend_ttl(key, ttl - LEDGERS_PER_DAY, ttl);
    }

    fn lifetime(&self, env: &Env) -> u32 {
        let left = self.decide_by.saturating_sub(env.ledger().timestamp());
        let ledgers = (left + KEEP) / SECONDS_PER_LEDGER;
        (ledgers as u32).min(env.storage().max_ttl())
    }
}

impl State {
    pub fn new(env: &Env, answers: u32, base: u32) -> Self {
        Self {
            answers,
            base,
            tickets: 0,
            picked: vec![env],
            revealed: None,
            cancelled: false,
            opened: 0,
            won: vec![env, 0, 0, 0],
            favourite: 0,
            paid: 0,
            settled: false,
        }
    }

    pub fn decided(&self) -> bool {
        self.revealed.is_some() || self.cancelled
    }

    /// Money can move once every ticket is unsealed, or the round is cancelled.
    pub fn check_payable(&self) -> Result<(), Error> {
        let opened = self.revealed.is_some() && self.opened == self.tickets;
        if self.cancelled || opened {
            Ok(())
        } else {
            Err(Error::NotYet)
        }
    }

    /// Saves the state and renews the contract itself, its code and its shared data.
    pub fn save(&self, env: &Env, round: &Round) {
        let ttl = round.lifetime(env);
        let storage = env.storage().instance();
        storage.set(&Key::State, self);
        storage.extend_ttl(ttl - LEDGERS_PER_DAY, ttl);
    }
}

pub fn load(env: &Env) -> (Round, State) {
    let storage = env.storage().instance();
    (
        storage.get(&Key::Round).unwrap(),
        storage.get(&Key::State).unwrap(),
    )
}

pub fn read<V: soroban_sdk::TryFromVal<Env, Val>>(env: &Env, key: &Key) -> Option<V> {
    env.storage().persistent().get(key)
}
