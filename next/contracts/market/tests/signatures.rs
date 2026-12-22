//! Real ed25519 signatures over the exact call, and the network's own limits. Nothing is mocked
//! once the accounts have their money.
mod common;

use common::{generator, multiply, scalar, text, Setup, World, TICKET};
use ed25519_dalek::{Signer, SigningKey};
use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contracterror, contractimpl,
    crypto::Hash,
    symbol_short,
    testutils::Address as _,
    xdr::{
        self, HashIdPreimage, HashIdPreimageSorobanAuthorization, InvokeContractArgs, Limits,
        ScSymbol, ScVal, SorobanAddressCredentials, SorobanAuthorizationEntry,
        SorobanAuthorizedFunction, SorobanAuthorizedInvocation, SorobanCredentials, WriteXdr,
    },
    Address, BytesN, Env, IntoVal, TryFromVal, Val, Vec,
};

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Never {
    Happens = 1,
}

/// An account that checks one ed25519 key, the way an ordinary Stellar account does.
#[contract]
pub struct Account;

#[contractimpl]
impl Account {
    pub fn __constructor(env: Env, key: BytesN<32>) {
        env.storage().instance().set(&symbol_short!("key"), &key);
    }
}

#[contractimpl]
impl CustomAccountInterface for Account {
    type Signature = BytesN<64>;
    type Error = Never;

    fn __check_auth(
        env: Env,
        payload: Hash<32>,
        signature: BytesN<64>,
        _calls: Vec<Context>,
    ) -> Result<(), Never> {
        let key = env.storage().instance().get(&symbol_short!("key")).unwrap();
        env.crypto()
            .ed25519_verify(&key, &payload.to_bytes().into(), &signature);
        Ok(())
    }
}

struct Person {
    address: Address,
    key: SigningKey,
}

/// One call a person signs, with the token transfer inside it if there is one.
struct Call {
    contract: Address,
    name: &'static str,
    args: Vec<Val>,
    inside: Option<Box<Call>>,
}

fn sc(address: &Address) -> xdr::ScAddress {
    address.try_into().unwrap()
}

fn person(world: &World, seed: u8, money: i128) -> Person {
    let key = SigningKey::from_bytes(&[seed; 32]);
    let public = BytesN::from_array(&world.env, key.verifying_key().as_bytes());
    let address = world.env.register(Account, (public,));
    world.give(&address, money);
    Person { address, key }
}

fn invocation(env: &Env, call: &Call) -> SorobanAuthorizedInvocation {
    let args: std::vec::Vec<ScVal> = call
        .args
        .iter()
        .map(|value| ScVal::try_from_val(env, &value).unwrap())
        .collect();
    let inside: std::vec::Vec<_> = call
        .inside
        .iter()
        .map(|call| invocation(env, call))
        .collect();
    SorobanAuthorizedInvocation {
        function: SorobanAuthorizedFunction::ContractFn(InvokeContractArgs {
            contract_address: sc(&call.contract),
            function_name: ScSymbol(call.name.try_into().unwrap()),
            args: args.try_into().unwrap(),
        }),
        sub_invocations: inside.try_into().unwrap(),
    }
}

/// `who` claims to be the account, and `signer` holds the pen.
fn signed(
    world: &World,
    who: &Person,
    signer: &Person,
    call: &Call,
    nonce: i64,
) -> SorobanAuthorizationEntry {
    let env = &world.env;
    let root = invocation(env, call);
    let expires = env.ledger().sequence() + 100;
    let preimage = HashIdPreimage::SorobanAuthorization(HashIdPreimageSorobanAuthorization {
        network_id: xdr::Hash(env.ledger().network_id().to_array()),
        nonce,
        signature_expiration_ledger: expires,
        invocation: root.clone(),
    });
    let bytes = preimage.to_xdr(Limits::none()).unwrap();
    let payload = env
        .crypto()
        .sha256(&soroban_sdk::Bytes::from_slice(env, &bytes))
        .to_array();
    let signature = signer.key.sign(&payload).to_bytes();
    SorobanAuthorizationEntry {
        credentials: SorobanCredentials::Address(SorobanAddressCredentials {
            address: sc(&who.address),
            nonce,
            signature_expiration_ledger: expires,
            signature: ScVal::Bytes(signature.to_vec().try_into().unwrap()),
        }),
        root_invocation: root,
    }
}

