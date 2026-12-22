//! Every error, and every rule about time, text and room.
mod common;

use common::{multiply, text, Setup, World, DECIDE_BY, START};
use market::{Error, Seal};
use shared::Terms;
use soroban_sdk::{BytesN, Vec};

/// Tries to open a second question after changing one thing in good terms.
fn opens(change: impl Fn(&World, &mut Terms)) -> bool {
    let world = World::round(4);
    world.give(&world.creator, 100_000);
    let mut terms = world.terms.clone();
    terms.key = multiply(&world.env, &common::generator(&world.env), 99);
    terms.nonce = BytesN::from_array(&world.env, &[9; 32]);
    change(&world, &mut terms);
    world.desk.try_open(&world.creator, &terms).is_ok()
}

#[test]
fn good_terms_open() {
    assert!(opens(|_, _| {}));
}

#[test]
fn bad_money_is_refused() {
    assert!(!opens(|_, terms| terms.prize = 0));
    assert!(!opens(|_, terms| terms.prize = 999));
    assert!(opens(|_, terms| terms.prize = 1_000));
    assert!(!opens(|_, terms| terms.grant = -1));
    assert!(!opens(|_, terms| terms.ticket = -100));
    assert!(!opens(|_, terms| terms.ticket = 9));
}

#[test]
fn bad_answers_are_refused() {
    let count = |count: u32| {
        opens(|world, terms| {
            terms.prize = 10_000;
            let first = terms.answers.get(0).unwrap();
            terms.answers = Vec::new(&world.env);
            for number in 0..count {
                let mut answer = first.clone();
                answer.title = text(&world.env, &format!("answer {number}"));
                terms.answers.push_back(answer);
            }
        })
    };
    assert!(!count(1) && count(2) && count(50) && !count(51));
    assert!(!opens(|_, terms| {
        let first = terms.answers.get(0).unwrap();
        terms.answers.push_back(first);
    }));
    assert!(!opens(|world, terms| {
        let mut first = terms.answers.get(0).unwrap();
        first.payee = Some(world.creator.clone());
        terms.answers.set(0, first);
    }));
    // A grant round needs a person behind every answer.
    assert!(!opens(|_, terms| terms.grant = 500));
}

#[test]
fn bad_times_are_refused() {
    let times = |closes: [u64; 3], decide_by: u64| {
        opens(|world, terms| {
            terms.closes = Vec::from_array(&world.env, closes);
            terms.decide_by = decide_by;
        })
    };
    let shortest = [START + 15, START + 30, START + 45];
    assert!(times(shortest, START + 105));
    assert!(!times(shortest, START + 104));
    assert!(!times([START + 14, START + 30, START + 45], START + 200));
    assert!(!times([START + 15, START + 29, START + 45], START + 200));
    assert!(!times([START + 15, START + 30, START + 44], START + 200));
    assert!(!times([START + 100, START + 90, START + 300], START + 400));
    let sixty_days = 60 * 86_400;
    assert!(times(shortest, START + sixty_days));
    assert!(!times(shortest, START + sixty_days + 1));
    assert!(!times(shortest, u64::MAX));
    assert!(!opens(|world, terms| {
        terms.closes = Vec::from_array(&world.env, [START + 100, START + 200]);
    }));
}

#[test]
fn text_limits_hold() {
    let long = |world: &World, bytes: usize| text(&world.env, &"a".repeat(bytes));
    assert!(!opens(|world, terms| terms.question = text(&world.env, "")));
    assert!(opens(|world, terms| {
        terms.question = long(world, 300);
        terms.about = long(world, 1_800);
        terms.creator_name = long(world, 160);
        terms.kind = long(world, 20);
        terms.photo = long(world, 32);
        let mut answer = terms.answers.get(0).unwrap();
        answer.title = long(world, 200);
        answer.why = long(world, 900);
        terms.answers.set(0, answer);
    }));
    assert!(!opens(|world, terms| terms.question = long(world, 301)));
    assert!(!opens(|world, terms| terms.about = long(world, 1_801)));
    assert!(!opens(|world, terms| terms.creator_name = long(world, 161)));
    assert!(!opens(|world, terms| terms.kind = long(world, 21)));
    assert!(!opens(|world, terms| terms.photo = long(world, 33)));
    for (title, why) in [(201, 0), (10, 901), (0, 10)] {
        assert!(!opens(|world, terms| {
            let mut answer = terms.answers.get(0).unwrap();
            answer.title = long(world, title);
            answer.why = long(world, why);
            terms.answers.set(0, answer);
        }));
    }
}

