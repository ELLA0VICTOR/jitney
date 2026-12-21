use super::super::*;
use soroban_sdk::{
    contract, contractimpl, symbol_short,
    testutils::{
        storage::{Instance as _, Persistent as _},
        Address as _, EnvTestConfig, Ledger as _, MockAuth, MockAuthInvoke,
    },
    IntoVal, InvokeError, MuxedAddress, Symbol, Val,
};

const LOCK: u64 = 200;
const DEADLINE: u64 = 210;

struct Fixture {
    env: Env,
    escrow: Address,
    asset: Address,
    organizer: Address,
    operator: Address,
    riders: [Address; 7],
}

impl Fixture {
    fn new() -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        env.mock_all_auths();
        env.ledger().set_timestamp(100);
        let escrow = env.register(Jitney, ());
        let asset = env
            .register_stellar_asset_contract_v2(Address::generate(&env))
            .address();
        let riders = core::array::from_fn(|_| Address::generate(&env));
        let admin = token::StellarAssetClient::new(&env, &asset);
        for rider in &riders {
            admin.mint(rider, &100);
        }
        Self {
            organizer: Address::generate(&env),
            operator: Address::generate(&env),
            env,
            escrow,
            asset,
            riders,
        }
    }

    fn client(&self) -> JitneyClient<'_> {
        JitneyClient::new(&self.env, &self.escrow)
    }

    fn token(&self) -> token::TokenClient<'_> {
        token::TokenClient::new(&self.env, &self.asset)
    }

    fn create(&self, quote: i128, capacity: u32) -> u64 {
        self.client().create_trip(
            &self.organizer,
            &self.operator,
            &self.asset,
            &quote,
            &capacity,
            &LOCK,
            &DEADLINE,
            &String::from_str(&self.env, "Test shuttle"),
        )
    }

    fn settle(&self, capacity: u32, quote: i128, caps: &[i128], charges: &[i128]) -> u64 {
        let c = self.client();
        let id = self.create(quote, capacity);
        for (i, cap) in caps.iter().enumerate() {
            c.join(&id, &self.riders[i], cap);
        }
        let seated = charges.iter().filter(|&&charge| charge != 0).count() as u32;
        assert_eq!(c.preview(&id).seated_if_closed_now, seated);
        assert_eq!(
            self.token().balance(&self.escrow),
            caps.iter().sum::<i128>()
        );
        self.env.ledger().set_timestamp(DEADLINE);
        self.env.set_auths(&[]);
        c.close(&id);
        assert_eq!(c.get_trip(&id).seated, seated);
        assert_eq!(c.preview(&id).unlock_cap, None);
        for (i, pledge) in c.get_pledges(&id).iter().enumerate() {
            let charge = charges[i];
            assert_eq!(pledge.seated, charge > 0);
            assert_eq!(pledge.charge, charge);
            assert_eq!(pledge.refund, caps[i] - charge);
            if pledge.refund > 0 {
                c.claim(&id, &self.riders[i]);
            }
            assert_eq!(self.token().balance(&self.riders[i]), 100 - charge);
        }
        assert_eq!(
            self.token().balance(&self.operator),
            charges.iter().sum::<i128>()
        );
        assert_eq!(self.token().balance(&self.escrow), 0);
        id
    }
}

#[test]
fn fifth_rider_and_duplicate_claim() {
    let f = Fixture::new();
    let id = f.settle(5, 60, &[20, 20, 20, 12, 12], &[12; 5]);
    let c = f.client();
    assert_eq!(c.try_close(&id), Err(Ok(Error::TripClosed)));
    assert_eq!(
        c.try_claim(&id, &f.riders[0]),
        Err(Ok(Error::AlreadyClaimed))
    );
    assert_eq!(
        c.try_claim(&id, &f.riders[4]),
        Err(Ok(Error::NothingToClaim))
    );
    assert_eq!(f.token().balance(&f.riders[0]), 88);
    assert_eq!(f.token().balance(&f.operator), 60);
    assert_eq!(f.token().balance(&f.escrow), 0);
}

#[test]
fn fifth_cap_eleven() {
    Fixture::new().settle(5, 60, &[20, 20, 20, 12, 11], &[20, 20, 20, 0, 0]);
}

#[test]
fn unfunded_trip() {
    Fixture::new().settle(5, 60, &[20, 20, 12], &[0; 3]);
}

#[test]
fn waitlist() {
    Fixture::new().settle(3, 30, &[4, 4, 4, 10, 10, 10], &[0, 0, 0, 10, 10, 10]);
}

#[test]
fn remainder_and_join_order() {
    Fixture::new().settle(3, 31, &[10, 11, 11, 11], &[0, 11, 10, 10]);
}

