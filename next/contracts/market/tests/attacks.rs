//! Everything the proof tried, on the compiled contracts.
mod common;

use common::{Setup, World, PRIZE};
use market::Seal;
use soroban_sdk::{Address, BytesN};

fn backers(world: &World, answers: &[u32]) -> std::vec::Vec<Address> {
    answers.iter().map(|answer| world.backer(*answer)).collect()
}

fn big(openings: usize, prize: i128) -> World {
    World::new(Setup {
        openings,
        prize,
        ..Setup::default()
    })
}

#[test]
fn backing_every_answer_loses_a_tenth() {
    for picks in [&[5][..], &[5, 6], &[1, 2, 3, 4, 5]] {
        let world = big(16, 1_000_000);
        let who = world.person(16);
        let all: std::vec::Vec<u32> = (0..16).collect();
        world.market.back(&who, &world.seals(&who, &all));
        world.finish(picks);
        assert!(world.money(&who) <= 1_440);
    }
}

#[test]
fn backing_everything_loses_even_when_a_reworded_copy_is_picked_too() {
    let world = World::round(16);
    let author = world.person(2);
    world.add(&author, "Ada Obi");
    world.add(&author, "Ada Obi the singer");
    let who = world.person(18);
    let all: std::vec::Vec<u32> = (0..18).collect();
    world.market.back(&who, &world.seals(&who, &all));
    world.finish(&[16, 17]);
    assert!(world.money(&who) * 10 <= 1_800 * 9);
}

#[test]
fn junk_tickets_lose_and_the_round_still_finishes() {
    let world = World::round(16);
    world.at(1);
    let who = world.person(3);
    let junk = Seal {
        point: common::generator(&world.env),
        hidden: BytesN::from_array(&world.env, &[7; 32]),
    };
    world.market.back(&who, &world.one(junk));
    // Answer 16 does not exist yet. Betting on its place early must not win.
    world.market.back(&who, &world.seals(&who, &[16, u32::MAX]));
    world.at(150);
    let late = world.person(1);
    assert_eq!(world.add(&late, "late idea"), 16);
    let good = world.backer(16);
    world.finish(&[16]);
    assert_eq!(world.money(&who), 150);
    assert!(world.money(&good) > 100);
}

#[test]
fn junk_answers_cannot_bury_a_real_one_or_raise_the_limit() {
    let world = big(8, 100_000);
    world.at(1);
    let flooder = world.person(400);
    for number in 0..400 {
        world.add(&flooder, &format!("junk {number}"));
        world.fresh_budget();
    }
    let honest = world.person(1);
    let answer = world.add(&honest, "a real idea after the flood");
    world.finish(&[answer]);
    assert_eq!(world.money(&flooder), 20_000);
    assert_eq!(world.money(&honest), 370);
}

#[test]
fn stuffing_the_list_does_not_make_covering_it_pay() {
    let world = big(16, 1_000_000);
    let stuffer = world.person(48);
    for number in 0..48 {
        world.add(&stuffer, &format!("filler {number}"));
    }
    let who = world.person(16);
    let all: std::vec::Vec<u32> = (0..16).collect();
    world.market.back(&who, &world.seals(&who, &all));
    world.finish(&[5]);
    assert!(world.money(&who) <= 1_440);
}

#[test]
fn four_hundred_fake_accounts_lose_half() {
    let world = big(8, 50_000);
    world.at(1);
    let mut bots = std::vec![];
    for _ in 0..400 {
        bots.push(world.backer(2));
        world.fresh_budget();
    }
    let honest = world.backer(5);
    world.finish(&[5]);
    assert_eq!(world.money_of(&bots), 20_000);
    assert!(world.money(&honest) > 100);
}

