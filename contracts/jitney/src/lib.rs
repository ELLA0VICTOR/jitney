#![no_std]

mod errors;
pub mod select;
mod types;

pub use errors::Error;
pub use types::{Pledge, Trip, TripStatus};

use select::{select, MAX_PLEDGES};
use soroban_sdk::{contract, contractimpl, contracttype, token, Address, Env, String, Vec};

const MAX_TRIP_SECONDS: u64 = 30 * 24 * 60 * 60;

#[contracttype]
enum Key {
    NextTripId,
    Trip(u64),
    Pledges(u64),
    RiderIdx(u64, Address),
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
        Ok(id)
    }

    pub fn join(env: Env, trip_id: u64, rider: Address, cap: i128) -> Result<(), Error> {
        rider.require_auth();
        let mut trip = Self::get_trip(env.clone(), trip_id)?;
        check_join_window(&env, &trip)?;
        if cap <= 0 || cap > trip.quote {
            return Err(Error::InvalidCap);
        }
        let storage = env.storage().persistent();
        let key = Key::RiderIdx(trip_id, rider.clone());
        if storage.has(&key) {
            return Err(Error::AlreadyPledged);
        }
        let mut pledges = load_pledges(&env, trip_id)?;
        if pledges.len() >= trip.max_pledges {
            return Err(Error::TripFull);
        }
        let order = trip.next_order;
        trip.next_order = order.checked_add(1).ok_or(Error::Overflow)?;
        storage.set(&key, &pledges.len());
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
        let mut caps = [0; MAX_PLEDGES];
        let mut active = 0;
        for pledge in pledges.iter().filter(|pledge| pledge.active) {
            caps[active] = pledge.cap;
            active += 1;
        }
        let selection = select(trip.quote, &caps[..active], trip.capacity);
        let mut charge_index = 0;
        for index in 0..pledges.len() {
            let mut pledge = pledges.get_unchecked(index);
            if pledge.active {
                pledge.charge = selection.charges[charge_index];
                pledge.seated = pledge.charge > 0;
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
        Ok(())
    }

    pub fn claim(env: Env, trip_id: u64, rider: Address) -> Result<(), Error> {
        let trip = Self::get_trip(env.clone(), trip_id)?;
        if trip.status == TripStatus::Open {
            return Err(Error::TripStillOpen);
        }
        let index: u32 = env
            .storage()
            .persistent()
            .get(&Key::RiderIdx(trip_id, rider.clone()))
            .ok_or(Error::NoPledge)?;
        let mut pledges = load_pledges(&env, trip_id)?;
        let mut pledge = pledges.get(index).ok_or(Error::NoPledge)?;
        if pledge.refund == 0 {
            return Err(Error::NothingToClaim);
        }
        if pledge.claimed {
            return Err(Error::AlreadyClaimed);
        }
        pledge.claimed = true;
        let refund = pledge.refund;
        pledges.set(index, pledge);
        save(&env, &trip, &pledges);
        token::TokenClient::new(&env, &trip.token).transfer(
            &env.current_contract_address(),
            &rider,
            &refund,
        );
        Ok(())
    }

    pub fn get_trip(env: Env, trip_id: u64) -> Result<Trip, Error> {
        env.storage()
            .persistent()
            .get(&Key::Trip(trip_id))
            .ok_or(Error::TripNotFound)
    }

    pub fn get_pledges(env: Env, trip_id: u64) -> Result<Vec<Pledge>, Error> {
        load_pledges(&env, trip_id)
    }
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
}
