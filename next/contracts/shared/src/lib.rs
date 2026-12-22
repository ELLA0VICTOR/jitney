#![no_std]
//! The terms of a round. The factory and the market both read them.

use soroban_sdk::{contracttype, Address, BytesN, String, Vec};

/// An answer the creator opens with.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Opening {
    pub title: String,
    pub why: String,
    /// The person or project behind the answer. Grant rounds only.
    pub payee: Option<Address>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Terms {
    pub question: String,
    pub about: String,
    pub creator_name: String,
    pub kind: String,
    pub photo: String,
    /// The round's public key, an uncompressed BLS12-381 G1 point.
    pub key: BytesN<96>,
    /// A public random number. The creator's wallet signs it to get the round key back.
    pub nonce: BytesN<32>,
    pub answers: Vec<Opening>,
    /// The price of one ticket.
    pub ticket: i128,
    pub prize: i128,
    /// Extra money for the picked person or project. Zero for an ordinary round.
    pub grant: i128,
    /// When each of the three periods ends, in seconds.
    pub closes: Vec<u64>,
    /// The creator must pick before this time.
    pub decide_by: u64,
}
