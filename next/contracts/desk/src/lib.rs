#![no_std]
//! The factory. It fixes the token and the market code for every question and keeps the public
//! list of rounds. It has no admin and no upgrade.

use shared::Terms;
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, xdr::ToXdr, Address, Bytes,
    BytesN, ContractExecutable, Env, IntoVal, Val,
};

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// A round key becomes public with the pick, so it can't protect a second round.
    KeyUsed = 101,
}

#[contracttype]
enum Key {
    Code,
    Token,
    Total,
    Market(u32),
    Made(Address),
    Rounds(Address),
    Round(Address, u32),
    UsedKey(Address, BytesN<96>),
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

    /// Opens a question. The new market checks the terms and takes the prize.
    pub fn open(env: Env, creator: Address, terms: Terms) -> Result<Address, Error> {
        creator.require_auth();
        let used = Key::UsedKey(creator.clone(), terms.key.clone());
        if env.storage().persistent().has(&used) {
            return Err(Error::KeyUsed);
        }
        put(&env, &used, &true);
        let salt = salt(&env, &creator, &terms.nonce);
        let market = env.deployer().with_current_contract(salt).deploy_contract(
            ContractExecutable::Wasm(Self::code(env.clone())),
            (creator.clone(), terms, Self::token(env.clone())),
        );
        let number = Self::total(env.clone());
        let round = Self::rounds(env.clone(), creator.clone());
        put(&env, &Key::Market(number), &market);
        put(&env, &Key::Made(market.clone()), &true);
        put(&env, &Key::Round(creator.clone(), round), &market);
        put(&env, &Key::Rounds(creator.clone()), &(round + 1));
        let ttl = env.storage().max_ttl();
        env.storage().instance().set(&Key::Total, &(number + 1));
        env.storage().instance().extend_ttl(ttl / 2, ttl);
        MarketMade {
            creator,
            market: market.clone(),
            number,
        }
        .publish(&env);
        Ok(market)
    }

    pub fn code(env: Env) -> BytesN<32> {
        env.storage().instance().get(&Key::Code).unwrap()
    }

    pub fn token(env: Env) -> Address {
        env.storage().instance().get(&Key::Token).unwrap()
    }

    /// How many markets this factory has opened.
    pub fn total(env: Env) -> u32 {
        env.storage().instance().get(&Key::Total).unwrap()
    }

    pub fn market(env: Env, number: u32) -> Option<Address> {
        env.storage().persistent().get(&Key::Market(number))
    }

    /// Whether this factory opened the market.
    pub fn made(env: Env, market: Address) -> bool {
        env.storage().persistent().has(&Key::Made(market))
    }

    /// How many rounds a creator has opened.
    pub fn rounds(env: Env, creator: Address) -> u32 {
        let key = Key::Rounds(creator);
        env.storage().persistent().get(&key).unwrap_or(0)
    }

    pub fn round(env: Env, creator: Address, number: u32) -> Option<Address> {
        env.storage().persistent().get(&Key::Round(creator, number))
    }
}

/// The creator is part of the salt, so nobody else can take a market's address first.
fn salt(env: &Env, creator: &Address, nonce: &BytesN<32>) -> BytesN<32> {
    let mut bytes: Bytes = creator.to_xdr(env);
    bytes.append(&Bytes::from(nonce.clone()));
    env.crypto().sha256(&bytes).to_bytes()
}

fn put<V: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &V) {
    let ttl = env.storage().max_ttl();
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, ttl / 2, ttl);
}
