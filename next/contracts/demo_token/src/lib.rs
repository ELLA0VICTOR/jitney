#![no_std]
//! Test Dollar: a SEP-41 token with a public faucet and no admin. It is worth nothing.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, Address,
    Env, IntoVal, MuxedAddress, String, Val,
};

const DECIMALS: u32 = 7;
const FAUCET_AMOUNT: i128 = 1_000 * 10_000_000;

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AlreadyFunded = 201,
    InvalidAmount = 202,
    NotEnoughMoney = 203,
    NotEnoughAllowance = 204,
    InvalidExpiry = 205,
}

#[contracttype]
enum Key {
    Funded(Address),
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

#[contractevent(data_format = "single-value")]
struct Burn {
    #[topic]
    from: Address,
    amount: i128,
}

#[contract]
pub struct DemoToken;

#[contractimpl]
impl DemoToken {
    /// Gives an account 1,000 test dollars, once.
    pub fn faucet(env: Env, to: Address) {
        to.require_auth();
        let key = Key::Funded(to.clone());
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::AlreadyFunded);
        }
        put(&env, &key, &true);
        credit(&env, &to, FAUCET_AMOUNT);
        Mint {
            to,
            amount: FAUCET_AMOUNT,
        }
        .publish(&env);
    }

    /// Whether an account has already used the faucet.
    pub fn funded(env: Env, id: Address) -> bool {
        env.storage().persistent().has(&Key::Funded(id))
    }

    pub fn balance(env: Env, id: Address) -> i128 {
        balance_of(&env, &id)
    }

    pub fn allowance(env: Env, from: Address, spender: Address) -> i128 {
        read_allowance(&env, &Key::Allowance(from, spender)).amount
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
        let key = Key::Allowance(from.clone(), spender.clone());
        let storage = env.storage().temporary();
        if amount == 0 {
            storage.remove(&key);
        } else {
            let ttl = live_until_ledger
                .checked_sub(env.ledger().sequence())
                .filter(|ttl| *ttl <= env.storage().max_ttl())
                .unwrap_or_else(|| panic_with_error!(&env, Error::InvalidExpiry));
            let allowance = Allowance {
                amount,
                live_until_ledger,
            };
            storage.set(&key, &allowance);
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
        move_money(&env, &from, &to, amount);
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
        spend_allowance(&env, &from, spender, amount);
        move_money(&env, &from, &to, amount);
        TransferFrom { from, to, amount }.publish(&env);
    }

    pub fn burn(env: Env, from: Address, amount: i128) {
        from.require_auth();
        debit(&env, &from, amount);
        Burn { from, amount }.publish(&env);
    }

    pub fn burn_from(env: Env, spender: Address, from: Address, amount: i128) {
        spender.require_auth();
        spend_allowance(&env, &from, spender, amount);
        debit(&env, &from, amount);
        Burn { from, amount }.publish(&env);
    }

    pub fn decimals(_env: Env) -> u32 {
        DECIMALS
    }

    pub fn name(env: Env) -> String {
        String::from_str(&env, "Test Dollar")
    }

    pub fn symbol(env: Env) -> String {
        String::from_str(&env, "TESTD")
    }
}

fn check_amount(env: &Env, amount: i128) {
    if amount < 0 {
        panic_with_error!(env, Error::InvalidAmount);
    }
}

fn balance_of(env: &Env, id: &Address) -> i128 {
    let key = Key::Balance(id.clone());
    env.storage().persistent().get(&key).unwrap_or(0)
}

fn move_money(env: &Env, from: &Address, to: &Address, amount: i128) {
    debit(env, from, amount);
    credit(env, to, amount);
}

fn debit(env: &Env, from: &Address, amount: i128) {
    check_amount(env, amount);
    let balance = balance_of(env, from);
    if amount > balance {
        panic_with_error!(env, Error::NotEnoughMoney);
    }
    if amount > 0 {
        put(env, &Key::Balance(from.clone()), &(balance - amount));
    }
}

fn credit(env: &Env, to: &Address, amount: i128) {
    if amount > 0 {
        let balance = balance_of(env, to) + amount;
        put(env, &Key::Balance(to.clone()), &balance);
    }
}

fn read_allowance(env: &Env, key: &Key) -> Allowance {
    let current = env.ledger().sequence();
    env.storage()
        .temporary()
        .get::<_, Allowance>(key)
        .filter(|allowance| allowance.live_until_ledger >= current)
        .unwrap_or(Allowance {
            amount: 0,
            live_until_ledger: current,
        })
}

fn spend_allowance(env: &Env, from: &Address, spender: Address, amount: i128) {
    check_amount(env, amount);
    let key = Key::Allowance(from.clone(), spender);
    let mut allowance = read_allowance(env, &key);
    if amount > allowance.amount {
        panic_with_error!(env, Error::NotEnoughAllowance);
    }
    if amount > 0 {
        allowance.amount -= amount;
        env.storage().temporary().set(&key, &allowance);
    }
}

fn put<V: IntoVal<Env, Val>>(env: &Env, key: &Key, value: &V) {
    let ttl = env.storage().max_ttl();
    let storage = env.storage().persistent();
    storage.set(key, value);
    storage.extend_ttl(key, ttl / 2, ttl);
    env.storage().instance().extend_ttl(ttl / 2, ttl);
}
