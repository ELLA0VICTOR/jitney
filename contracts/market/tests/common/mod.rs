//! A round on the compiled contracts, opened through the factory.
#![allow(dead_code)]

use std::cell::Cell;

use demo_token::DemoTokenClient;
use desk::DeskClient;
use market::{Answer, Key, MarketClient, Round, Seal, State, Ticket};
use shared::{Opening, Terms};

use soroban_sdk::testutils::cost_estimate::{
    InvocationResourceLimits, NetworkInvocationResourceLimits,
};
use soroban_sdk::{
    crypto::bls12_381::{Bls12381Fr, Bls12381G1Affine},
    testutils::{Address as _, EnvTestConfig, Ledger},
    vec,
    xdr::ToXdr,
    Address, Bytes, BytesN, Env, String, TryFromVal, Val, Vec,
};

pub const TICKET: i128 = 100;
pub const PRIZE: i128 = 3_000;
pub const START: u64 = 1_000;
pub const CLOSES: [u64; 3] = [START + 100, START + 200, START + 300];
pub const DECIDE_BY: u64 = START + 400;
/// The private round key of every test round.
pub const SECRET: u32 = 0x5eed_1234;

const GENERATOR: &str = "17f1d3a73197d7942695638c4fa9ac0fc3688c4f9774b905a14e3a3f171bac586c55e83ff97a1aeffb3af00adb22c6bb08b3f481e3aaa0f1a09e30ed741d8ae4fcf5e095d5d00af600db18cb2c04b3edd03cc744a2888ae40caa232946c5e7e1";

pub struct Setup {
    pub openings: usize,
    pub prize: i128,
    pub grant: i128,
    pub ticket: i128,
    /// The whole round in days, or 0 for the usual 400 seconds.
    pub days: u64,
}

impl Default for Setup {
    fn default() -> Self {
        Self {
            openings: 8,
            prize: PRIZE,
            grant: 0,
            ticket: TICKET,
            days: 0,
        }
    }
}

pub struct World {
    pub env: Env,
    pub token: DemoTokenClient<'static>,
    pub desk: DeskClient<'static>,
    pub market: MarketClient<'static>,
    pub creator: Address,
    pub terms: Terms,
    pub payees: std::vec::Vec<Address>,
    /// All money handed out in this world.
    pub supply: Cell<i128>,
    nonce: Cell<u32>,
}

pub fn wasm(name: &str) -> std::vec::Vec<u8> {
    let folder = std::env::var("WASM_DIR").unwrap_or_else(|_| {
        format!(
            "{}/../../target/wasm32v1-none/release",
            // Read when the test runs, so that moving the folder does not leave an old path behind.
            std::env::var("CARGO_MANIFEST_DIR").expect("run the tests with cargo")
        )
    });
    std::fs::read(format!("{folder}/{name}.wasm")).expect("run `stellar contract build` first")
}

pub fn text(env: &Env, value: &str) -> String {
    String::from_str(env, value)
}

pub fn scalar(env: &Env, value: u32) -> BytesN<32> {
    let mut bytes = [0; 32];
    bytes[28..].copy_from_slice(&value.to_be_bytes());
    BytesN::from_array(env, &bytes)
}

pub fn unhex(value: &str) -> std::vec::Vec<u8> {
    (0..value.len())
        .step_by(2)
        .map(|at| u8::from_str_radix(&value[at..at + 2], 16).unwrap())
        .collect()
}

pub fn generator(env: &Env) -> BytesN<96> {
    BytesN::from_array(env, &unhex(GENERATOR).try_into().unwrap())
}

pub fn multiply(env: &Env, point: &BytesN<96>, value: u32) -> BytesN<96> {
    let point = Bls12381G1Affine::from_bytes(point.clone());
    let value = Bls12381Fr::from_bytes(scalar(env, value));
    env.crypto().bls12_381().g1_mul(&point, &value).to_bytes()
}

