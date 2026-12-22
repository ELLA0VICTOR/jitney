use soroban_sdk::{Env, Vec};

use crate::{
    events::{Paid, Settled},
    money::Sums,
    state::{load, read, Key, Round, State},
    tickets::Ticket,
    Error,
};

/// Pays one ticket straight to its buyer. Anyone can press it.
pub fn pay(env: &Env, number: u32) -> Result<i128, Error> {
    let (round, mut state) = load(env);
    state.check_payable()?;
    let amount = pay_ticket(env, &round, &mut state, number)?.ok_or(Error::Used)?;
    state.save(env, &round);
    Ok(amount)
}

/// Pays several tickets and skips the ones somebody already paid.
pub fn pay_many(env: &Env, numbers: Vec<u32>) -> Result<i128, Error> {
    let (round, mut state) = load(env);
    state.check_payable()?;
    let mut total = 0;
    let before = state.paid;
    for number in numbers.iter() {
        total += pay_ticket(env, &round, &mut state, number)?.unwrap_or(0);
    }
    if state.paid == before {
        return Err(Error::Used);
    }
    state.save(env, &round);
    Ok(total)
}

/// Returns `None` if the ticket was paid before.
fn pay_ticket(
    env: &Env,
    round: &Round,
    state: &mut State,
    number: u32,
) -> Result<Option<i128>, Error> {
    let key = Key::Ticket(number);
    let mut ticket: Ticket = read(env, &key).ok_or(Error::Nobody)?;
    if ticket.paid {
        return Ok(None);
    }
    ticket.paid = true;
    round.put(env, &key, &ticket);
    state.paid += 1;
    let amount = amount_due(round, state, &ticket);
    round.send(env, &ticket.who, amount);
    Paid {
        who: ticket.who,
        ticket: number,
        amount,
    }
    .publish(env);
    Ok(Some(amount))
}

fn amount_due(round: &Round, state: &State, ticket: &Ticket) -> i128 {
    if state.cancelled {
        return round.ticket;
    }
    let sums = sums(round, state);
    match ticket.pick {
        Some(answer) if state.picked.contains(answer) => {
            round.ticket + sums.extra(ticket.period as usize)
        }
        _ => sums.half_back(),
    }
}

/// Destroys what nobody may receive and returns the rest of the prize. Once only.
pub fn settle(env: &Env) -> Result<i128, Error> {
    let (round, mut state) = load(env);
    state.check_payable()?;
    if state.settled {
        return Err(Error::Used);
    }
    state.settled = true;
    state.save(env, &round);
    let (returned, destroyed) = if state.tickets == 0 {
        (round.prize, 0)
    } else if state.cancelled {
        (0, round.prize)
    } else {
        let sums = sums(&round, &state);
        (sums.returned(), sums.destroyed())
    };
    round.send(env, &round.creator, returned);
    if destroyed > 0 {
        round
            .token(env)
            .burn(&env.current_contract_address(), &destroyed);
    }
    Settled {
        returned,
        destroyed,
    }
    .publish(env);
    Ok(destroyed)
}

fn sums(round: &Round, state: &State) -> Sums {
    let won = |period| state.won.get_unchecked(period) as i128;
    Sums {
        ticket: round.ticket,
        prize: round.prize,
        base: state.base as i128,
        picked: state.picked.len() as i128,
        tickets: state.tickets as i128,
        favourite: state.favourite as i128,
        won: [won(0), won(1), won(2)],
    }
}
