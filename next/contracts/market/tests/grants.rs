//! Grant rounds: every answer is a person, and picking one pays them.
mod common;

use common::{text, Setup, World, PRIZE};
use market::Error;

const GRANT: i128 = 10_000;

fn grant_round() -> World {
    World::new(Setup {
        openings: 4,
        grant: GRANT,
        ..Setup::default()
    })
}

#[test]
fn picking_a_person_pays_them_in_the_same_step() {
    let world = grant_round();
    world.at(1);
    for person in 0..3 {
        world.market.agree(&person);
    }
    let me = world.person(1);
    let number = world.add(&me, "me");
    assert_eq!(
        world.market.answer(&number).unwrap().payee,
        Some(me.clone())
    );
    let backer = world.backer(number);
    world.at(310);
    let key = world.secret();
    let pick = |answers: &[u32]| world.market.try_pick(&world.picks(answers), &key);
    assert_eq!(pick(&[3]), Err(Ok(Error::Unsigned)));
    assert_eq!(pick(&[0, 1]), Err(Ok(Error::BadTerms)));
    assert_eq!(pick(&[number]), Ok(Ok(())));
    assert_eq!(world.money(&me), GRANT);
    world.open_all();
    world.pay_all();
    assert!(world.money(&backer) > 100);
    assert_eq!(world.money_of(&world.payees), 0);
}

#[test]
fn agreeing_works_once_and_only_in_the_first_period() {
    let world = grant_round();
    world.at(99);
    world.market.agree(&0);
    assert_eq!(world.market.try_agree(&0), Err(Ok(Error::Used)));
    assert_eq!(world.market.try_agree(&9), Err(Ok(Error::Nobody)));
    world.at(100);
    assert_eq!(world.market.try_agree(&1), Err(Ok(Error::Closed)));
    let me = world.person(1);
    let number = world.add(&me, "me");
    assert_eq!(world.market.try_agree(&number), Err(Ok(Error::Used)));
    assert_eq!(World::round(4).market.try_agree(&0), Err(Ok(Error::Nobody)));
}

/// Only people who agreed count, and someone who adds themselves never does.
#[test]
fn the_limit_counts_opening_people_who_agreed() {
    let world = grant_round();
    assert_eq!(world.market.overview().state.base, 0);
    world.market.agree(&0);
    world.market.agree(&1);
    let me = world.person(1);
    world.add(&me, "me");
    assert_eq!(world.market.overview().state.base, 2);
    let backer = world.backer(0);
    world.finish(&[0]);
    // Two opening answers: 100 * 2 * 9 / 10 - 50 - 100 = 30.
    assert_eq!(world.money(&backer), 130);
}

#[test]
fn the_grant_returns_when_the_round_is_cancelled() {
    let world = grant_round();
    let backer = world.backer(0);
    world.at(400);
    world.market.cancel();
    assert_eq!(world.money(&world.creator), GRANT);
    assert_eq!(world.pay_all(), PRIZE);
    assert_eq!(world.money(&backer), 100);
    assert_eq!(world.money(&world.creator), GRANT);
}

#[test]
fn ordinary_answers_have_no_payee() {
    let world = World::round(4);
    let me = world.person(1);
    let number = world.add(&me, "an idea");
    assert_eq!(world.market.answer(&number).unwrap().payee, None);
    assert_eq!(world.market.answer(&number).unwrap().by, me);
    assert_eq!(
        world.market.answer(&0).unwrap().title,
        text(&world.env, "opening answer 0")
    );
}
