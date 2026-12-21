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





export interface Trip {
  capacity: u32;
  deadline: u64;
  id: u64;
  lock_time: u64;
  max_pledges: u32;
  next_order: u32;
  operator: string;
  organizer: string;
  quote: i128;
  seated: u32;
  status: TripStatus;
  title: string;
  token: string;
}


export interface Pledge {
  active: boolean;
  cap: i128;
  charge: i128;
  claimed: boolean;
  order: u32;
  refund: i128;
  rider: string;
  seated: boolean;
}


export interface Preview {
  active_pledges: u32;
  full: boolean;
  max_share_if_closed_now: i128;
  seated_if_closed_now: u32;
  unlock_cap: Option<i128>;
  unlock_seated: u32;
}

export type TripStatus = {tag: "Open", values: void} | {tag: "Closed", values: void};

export const Errors = {
  1: {message:"TripNotFound"},
  2: {message:"TripClosed"},
  3: {message:"TripStillOpen"},
  4: {message:"TooEarlyToClose"},
  5: {message:"JoinWindowOver"},
  6: {message:"AlreadyPledged"},
  7: {message:"TripFull"},
  8: {message:"InvalidCap"},
  9: {message:"InvalidQuote"},
  10: {message:"InvalidCapacity"},
  11: {message:"InvalidTimes"},
  12: {message:"TitleTooLong"},
  13: {message:"NoPledge"},
  14: {message:"NothingToClaim"},
  15: {message:"AlreadyClaimed"},
  16: {message:"Overflow"}
}






