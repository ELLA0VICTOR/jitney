#![no_std]

mod errors;
mod events;
pub mod select;
#[cfg(test)]
mod test;
mod types;

pub use errors::Error;
pub use types::{Pledge, Preview, Trip, TripStatus};

use events::{Claimed, Closed, Pledged, TripCreated, Withdrawn};
use select::{ceil_share, select, unlock, MAX_PLEDGES};
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, String, Vec};

const MAX_TRIP_SECONDS: u64 = 30 * 24 * 60 * 60;
// Protocol 28 shortened close times. Budget for a ledger every two seconds
// to conservatively overestimate the ledgers in a day.
const LEDGERS_PER_DAY: u32 = 43_200;

#[contracttype]
enum Key {
    NextTripId,
    Trip(u64),
    Pledges(u64),
    RiderIdx(u64, Address),
    Archived(u64, u32),
}

#[contract]
pub struct Jitney;

#[contractimpl]
impl Jitney {
    #[allow(clippy::too_many_arguments)]
    pub fn create_trip(
        env: Env,
        organizer: Address,
        operator: Address,
        token: Address,
        quote: i128,
        capacity: u32,
        lock_time: u64,
        deadline: u64,
        title: String,
    ) -> Result<u64, Error> {
        organizer.require_auth();
        if !(2..=8).contains(&capacity) {
            return Err(Error::InvalidCapacity);
        }
        if quote < i128::from(capacity) || operator == env.current_contract_address() {
            return Err(Error::InvalidQuote);
        }
        let now = env.ledger().timestamp();
        if lock_time < now || deadline < lock_time || deadline - now > MAX_TRIP_SECONDS {
            return Err(Error::InvalidTimes);
        }
        if title.len() > 48 {
            return Err(Error::TitleTooLong);
        }

        let instance = env.storage().instance();
        let id = instance.get(&Key::NextTripId).unwrap_or(1_u64);
        instance.set(&Key::NextTripId, &id.checked_add(1).ok_or(Error::Overflow)?);
        let trip = Trip {
            id,
            organizer,
            operator,
            token,
            quote,
            capacity,
            max_pledges: 2 * capacity,
            lock_time,
            deadline,
            title,
            status: TripStatus::Open,
            seated: 0,
            next_order: 0,
        };
        save(&env, &trip, &Vec::new(&env));
        TripCreated {
            trip_id: id,
            organizer: trip.organizer,
            operator: trip.operator,
            token: trip.token,
            quote,
            capacity,
            lock_time,
            deadline,
            title: trip.title,
        }
        .publish(&env);
        Ok(id)
    }

    pub fn join(env: Env, trip_id: u64, rider: Address, cap: i128) -> Result<(), Error> {
        rider.require_auth();
        let mut trip = Self::get_trip(env.clone(), trip_id)?;
        check_join_window(&env, &trip)?;
        if cap <= 0 || cap > trip.quote {
            return Err(Error::InvalidCap);
        }
        let key = Key::RiderIdx(trip_id, rider.clone());
        let mut pledges = load_pledges(&env, trip_id)?;
        if let Ok((_, pledge)) = rider_pledge(&env, trip_id, &rider, &pledges) {
            if pledge.active {
                return Err(Error::AlreadyPledged);
            }
        }
        if pledges.iter().filter(|pledge| pledge.active).count() >= trip.max_pledges as usize {
            return Err(Error::TripFull);
        }
        if pledges.len() == MAX_PLEDGES as u32 {
            let (index, withdrawn) = pledges
                .iter()
                .enumerate()
                .find(|(_, pledge)| !pledge.active)
                .ok_or(Error::TripFull)?;
            let archive = Key::Archived(trip_id, withdrawn.order);
            env.storage().persistent().set(&archive, &withdrawn);
            extend_key(&env, &archive);
            pledges.remove(index as u32);
        }
        let order = trip.next_order;
        trip.next_order = order.checked_add(1).ok_or(Error::Overflow)?;
        env.storage().persistent().set(&key, &order);
        extend_key(&env, &key);
        pledges.push_back(Pledge {
            rider: rider.clone(),
            cap,
            order,
            active: true,
            seated: false,
            charge: 0,
            refund: 0,
            claimed: false,
        });
        save(&env, &trip, &pledges);
        let contract = env.current_contract_address();
        token::TokenClient::new(&env, &trip.token).transfer(&rider, &contract, &cap);
        Pledged {
            trip_id,
            rider,
            cap,
            order,
        }
        .publish(&env);
        Ok(())
    }

