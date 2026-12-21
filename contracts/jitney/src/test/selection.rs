use super::std;
use crate::select::{ceil_share, select, unlock, Selection};
use std::{fmt::Write, format, path::Path, string::String, vec, vec::Vec};

const VALUES: [i128; 7] = [1, 2, 3, 4, 7, 12, 20];

fn brute_force(quote: i128, capacity: u32, caps: &[i128]) -> u8 {
    let mut best = 0;
    for subset in 1_u32..(1 << caps.len()) {
        let seats = subset.count_ones();
        if seats > best
            && seats <= capacity
            && caps.iter().enumerate().all(|(index, cap)| {
                (subset & (1 << index)) == 0 || cap * i128::from(seats) >= quote
            })
        {
            best = seats;
        }
    }
    best as u8
}

fn visit(
    quote: i128,
    capacity: u32,
    caps: &mut Vec<i128>,
    counts: usize,
    previous: Option<&Selection>,
    maxima: &mut [u8],
) {
    let result = select(quote, caps, capacity);
    // Subsets depend on the multiset. Cache that calculation while checking
    // the result and append property for every ordering.
    let maximum = &mut maxima[counts];
    if *maximum == u8::MAX {
        *maximum = brute_force(quote, capacity, caps);
    }
    assert_eq!(
        result.seated,
        u32::from(*maximum),
        "{quote}, {capacity}, {caps:?}"
    );
    assert_eq!(
        result.seats.iter().filter(|&&seated| seated).count(),
        result.seated as usize
    );
    let paid: i128 = result.charges.iter().sum();
    assert_eq!(paid, if result.seated > 0 { quote } else { 0 });
    let mut refunded = 0;
    for (index, cap) in caps.iter().enumerate() {
        assert!((0..=*cap).contains(&result.charges[index]));
        if let Some(previous) = previous {
            assert!(!previous.seats[index] || result.seats[index]);
        }
        refunded += cap - result.charges[index];
    }
    assert_eq!(paid + refunded, caps.iter().sum::<i128>());
    if caps.len() < 6 {
        for (index, cap) in VALUES.iter().enumerate() {
            caps.push(*cap);
            visit(
                quote,
                capacity,
                caps,
                counts + (1 << (3 * index)),
                Some(&result),
                maxima,
            );
            caps.pop();
        }
    }
}

#[test]
fn exhaustive_selection() {
    let mut maxima = vec![u8::MAX; 1 << (3 * VALUES.len())];
    let mut caps = Vec::with_capacity(6);
    for quote in 1..=40 {
        for capacity in [3, 5] {
            maxima.fill(u8::MAX);
            visit(quote, capacity, &mut caps, 0, None, &mut maxima);
        }
    }
}

#[test]
fn safe_ceiling_at_maximum_quote() {
    assert_eq!(ceil_share(i128::MAX, 1), i128::MAX);
    assert_eq!(ceil_share(i128::MAX, 2), i128::MAX / 2 + 1);
    let result = select(i128::MAX, &[i128::MAX, i128::MAX], 2);
    assert_eq!(result.charges.iter().sum::<i128>(), i128::MAX);
}

fn vector(quote: i128, caps: &[i128], capacity: u32) -> String {
    let out = select(quote, caps, capacity);
    let full = caps.len() == 2 * capacity as usize;
    let (cap, seats) = if full {
        None
    } else {
        unlock(quote, caps, capacity, out.seated)
    }
    .map_or(("null".into(), 0), |(cap, seats)| {
        (format!("\"{cap}\""), seats)
    });
    let share = if out.seated == 0 {
        0
    } else {
        ceil_share(quote, out.seated)
    };
    let amounts = |values: &[i128]| {
        values
            .iter()
            .map(|v| format!("\"{v}\""))
            .collect::<Vec<_>>()
            .join(", ")
    };
    let seated = out
        .seats
        .iter()
        .enumerate()
        .filter(|(_, seat)| **seat)
        .map(|(idx, _)| format!("{idx}"))
        .collect::<Vec<_>>()
        .join(", ");
    format!(
        "  {{\"quote\": \"{quote}\", \"capacity\": {capacity}, \"caps\": [{}], \"seated\": [{}], \"charges\": [{}], \"baseShare\": \"{}\", \"remainder\": {}, \"maxShare\": \"{share}\", \"unlockCap\": {cap}, \"unlockSeated\": {seats}, \"full\": {full}}}",
        amounts(caps), seated, amounts(&out.charges[..caps.len()]), out.base_share, out.remainder,
    )
}

#[test]
fn rust_vectors() {
    let mut cases = vec![
        vector(60, &[], 5),
        vector(60, &[20, 20, 20], 5),
        vector(60, &[20, 20, 20, 12], 5),
        vector(60, &[20, 20, 20, 12, 12], 5),
        vector(60, &[20, 20, 20, 12, 11], 5),
        vector(60, &[20, 20, 12], 5),
        vector(30, &[4, 4, 4, 10, 10, 10], 3),
        vector(31, &[10, 11, 11, 11], 3),
        vector(i128::MAX, &[i128::MAX, i128::MAX], 2),
    ];
    for quote in 1..=40 {
        for capacity in [3, 5] {
            let caps: Vec<_> = (0..(quote as usize % 7))
                .map(|i| VALUES[(i * i + quote as usize * (i + 1)) % VALUES.len()])
                .collect();
            cases.push(vector(quote, &caps, capacity));
        }
    }
    let mut file = String::from("[\n");
    writeln!(file, "{}", cases.join(",\n")).unwrap();
    file.push_str("]\n");
    let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../packages/core/test/vectors.json");
    if std::env::var_os("JITNEY_EXPORT_VECTORS").is_some() {
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, file).unwrap();
    } else {
        let committed = std::fs::read_to_string(path).unwrap();
        assert_eq!(file, committed.replace("\r\n", "\n"));
    }
}
