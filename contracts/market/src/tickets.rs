use soroban_sdk::{contracttype, Address, Env, Vec};

use crate::{
    events::{Backed, Raised},
    seal::{is_valid_point, Seal},
    state::{load, Key, Round, State},
    terms::MAX_MONEY,
    Error,
};

pub const PERIODS: u32 = 3;
const MAX_AT_ONCE: u32 = 20;

// How a ticket says which answer it backs.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Cover {
    // Public from the start. Whoever adds an answer openly backs it.
    Open,
    Sealed(Seal),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Ticket {
    pub who: Address,
    pub cover: Cover,
    // The answer it backs. Empty on a sealed ticket until it is opened.
    pub pick: Option<u32>,
    pub period: u32,
    // How many answers existed when it was bought. It can't back a later one.
    pub answers: u32,
    pub bought_at: u64,
    pub paid: bool,
}

/// Buys 1 to 20 sealed tickets. Everyone sees the purchase, and only the creator can read it.
pub fn back(env: &Env, who: Address, seals: Vec<Seal>) -> Result<u32, Error> {
    who.require_auth();
    let (round, mut state) = load(env);
    let first = state.tickets;
    if seals.is_empty() || seals.len() > MAX_AT_ONCE {
        return Err(Error::BadTerms);
    }
    let period = charge(env, &round, &state, &who, seals.len())?;
    for seal in seals.iter() {
        if !is_valid_point(env, &seal.point) {
            return Err(Error::BadSeal);
        }
        store(
            env,
            &round,
            &mut state,
            &who,
            period,
            Cover::Sealed(seal),
            None,
        );
    }
    state.save(env, &round);
    Backed {
        who,
        first_ticket: first,
        count: seals.len(),
    }
    .publish(env);
    Ok(first)
}

/// The ticket that comes with a new answer. Its pick is public from the start.
pub fn buy_open(
    env: &Env,
    round: &Round,
    state: &mut State,
    who: &Address,
    answer: u32,
) -> Result<u32, Error> {
    let period = charge(env, round, state, who, 1)?;
    store(env, round, state, who, period, Cover::Open, Some(answer));
    Ok(state.tickets - 1)
}

/// The creator adds to the prize, which makes room for more tickets. It can't be taken back out.
pub fn raise(env: &Env, more: i64) -> Result<(), Error> {
    let (mut round, state) = load(env);
    round.creator.require_auth();
    if more <= 0 || more > MAX_MONEY - round.prize {
        return Err(Error::BadTerms);
    }
    if state.decided() || env.ledger().timestamp() >= round.close(PERIODS - 1) {
        return Err(Error::Closed);
    }
    round.receive(env, &round.creator, more);
    round.prize += more;
    round.save(env);
    state.save(env, &round);
    Raised {
        more,
        prize: round.prize,
    }
    .publish(env);
    Ok(())
}

/// Checks the time and the room, takes the money, and says which period it is.
fn charge(
    env: &Env,
    round: &Round,
    state: &State,
    who: &Address,
    count: u32,
) -> Result<u32, Error> {
    let now = env.ledger().timestamp();
    let period = (0..PERIODS)
        .find(|period| now < round.close(*period))
        .ok_or(Error::Closed)?;
    if state.decided() {
        return Err(Error::Closed);
    }
    if !round.has_room(state.tickets, count) {
        return Err(Error::Full);
    }
    round.receive(env, who, round.ticket * count as i64);
    Ok(period)
}

fn store(
    env: &Env,
    round: &Round,
    state: &mut State,
    who: &Address,
    period: u32,
    cover: Cover,
    pick: Option<u32>,
) {
    let ticket = Ticket {
        who: who.clone(),
        cover,
        pick,
        period,
        answers: state.answers,
        bought_at: env.ledger().timestamp(),
        paid: false,
    };
    round.put(env, &Key::Ticket(state.tickets), &ticket);
    state.tickets += 1;
}