#[test]
fn preview_the_fifth_rider() {
    let f = Fixture::new();
    let c = f.client();
    let id = f.create(60, 5);
    for (i, cap) in [20, 20, 20, 12].iter().enumerate() {
        c.join(&id, &f.riders[i], cap);
    }
    assert_eq!(
        c.preview(&id),
        Preview {
            active_pledges: 4,
            seated_if_closed_now: 3,
            max_share_if_closed_now: 20,
            unlock_cap: Some(12),
            unlock_seated: 5,
            full: false,
        }
    );
    c.join(&id, &f.riders[4], &12);
    let preview = c.preview(&id);
    assert_eq!(
        (
            preview.seated_if_closed_now,
            preview.max_share_if_closed_now
        ),
        (5, 12)
    );
    assert_eq!(preview.unlock_cap, None);
}

#[test]
fn withdraw_then_rejoin_and_page_old_rows() {
    let f = Fixture::new();
    let c = f.client();
    let id = f.create(10, 2);
    for _ in 0..17 {
        c.join(&id, &f.riders[0], &5);
        c.withdraw(&id, &f.riders[0]);
    }
    assert_eq!(f.token().balance(&f.riders[0]), 100);
    let page = c.get_pledge_page(&id, &0);
    assert_eq!(page.len(), 16);
    for (index, pledge) in page.iter().enumerate() {
        assert_eq!(pledge.order, index as u32);
        assert!(!pledge.active);
        assert!(pledge.claimed);
        assert_eq!(pledge.refund, 5);
    }
    c.join(&id, &f.riders[0], &6);
    assert_eq!(c.get_pledge_page(&id, &16).len(), 2);
    assert_eq!(c.get_pledges(&id).last_unchecked().order, 17);
    assert_eq!(c.preview(&id).active_pledges, 1);
    f.env.ledger().set_timestamp(DEADLINE);
    c.close(&id);
    c.claim(&id, &f.riders[0]);
    assert_eq!(f.token().balance(&f.riders[0]), 100);
}

#[test]
fn exact_deadline_and_join_window_boundaries() {
    let f = Fixture::new();
    let c = f.client();
    let id = f.create(10, 2);
    c.join(&id, &f.riders[0], &5);
    assert_eq!(
        c.try_claim(&id, &f.riders[0]),
        Err(Ok(Error::TripStillOpen))
    );
    f.env.ledger().set_timestamp(LOCK);
    assert_eq!(
        c.try_join(&id, &f.riders[1], &5),
        Err(Ok(Error::JoinWindowOver))
    );
    assert_eq!(
        c.try_withdraw(&id, &f.riders[0]),
        Err(Ok(Error::JoinWindowOver))
    );
    f.env.ledger().set_timestamp(DEADLINE - 1);
    assert_eq!(c.try_close(&id), Err(Ok(Error::TooEarlyToClose)));
    f.env.ledger().set_timestamp(DEADLINE);
    c.close(&id);
    assert_eq!(c.try_claim(&id, &f.riders[1]), Err(Ok(Error::NoPledge)));
}

#[test]
fn rejects_invalid_inputs_and_full_waitlist() {
    let f = Fixture::new();
    let c = f.client();
    assert_eq!(c.try_get_trip(&99), Err(Ok(Error::TripNotFound)));
    let create = |quote, seats, lock, deadline, title, operator| {
        c.try_create_trip(
            &f.organizer,
            operator,
            &f.asset,
            &quote,
            &seats,
            &lock,
            &deadline,
            &title,
        )
    };
    let title = String::from_str(&f.env, "Trip");
    assert_eq!(
        create(10, 1, LOCK, DEADLINE, title.clone(), &f.operator),
        Err(Ok(Error::InvalidCapacity))
    );
    assert_eq!(
        create(1, 2, LOCK, DEADLINE, title.clone(), &f.operator),
        Err(Ok(Error::InvalidQuote))
    );
    assert_eq!(
        create(10, 2, LOCK, DEADLINE, title.clone(), &f.escrow),
        Err(Ok(Error::InvalidQuote))
    );
    for (lock, deadline) in [
        (99, DEADLINE),
        (LOCK, LOCK - 1),
        (LOCK, 101 + MAX_TRIP_SECONDS),
    ] {
        assert_eq!(
            create(10, 2, lock, deadline, title.clone(), &f.operator),
            Err(Ok(Error::InvalidTimes))
        );
    }
    let long_title = String::from_str(&f.env, "1234567890123456789012345678901234567890123456789é");
    assert_eq!(
        create(10, 2, LOCK, DEADLINE, long_title, &f.operator),
        Err(Ok(Error::TitleTooLong))
    );
    let id = f.create(10, 2);
    assert_eq!(
        c.try_join(&id, &f.riders[0], &0),
        Err(Ok(Error::InvalidCap))
    );
    assert_eq!(
        c.try_join(&id, &f.riders[0], &11),
        Err(Ok(Error::InvalidCap))
    );
    c.join(&id, &f.riders[0], &3);
    assert_eq!(
        c.try_join(&id, &f.riders[0], &3),
        Err(Ok(Error::AlreadyPledged))
    );
    for rider in &f.riders[1..4] {
        c.join(&id, rider, &3);
    }
    assert!(c.preview(&id).full);
    assert_eq!(c.preview(&id).unlock_cap, None);
    assert_eq!(c.try_join(&id, &f.riders[4], &3), Err(Ok(Error::TripFull)));
    f.env.as_contract(&f.escrow, || {
        f.env.storage().instance().set(&Key::NextTripId, &u64::MAX);
    });
    assert_eq!(
        create(10, 2, LOCK, DEADLINE, title, &f.operator),
        Err(Ok(Error::Overflow))
    );
}

