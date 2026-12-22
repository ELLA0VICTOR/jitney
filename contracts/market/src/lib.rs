#![no_std]
//! One question, its prize and its sealed tickets.
//!
//! While the question is open only the creator can read who backs what. The pick hands over the
//! round's key. Then this contract unseals every ticket itself, pays the buyers and ends on zero.
//! There is no admin, no upgrade and no way for the owner to take money out.
//!
//! There are no view functions. Everything is stored under the public `Key`s, and apps read it
//! from the ledger directly. That keeps the code small, and storing code costs rent by size.
//! Anyone can extend how long any entry is kept, with the network's own extend operation.

mod answers;
mod errors;
mod events;
pub mod money;
mod opening;
mod payouts;
mod seal;
mod state;
mod terms;
mod tickets;

use shared::Terms;
use soroban_sdk::{contract, contractimpl, Address, BytesN, Env, String, Vec};

pub use answers::Answer;
pub use errors::Error;
pub use seal::Seal;
pub use state::{Key, Round, State, Texts};
pub use terms::MAX_MONEY;
pub use tickets::{Cover, Ticket};

#[contract]
pub struct Market;

#[contractimpl]
impl Market {
    // Called by the factory, which has the creator's signature. Taking the prize needs it too.
    pub fn __constructor(
        env: Env,
        creator: Address,
        terms: Terms,
        token: Address,
    ) -> Result<(), Error> {
        terms::check(&env, &terms)?;
        let round = Round::new(&env, creator, token, &terms);
        round.receive(&env, &round.creator, round.prize + round.grant);
        // A token that can't be burned has to fail now, not when the round is settled.
        round.token(&env).burn(&env.current_contract_address(), &0);
        answers::list_openings(&env, &round, &terms)?;
        let texts = Texts {
            question: terms.question,
            about: terms.about,
            creator_name: terms.creator_name,
            kind: terms.kind,
            photo: terms.photo,
        };
        round.put(&env, &Key::Texts, &texts);
        round.save(&env);
        // In a grant round an opening person counts once they agree.
        let base = if round.grant > 0 { 0 } else { round.openings };
        State::new(&env, round.openings, base).save(&env, &round);
        events::Opened {
            creator: round.creator,
            prize: round.prize,
            grant: round.grant,
            ticket: round.ticket,
            answers: round.openings,
        }
        .publish(&env);
        Ok(())
    }

    pub fn agree(env: Env, answer: u32) -> Result<(), Error> {
        answers::agree(&env, answer)
    }

    pub fn add(env: Env, by: Address, title: String, why: String) -> Result<u32, Error> {
        answers::add(&env, by, title, why)
    }

    pub fn back(env: Env, who: Address, seals: Vec<Seal>) -> Result<u32, Error> {
        tickets::back(&env, who, seals)
    }

    pub fn raise(env: Env, more: i64) -> Result<(), Error> {
        tickets::raise(&env, more)
    }

    pub fn pick(env: Env, answers: Vec<u32>, key: BytesN<32>) -> Result<(), Error> {
        opening::pick(&env, answers, key)
    }

    pub fn open(env: Env, count: u32) -> Result<u32, Error> {
        opening::open(&env, count)
    }

    pub fn cancel(env: Env) -> Result<(), Error> {
        opening::cancel(&env)
    }

    pub fn pay(env: Env, ticket: u32) -> Result<i64, Error> {
        payouts::pay(&env, ticket)
    }

    pub fn pay_many(env: Env, tickets: Vec<u32>) -> Result<i64, Error> {
        payouts::pay_many(&env, tickets)
    }

    pub fn settle(env: Env) -> Result<i64, Error> {
        payouts::settle(&env)
    }
}
