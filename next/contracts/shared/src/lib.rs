#![no_std]
//! The terms of a round. The factory and the market both read them.
//!
//! Comments on contract types use `//` here and in the contracts. The compiler ships `///` text
//! inside the contract, and its storage is paid for by size.

use soroban_sdk::{contracttype, Address, BytesN, String, Vec};

// An answer the creator opens with.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Opening {
    pub title: String,
    pub why: String,
    // The person or project behind the answer. Grant rounds only.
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
    // The round's public key, an uncompressed BLS12-381 G1 point.
    pub key: BytesN<96>,
    // A public random number. The creator's wallet signs it to get the round key back.
    pub nonce: BytesN<32>,
    pub answers: Vec<Opening>,
    // The price of one ticket.
    pub ticket: i64,
    pub prize: i64,
    // Extra money for the picked person or project. Zero for an ordinary round.
    pub grant: i64,
    // When each of the three periods ends, in seconds.
    pub closes: Vec<u64>,
    // The creator must pick before this time.
    pub decide_by: u64,
}

/// Seven days of ledgers, the shortest time the network keeps an entry.
pub const WEEK: u32 = 120_960;
pub const SECONDS_PER_LEDGER: u64 = 5;
