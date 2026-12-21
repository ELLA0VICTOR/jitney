#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Env, MuxedAddress, String,
};

const FAUCET_AMOUNT: i128 = 100 * 10_000_000;
const ENTRY_TTL: u32 = 30 * 43_200;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AlreadyFunded = 1,
    InvalidAmount = 2,
    InsufficientBalance = 3,
    InsufficientAllowance = 4,
    InvalidExpiration = 5,
    Overflow = 6,
}

#[contracttype]
enum Key {
    Claimed(Address),
    Balance(Address),
    Allowance(Address, Address),
}

#[contracttype]
struct Allowance {
    amount: i128,
    live_until_ledger: u32,
}

#[contractevent]
struct Transfer {
    #[topic]
    from: Address,
    #[topic]
    to: Address,
    amount: i128,
    to_muxed_id: Option<u64>,
}

#[contractevent(topics = ["transfer"], data_format = "single-value")]
struct TransferFrom {
    #[topic]
    from: Address,
    #[topic]
    to: Address,
    amount: i128,
}

#[contractevent(data_format = "vec")]
struct Approve {
    #[topic]
    from: Address,
    #[topic]
    spender: Address,
    amount: i128,
    live_until_ledger: u32,
}

#[contractevent(data_format = "single-value")]
struct Mint {
    #[topic]
    to: Address,
    amount: i128,
}

#[contract]
pub struct DemoToken;

#[contractimpl]
impl DemoToken {
    pub fn faucet(env: Env, to: Address) {
        to.require_auth();
        let key = Key::Claimed(to.clone());
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::AlreadyFunded);
        }
        write(&env, &key, &true);
        credit(&env, &to, FAUCET_AMOUNT);
        Mint {
            to,
            amount: FAUCET_AMOUNT,
        }
        .publish(&env);
    }

    pub fn balance(env: Env, id: Address) -> i128 {
        balance(&env, &id)
    }

    pub fn allowance(env: Env, from: Address, spender: Address) -> i128 {
        allowance(&env, &Key::Allowance(from, spender)).amount
    }

    pub fn approve(
        env: Env,
        from: Address,
        spender: Address,
        amount: i128,
        live_until_ledger: u32,
    ) {
        from.require_auth();
        check_amount(&env, amount);
        let ledger = env.ledger().sequence();
        let key = Key::Allowance(from.clone(), spender.clone());
        let storage = env.storage().temporary();
        if amount == 0 {
            storage.remove(&key);
        } else {
            let ttl = live_until_ledger
                .checked_sub(ledger)
                .filter(|ttl| *ttl <= env.storage().max_ttl())
                .unwrap_or_else(|| panic_with_error!(&env, Error::InvalidExpiration));
            storage.set(
                &key,
                &Allowance {
                    amount,
                    live_until_ledger,
                },
            );
            storage.extend_ttl(&key, ttl, ttl);
        }
        Approve {
            from,
            spender,
            amount,
            live_until_ledger,
        }
        .publish(&env);
    }

    pub fn transfer(env: Env, from: Address, to: MuxedAddress, amount: i128) {
        from.require_auth();
        let to_muxed_id = to.id();
        let to = to.address();
        move_balance(&env, &from, &to, amount);
        Transfer {
            from,
            to,
            amount,
            to_muxed_id,
        }
        .publish(&env);
    }

    pub fn transfer_from(env: Env, spender: Address, from: Address, to: Address, amount: i128) {
        spender.require_auth();
        check_amount(&env, amount);
        let key = Key::Allowance(from.clone(), spender);
        let mut granted = allowance(&env, &key);
        if amount > granted.amount {
            panic_with_error!(&env, Error::InsufficientAllowance);
        }
        if amount > 0 {
            granted.amount -= amount;
            env.storage().temporary().set(&key, &granted);
        }
        move_balance(&env, &from, &to, amount);
        TransferFrom { from, to, amount }.publish(&env);
    }

    pub fn decimals(_env: Env) -> u32 {
        7
    }

    pub fn name(env: Env) -> String {
        String::from_str(&env, "Jitney Test Dollar")
    }

    pub fn symbol(env: Env) -> String {
        String::from_str(&env, "JNY")
    }
}

fn check_amount(env: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(env, Error::InvalidAmount);
    }
}

fn balance(env: &Env, id: &Address) -> i128 {
    env.storage()
        .persistent()
        .get(&Key::Balance(id.clone()))
        .unwrap_or(0)
}

fn allowance(env: &Env, key: &Key) -> Allowance {
    let current = env.ledger().sequence();
    env.storage()
        .temporary()
        .get::<_, Allowance>(key)
        .filter(|entry| entry.live_until_ledger >= current)
        .unwrap_or(Allowance {
            amount: 0,
            live_until_ledger: current,
        })
}

fn move_balance(env: &Env, from: &Address, to: &Address, amount: i128) {
    check_amount(env, amount);
    let available = balance(env, from);
    if amount > available {
        panic_with_error!(env, Error::InsufficientBalance);
    }
    if amount > 0 && from != to {
        write(env, &Key::Balance(from.clone()), &(available - amount));
        credit(env, to, amount);
    }
}

fn credit(env: &Env, to: &Address, amount: i128) {
    let updated = balance(env, to)
        .checked_add(amount)
        .unwrap_or_else(|| panic_with_error!(env, Error::Overflow));
    write(env, &Key::Balance(to.clone()), &updated);
}

fn write<V: soroban_sdk::IntoVal<Env, soroban_sdk::Val>>(env: &Env, key: &Key, value: &V) {
    let ttl = ENTRY_TTL.min(env.storage().max_ttl());
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, ttl, ttl);
    env.storage().instance().extend_ttl(ttl, ttl);
}