/// The call fails without a signature, with somebody else's, and with one for other arguments.
/// It works once with the right one, inside the network's limits, and not twice.
fn only_with_the_right_signature(
    world: &World,
    who: &Person,
    call: &Call,
    other: &Call,
    run: impl Fn() -> bool,
) {
    let stranger = person_without_money(world);
    let env = &world.env;
    // Every signature carries a number that works once.
    let first = i64::from(call.name.as_bytes()[0]) * 10;
    env.set_auths(&[]);
    assert!(!run(), "{} without a signature", call.name);
    env.set_auths(&[signed(world, who, &stranger, call, first)]);
    assert!(!run(), "{} signed by someone else", call.name);
    env.set_auths(&[signed(world, who, who, other, first + 1)]);
    assert!(!run(), "{} signed for other arguments", call.name);
    let right = signed(world, who, who, call, first + 2);
    world.with_network_limits();
    env.set_auths(core::slice::from_ref(&right));
    assert!(run(), "{} with the right signature", call.name);
    env.set_auths(&[right]);
    assert!(!run(), "{} with a used signature", call.name);
}

fn person_without_money(world: &World) -> Person {
    let address = Address::generate(&world.env);
    Person {
        address,
        key: SigningKey::from_bytes(&[250; 32]),
    }
}

fn transfer(world: &World, from: &Person, to: &Address, amount: i128) -> Option<Box<Call>> {
    Some(Box::new(Call {
        contract: world.token.address.clone(),
        name: "transfer",
        args: (from.address.clone(), to.clone(), amount).into_val(&world.env),
        inside: None,
    }))
}

#[test]
fn opening_a_question_needs_the_creators_signature() {
    let world = World::round(8);
    let creator = person(&world, 1, 10_000);
    let env = &world.env;
    let mut terms = world.terms.clone();
    terms.key = multiply(env, &generator(env), 99);
    terms.nonce = scalar(env, 9);
    let mut bytes = soroban_sdk::xdr::ToXdr::to_xdr(creator.address.clone(), env);
    bytes.append(terms.nonce.as_ref());
    let salt = env.crypto().sha256(&bytes).to_bytes();
    let market = env.as_contract(&world.desk.address, || {
        env.deployer()
            .with_current_contract(salt)
            .deployed_address()
    });
    let call = |terms: &shared::Terms, prize: i128| Call {
        contract: world.desk.address.clone(),
        name: "open",
        args: (creator.address.clone(), terms.clone()).into_val(env),
        inside: transfer(&world, &creator, &market, prize),
    };
    let prize = i128::from(terms.prize);
    only_with_the_right_signature(
        &world,
        &creator,
        &call(&terms, prize),
        &call(&terms, prize - 1),
        || world.desk.try_open(&creator.address, &terms).is_ok(),
    );
    assert_eq!(world.money(&market), prize);
}

#[test]
fn adding_and_backing_need_the_buyers_signature() {
    let world = World::round(8);
    let who = person(&world, 2, 5_000);
    let env = &world.env;
    let market = world.market.address.clone();
    let (title, why) = (text(env, "A new answer"), text(env, "It fits."));
    let add = |amount| Call {
        contract: market.clone(),
        name: "add",
        args: (who.address.clone(), title.clone(), why.clone()).into_val(env),
        inside: transfer(&world, &who, &market, amount),
    };
    only_with_the_right_signature(&world, &who, &add(TICKET), &add(TICKET - 1), || {
        world.market.try_add(&who.address, &title, &why).is_ok()
    });

    let one = world.seals(&who.address, &[3]);
    let seals = world.seals(&who.address, &[1; 20]);
    let back = |seals: &Vec<market::Seal>| Call {
        contract: market.clone(),
        name: "back",
        args: (who.address.clone(), seals.clone()).into_val(env),
        inside: transfer(&world, &who, &market, TICKET * i128::from(seals.len())),
    };
    only_with_the_right_signature(&world, &who, &back(&seals), &back(&one), || {
        world.market.try_back(&who.address, &seals).is_ok()
    });
    assert_eq!(world.state().tickets, 21);
}