#[test]
fn bad_round_keys_are_refused() {
    let key =
        |bytes: [u8; 96]| opens(|world, terms| terms.key = BytesN::from_array(&world.env, &bytes));
    let mut infinity = [0; 96];
    infinity[0] = 0x40;
    assert!(!key([9; 96]) && !key([0; 96]) && !key([0xff; 96]) && !key(infinity));
}

#[test]
fn a_creator_can_never_reuse_a_round_key() {
    let world = World::round(4);
    world.give(&world.creator, common::PRIZE);
    let mut terms = world.terms.clone();
    terms.nonce = BytesN::from_array(&world.env, &[9; 32]);
    assert_eq!(
        world.desk.try_open(&world.creator, &terms),
        Err(Ok(desk::Error::KeyUsed))
    );
}

#[test]
fn the_same_answer_is_listed_once() {
    let world = World::round(4);
    let who = world.person(9);
    world.add(&who, "Ada Obi");
    let add = |title: &str| {
        world
            .market
            .try_add(&who, &text(&world.env, title), &text(&world.env, ""))
    };
    for title in ["ada obi", " ADA-OBI ", "Ada  Obi.", "Opening ANSWER 3"] {
        assert_eq!(add(title), Err(Ok(Error::Listed)));
    }
    assert_eq!(add(" .. "), Err(Ok(Error::BadTerms)));
    assert_eq!(add(""), Err(Ok(Error::BadTerms)));
    assert_eq!(add("Ada Obi the singer"), Ok(Ok(5)));
}

#[test]
fn a_repeated_answer_costs_nothing() {
    let world = World::round(4);
    let who = world.person(1);
    let title = text(&world.env, "opening answer 1");
    assert!(world.market.try_add(&who, &title, &title).is_err());
    assert_eq!(world.money(&who), 100);
}

#[test]
fn steps_are_refused_at_the_wrong_time() {
    let world = World::round(4);
    let who = world.person(9);
    let (picks, key) = (world.picks(&[0]), world.secret());
    world.at(99);
    world.back(&who, 0);
    world.at(100);
    world.back(&who, 0);
    let periods = |number: u32| world.ticket(number).unwrap().period;
    assert_eq!((periods(0), periods(1)), (0, 1));
    world.at(199);
    world.add(&who, "just in time");
    world.at(200);
    let title = text(&world.env, "too late");
    assert_eq!(
        world.market.try_add(&who, &title, &title),
        Err(Ok(Error::Closed))
    );
    world.at(299);
    world.back(&who, 1);
    assert_eq!(periods(3), 2);
    assert_eq!(world.market.try_pick(&picks, &key), Err(Ok(Error::NotYet)));
    assert_eq!(world.market.try_open(&5), Err(Ok(Error::NotYet)));
    world.at(300);
    let seals = world.seals(&who, &[0]);
    assert_eq!(world.market.try_back(&who, &seals), Err(Ok(Error::Closed)));
    assert_eq!(world.market.try_raise(&100), Err(Ok(Error::Closed)));
    world.market.pick(&picks, &key);
    world.at(400);
    assert_eq!(world.market.try_cancel(), Err(Ok(Error::Decided)));
}

#[test]
fn a_pick_needs_the_real_key_and_real_answers() {
    let world = World::round(8);
    world.backer(0);
    world.at(300);
    let key = world.secret();
    let pick = |answers: &[u32]| world.market.try_pick(&world.picks(answers), &key);
    for wrong in [common::scalar(&world.env, 5), common::scalar(&world.env, 0)] {
        assert_eq!(
            world.market.try_pick(&world.picks(&[0]), &wrong),
            Err(Ok(Error::BadKey))
        );
    }
    assert_eq!(pick(&[]), Err(Ok(Error::BadTerms)));
    assert_eq!(pick(&[1, 1]), Err(Ok(Error::BadTerms)));
    assert_eq!(pick(&[0, 1, 2, 3, 4]), Err(Ok(Error::BadTerms)));
    assert_eq!(pick(&[8]), Err(Ok(Error::Nobody)));
    assert_eq!(pick(&[0, 1, 2, 3]), Ok(Ok(())));
    assert_eq!(pick(&[1]), Err(Ok(Error::Decided)));
}

