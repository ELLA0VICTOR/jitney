import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}





/**
 * Everything about a market except its answers and tickets.
 */
export interface Overview {
  round: Round;
  state: State;
  texts: Texts;
}


/**
 * A pick only the creator can read while the question is open.
 */
export interface Seal {
  /**
 * The answer number and 28 zero bytes, hidden by the pad.
 */
hidden: Buffer;
  /**
 * `r * G`, for a random `r` that never leaves the buyer's device.
 */
point: Buffer;
}


/**
 * What was fixed when the round opened. Only `prize` can grow.
 */
export interface Round {
  closes: Array<u64>;
  creator: string;
  decide_by: u64;
  grant: i128;
  key: Buffer;
  nonce: Buffer;
  opened_at: u64;
  openings: u32;
  prize: i128;
  ticket: i128;
  token: string;
}


export interface State {
  answers: u32;
  /**
 * Opening answers that count for the limit on winnings.
 */
base: u32;
  cancelled: boolean;
  /**
 * Tickets on the crowd's favourite.
 */
favourite: u32;
  /**
 * How many tickets have been unsealed.
 */
opened: u32;
  paid: u32;
  picked: Array<u32>;
  revealed: Option<Buffer>;
  settled: boolean;
  tickets: u32;
  /**
 * Winning tickets bought in each period.
 */
won: Array<u32>;
}


export interface Texts {
  about: string;
  creator_name: string;
  kind: string;
  photo: string;
  question: string;
}

export const Errors = {
  /**
   * A value is missing, too long, out of range or out of order.
   */
  1: {message:"BadTerms"},
  /**
   * This step's time has passed.
   */
  2: {message:"Closed"},
  /**
   * This step's time has not come.
   */
  3: {message:"NotYet"},
  /**
   * Already done: agreed, paid or settled.
   */
  4: {message:"Used"},
  /**
   * No such answer, ticket or person.
   */
  5: {message:"Nobody"},
  /**
   * The round already has a pick, was cancelled, or ran out of time to pick.
   */
  6: {message:"Decided"},
  /**
   * The sealed ticket holds a point that is not on the curve.
   */
  7: {message:"BadSeal"},
  /**
   * The key does not belong to this round.
   */
  8: {message:"BadKey"},
  /**
   * The same answer is already listed.
   */
  9: {message:"Listed"},
  /**
   * The picked person never agreed to be listed.
   */
  10: {message:"Unsigned"},
  /**
   * The prize has no room for more tickets.
   */
  11: {message:"Full"}
}












export interface Answer {
  /**
 * Whether the payee signed to be listed.
 */
agreed: boolean;
  by: string;
  /**
 * Who the grant goes to. Grant rounds only.
 */
payee: Option<string>;
  title: string;
  why: string;
}

/**
 * How a ticket says which answer it backs.
 */
export type Cover = {tag: "Open", values: void} | {tag: "Sealed", values: readonly [Seal]};


export interface Ticket {
  /**
 * How many answers existed when it was bought. It can't back a later one.
 */
answers: u32;
  bought_at: u64;
  cover: Cover;
  paid: boolean;
  period: u32;
  /**
 * The answer it backs. Empty on a sealed ticket until it is opened.
 */
pick: Option<u32>;
  who: string;
}


export interface Terms {
  about: string;
  answers: Array<Opening>;
  /**
 * When each of the three periods ends, in seconds.
 */
closes: Array<u64>;
  creator_name: string;
  /**
 * The creator must pick before this time.
 */
decide_by: u64;
  /**
 * Extra money for the picked person or project. Zero for an ordinary round.
 */
grant: i128;
  /**
 * The round's public key, an uncompressed BLS12-381 G1 point.
 */
key: Buffer;
  kind: string;
  /**
 * A public random number. The creator's wallet signs it to get the round key back.
 */
nonce: Buffer;
  photo: string;
  prize: i128;
  question: string;
  /**
 * The price of one ticket.
 */
ticket: i128;
}


/**
 * An answer the creator opens with.
 */
export interface Opening {
  /**
 * The person or project behind the answer. Grant rounds only.
 */
payee: Option<string>;
  title: string;
  why: string;
}