#[test]
fn raising_and_picking_need_the_creators_signature() {
    let world = World::round(8);
    let creator = person(&world, 3, 10_000);
    let env = &world.env;
    let mut terms = world.terms.clone();
    terms.nonce = scalar(env, 9);
    env.mock_all_auths();
    let market = world.desk.open(&creator.address, &terms);
    let client = market::MarketClient::new(env, &market);
    let raise = |more: i64| Call {
        contract: market.clone(),
        name: "raise",
        args: (more,).into_val(env),
        inside: transfer(&world, &creator, &market, more.into()),
    };
    only_with_the_right_signature(&world, &creator, &raise(500), &raise(400), || {
        client.try_raise(&500).is_ok()
    });

    world.at(310);
    let key = world.secret();
    let pick = |answer: u32| Call {
        contract: market.clone(),
        name: "pick",
        args: (world.picks(&[answer]), key.clone()).into_val(env),
        inside: None,
    };
    only_with_the_right_signature(&world, &creator, &pick(2), &pick(1), || {
        client.try_pick(&world.picks(&[2]), &key).is_ok()
    });
}

#[test]
fn agreeing_to_be_listed_needs_that_persons_signature() {
    let world = World::new(Setup {
        openings: 4,
        grant: 1_000,
        ..Setup::default()
    });
    let env = &world.env;
    let me = person(&world, 4, 0);
    let mut terms = world.terms.clone();
    terms.key = multiply(env, &generator(env), 99);
    terms.nonce = scalar(env, 9);
    let mut listed = terms.answers.get_unchecked(1);
    listed.payee = Some(me.address.clone());
    terms.answers.set(1, listed);
    env.mock_all_auths();
    world.give(&world.creator, 10_000);
    let market = world.desk.open(&world.creator, &terms);
    let client = market::MarketClient::new(env, &market);
    let agree = |number: u32| Call {
        contract: market.clone(),
        name: "agree",
        args: (number,).into_val(env),
        inside: None,
    };
    only_with_the_right_signature(&world, &me, &agree(1), &agree(2), || {
        client.try_agree(&1).is_ok()
    });
}

/// The biggest things the rules allow still fit in one transaction.
#[test]
fn the_biggest_round_fits_the_networks_limits() {
    let world = World::new(Setup {
        prize: 100_000,
        ..Setup::default()
    });
    let env = &world.env;
    world.give(&world.creator, 100_000);
    let long = |letter: &str, count: usize| text(env, &letter.repeat(count));
    let mut terms = world.terms.clone();
    terms.key = multiply(env, &generator(env), 99);
    terms.nonce = scalar(env, 9);
    terms.question = long("q", 300);
    terms.about = long("a", 1_800);
    terms.answers = Vec::new(env);
    for number in 0..50 {
        terms.answers.push_back(shared::Opening {
            title: text(env, &format!("{number:0>200}")),
            why: long("w", 900),
            payee: None,
        });
    }
    let spent = |label: &str| {
        let used = env.cost_estimate().resources();
        println!(
            "{label}: {} instructions, {} memory, {} writes, {} bytes",
            used.instructions, used.mem_bytes, used.write_entries, used.write_bytes
        );
    };
    world.with_network_limits();
    assert!(world.desk.try_open(&world.creator, &terms).is_ok());
    spent("open with 50 long answers");

    let who = world.person(100);
    for _ in 0..5 {
        let seals = world.seals(&who, &[1; 20]);
        world.with_network_limits();
        world.market.back(&who, &seals);
        spent("back with 20 seals");
    }
    world.at(310);
    world.with_network_limits();
    world.market.pick(&world.picks(&[1]), &world.secret());
    spent("pick");
    world.with_network_limits();
    assert_eq!(world.market.open(&50), 50);
    spent("open 50 tickets");
    world.with_network_limits();
    assert_eq!(world.market.open(&50), 0);
    // Each payment writes two events, and 30 payments already write more than one transaction may.
    let numbers: std::vec::Vec<u32> = (0..20).collect();
    world.with_network_limits();
    world.market.pay_many(&world.picks(&numbers));
    spent("pay 20 tickets");
}