#[test]
fn never_more_than_five_picks() {
    let world = World::round(20);
    world.at(300);
    let key = world.secret();
    assert_eq!(
        world
            .market
            .try_pick(&world.picks(&[0, 1, 2, 3, 4, 5]), &key),
        Err(Ok(Error::BadTerms))
    );
    world.market.pick(&world.picks(&[0, 1, 2, 3, 4]), &key);
}

#[test]
fn nothing_can_be_bought_after_a_cancel() {
    let world = World::round(4);
    world.at(DECIDE_BY - START);
    world.market.cancel();
    assert_eq!(world.market.try_cancel(), Err(Ok(Error::Decided)));
    assert_eq!(world.market.try_pay(&0), Err(Ok(Error::Nobody)));
}

#[test]
fn broken_seals_are_refused_at_the_door() {
    let world = World::round(4);
    let who = world.person(9);
    let mut off_curve = common::generator(&world.env).to_array();
    off_curve[95] ^= 1;
    let mut infinity = [0; 96];
    infinity[0] = 0x40;
    let bad_seal = |point: [u8; 96]| {
        world.market.try_back(
            &who,
            &world.one(Seal {
                point: BytesN::from_array(&world.env, &point),
                hidden: BytesN::from_array(&world.env, &[0; 32]),
            }),
        )
    };
    assert_eq!(bad_seal([0xff; 96]), Err(Ok(Error::BadSeal)));
    assert_eq!(bad_seal(infinity), Err(Ok(Error::BadSeal)));
    assert_eq!(bad_seal(off_curve), Err(Ok(Error::BadSeal)));
    assert_eq!(bad_seal([0; 96]), Err(Ok(Error::BadSeal)));
    assert!(bad_seal([1; 96]).is_err());
    assert_eq!(world.money(&who), 900);
}

/// On the curve but outside the group: (0, 2) solves y^2 = x^3 + 4.
#[test]
fn a_point_outside_the_group_is_refused() {
    let world = World::round(4);
    let who = world.person(1);
    let mut point = [0; 96];
    point[95] = 2;
    let seal = Seal {
        point: BytesN::from_array(&world.env, &point),
        hidden: BytesN::from_array(&world.env, &[0; 32]),
    };
    assert_eq!(
        world.market.try_back(&who, &world.one(seal)),
        Err(Ok(Error::BadSeal))
    );
}

#[test]
fn one_to_twenty_seals_at_once() {
    let world = World::round(4);
    let who = world.person(30);
    let back = |count: usize| {
        world
            .market
            .try_back(&who, &world.seals(&who, &std::vec![0; count]))
    };
    assert_eq!(back(0), Err(Ok(Error::BadTerms)));
    assert_eq!(back(21), Err(Ok(Error::BadTerms)));
    assert_eq!(back(20), Ok(Ok(0)));
    assert_eq!(back(1), Ok(Ok(20)));
    assert_eq!(world.money(&who), 900);
}

#[test]
fn tickets_stop_at_the_prize_until_the_creator_adds_more() {
    let world = World::new(Setup {
        openings: 16,
        prize: 1_000,
        ..Setup::default()
    });
    world.at(1);
    let bot = world.person(20);
    world.market.back(&bot, &world.seals(&bot, &[2; 9]));
    assert_eq!(
        world.market.try_back(&bot, &world.seals(&bot, &[2; 2])),
        Err(Ok(Error::Full))
    );
    world.back(&bot, 2);
    let who = world.person(1);
    let seals = world.seals(&who, &[5]);
    assert_eq!(world.market.try_back(&who, &seals), Err(Ok(Error::Full)));
    let title = text(&world.env, "idea");
    assert_eq!(
        world.market.try_add(&who, &title, &title),
        Err(Ok(Error::Full))
    );
    assert_eq!(world.market.try_raise(&0), Err(Ok(Error::BadTerms)));
    assert_eq!(world.market.try_raise(&-5), Err(Ok(Error::BadTerms)));
    world.give(&world.creator, 199);
    world.market.raise(&99);
    assert_eq!(world.market.try_back(&who, &seals), Err(Ok(Error::Full)));
    world.market.raise(&100);
    world.market.back(&who, &seals);
    world.finish(&[5]);
    assert_eq!(world.money(&bot), 1_500);
    assert!(world.money(&who) > 100);
}

