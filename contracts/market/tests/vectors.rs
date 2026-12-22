//! The money sums the app must repeat to the last unit. `EXPORT_VECTORS=1 cargo test` writes the
//! file that packages/core tests read. Without it, this test fails if the file is out of date.

use std::fmt::Write;

use market::money::Sums;

/// Asked for when the test runs, so that moving the folder does not leave an old path behind.
fn file() -> String {
    let here = std::env::var("CARGO_MANIFEST_DIR").expect("run the tests with cargo");
    format!("{here}/../../packages/core/test/vectors.json")
}

fn row(sums: Sums) -> String {
    let [first, second, third] = sums.won;
    format!(
        "{{\"ticket\":\"{}\",\"prize\":\"{}\",\"base\":{},\"picked\":{},\"tickets\":{},\"favourite\":{},\"won\":[{first},{second},{third}],\"extra\":[\"{}\",\"{}\",\"{}\"],\"returned\":\"{}\",\"destroyed\":\"{}\"}}",
        sums.ticket, sums.prize, sums.base, sums.picked, sums.tickets, sums.favourite,
        sums.extra(0), sums.extra(1), sums.extra(2), sums.returned(), sums.destroyed(),
    )
}

/// Many shapes of round from one fixed seed, small and odd prices included.
fn samples() -> std::vec::Vec<Sums> {
    let mut seed = 2_026_u64;
    let mut random = |below: i64| {
        seed = seed
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1_442_695_040_888_963_407);
        ((seed >> 33) as i64) % below
    };
    let mut rows = std::vec![
        // The two test values in RULES.md.
        Sums {
            ticket: 500,
            prize: 25_500,
            base: 6,
            picked: 1,
            tickets: 28,
            favourite: 10,
            won: [10, 0, 0]
        },
        Sums {
            ticket: 100,
            prize: 6_000,
            base: 8,
            picked: 1,
            tickets: 26,
            favourite: 9,
            won: [3, 0, 0]
        },
        // The largest amounts the market takes.
        Sums {
            ticket: market::MAX_MONEY / 10,
            prize: market::MAX_MONEY,
            base: 50,
            picked: 1,
            tickets: 10,
            favourite: 10,
            won: [10, 0, 0]
        },
        Sums {
            ticket: 10,
            prize: market::MAX_MONEY,
            base: 50,
            picked: 5,
            tickets: 400,
            favourite: 300,
            won: [1, 0, 0]
        },
    ];
    for _ in 0..400 {
        let ticket = [10, 11, 33, 100, 999, 20_000_000, 50_000_001][random(7) as usize];
        let room = 10 + random(90);
        let tickets = random(room + 1);
        let won_all = random(tickets + 1);
        let first = random(won_all + 1);
        let second = random(won_all - first + 1);
        rows.push(Sums {
            ticket,
            prize: ticket * room + random(ticket),
            base: random(51),
            picked: 1 + random(5),
            tickets,
            favourite: if tickets == 0 {
                0
            } else {
                won_all.max(1 + random(tickets)).min(tickets)
            },
            won: [first, second, won_all - first - second],
        });
    }
    rows
}

#[test]
fn the_shared_test_values_are_up_to_date() {
    let mut text = String::from("[\n");
    let rows: std::vec::Vec<_> = samples().into_iter().map(row).collect();
    write!(text, "  {}\n]\n", rows.join(",\n  ")).unwrap();
    if std::env::var_os("EXPORT_VECTORS").is_some() {
        std::fs::write(file(), text).unwrap();
        return;
    }
    let saved = std::fs::read_to_string(file()).unwrap().replace('\r', "");
    assert_eq!(
        saved, text,
        "run EXPORT_VECTORS=1 cargo test --test vectors"
    );
}

#[test]
fn money_always_adds_up_and_nothing_is_negative() {
    for sums in samples() {
        let won: i64 = sums.won.iter().sum();
        let extras: i64 = (0..3).map(|at| sums.won[at] * sums.extra(at)).sum();
        let halves = (sums.tickets - won) * sums.half_back();
        let out = won * sums.ticket + extras + halves + sums.returned() + sums.destroyed();
        assert_eq!(out, sums.prize + sums.tickets * sums.ticket);
        assert!(extras >= 0 && sums.returned() >= 0 && sums.destroyed() >= 0);
    }
}
