use shared::Terms;
use soroban_sdk::{contracttype, Address, Bytes, BytesN, Env, String};

use crate::{
    events::{Added, Agreed},
    state::{load, read, Key, Round},
    terms::{fits, TITLE, WHY},
    tickets, Error,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Answer {
    pub title: String,
    pub why: String,
    pub by: Address,
    /// Who the grant goes to. Grant rounds only.
    pub payee: Option<Address>,
    /// Whether the payee signed to be listed.
    pub agreed: bool,
}

/// Lists the creator's opening answers.
pub fn list_openings(env: &Env, round: &Round, terms: &Terms) -> Result<(), Error> {
    for (index, opening) in terms.answers.iter().enumerate() {
        if opening.payee.is_some() != (round.grant > 0) {
            return Err(Error::BadTerms);
        }
        let answer = Answer {
            title: opening.title,
            why: opening.why,
            by: round.creator.clone(),
            payee: opening.payee,
            agreed: false,
        };
        list(env, round, index as u32, &answer)?;
    }
    Ok(())
}

/// Anyone can add an answer before the last period. It costs one ticket, openly on that answer.
pub fn add(env: &Env, by: Address, title: String, why: String) -> Result<u32, Error> {
    by.require_auth();
    let (round, mut state) = load(env);
    if state.decided() || env.ledger().timestamp() >= round.close(1) {
        return Err(Error::Closed);
    }
    let number = state.answers;
    let answer = Answer {
        title,
        why,
        by: by.clone(),
        // In a grant round people can only put themselves forward, so this signature is enough.
        payee: (round.grant > 0).then(|| by.clone()),
        agreed: true,
    };
    list(env, &round, number, &answer)?;
    state.answers += 1;
    let ticket = tickets::buy_open(env, &round, &mut state, &by, number)?;
    state.save(env, &round);
    Added {
        by,
        answer: number,
        ticket,
    }
    .publish(env);
    Ok(number)
}

/// Grant rounds: someone on the opening list agrees to be there, before the first period ends.
pub fn agree(env: &Env, number: u32) -> Result<(), Error> {
    let (round, mut state) = load(env);
    let key = Key::Answer(number);
    let mut answer: Answer = read(env, &key).ok_or(Error::Nobody)?;
    answer.payee.as_ref().ok_or(Error::Nobody)?.require_auth();
    if answer.agreed {
        return Err(Error::Used);
    }
    if state.decided() || env.ledger().timestamp() >= round.close(0) {
        return Err(Error::Closed);
    }
    answer.agreed = true;
    round.put(env, &key, &answer);
    state.base += 1;
    state.save(env, &round);
    Agreed { answer: number }.publish(env);
    Ok(())
}

fn list(env: &Env, round: &Round, number: u32, answer: &Answer) -> Result<(), Error> {
    if !fits(&answer.why, WHY) {
        return Err(Error::BadTerms);
    }
    let title = Key::Title(fingerprint(env, &answer.title).ok_or(Error::BadTerms)?);
    if env.storage().persistent().has(&title) {
        return Err(Error::Listed);
    }
    round.put(env, &title, &number);
    round.put(env, &Key::Answer(number), answer);
    Ok(())
}

/// "Ada", "ADA " and "a.d-a" are the same answer: small letters, no spaces, no punctuation.
fn fingerprint(env: &Env, title: &String) -> Option<BytesN<32>> {
    if !fits(title, TITLE) {
        return None;
    }
    let mut buffer = [0; TITLE as usize];
    let text = &mut buffer[..title.len() as usize];
    title.copy_into_slice(text);
    let mut tidy = Bytes::new(env);
    for byte in text.iter() {
        if byte.is_ascii_alphanumeric() || !byte.is_ascii() {
            tidy.push_back(byte.to_ascii_lowercase());
        }
    }
    (!tidy.is_empty()).then(|| env.crypto().sha256(&tidy).to_bytes())
}
