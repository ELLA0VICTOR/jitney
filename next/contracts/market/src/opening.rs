use soroban_sdk::{crypto::bls12_381::Bls12381Fr, BytesN, Env, Vec};

use crate::{
    answers::Answer,
    events::{Cancelled, Picked, Unsealed},
    seal,
    state::{load, read, Key, Round, State},
    tickets::{Cover, Ticket, PERIODS},
    Error,
};

const MAX_PICKS: u32 = 5;

/// The creator's final pick. It hands over the round's key, which lets the contract unseal every ticket.
pub fn pick(env: &Env, answers: Vec<u32>, key: BytesN<32>) -> Result<(), Error> {
    let (round, mut state) = load(env);
    round.creator.require_auth();
    let now = env.ledger().timestamp();
    if state.decided() || now >= round.decide_by {
        return Err(Error::Decided);
    }
    if now < round.close(PERIODS - 1) {
        return Err(Error::NotYet);
    }
    check_picks(&round, &state, &answers)?;
    if !seal::key_matches(env, &key, &round.key) {
        return Err(Error::BadKey);
    }
    if round.grant > 0 {
        pay_grant(env, &round, answers.get_unchecked(0))?;
    }
    state.picked = answers.clone();
    state.revealed = Some(key.clone());
    state.save(env, &round);
    Picked { answers, key }.publish(env);
    Ok(())
}

/// One answer, or up to five if that is no more than half the opening answers.
fn check_picks(round: &Round, state: &State, answers: &Vec<u32>) -> Result<(), Error> {
    let count = answers.len();
    let several = count > 1;
    if count == 0
        || count > MAX_PICKS
        || (several && (count * 2 > round.openings || round.grant > 0))
    {
        return Err(Error::BadTerms);
    }
    for (index, answer) in answers.iter().enumerate() {
        if answer >= state.answers {
            return Err(Error::Nobody);
        }
        if answers.first_index_of(answer) != Some(index as u32) {
            return Err(Error::BadTerms);
        }
    }
    Ok(())
}

fn pay_grant(env: &Env, round: &Round, number: u32) -> Result<(), Error> {
    let answer: Answer = read(env, &Key::Answer(number)).ok_or(Error::Nobody)?;
    match answer.payee {
        Some(payee) if answer.agreed => {
            round.send(env, &payee, round.grant);
            Ok(())
        }
        _ => Err(Error::Unsigned),
    }
}

/// Anyone can unseal the next `count` tickets. Returns how many are still sealed.
pub fn open(env: &Env, count: u32) -> Result<u32, Error> {
    let (round, mut state) = load(env);
    let key = Bls12381Fr::from_bytes(state.revealed.clone().ok_or(Error::NotYet)?);
    let end = state.tickets.min(state.opened.saturating_add(count));
    while state.opened < end {
        let entry = Key::Ticket(state.opened);
        let mut ticket: Ticket = read(env, &entry).ok_or(Error::Nobody)?;
        if let Cover::Sealed(sealed) = &ticket.cover {
            ticket.pick = seal::open(env, sealed, &ticket.who, &key)
                // An answer has to exist before a ticket can back it.
                .filter(|answer| *answer < ticket.answers);
            round.put(env, &entry, &ticket);
        }
        if let Some(answer) = ticket.pick {
            count_vote(env, &round, &mut state, answer, ticket.period);
        }
        state.opened += 1;
    }
    state.save(env, &round);
    Unsealed {
        opened: state.opened,
        tickets: state.tickets,
    }
    .publish(env);
    Ok(state.tickets - state.opened)
}

fn count_vote(env: &Env, round: &Round, state: &mut State, answer: u32, period: u32) {
    let key = Key::Heat(answer);
    let heat = read::<u32>(env, &key).unwrap_or(0) + 1;
    round.put(env, &key, &heat);
    state.favourite = state.favourite.max(heat);
    if state.picked.contains(answer) {
        let won = state.won.get_unchecked(period) + 1;
        state.won.set(period, won);
    }
}

/// The creator never picked. Anyone can cancel, which frees every ticket's full price.
pub fn cancel(env: &Env) -> Result<(), Error> {
    let (round, mut state) = load(env);
    if state.decided() {
        return Err(Error::Decided);
    }
    if env.ledger().timestamp() < round.decide_by {
        return Err(Error::NotYet);
    }
    state.cancelled = true;
    state.save(env, &round);
    round.send(env, &round.creator, round.grant);
    Cancelled {}.publish(env);
    Ok(())
}
