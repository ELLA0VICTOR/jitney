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




export const Errors = {
  /**
   * A round key becomes public with the pick, so it can't protect a second round.
   */
  101: {message:"KeyUsed"}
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
   * Construct and simulate a code transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  code: (options?: MethodOptions) => Promise<AssembledTransaction<Buffer>>

  /**
   * Construct and simulate a made transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Whether this factory opened the market.
   */
  made: ({market}: {market: string}, options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a open transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Opens a question. The new market checks the terms and takes the prize.
   */
  open: ({creator, terms}: {creator: string, terms: Terms}, options?: MethodOptions) => Promise<AssembledTransaction<Result<string>>>

  /**
   * Construct and simulate a round transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  round: ({creator, number}: {creator: string, number: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<string>>>

  /**
   * Construct and simulate a token transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  token: (options?: MethodOptions) => Promise<AssembledTransaction<string>>

  /**
   * Construct and simulate a total transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * How many markets this factory has opened.
   */
  total: (options?: MethodOptions) => Promise<AssembledTransaction<u32>>

  /**
   * Construct and simulate a market transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  market: ({number}: {number: u32}, options?: MethodOptions) => Promise<AssembledTransaction<Option<string>>>

  /**
   * Construct and simulate a rounds transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * How many rounds a creator has opened.
   */
  rounds: ({creator}: {creator: string}, options?: MethodOptions) => Promise<AssembledTransaction<u32>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
        /** Constructor/Initialization Args for the contract's `__constructor` method */
        {code, token}: {code: Buffer, token: string},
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
    return ContractClient.deploy({code, token}, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAAAQAAAE1BIHJvdW5kIGtleSBiZWNvbWVzIHB1YmxpYyB3aXRoIHRoZSBwaWNrLCBzbyBpdCBjYW4ndCBwcm90ZWN0IGEgc2Vjb25kIHJvdW5kLgAAAAAAAAdLZXlVc2VkAAAAAGU=",
        "AAAABQAAAAAAAAAAAAAACk1hcmtldE1hZGUAAAAAAAEAAAALbWFya2V0X21hZGUAAAAAAwAAAAAAAAAHY3JlYXRvcgAAAAATAAAAAQAAAAAAAAAGbWFya2V0AAAAAAATAAAAAAAAAAAAAAAGbnVtYmVyAAAAAAAEAAAAAAAAAAI=",
        "AAAAAAAAAAAAAAAEY29kZQAAAAAAAAABAAAD7gAAACA=",
        "AAAAAAAAACdXaGV0aGVyIHRoaXMgZmFjdG9yeSBvcGVuZWQgdGhlIG1hcmtldC4AAAAABG1hZGUAAAABAAAAAAAAAAZtYXJrZXQAAAAAABMAAAABAAAAAQ==",
        "AAAAAAAAAEZPcGVucyBhIHF1ZXN0aW9uLiBUaGUgbmV3IG1hcmtldCBjaGVja3MgdGhlIHRlcm1zIGFuZCB0YWtlcyB0aGUgcHJpemUuAAAAAAAEb3BlbgAAAAIAAAAAAAAAB2NyZWF0b3IAAAAAEwAAAAAAAAAFdGVybXMAAAAAAAfQAAAABVRlcm1zAAAAAAAAAQAAA+kAAAATAAAH0AAAAAVFcnJvcgAAAA==",
        "AAAAAAAAAAAAAAAFcm91bmQAAAAAAAACAAAAAAAAAAdjcmVhdG9yAAAAABMAAAAAAAAABm51bWJlcgAAAAAABAAAAAEAAAPoAAAAEw==",
        "AAAAAAAAAAAAAAAFdG9rZW4AAAAAAAAAAAAAAQAAABM=",
        "AAAAAAAAAClIb3cgbWFueSBtYXJrZXRzIHRoaXMgZmFjdG9yeSBoYXMgb3BlbmVkLgAAAAAAAAV0b3RhbAAAAAAAAAAAAAABAAAABA==",
        "AAAAAAAAAAAAAAAGbWFya2V0AAAAAAABAAAAAAAAAAZudW1iZXIAAAAAAAQAAAABAAAD6AAAABM=",
        "AAAAAAAAACVIb3cgbWFueSByb3VuZHMgYSBjcmVhdG9yIGhhcyBvcGVuZWQuAAAAAAAABnJvdW5kcwAAAAAAAQAAAAAAAAAHY3JlYXRvcgAAAAATAAAAAQAAAAQ=",
        "AAAAAAAAAAAAAAANX19jb25zdHJ1Y3RvcgAAAAAAAAIAAAAAAAAABGNvZGUAAAPuAAAAIAAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAA==",
        "AAAAAQAAAAAAAAAAAAAABVRlcm1zAAAAAAAADQAAAAAAAAAFYWJvdXQAAAAAAAAQAAAAAAAAAAdhbnN3ZXJzAAAAA+oAAAfQAAAAB09wZW5pbmcAAAAAMFdoZW4gZWFjaCBvZiB0aGUgdGhyZWUgcGVyaW9kcyBlbmRzLCBpbiBzZWNvbmRzLgAAAAZjbG9zZXMAAAAAA+oAAAAGAAAAAAAAAAxjcmVhdG9yX25hbWUAAAAQAAAAJ1RoZSBjcmVhdG9yIG11c3QgcGljayBiZWZvcmUgdGhpcyB0aW1lLgAAAAAJZGVjaWRlX2J5AAAAAAAABgAAAElFeHRyYSBtb25leSBmb3IgdGhlIHBpY2tlZCBwZXJzb24gb3IgcHJvamVjdC4gWmVybyBmb3IgYW4gb3JkaW5hcnkgcm91bmQuAAAAAAAABWdyYW50AAAAAAAACwAAADtUaGUgcm91bmQncyBwdWJsaWMga2V5LCBhbiB1bmNvbXByZXNzZWQgQkxTMTItMzgxIEcxIHBvaW50LgAAAAADa2V5AAAAA+4AAABgAAAAAAAAAARraW5kAAAAEAAAAFBBIHB1YmxpYyByYW5kb20gbnVtYmVyLiBUaGUgY3JlYXRvcidzIHdhbGxldCBzaWducyBpdCB0byBnZXQgdGhlIHJvdW5kIGtleSBiYWNrLgAAAAVub25jZQAAAAAAA+4AAAAgAAAAAAAAAAVwaG90bwAAAAAAABAAAAAAAAAABXByaXplAAAAAAAACwAAAAAAAAAIcXVlc3Rpb24AAAAQAAAAGFRoZSBwcmljZSBvZiBvbmUgdGlja2V0LgAAAAZ0aWNrZXQAAAAAAAs=",
        "AAAAAQAAACFBbiBhbnN3ZXIgdGhlIGNyZWF0b3Igb3BlbnMgd2l0aC4AAAAAAAAAAAAAB09wZW5pbmcAAAAAAwAAADtUaGUgcGVyc29uIG9yIHByb2plY3QgYmVoaW5kIHRoZSBhbnN3ZXIuIEdyYW50IHJvdW5kcyBvbmx5LgAAAAAFcGF5ZWUAAAAAAAPoAAAAEwAAAAAAAAAFdGl0bGUAAAAAAAAQAAAAAAAAAAN3aHkAAAAAEA==" ]),
      options
    )
  }
  public readonly fromJSON = {
    code: this.txFromJSON<Buffer>,
        made: this.txFromJSON<boolean>,
        open: this.txFromJSON<Result<string>>,
        round: this.txFromJSON<Option<string>>,
        token: this.txFromJSON<string>,
        total: this.txFromJSON<u32>,
        market: this.txFromJSON<Option<string>>,
        rounds: this.txFromJSON<u32>
  }
}