#[test]
fn paying_skips_what_is_already_paid() {
    let world = World::round(4);
    let who = world.person(3);
    world.market.back(&who, &world.seals(&who, &[0, 1, 2]));
    world.pick(&[0]);
    world.open_all();
    assert_eq!(world.market.pay(&1), 50);
    let first = world.market.pay_many(&world.picks(&[0, 1, 1, 0]));
    assert_eq!(world.money(&who), 50 + i128::from(first));
    assert_eq!(
        world.market.try_pay_many(&world.picks(&[0, 1])),
        Err(Ok(Error::Used))
    );
    assert_eq!(
        world.market.try_pay_many(&world.picks(&[2, 3])),
        Err(Ok(Error::Nobody))
    );
    assert_eq!(world.market.try_pay(&3), Err(Ok(Error::Nobody)));
    world.market.pay(&2);
}

#[test]
fn a_token_that_cannot_burn_is_refused() {
    use soroban_sdk::{testutils::Address as _, Address};

    let world = World::round(4);
    let token = world.env.register(no_burn::NoBurn, ());
    let creator = Address::generate(&world.env);
    let code: BytesN<32> = world.desk_entry(desk::Key::Code);
    let desk = world
        .env
        .register(common::wasm("desk").as_slice(), (code, token));
    let desk = desk::DeskClient::new(&world.env, &desk);
    assert!(desk.try_open(&creator, &world.terms).is_err());
    let total: u32 = world.env.as_contract(&desk.address, || {
        world
            .env
            .storage()
            .instance()
            .get(&desk::Key::Total)
            .unwrap()
    });
    assert_eq!(total, 0);
}

mod no_burn {
    use soroban_sdk::{contract, contractimpl, Address, Env, MuxedAddress};

    #[contract]
    pub struct NoBurn;

    #[contractimpl]
    impl NoBurn {
        pub fn transfer(_env: Env, _from: Address, _to: MuxedAddress, _amount: i128) {}
    }
}

#[test]
fn money_stays_far_below_what_64_bits_can_hold() {
    let world = World::round(8);
    // No account holds this much, so a token that never says no stands in for ours.
    let token = world.env.register(yes_token::YesToken, ());
    let code: BytesN<32> = world.desk_entry(desk::Key::Code);
    let desk = world
        .env
        .register(common::wasm("desk").as_slice(), (code, token));
    let desk = desk::DeskClient::new(&world.env, &desk);
    let opens = |prize: i64, grant: i64, key: u32| {
        let mut terms = world.terms.clone();
        terms.key = multiply(&world.env, &common::generator(&world.env), key);
        terms.nonce = common::scalar(&world.env, key);
        (terms.prize, terms.grant) = (prize, grant);
        if grant > 0 {
            for number in 0..terms.answers.len() {
                let mut answer = terms.answers.get_unchecked(number);
                answer.payee = Some(world.creator.clone());
                terms.answers.set(number, answer);
            }
        }
        desk.try_open(&world.creator, &terms).is_ok()
    };
    assert!(opens(market::MAX_MONEY, market::MAX_MONEY, 5));
    assert!(!opens(market::MAX_MONEY + 1, 0, 6));
    assert!(!opens(market::MAX_MONEY, market::MAX_MONEY + 1, 7));
    let room = market::MAX_MONEY - world.terms.prize;
    assert_eq!(
        world.market.try_raise(&(room + 1)),
        Err(Ok(Error::BadTerms))
    );
}

mod yes_token {
    use soroban_sdk::{contract, contractimpl, Address, Env, MuxedAddress};

    #[contract]
    pub struct YesToken;

    #[contractimpl]
    impl YesToken {
        pub fn transfer(_env: Env, _from: Address, _to: MuxedAddress, _amount: i128) {}
        pub fn burn(_env: Env, _from: Address, _amount: i128) {}
    }
}
