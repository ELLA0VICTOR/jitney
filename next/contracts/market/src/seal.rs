use soroban_sdk::{
    contracttype,
    crypto::bls12_381::{Bls12381Fr, Bls12381G1Affine},
    xdr::ToXdr,
    Address, Bytes, BytesN, Env,
};

/// A pick only the creator can read while the question is open.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Seal {
    /// `r * G`, for a random `r` that never leaves the buyer's device.
    pub point: BytesN<96>,
    /// The answer number and 28 zero bytes, hidden by the pad.
    pub hidden: BytesN<32>,
}

/// The standard generator of BLS12-381 G1.
const GENERATOR: [u8; 96] = [
    0x17, 0xf1, 0xd3, 0xa7, 0x31, 0x97, 0xd7, 0x94, 0x26, 0x95, 0x63, 0x8c, 0x4f, 0xa9, 0xac, 0x0f,
    0xc3, 0x68, 0x8c, 0x4f, 0x97, 0x74, 0xb9, 0x05, 0xa1, 0x4e, 0x3a, 0x3f, 0x17, 0x1b, 0xac, 0x58,
    0x6c, 0x55, 0xe8, 0x3f, 0xf9, 0x7a, 0x1a, 0xef, 0xfb, 0x3a, 0xf0, 0x0a, 0xdb, 0x22, 0xc6, 0xbb,
    0x08, 0xb3, 0xf4, 0x81, 0xe3, 0xaa, 0xa0, 0xf1, 0xa0, 0x9e, 0x30, 0xed, 0x74, 0x1d, 0x8a, 0xe4,
    0xfc, 0xf5, 0xe0, 0x95, 0xd5, 0xd0, 0x0a, 0xf6, 0x00, 0xdb, 0x18, 0xcb, 0x2c, 0x04, 0xb3, 0xed,
    0xd0, 0x3c, 0xc7, 0x44, 0xa2, 0x88, 0x8a, 0xe4, 0x0c, 0xaa, 0x23, 0x29, 0x46, 0xc5, 0xe7, 0xe1,
];
/// The top three bits mark compressed points and infinity. Neither is accepted.
const FLAGS: u8 = 0xe0;

pub fn is_valid_point(env: &Env, point: &BytesN<96>) -> bool {
    if point.get_unchecked(0) & FLAGS != 0 {
        return false;
    }
    let curve = env.crypto().bls12_381();
    let point = Bls12381G1Affine::from_bytes(point.clone());
    curve.g1_is_on_curve(&point) && curve.g1_is_in_subgroup(&point)
}

/// Whether `secret` is the private half of `public`.
pub fn key_matches(env: &Env, secret: &BytesN<32>, public: &BytesN<96>) -> bool {
    if secret.to_array() == [0; 32] {
        return false;
    }
    let generator = Bls12381G1Affine::from_bytes(BytesN::from_array(env, &GENERATOR));
    let scalar = Bls12381Fr::from_bytes(secret.clone());
    let point = env.crypto().bls12_381().g1_mul(&generator, &scalar);
    point.to_bytes() == *public
}

/// Reads a sealed pick. Anything that doesn't open cleanly is `None`, and simply loses.
pub fn open(env: &Env, seal: &Seal, buyer: &Address, key: &Bls12381Fr) -> Option<u32> {
    let point = Bls12381G1Affine::from_bytes(seal.point.clone());
    let shared = env.crypto().bls12_381().g1_mul(&point, key);
    let pad = pad(env, &shared, buyer);
    let mut plain = seal.hidden.to_array();
    for (byte, mask) in plain.iter_mut().zip(pad) {
        *byte ^= mask;
    }
    let (number, zeros) = plain.split_at(4);
    if zeros.iter().any(|byte| *byte != 0) {
        return None;
    }
    Some(u32::from_be_bytes([
        number[0], number[1], number[2], number[3],
    ]))
}

/// The market and the buyer are part of the pad, so a copied ticket is worthless to the copier.
fn pad(env: &Env, shared: &Bls12381G1Affine, buyer: &Address) -> [u8; 32] {
    let mut bytes = Bytes::from(shared.to_bytes());
    bytes.append(&env.current_contract_address().to_xdr(env));
    bytes.append(&buyer.to_xdr(env));
    env.crypto().sha256(&bytes).to_array()
}