#[test]
fn a_tiny_prize_is_not_a_cheap_way_to_cheat() {
    for prize in [1_000, 5_000] {
        let world = big(16, prize);
        let mine = world.backer(3);
        let mut honest = std::vec![];
        for number in 0..50 {
            let who = world.person(1);
            let seals = world.seals(&who, &[4 + number % 12]);
            if world.market.try_back(&who, &seals).is_ok() {
                honest.push(who);
            }
        }
        world.finish(&[3]);
        let lost = prize + 100 - world.money(&mine) - world.money(&world.creator);
        let hurt = honest.len() as i128 * 100 - world.money_of(&honest);
        assert!(hurt > 0 && lost >= hurt, "prize {prize}: {lost} < {hurt}");
    }
}

#[test]
fn a_lazy_cheat_pays_the_same_bill() {
    let world = World::round(16);
    let honest = backers(&world, &[5, 2, 5]);
    world.finish(&[3]);
    assert_eq!(PRIZE - world.money(&world.creator), 1_230);
    assert_eq!(300 - world.money_of(&honest), 150);
}

#[test]
fn no_pick_is_cheaper_than_another() {
    for (prize, votes) in [
        (3_000, [3, 4, 1, 5, 2, 9, 2, 0]),
        (6_000, [2, 2, 2, 2, 2, 2, 2, 2]),
    ] {
        let bills: std::vec::Vec<i128> = (0..8)
            .map(|pick| {
                let world = big(8, prize);
                for (answer, count) in votes.into_iter().enumerate() {
                    for _ in 0..count {
                        world.backer(answer as u32);
                    }
                }
                world.finish(&[pick]);
                prize - world.money(&world.creator)
            })
            .collect();
        assert!(bills.iter().all(|bill| *bill == bills[0]), "{bills:?}");
    }
}

#[test]
fn an_honest_crowd_is_not_behind() {
    for tickets in [10, 20, 30] {
        let world = World::round(30);
        let answers: std::vec::Vec<u32> = (0..tickets)
            .map(|index| if index % 4 == 0 { 7 } else { index % 6 })
            .collect();
        let people = backers(&world, &answers);
        world.finish(&[7]);
        assert!(world.money_of(&people) >= i128::from(tickets) * 100);
    }
}

/// A creator who secretly owns some tickets and answers, and picks whatever suits it.
#[test]
fn random_rounds_with_a_dishonest_creator() {
    let mut seed = 12_345_u64;
    let mut random = move |below: u64| {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        seed % below
    };
    for _ in 0..120 {
        let openings = 2 + random(20);
        let prize = 1_000 + (random(2) * random(4_000)) as i128;
        let world = big(openings as usize, prize);
        let (mut own, mut honest) = (std::vec![], std::vec![]);
        let mut target = random(openings) as u32;
        let bias = random(100);
        for period in 0..3 {
            world.at(period * 100 + 1);
            for _ in 0..random(8) {
                let state = world.market.overview().state;
                if i128::from(state.tickets + 1) * 100 > prize {
                    break;
                }
                let mine = random(2) == 0;
                let who = world.person(1);
                if period < 2 && random(4) == 0 {
                    let answer = world.add(&who, &format!("new {}", state.tickets));
                    if mine && random(2) == 0 {
                        target = answer;
                    }
                } else if mine && random(100) < bias {
                    world.back(&who, target);
                } else {
                    world.back(&who, random(u64::from(state.answers) + 1) as u32);
                }
                if mine { &mut own } else { &mut honest }.push(who);
            }
        }
        let mut picks = std::vec![target];
        let other = random(openings) as u32;
        if openings >= 4 && random(3) == 0 && other != target {
            picks.push(other);
        }
        world.finish(&picks);
        let honest_lost = honest.len() as i128 * 100 - world.money_of(&honest);
        let creator_lost =
            prize + own.len() as i128 * 100 - world.money_of(&own) - world.money(&world.creator);
        let total = world.money_of(&own) + world.money_of(&honest) + world.money(&world.creator);
        assert_eq!(total, world.supply.get(), "money must add up");
        assert!(
            creator_lost >= honest_lost,
            "{creator_lost} < {honest_lost}"
        );
        assert!(honest_lost * 2 <= honest.len() as i128 * 100);
    }
}