    pub fn withdraw(env: Env, trip_id: u64, rider: Address) -> Result<(), Error> {
        rider.require_auth();
        let trip = Self::get_trip(env.clone(), trip_id)?;
        check_join_window(&env, &trip)?;
        let mut pledges = load_pledges(&env, trip_id)?;
        let (index, mut pledge) = rider_pledge(&env, trip_id, &rider, &pledges)?;
        let index = index.filter(|_| pledge.active).ok_or(Error::NoPledge)?;
        let cap = pledge.cap;
        let order = pledge.order;
        pledge.active = false;
        pledge.refund = cap;
        pledge.claimed = true;
        pledges.set(index, pledge);
        save(&env, &trip, &pledges);
        extend_key(&env, &Key::RiderIdx(trip_id, rider.clone()));
        token::TokenClient::new(&env, &trip.token).transfer(
            &env.current_contract_address(),
            &rider,
            &cap,
        );
        Withdrawn {
            trip_id,
            rider,
            cap,
            order,
        }
        .publish(&env);
        Ok(())
    }

    pub fn close(env: Env, trip_id: u64) -> Result<(), Error> {
        let mut trip = Self::get_trip(env.clone(), trip_id)?;
        if trip.status == TripStatus::Closed {
            return Err(Error::TripClosed);
        }
        if env.ledger().timestamp() < trip.deadline {
            return Err(Error::TooEarlyToClose);
        }
        let mut pledges = load_pledges(&env, trip_id)?;
        let (caps, active) = active_caps(&pledges);
        let selection = select(trip.quote, &caps[..active], trip.capacity);
        let mut charge_index = 0;
        for index in 0..pledges.len() {
            let mut pledge = pledges.get_unchecked(index);
            if pledge.active {
                pledge.charge = selection.charges[charge_index];
                pledge.seated = selection.seats[charge_index];
                pledge.refund = pledge.cap - pledge.charge;
                pledges.set(index, pledge);
                charge_index += 1;
            }
        }
        trip.status = TripStatus::Closed;
        trip.seated = selection.seated;
        save(&env, &trip, &pledges);
        if trip.seated > 0 {
            token::TokenClient::new(&env, &trip.token).transfer(
                &env.current_contract_address(),
                &trip.operator,
                &trip.quote,
            );
        }
        Closed {
            trip_id,
            seated: selection.seated,
            base_share: selection.base_share,
            remainder: selection.remainder,
        }
        .publish(&env);
        Ok(())
    }

    pub fn claim(env: Env, trip_id: u64, rider: Address) -> Result<(), Error> {
        let trip = Self::get_trip(env.clone(), trip_id)?;
        if trip.status == TripStatus::Open {
            return Err(Error::TripStillOpen);
        }
        let mut pledges = load_pledges(&env, trip_id)?;
        let (index, mut pledge) = rider_pledge(&env, trip_id, &rider, &pledges)?;
        if pledge.refund == 0 {
            return Err(Error::NothingToClaim);
        }
        if pledge.claimed {
            return Err(Error::AlreadyClaimed);
        }
        pledge.claimed = true;
        let refund = pledge.refund;
        pledges.set(index.ok_or(Error::NoPledge)?, pledge);
        save(&env, &trip, &pledges);
        extend_key(&env, &Key::RiderIdx(trip_id, rider.clone()));
        token::TokenClient::new(&env, &trip.token).transfer(
            &env.current_contract_address(),
            &rider,
            &refund,
        );
        Claimed {
            trip_id,
            rider,
            refund,
        }
        .publish(&env);
        Ok(())
    }

    pub fn get_trip(env: Env, trip_id: u64) -> Result<Trip, Error> {
        extend_instance(&env);
        env.storage()
            .persistent()
            .get(&Key::Trip(trip_id))
            .ok_or(Error::TripNotFound)
    }

    pub fn get_pledges(env: Env, trip_id: u64) -> Result<Vec<Pledge>, Error> {
        extend_instance(&env);
        load_pledges(&env, trip_id)
    }