export interface Client {
  /**
   * Construct and simulate a add transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  add: ({by, title, why}: {by: string, title: string, why: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a pay transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  pay: ({ticket}: {ticket: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a back transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  back: ({who, seals}: {who: string, seals: Array<Seal>}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a heat transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * How many tickets backed an answer. Zero until they are unsealed.
   */
  heat: ({answer}: {answer: u32}, options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a open transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  open: ({count}: {count: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u32>>>

  /**
   * Construct and simulate a pick transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  pick: ({answers, key}: {answers: Array<u32>, key: Buffer}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a agree transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  agree: ({answer}: {answer: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a raise transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  raise: ({more}: {more: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a answer transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  answer: ({number}: {number: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Answer>>>

  /**
   * Construct and simulate a cancel transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  cancel: (options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a settle transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  settle: (options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

  /**
   * Construct and simulate a ticket transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  ticket: ({number}: {number: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Ticket>>>

  /**
   * Construct and simulate a overview transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  overview: (options?: MethodOptions) => Promise<AssembledTransaction<Overview>>

  /**
   * Construct and simulate a pay_many transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  pay_many: ({tickets}: {tickets: Array<u32>}, options?: MethodOptions) => Promise<AssembledTransaction<Result<i128>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {creator, terms, token}: {creator: string, terms: Terms, token: string},
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy({creator, terms, token}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAADlFdmVyeXRoaW5nIGFib3V0IGEgbWFya2V0IGV4Y2VwdCBpdHMgYW5zd2VycyBhbmQgdGlja2V0cy4AAAAAAAAAAAAACE92ZXJ2aWV3AAAAAwAAAAAAAAAFcm91bmQAAAAAAAfQAAAABVJvdW5kAAAAAAAAAAAAAAVzdGF0ZQAAAAAAB9AAAAAFU3RhdGUAAAAAAAAAAAAABXRleHRzAAAAAAAH0AAAAAVUZXh0cwAAAA==",
        "AAAAAAAAAAAAAAADYWRkAAAAAAMAAAAAAAAAAmJ5AAAAAAATAAAAAAAAAAV0aXRsZQAAAAAAABAAAAAAAAAAA3doeQAAAAAQAAAAAQAAA+kAAAAEAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAADcGF5AAAAAAEAAAAAAAAABnRpY2tldAAAAAAABAAAAAEAAAPpAAAACwAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAEYmFjawAAAAIAAAAAAAAAA3dobwAAAAATAAAAAAAAAAVzZWFscwAAAAAAA+oAAAfQAAAABFNlYWwAAAABAAAD6QAAAAQAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAEBIb3cgbWFueSB0aWNrZXRzIGJhY2tlZCBhbiBhbnN3ZXIuIFplcm8gdW50aWwgdGhleSBhcmUgdW5zZWFsZWQuAAAABGhlYXQAAAABAAAAAAAAAAZhbnN3ZXIAAAAAAAQAAAABAAAABA==",
        "AAAAAAAAAAAAAAAEb3BlbgAAAAEAAAAAAAAABWNvdW50AAAAAAAABAAAAAEAAAPpAAAABAAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAEcGljawAAAAIAAAAAAAAAB2Fuc3dlcnMAAAAD6gAAAAQAAAAAAAAAA2tleQAAAAPuAAAAIAAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAFYWdyZWUAAAAAAAABAAAAAAAAAAZhbnN3ZXIAAAAAAAQAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAFcmFpc2UAAAAAAAABAAAAAAAAAARtb3JlAAAACwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAGYW5zd2VyAAAAAAABAAAAAAAAAAZudW1iZXIAAAAAAAQAAAABAAAD6AAAB9AAAAAGQW5zd2VyAAA=",
        "AAAAAAAAAAAAAAAGY2FuY2VsAAAAAAAAAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAGc2V0dGxlAAAAAAAAAAAAAQAAA+kAAAALAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAGdGlja2V0AAAAAAABAAAAAAAAAAZudW1iZXIAAAAAAAQAAAABAAAD6AAAB9AAAAAGVGlja2V0AAA=",
        "AAAAAAAAAAAAAAAIb3ZlcnZpZXcAAAAAAAAAAQAAB9AAAAAIT3ZlcnZpZXc=",
        "AAAAAAAAAAAAAAAIcGF5X21hbnkAAAABAAAAAAAAAAd0aWNrZXRzAAAAA+oAAAAEAAAAAQAAA+kAAAALAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAFhDYWxsZWQgYnkgdGhlIGZhY3RvcnksIHdoaWNoIGhhcyB0aGUgY3JlYXRvcidzIHNpZ25hdHVyZS4gVGFraW5nIHRoZSBwcml6ZSBuZWVkcyBpdCB0b28uAAAADV9fY29uc3RydWN0b3IAAAAAAAADAAAAAAAAAAdjcmVhdG9yAAAAABMAAAAAAAAABXRlcm1zAAAAAAAH0AAAAAVUZXJtcwAAAAAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAQAAA+kAAAACAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAQAAADxBIHBpY2sgb25seSB0aGUgY3JlYXRvciBjYW4gcmVhZCB3aGlsZSB0aGUgcXVlc3Rpb24gaXMgb3Blbi4AAAAAAAAABFNlYWwAAAACAAAAN1RoZSBhbnN3ZXIgbnVtYmVyIGFuZCAyOCB6ZXJvIGJ5dGVzLCBoaWRkZW4gYnkgdGhlIHBhZC4AAAAABmhpZGRlbgAAAAAD7gAAACAAAAA/YHIgKiBHYCwgZm9yIGEgcmFuZG9tIGByYCB0aGF0IG5ldmVyIGxlYXZlcyB0aGUgYnV5ZXIncyBkZXZpY2UuAAAAAAVwb2ludAAAAAAAA+4AAABg",
        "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" ]),
      options
    )
  }
  public readonly fromJSON = {
    add: this.txFromJSON<Result<u32>>,
        pay: this.txFromJSON<Result<i128>>,
        back: this.txFromJSON<Result<u32>>,
        heat: this.txFromJSON<u32>,
        open: this.txFromJSON<Result<u32>>,
        pick: this.txFromJSON<Result<void>>,
        agree: this.txFromJSON<Result<void>>,
        raise: this.txFromJSON<Result<void>>,
        answer: this.txFromJSON<Option<Answer>>,
        cancel: this.txFromJSON<Result<void>>,
        settle: this.txFromJSON<Result<i128>>,
        ticket: this.txFromJSON<Option<Ticket>>,
        overview: this.txFromJSON<Overview>,
        pay_many: this.txFromJSON<Result<i128>>
  }
}