export interface Client {
  /**
   * Construct and simulate a join transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  join: ({trip_id, rider, cap}: {trip_id: u64, rider: string, cap: i128}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a claim transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  claim: ({trip_id, rider}: {trip_id: u64, rider: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a close transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  close: ({trip_id}: {trip_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a preview transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  preview: ({trip_id}: {trip_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Preview>>>

  /**
   * Construct and simulate a get_trip transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_trip: ({trip_id}: {trip_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Trip>>>

  /**
   * Construct and simulate a withdraw transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  withdraw: ({trip_id, rider}: {trip_id: u64, rider: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<void>>>

  /**
   * Construct and simulate a create_trip transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  create_trip: ({organizer, operator, token, quote, capacity, lock_time, deadline, title}: {organizer: string, operator: string, token: string, quote: i128, capacity: u32, lock_time: u64, deadline: u64, title: string}, options?: MethodOptions) => Promise<AssembledTransaction<Result<u64>>>

  /**
   * Construct and simulate a get_pledges transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  get_pledges: ({trip_id}: {trip_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Array<Pledge>>>>

  /**
   * Construct and simulate a get_pledge_page transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Read up to sixteen rows by join order, including older withdrawn rows.
   */
  get_pledge_page: ({trip_id, start_order}: {trip_id: u64, start_order: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Result<Array<Pledge>>>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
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
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAAAAAAAAAAAEam9pbgAAAAMAAAAAAAAAB3RyaXBfaWQAAAAABgAAAAAAAAAFcmlkZXIAAAAAAAATAAAAAAAAAANjYXAAAAAACwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAFY2xhaW0AAAAAAAACAAAAAAAAAAd0cmlwX2lkAAAAAAYAAAAAAAAABXJpZGVyAAAAAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAFY2xvc2UAAAAAAAABAAAAAAAAAAd0cmlwX2lkAAAAAAYAAAABAAAD6QAAAAIAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAHcHJldmlldwAAAAABAAAAAAAAAAd0cmlwX2lkAAAAAAYAAAABAAAD6QAAB9AAAAAHUHJldmlldwAAAAfQAAAABUVycm9yAAAA",
        "AAAAAAAAAAAAAAAIZ2V0X3RyaXAAAAABAAAAAAAAAAd0cmlwX2lkAAAAAAYAAAABAAAD6QAAB9AAAAAEVHJpcAAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAAId2l0aGRyYXcAAAACAAAAAAAAAAd0cmlwX2lkAAAAAAYAAAAAAAAABXJpZGVyAAAAAAAAEwAAAAEAAAPpAAAAAgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAALY3JlYXRlX3RyaXAAAAAACAAAAAAAAAAJb3JnYW5pemVyAAAAAAAAEwAAAAAAAAAIb3BlcmF0b3IAAAATAAAAAAAAAAV0b2tlbgAAAAAAABMAAAAAAAAABXF1b3RlAAAAAAAACwAAAAAAAAAIY2FwYWNpdHkAAAAEAAAAAAAAAAlsb2NrX3RpbWUAAAAAAAAGAAAAAAAAAAhkZWFkbGluZQAAAAYAAAAAAAAABXRpdGxlAAAAAAAAEAAAAAEAAAPpAAAABgAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAAAAAAALZ2V0X3BsZWRnZXMAAAAAAQAAAAAAAAAHdHJpcF9pZAAAAAAGAAAAAQAAA+kAAAPqAAAH0AAAAAZQbGVkZ2UAAAAAB9AAAAAFRXJyb3IAAAA=",
        "AAAAAAAAAEZSZWFkIHVwIHRvIHNpeHRlZW4gcm93cyBieSBqb2luIG9yZGVyLCBpbmNsdWRpbmcgb2xkZXIgd2l0aGRyYXduIHJvd3MuAAAAAAAPZ2V0X3BsZWRnZV9wYWdlAAAAAAIAAAAAAAAAB3RyaXBfaWQAAAAABgAAAAAAAAALc3RhcnRfb3JkZXIAAAAABAAAAAEAAAPpAAAD6gAAB9AAAAAGUGxlZGdlAAAAAAfQAAAABUVycm9yAAAA",
        "AAAAAQAAAAAAAAAAAAAABFRyaXAAAAANAAAAAAAAAAhjYXBhY2l0eQAAAAQAAAAAAAAACGRlYWRsaW5lAAAABgAAAAAAAAACaWQAAAAAAAYAAAAAAAAACWxvY2tfdGltZQAAAAAAAAYAAAAAAAAAC21heF9wbGVkZ2VzAAAAAAQAAAAAAAAACm5leHRfb3JkZXIAAAAAAAQAAAAAAAAACG9wZXJhdG9yAAAAEwAAAAAAAAAJb3JnYW5pemVyAAAAAAAAEwAAAAAAAAAFcXVvdGUAAAAAAAALAAAAAAAAAAZzZWF0ZWQAAAAAAAQAAAAAAAAABnN0YXR1cwAAAAAH0AAAAApUcmlwU3RhdHVzAAAAAAAAAAAABXRpdGxlAAAAAAAAEAAAAAAAAAAFdG9rZW4AAAAAAAAT",
        "AAAAAQAAAAAAAAAAAAAABlBsZWRnZQAAAAAACAAAAAAAAAAGYWN0aXZlAAAAAAABAAAAAAAAAANjYXAAAAAACwAAAAAAAAAGY2hhcmdlAAAAAAALAAAAAAAAAAdjbGFpbWVkAAAAAAEAAAAAAAAABW9yZGVyAAAAAAAABAAAAAAAAAAGcmVmdW5kAAAAAAALAAAAAAAAAAVyaWRlcgAAAAAAABMAAAAAAAAABnNlYXRlZAAAAAAAAQ==",
        "AAAAAQAAAAAAAAAAAAAAB1ByZXZpZXcAAAAABgAAAAAAAAAOYWN0aXZlX3BsZWRnZXMAAAAAAAQAAAAAAAAABGZ1bGwAAAABAAAAAAAAABdtYXhfc2hhcmVfaWZfY2xvc2VkX25vdwAAAAALAAAAAAAAABRzZWF0ZWRfaWZfY2xvc2VkX25vdwAAAAQAAAAAAAAACnVubG9ja19jYXAAAAAAA+gAAAALAAAAAAAAAA11bmxvY2tfc2VhdGVkAAAAAAAABA==",
        "AAAAAgAAAAAAAAAAAAAAClRyaXBTdGF0dXMAAAAAAAIAAAAAAAAAAAAAAARPcGVuAAAAAAAAAAAAAAAGQ2xvc2VkAAA=",
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAEAAAAAAAAAAMVHJpcE5vdEZvdW5kAAAAAQAAAAAAAAAKVHJpcENsb3NlZAAAAAAAAgAAAAAAAAANVHJpcFN0aWxsT3BlbgAAAAAAAAMAAAAAAAAAD1Rvb0Vhcmx5VG9DbG9zZQAAAAAEAAAAAAAAAA5Kb2luV2luZG93T3ZlcgAAAAAABQAAAAAAAAAOQWxyZWFkeVBsZWRnZWQAAAAAAAYAAAAAAAAACFRyaXBGdWxsAAAABwAAAAAAAAAKSW52YWxpZENhcAAAAAAACAAAAAAAAAAMSW52YWxpZFF1b3RlAAAACQAAAAAAAAAPSW52YWxpZENhcGFjaXR5AAAAAAoAAAAAAAAADEludmFsaWRUaW1lcwAAAAsAAAAAAAAADFRpdGxlVG9vTG9uZwAAAAwAAAAAAAAACE5vUGxlZGdlAAAADQAAAAAAAAAOTm90aGluZ1RvQ2xhaW0AAAAAAA4AAAAAAAAADkFscmVhZHlDbGFpbWVkAAAAAAAPAAAAAAAAAAhPdmVyZmxvdwAAABA=",
        "AAAABQAAAAAAAAAAAAAABkNsb3NlZAAAAAAAAgAAAAZqaXRuZXkAAAAAAAZjbG9zZWQAAAAAAAQAAAAAAAAAB3RyaXBfaWQAAAAABgAAAAEAAAAAAAAABnNlYXRlZAAAAAAABAAAAAAAAAAAAAAACmJhc2Vfc2hhcmUAAAAAAAsAAAAAAAAAAAAAAAlyZW1haW5kZXIAAAAAAAAEAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAAB0NsYWltZWQAAAAAAgAAAAZqaXRuZXkAAAAAAAdjbGFpbWVkAAAAAAMAAAAAAAAAB3RyaXBfaWQAAAAABgAAAAEAAAAAAAAABXJpZGVyAAAAAAAAEwAAAAAAAAAAAAAABnJlZnVuZAAAAAAACwAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAB1BsZWRnZWQAAAAAAgAAAAZqaXRuZXkAAAAAAAdwbGVkZ2VkAAAAAAQAAAAAAAAAB3RyaXBfaWQAAAAABgAAAAEAAAAAAAAABXJpZGVyAAAAAAAAEwAAAAAAAAAAAAAAA2NhcAAAAAALAAAAAAAAAAAAAAAFb3JkZXIAAAAAAAAEAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACVdpdGhkcmF3bgAAAAAAAAIAAAAGaml0bmV5AAAAAAAJd2l0aGRyYXduAAAAAAAABAAAAAAAAAAHdHJpcF9pZAAAAAAGAAAAAQAAAAAAAAAFcmlkZXIAAAAAAAATAAAAAAAAAAAAAAADY2FwAAAAAAsAAAAAAAAAAAAAAAVvcmRlcgAAAAAAAAQAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAC1RyaXBDcmVhdGVkAAAAAAIAAAAGaml0bmV5AAAAAAAMdHJpcF9jcmVhdGVkAAAACQAAAAAAAAAHdHJpcF9pZAAAAAAGAAAAAQAAAAAAAAAJb3JnYW5pemVyAAAAAAAAEwAAAAAAAAAAAAAACG9wZXJhdG9yAAAAEwAAAAAAAAAAAAAABXRva2VuAAAAAAAAEwAAAAAAAAAAAAAABXF1b3RlAAAAAAAACwAAAAAAAAAAAAAACGNhcGFjaXR5AAAABAAAAAAAAAAAAAAACWxvY2tfdGltZQAAAAAAAAYAAAAAAAAAAAAAAAhkZWFkbGluZQAAAAYAAAAAAAAAAAAAAAV0aXRsZQAAAAAAABAAAAAAAAAAAg==" ]),
      options
    )
  }
  public readonly fromJSON = {
    join: this.txFromJSON<Result<void>>,
        claim: this.txFromJSON<Result<void>>,
        close: this.txFromJSON<Result<void>>,
        preview: this.txFromJSON<Result<Preview>>,
        get_trip: this.txFromJSON<Result<Trip>>,
        withdraw: this.txFromJSON<Result<void>>,
        create_trip: this.txFromJSON<Result<u64>>,
        get_pledges: this.txFromJSON<Result<Array<Pledge>>>,
        get_pledge_page: this.txFromJSON<Result<Array<Pledge>>>
  }
}
