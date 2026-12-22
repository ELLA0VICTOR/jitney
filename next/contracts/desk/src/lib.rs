#![no_std]
//! The factory. It fixes the token and the market code for every question and keeps the public
//! list of rounds. It has no admin and no upgrade. Apps read the list from storage by `Key`.

use shared::{Terms, SECONDS_PER_LEDGER, WEEK};
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, xdr::ToXdr, Address, Bytes,
    BytesN, ContractExecutable, Env, IntoVal, Val,
};

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    // A round key becomes public with the pick, so it can't protect a second round.
    KeyUsed = 101,
}

#[contracttype]
pub enum Key {
    Code,
    Token,
    Total,
    Market(u32),
    Rounds(Address),
    Round(Address, u32),
    // The hash of a creator and a round key they have used.
    UsedKey(BytesN<32>),
}

#[contractevent]
pub struct MarketMade {
    #[topic]
    pub creator: Address,
    pub market: Address,
    pub number: u32,
}

#[contract]
pub struct Desk;

#[contractimpl]
impl Desk {
    pub fn __constructor(env: Env, code: BytesN<32>, token: Address) {
        let storage = env.storage().instance();
        storage.set(&Key::Code, &code);
        storage.set(&Key::Token, &token);
        storage.set(&Key::Total, &0u32);
    }

    // Opens a question. The new market checks the terms and takes the prize.
    pub fn open(env: Env, creator: Address, terms: Terms) -> Result<Address, Error> {
        creator.require_auth();
        let used = Key::UsedKey(hash(&env, &creator, terms.key.as_ref()));
        if env.storage().persistent().has(&used) {
            return Err(Error::KeyUsed);
        }
        let ledgers = lifetime(&env, terms.decide_by);
        let storage = env.storage().instance();
        let code: BytesN<32> = storage.get(&Key::Code).unwrap();
        let token: Address = storage.get(&Key::Token).unwrap();
        // The creator is part of the salt, so nobody else can take a market's address first.
        // Anyone can work the address out again, which proves this factory made the market.
        let salt = hash(&env, &creator, terms.nonce.as_ref());
        let market = env.deployer().with_current_contract(salt).deploy_contract(
            ContractExecutable::Wasm(code),
            (creator.clone(), terms, token),
        );
        let number: u32 = storage.get(&Key::Total).unwrap();
        let rounds = Key::Rounds(creator.clone());
        let round: u32 = env.storage().persistent().get(&rounds).unwrap_or(0);
        put(&env, &used, &true, ledgers);
        put(&env, &Key::Market(number), &market, ledgers);
        put(&env, &Key::Round(creator.clone(), round), &market, ledgers);
        put(&env, &rounds, &(round + 1), ledgers);
        storage.set(&Key::Total, &(number + 1));
        MarketMade {
            creator,
            market: market.clone(),
            number,
        }
        .publish(&env);
        Ok(market)
    }
}

fn hash(env: &Env, creator: &Address, extra: &Bytes) -> BytesN<32> {
    let mut bytes: Bytes = creator.to_xdr(env);
    bytes.append(extra);
    env.crypto().sha256(&bytes).to_bytes()
}

/// A listing is kept as long as its round: a week past the decision date. The market refuses
/// dates more than 60 days away, so the number always fits.
fn lifetime(env: &Env, decide_by: u64) -> u32 {
    let left = decide_by.saturating_sub(env.ledger().timestamp());
    (left / SECONDS_PER_LEDGER) as u32 + WEEK
}

fn put<V: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &V, ledgers: u32) {
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, ledgers, ledgers);
}
