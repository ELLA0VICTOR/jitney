mod common;

use common::{Setup, World};
use market::Error;

#[test]
fn a_full_round_pays_the_buyers_and_ends_on_zero() {
    let world = World::round(16);
    let mut people = std::vec![];
    for (index, answer) in [5, 2, 5, 9, 14, 5, 2, 0, 5, 7, 2, 5]
        .into_iter()
        .enumerate()
    {
        world.at(index as u64 / 4 * 100 + 1);
        people.push(world.backer(answer));
    }
    assert_eq!(world.market.ticket(&0).unwrap().pick, None);
    assert_eq!(world.market.heat(&5), 0);
    world.pick(&[5]);
    assert_eq!(world.market.try_pay(&0), Err(Ok(Error::NotYet)));
    assert_eq!(world.market.try_settle(), Err(Ok(Error::NotYet)));
    assert_eq!(world.market.open(&5), 7);
    assert_eq!(world.market.open(&50), 0);
    assert_eq!(world.market.heat(&5), 5);
    assert_eq!(world.market.pay(&0), world.money(&people[0]));
    assert_eq!(world.market.try_pay(&0), Err(Ok(Error::Used)));
    assert_eq!(
        world.market.try_pay_many(&world.picks(&[0])),
        Err(Ok(Error::Used))
    );
    world.pay_all();
    assert_eq!(world.market.try_settle(), Err(Ok(Error::Used)));
    let total = world.money_of(&people) + world.money(&world.creator);
    assert_eq!(total, world.supply.get());
    assert_eq!(world.money(&people[1]), 50);
    assert!(world.money(&people[0]) > world.money(&people[11]));
}

#[test]
fn a_strangers_answer_can_win() {
    let world = World::new(Setup {
        prize: 1_000,
        ..Setup::default()
    });
    world.at(50);
    let wrong = world.backer(3);
    world.at(120);
    let author = world.person(1);
    assert_eq!(world.add(&author, "Offline payments by SMS"), 8);
    assert_eq!(world.market.ticket(&1).unwrap().pick, Some(8));
    let backer = world.backer(8);
    world.finish(&[8]);
    assert_eq!(world.money(&author), world.money(&backer));
    assert!(world.money(&author) > 100);
    assert_eq!(world.money(&wrong), 50);
}

#[test]
fn no_pick_refunds_everyone_and_the_creator_loses_the_prize() {
    let world = World::round(8);
    world.at(1);
    let people: std::vec::Vec<_> = (0..6).map(|answer| world.backer(answer)).collect();
    world.at(399);
    assert_eq!(world.market.try_cancel(), Err(Ok(Error::NotYet)));
    world.at(400);
    assert_eq!(
        world.market.try_pick(&world.picks(&[1]), &world.secret()),
        Err(Ok(Error::Decided))
    );
    world.market.cancel();
    assert_eq!(world.pay_all(), common::PRIZE);
    assert!(people.iter().all(|who| world.money(who) == 100));
    assert_eq!(world.money(&world.creator), 0);
}

#[test]
fn the_prize_comes_back_when_nobody_took_part() {
    let world = World::round(8);
    world.at(400);
    world.market.cancel();
    assert_eq!(world.market.settle(), 0);
    assert_eq!(world.money(&world.creator), common::PRIZE);
}

/// The first test value in RULES.md, in cents.
#[test]
fn the_sample_round_matches_the_rules() {
    let world = World::new(Setup {
        openings: 6,
        prize: 25_500,
        ticket: 500,
        grant: 0,
    });
    world.at(1);
    let people: std::vec::Vec<_> = (0..28)
        .map(|index| world.backer(if index < 10 { 4 } else { index % 4 }))
        .collect();
    let destroyed = world.finish(&[4]);
    assert_eq!(world.money_of(&people[..10]) - 5_000, 9_500);
    assert_eq!(world.money_of(&people[10..]), 4_500);
    assert_eq!(world.money(&world.creator), 11_500);
    assert_eq!(destroyed, 9_000);
}

/// The second test value in RULES.md.
#[test]
fn the_bill_is_the_same_for_every_pick() {
    for pick in 0..8 {
        let world = World::new(Setup {
            prize: 6_000,
            ..Setup::default()
        });
        world.at(1);
        for (answer, votes) in [3, 4, 1, 5, 2, 9, 2, 0].into_iter().enumerate() {
            (0..votes).for_each(|_| {
                world.backer(answer as u32);
            });
        }
        world.finish(&[pick]);
        assert_eq!(6_000 - world.money(&world.creator), 3_280);
    }
}

#[test]
fn a_cheating_creator_loses_as_much_as_honest_backers_together() {
    let world = World::round(16);
    world.at(1);
    let shill = world.person(6);
    let own = world.add(&shill, "my own answer");
    world.market.back(&shill, &world.seals(&shill, &[own; 5]));
    let honest: std::vec::Vec<_> = [5, 2, 5, 9, 14, 5, 2, 0, 5]
        .into_iter()
        .map(|answer| world.backer(answer))
        .collect();
    world.finish(&[own]);
    let left = world.money(&shill) + world.money(&world.creator);
    assert_eq!(common::PRIZE + 600 - left, 450);
    assert_eq!(900 - world.money_of(&honest), 450);
}

#[test]
fn a_copied_ticket_loses() {
    let world = World::round(16);
    world.at(1);
    let (original, copier) = (world.person(1), world.person(1));
    let seal = world.one(world.seal(&original, 5));
    world.market.back(&original, &seal);
    world.market.back(&copier, &seal);
    world.finish(&[5]);
    assert_eq!(world.money(&original), 690);
    assert_eq!(world.money(&copier), 50);
    assert_eq!(world.market.ticket(&1).unwrap().pick, None);
}