    /// Read up to sixteen rows by join order, including older withdrawn rows.
    pub fn get_pledge_page(env: Env, trip_id: u64, start_order: u32) -> Result<Vec<Pledge>, Error> {
        let trip = Self::get_trip(env.clone(), trip_id)?;
        let pledges = load_pledges(&env, trip_id)?;
        let mut recent = pledges
            .iter()
            .skip_while(|p| p.order < start_order)
            .peekable();
        let mut page = Vec::new(&env);
        let end = start_order
            .saturating_add(MAX_PLEDGES as u32)
            .min(trip.next_order);
        for order in start_order..end {
            if recent.peek().is_some_and(|pledge| pledge.order == order) {
                page.push_back(recent.next().unwrap());
            } else if let Some(pledge) = env
                .storage()
                .persistent()
                .get(&Key::Archived(trip_id, order))
            {
                page.push_back(pledge);
            }
        }
        Ok(page)
    }

    pub fn preview(env: Env, trip_id: u64) -> Result<Preview, Error> {
        let trip = Self::get_trip(env.clone(), trip_id)?;
        let pledges = load_pledges(&env, trip_id)?;
        let (caps, active) = active_caps(&pledges);
        let full = active as u32 == trip.max_pledges;
        let caps = &caps[..active];
        let closed = trip.status == TripStatus::Closed;
        let seated = if closed {
            trip.seated
        } else {
            select(trip.quote, caps, trip.capacity).seated
        };
        let max_share = if seated == 0 {
            0
        } else {
            ceil_share(trip.quote, seated)
        };
        let (unlock_cap, unlock_seated) = if full || closed {
            (None, 0)
        } else {
            unlock(trip.quote, caps, trip.capacity, seated)
                .map_or((None, 0), |(cap, count)| (Some(cap), count))
        };
        Ok(Preview {
            active_pledges: active as u32,
            seated_if_closed_now: seated,
            max_share_if_closed_now: max_share,
            unlock_cap,
            unlock_seated,
            full,
        })
    }
}

fn active_caps(pledges: &Vec<Pledge>) -> ([i128; MAX_PLEDGES], usize) {
    let mut caps = [0; MAX_PLEDGES];
    let mut active = 0;
    for pledge in pledges.iter().filter(|pledge| pledge.active) {
        caps[active] = pledge.cap;
        active += 1;
    }
    (caps, active)
}

fn rider_pledge(
    env: &Env,
    trip_id: u64,
    rider: &Address,
    pledges: &Vec<Pledge>,
) -> Result<(Option<u32>, Pledge), Error> {
    let storage = env.storage().persistent();
    let order: u32 = storage
        .get(&Key::RiderIdx(trip_id, rider.clone()))
        .ok_or(Error::NoPledge)?;
    if let Some((index, pledge)) = pledges.iter().enumerate().find(|(_, p)| p.order == order) {
        return Ok((Some(index as u32), pledge));
    }
    let pledge = storage
        .get(&Key::Archived(trip_id, order))
        .ok_or(Error::NoPledge)?;
    Ok((None, pledge))
}

fn load_pledges(env: &Env, trip_id: u64) -> Result<Vec<Pledge>, Error> {
    env.storage()
        .persistent()
        .get(&Key::Pledges(trip_id))
        .ok_or(Error::TripNotFound)
}

fn check_join_window(env: &Env, trip: &Trip) -> Result<(), Error> {
    if trip.status == TripStatus::Closed {
        return Err(Error::TripClosed);
    }
    if env.ledger().timestamp() >= trip.lock_time {
        return Err(Error::JoinWindowOver);
    }
    Ok(())
}

fn save(env: &Env, trip: &Trip, pledges: &Vec<Pledge>) {
    let storage = env.storage().persistent();
    storage.set(&Key::Trip(trip.id), trip);
    storage.set(&Key::Pledges(trip.id), pledges);
    extend_key(env, &Key::Trip(trip.id));
    extend_key(env, &Key::Pledges(trip.id));
    extend_instance(env);
}

fn ttl(env: &Env) -> u32 {
    (30 * LEDGERS_PER_DAY).min(env.storage().max_ttl())
}

fn extend_key(env: &Env, key: &Key) {
    let target = ttl(env);
    env.storage().persistent().extend_ttl(key, target, target);
}

fn extend_instance(env: &Env) {
    let target = ttl(env);
    env.storage().instance().extend_ttl(target, target);
}