#[test]
fn rider_must_authorize_join_and_withdraw() {
    let f = Fixture::new();
    let c = f.client();
    let id = f.create(10, 2);
    c.join(&id, &f.riders[0], &5);
    f.env.set_auths(&[]);
    let args = (id, &f.riders[1], 5_i128).into_val(&f.env);
    let wrong_join_auth = [MockAuth {
        address: &f.riders[2],
        invoke: &MockAuthInvoke {
            contract: &f.escrow,
            fn_name: "join",
            args,
            sub_invokes: &[],
        },
    }];
    assert!(c
        .mock_auths(&wrong_join_auth)
        .try_join(&id, &f.riders[1], &5)
        .is_err());
    let args = (id, &f.riders[0]).into_val(&f.env);
    let wrong_withdraw_auth = [MockAuth {
        address: &f.riders[1],
        invoke: &MockAuthInvoke {
            contract: &f.escrow,
            fn_name: "withdraw",
            args,
            sub_invokes: &[],
        },
    }];
    assert!(c
        .mock_auths(&wrong_withdraw_auth)
        .try_withdraw(&id, &f.riders[0])
        .is_err());
    assert_eq!(c.get_pledges(&id).len(), 1);
    assert_eq!(f.token().balance(&f.escrow), 5);
    assert!(c.get_pledges(&id).first_unchecked().active);
}

#[test]
fn direct_deposit_has_no_pledge_and_no_privileged_recovery_api() {
    let f = Fixture::new();
    let id = f.create(10, 2);
    f.token().transfer(&f.riders[0], &f.escrow, &6);
    assert_eq!(f.client().get_pledges(&id).len(), 0);
    f.env.ledger().set_timestamp(DEADLINE);
    f.client().close(&id);
    assert_eq!(
        f.client().try_claim(&id, &f.riders[0]),
        Err(Ok(Error::NoPledge))
    );
    assert_eq!(f.token().balance(&f.escrow), 6);
    for name in ["set_admin", "upgrade", "sweep", "update_trip"] {
        assert!(f
            .env
            .try_invoke_contract::<Val, InvokeError>(
                &f.escrow,
                &Symbol::new(&f.env, name),
                Vec::new(&f.env),
            )
            .is_err());
    }
}

#[test]
fn instance_and_touched_entries_keep_ttl() {
    let f = Fixture::new();
    let id = f.create(10, 2);
    f.client().join(&id, &f.riders[0], &5);
    f.env.as_contract(&f.escrow, || {
        let target = ttl(&f.env);
        let storage = f.env.storage();
        assert!(storage.instance().get_ttl() >= target);
        for key in [
            Key::Trip(id),
            Key::Pledges(id),
            Key::RiderIdx(id, f.riders[0].clone()),
        ] {
            assert!(storage.persistent().get_ttl(&key) >= target);
        }
    });
}

#[contract]
struct RejectingToken;

#[contractimpl]
impl RejectingToken {
    pub fn __constructor(env: Env, escrow: Address) {
        env.storage()
            .instance()
            .set(&symbol_short!("escrow"), &escrow);
    }

    pub fn transfer(env: Env, from: Address, _to: MuxedAddress, _amount: i128) {
        let escrow: Address = env
            .storage()
            .instance()
            .get(&symbol_short!("escrow"))
            .unwrap();
        if from == escrow {
            soroban_sdk::panic_with_error!(&env, Error::InvalidCap);
        }
    }
}

#[test]
fn failed_outgoing_transfer_rolls_back_state() {
    let f = Fixture::new();
    let asset = f.env.register(RejectingToken, (&f.escrow,));
    let c = f.client();
    let create = |quote| {
        c.create_trip(
            &f.organizer,
            &f.operator,
            &asset,
            &quote,
            &2,
            &LOCK,
            &DEADLINE,
            &String::from_str(&f.env, "Rejected transfer"),
        )
    };
    let funded = create(10);
    c.join(&funded, &f.riders[0], &10);
    assert!(c.try_withdraw(&funded, &f.riders[0]).is_err());
    assert!(c.get_pledges(&funded).first_unchecked().active);
    let unfunded = create(10);
    c.join(&unfunded, &f.riders[0], &1);
    f.env.ledger().set_timestamp(DEADLINE);
    assert!(c.try_close(&funded).is_err());
    assert_eq!(c.get_trip(&funded).status, TripStatus::Open);
    assert_eq!(c.get_pledges(&funded).first_unchecked().charge, 0);
    c.close(&unfunded);
    assert!(c.try_claim(&unfunded, &f.riders[0]).is_err());
    assert!(!c.get_pledges(&unfunded).first_unchecked().claimed);
}
