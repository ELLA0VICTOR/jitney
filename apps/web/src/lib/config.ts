/** The contracts this app talks to. An optional .env file at the repository root can point elsewhere. */
import { Client as DeskClient } from "@market/bindings/desk";
import { Client as TokenClient } from "@market/bindings/demo-token";
import { Client as MarketClient } from "@market/bindings/market";
import { steadyServer } from "@market/core";
import { Contract, Networks, type xdr } from "@stellar/stellar-sdk";
import { desk, token } from "../../../../deployments/testnet.json";
import samples from "../../../../deployments/samples.json";
import hidden from "./hidden.json";

const env = import.meta.env as Record<string, string | undefined>;
export const PASSPHRASE = Networks.TESTNET;
export const RPC_URL = env.PUBLIC_RPC_URL || "https://soroban-testnet.stellar.org";
export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const DESK = env.PUBLIC_DESK_CONTRACT_ID || desk.id;
export const TOKEN = env.PUBLIC_TOKEN_CONTRACT_ID || token.id;
export const server = steadyServer(RPC_URL);

const EXPLORER = "https://stellar.expert/explorer/testnet";
export const txLink = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const accountLink = (address: string) => `${EXPLORER}/${address.startsWith("C") ? "contract" : "account"}/${address}`;

/** Questions we opened ourselves, so that a visitor finds every state. */
export const SAMPLES = new Set<string>(samples.markets);
/** Abusive markets and answers, and our own test rounds. The app leaves them out; the chain keeps them. */
export const HIDDEN_MARKETS = new Set(Object.keys(hidden.markets));
export const HIDDEN_ANSWERS = new Set(Object.keys(hidden.answers));

/** The kinds of question a visitor can browse. Practice rounds use another word and stay out of the list. */
export const KINDS = ["Places", "Business", "People", "Grants"] as const;
export const PRACTICE = "Practice";
/** How long a creator has to pick once backing has closed. */
export const PICK_DAYS = 3;

const client = { networkPassphrase: PASSPHRASE, rpcUrl: RPC_URL };
const specs = {
  market: new MarketClient({ ...client, contractId: DESK }).spec,
  desk: new DeskClient({ ...client, contractId: DESK }).spec,
  token: new TokenClient({ ...client, contractId: TOKEN }).spec,
};

/** The generated types ask for a Node Buffer where any bytes will do. */
type Loose<T> = T extends Uint8Array ? Uint8Array : T extends (infer Item)[] ? Loose<Item>[]
  : T extends object ? { [Key in keyof T]: Loose<T[Key]> } : T;
type Args<C, M extends keyof C> = C[M] extends (args: infer A, ...rest: never[]) => unknown ? Loose<A> : never;
const call = (contract: string, spec: typeof specs.market, method: string, args: object): xdr.Operation =>
  new Contract(contract).call(method, ...spec.funcArgsToScVals(method, args));

type MarketMethod = "agree" | "add" | "back" | "raise" | "pick" | "open" | "pay" | "pay_many";
export const marketCall = <M extends MarketMethod>(id: string, method: M, args: Args<MarketClient, M>) =>
  call(id, specs.market, method, args as object);
/** The two calls that need nothing but the market. */
export const bareCall = (id: string, method: "cancel" | "settle") => call(id, specs.market, method, {});
export const openCall = (args: Args<DeskClient, "open">) => call(DESK, specs.desk, "open", args);
export const tokenCall = <M extends "faucet" | "transfer">(method: M, args: Args<TokenClient, M>) =>
  call(TOKEN, specs.token, method, args as object);