impl World {
    pub fn new(setup: Setup) -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        env.mock_all_auths();
        env.cost_estimate().budget().reset_unlimited();
        env.cost_estimate().disable_resource_limits();
        env.ledger().set_timestamp(START);
        env.ledger().set_max_entry_ttl(3_110_400);

        let token = env.register(wasm("demo_token").as_slice(), ());
        let code = env
            .deployer()
            .upload_contract_wasm(wasm("market").as_slice());
        let desk = env.register(wasm("desk").as_slice(), (code, token.clone()));
        let creator = Address::generate(&env);
        let mut payees = std::vec![];
        let mut answers = Vec::new(&env);
        for number in 0..setup.openings {
            let payee = (setup.grant > 0).then(|| Address::generate(&env));
            payees.extend(payee.clone());
            answers.push_back(Opening {
                title: text(&env, &format!("opening answer {number}")),
                why: text(&env, "because"),
                payee,
            });
        }
        let (closes, decide_by) = match setup.days * 86_400 {
            0 => (CLOSES, DECIDE_BY),
            all => ([1, 2, 3].map(|part| START + all * part / 4), START + all),
        };
        let terms = Terms {
            question: text(&env, "What should we build next?"),
            about: text(&env, "Anything goes."),
            creator_name: text(&env, "Test creator"),
            kind: text(&env, "Business"),
            photo: text(&env, "cart"),
            key: multiply(&env, &generator(&env), SECRET),
            nonce: BytesN::from_array(&env, &[7; 32]),
            answers,
            ticket: setup.ticket as i64,
            prize: setup.prize as i64,
            grant: setup.grant as i64,
            closes: Vec::from_array(&env, closes),
            decide_by,
        };
        let token = DemoTokenClient::new(&env, &token);
        let desk = DeskClient::new(&env, &desk);
        let supply = Cell::new(0);
        fund(&token, &supply, &creator, setup.prize + setup.grant);
        let market = desk.open(&creator, &terms);
        Self {
            market: MarketClient::new(&env, &market),
            token,
            desk,
            creator,
            terms,
            payees,
            supply,
            nonce: Cell::new(77),
            env,
        }
    }

    pub fn round(openings: usize) -> Self {
        Self::new(Setup {
            openings,
            ..Setup::default()
        })
    }

    /// Moves to `seconds` after the opening.
    pub fn at(&self, seconds: u64) {
        self.env.ledger().set_timestamp(START + seconds);
        self.fresh_budget();
    }

    pub fn fresh_budget(&self) {
        self.env.cost_estimate().budget().reset_unlimited();
    }

    /// A new account with money for `tickets` tickets.
    pub fn person(&self, tickets: i128) -> Address {
        let who = Address::generate(&self.env);
        self.give(&who, tickets * i128::from(self.terms.ticket));
        who
    }

    pub fn give(&self, who: &Address, amount: i128) {
        fund(&self.token, &self.supply, who, amount);
    }

    pub fn seal(&self, who: &Address, answer: u32) -> Seal {
        let secret = self.nonce.get() + 1;
        self.nonce.set(secret);
        let env = &self.env;
        let shared = multiply(env, &self.terms.key, secret);
        let mut bytes = Bytes::from(shared);
        bytes.append(&self.market.address.clone().to_xdr(env));
        bytes.append(&who.to_xdr(env));
        let mut hidden = env.crypto().sha256(&bytes).to_array();
        for (byte, plain) in hidden.iter_mut().zip(answer.to_be_bytes()) {
            *byte ^= plain;
        }
        Seal {
            point: multiply(env, &generator(env), secret),
            hidden: BytesN::from_array(env, &hidden),
        }
    }

    pub fn seals(&self, who: &Address, answers: &[u32]) -> Vec<Seal> {
        let mut seals = Vec::new(&self.env);
        for answer in answers {
            seals.push_back(self.seal(who, *answer));
        }
        seals
    }

    pub fn back(&self, who: &Address, answer: u32) -> u32 {
        self.market.back(who, &self.seals(who, &[answer]))
    }

    /// A new account that seals one ticket on an answer.
    pub fn backer(&self, answer: u32) -> Address {
        let who = self.person(1);
        self.back(&who, answer);
        who
    }

    pub fn add(&self, by: &Address, title: &str) -> u32 {
        self.market
            .add(by, &text(&self.env, title), &text(&self.env, "why not"))
    }

    pub fn secret(&self) -> BytesN<32> {
        scalar(&self.env, SECRET)
    }

    pub fn picks(&self, answers: &[u32]) -> Vec<u32> {
        Vec::from_slice(&self.env, answers)
    }

    pub fn pick(&self, answers: &[u32]) {
        self.at(310);
        self.market.pick(&self.picks(answers), &self.secret());
    }

    pub fn open_all(&self) {
        while self.market.open(&25) > 0 {
            self.fresh_budget();
        }
    }

    /// Pays every ticket and settles. The market must end on zero with every unit accounted for.
    pub fn pay_all(&self) -> i128 {
        let tickets = self.state().tickets;
        for start in (0..tickets).step_by(20) {
            let batch: std::vec::Vec<u32> = (start..tickets.min(start + 20)).collect();
            self.market.pay_many(&self.picks(&batch));
            self.fresh_budget();
        }
        let destroyed = i128::from(self.market.settle());
        self.supply.set(self.supply.get() - destroyed);
        assert_eq!(self.token.balance(&self.market.address), 0);
        assert_eq!(self.state().paid, tickets);
        destroyed
    }

    pub fn finish(&self, answers: &[u32]) -> i128 {
        self.pick(answers);
        self.open_all();
        self.pay_all()
    }

    pub fn money(&self, who: &Address) -> i128 {
        self.token.balance(who)
    }

    pub fn money_of(&self, people: &[Address]) -> i128 {
        people.iter().map(|who| self.money(who)).sum()
    }

    /// Holds every following call to the network's own limits, starting from an empty budget.
    pub fn with_network_limits(&self) {
        let cost = self.env.cost_estimate();
        let limits = InvocationResourceLimits::mainnet();
        cost.budget()
            .reset_limits(limits.instructions as u64, limits.mem_bytes as u64);
        cost.enforce_resource_limits(limits);
    }

    /// Reads the ledger the way the app does. The market has no view functions.
    fn stored<V: TryFromVal<Env, Val>>(&self, key: Key) -> Option<V> {
        let env = &self.env;
        env.as_contract(&self.market.address, || match key {
            Key::Round | Key::State => env.storage().instance().get(&key),
            _ => env.storage().persistent().get(&key),
        })
    }

    pub fn desk_entry<V: TryFromVal<Env, Val>>(&self, key: desk::Key) -> V {
        let env = &self.env;
        env.as_contract(&self.desk.address, || {
            env.storage().instance().get(&key).unwrap()
        })
    }

    pub fn state(&self) -> State {
        self.stored(Key::State).unwrap()
    }

    pub fn round_data(&self) -> Round {
        self.stored(Key::Round).unwrap()
    }

    pub fn answer(&self, number: u32) -> Option<Answer> {
        self.stored(Key::Answer(number))
    }

    pub fn ticket(&self, number: u32) -> Option<Ticket> {
        self.stored(Key::Ticket(number))
    }

    pub fn heat(&self, answer: u32) -> u32 {
        self.stored(Key::Heat(answer)).unwrap_or(0)
    }

    pub fn one(&self, seal: Seal) -> Vec<Seal> {
        vec![&self.env, seal]
    }
}

/// The faucet gives a fixed amount once, so tests draw exact sums from throwaway accounts.
fn fund(token: &DemoTokenClient, supply: &Cell<i128>, to: &Address, amount: i128) {
    const FAUCET: i128 = 10_000_000_000;
    let mut left = amount;
    while left > 0 {
        let part = left.min(FAUCET);
        let source = Address::generate(&token.env);
        token.faucet(&source);
        token.transfer(&source, to, &part);
        left -= part;
    }
    supply.set(supply.get() + amount);
}
