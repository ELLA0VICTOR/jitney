use shared::Terms;
use soroban_sdk::{Env, String};

use crate::{seal, Error};

const MIN_PERIOD: u64 = 15;
const MIN_DECISION: u64 = 60;
const MAX_ROUND: u64 = 60 * 86_400;
const MIN_TICKET: i64 = 10;
/// 100 million test dollars. Every sum of the money rule then fits in 64 bits.
pub const MAX_MONEY: i64 = 1_000_000_000_000_000;
/// The prize must be worth at least this many tickets.
const MIN_ROOM: i64 = 10;

/// Text limits in bytes, with room for accents.
const QUESTION: u32 = 300;
const ABOUT: u32 = 1_800;
const CREATOR_NAME: u32 = 160;
const KIND: u32 = 20;
const PHOTO: u32 = 32;
pub const TITLE: u32 = 200;
pub const WHY: u32 = 900;

pub fn check(env: &Env, terms: &Terms) -> Result<(), Error> {
    let texts = !terms.question.is_empty()
        && fits(&terms.question, QUESTION)
        && fits(&terms.about, ABOUT)
        && fits(&terms.creator_name, CREATOR_NAME)
        && fits(&terms.kind, KIND)
        && fits(&terms.photo, PHOTO);
    let money = terms.ticket >= MIN_TICKET
        && terms.prize / MIN_ROOM >= terms.ticket
        && terms.prize <= MAX_MONEY
        && (0..=MAX_MONEY).contains(&terms.grant);
    let answers = (2..=50).contains(&terms.answers.len());
    if texts && money && answers && times(env, terms) && seal::is_valid_point(env, &terms.key) {
        Ok(())
    } else {
        Err(Error::BadTerms)
    }
}

fn times(env: &Env, terms: &Terms) -> bool {
    let start = env.ledger().timestamp();
    let mut last = start;
    for close in terms.closes.iter() {
        if close < last.saturating_add(MIN_PERIOD) {
            return false;
        }
        last = close;
    }
    terms.closes.len() == 3
        && terms.decide_by >= last.saturating_add(MIN_DECISION)
        && terms.decide_by - start <= MAX_ROUND
}

pub fn fits(text: &String, limit: u32) -> bool {
    text.len() <= limit
}
