//! How long the network keeps a round: until its decision date, and a week more.
mod common;

use common::{Setup, World};
use market::Key;
use shared::{SECONDS_PER_LEDGER, WEEK};
use soroban_sdk::testutils::{
    storage::{Instance, Persistent},
    Deployer, Ledger,
};

const DAY: u64 = 86_400;

fn long_round() -> World {
    World::new(Setup {
        days: 40,
        ..Setup::default()
    })
}

fn kept(world: &World, key: &Key) -> u32 {
    let env = &world.env;
    env.as_contract(&world.market.address, || {
        env.storage().persistent().get_ttl(key)
    })
}

fn market_kept(world: &World) -> u32 {
    let env = &world.env;
    env.as_contract(&world.market.address, || env.storage().instance().get_ttl())
}

#[test]
fn a_long_round_is_kept_for_a_week_after_the_decision_date() {
    let world = long_round();
    let whole = (40 * DAY / SECONDS_PER_LEDGER) as u32 + WEEK;
    world.backer(3);
    for key in [Key::Texts, Key::Answer(0), Key::Ticket(0)] {
        assert!(kept(&world, &key) >= whole);
    }
    assert!(market_kept(&world) >= whole);
}

#[test]
fn a_ticket_bought_later_costs_less_time() {
    let world = long_round();
    let days = 20 * DAY;
    world.at(days);
    let passed = (days / SECONDS_PER_LEDGER) as u32;
    world
        .env
        .ledger()
        .with_mut(|ledger| ledger.sequence_number += passed);
    world.backer(3);
    let left = (20 * DAY / SECONDS_PER_LEDGER) as u32 + WEEK;
    assert_eq!(kept(&world, &Key::Ticket(0)), left);
    // Everything ends together, so nothing the round needs goes missing first.
    assert!(kept(&world, &Key::Answer(0)) >= left);
    assert!(market_kept(&world) >= left);
}

#[test]
fn a_demo_round_is_kept_for_the_shortest_time_the_network_allows() {
    let world = World::round(8);
    world.backer(3);
    let shortest = WEEK..WEEK + 200;
    assert!(shortest.contains(&kept(&world, &Key::Ticket(0))));
    assert!(shortest.contains(&market_kept(&world)));
}

#[test]
fn using_a_market_never_pays_rent_for_the_shared_code() {
    let world = World::round(8);
    let before = world
        .env
        .deployer()
        .get_contract_code_ttl(&world.market.address);
    world.backer(3);
    let after = world
        .env
        .deployer()
        .get_contract_code_ttl(&world.market.address);
    assert_eq!(before, after);
}
