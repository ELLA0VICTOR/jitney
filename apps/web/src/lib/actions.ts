/** Everything a visitor can send to Testnet. */
import { publicKey, seal, secretToBytes, type Market } from "@market/core";
import { scValToNative } from "@stellar/stellar-sdk";
import { readPurse, type Account } from "./accounts.tsx";
import { chainNow, clockReady } from "./clock.ts";
import { marketCall, openCall, tokenCall } from "./config.ts";
import { money, plural } from "./format.ts";
import type { Tools, Who } from "./job.ts";
import { rememberPicks } from "./picks.ts";
import { keepKey, newRoundKey, recoverKey, type SignMessage } from "./round-keys.ts";

/** The contract takes at most 20 tickets in one call. */
export const MOST_AT_ONCE = 20;
export const FAUCET = "Get 1,000 test dollars";

export const getDollars = (tools: Tools, address: string, as?: Who, name?: string) =>
  tools.call(`Getting 1,000 test dollars${name ? ` for ${name}` : ""}`, tokenCall("faucet", { to: address }), as);

/** Practice pages fill an account by themselves. Everywhere else a visitor presses the button. */
export async function ensureDollars(tools: Tools, account: Pick<Account, "address" | "name">, need: bigint, as?: Who) {
  const { dollars, hadFaucet } = await readPurse(account.address);
  if (dollars >= need) return;
  if (hadFaucet) {
    throw new Error(`${account.name} has ${money(dollars)} left and this needs ${money(need)}. Get new demo accounts on the Positions page, then try again.`);
  }
  await getDollars(tools, account.address, as, account.name);
}

export interface Draft {
  question: string;
  about: string;
  creatorName: string;
  kind: string;
  photo: string;
  answers: { title: string; why: string; payee?: string }[];
  prize: bigint;
  ticket: bigint;
  grant: bigint;
  /** Seconds from now until each period ends, and until the last moment to pick. */
  closes: [number, number, number];
  decide: number;
}

/** Makes the round key, checks it twice, locks the prize and opens the question. Returns its address. */
export async function openMarket(tools: Tools, creator: string, sign: SignMessage, draft: Draft, as?: Who): Promise<string> {
  const nonce = crypto.getRandomValues(new Uint8Array(32));
  tools.say("Making the key that opens the tickets. The creator signs the same message twice.");
  const key = await newRoundKey(nonce, sign, () => tools.say("First signature done. Now the second one, to compare."));
  tools.say("Both signatures give the same key, so it can always be recovered.");
  await clockReady();
  const { value } = await tools.call("Locking the prize and opening the question", () => {
    const now = Math.floor(chainNow());
    return openCall({
      creator,
      terms: {
        question: draft.question, about: draft.about, creator_name: draft.creatorName, kind: draft.kind, photo: draft.photo,
        key: publicKey(key), nonce, prize: draft.prize, ticket: draft.ticket, grant: draft.grant,
        answers: draft.answers.map(({ title, why, payee }) => ({ title, why, payee })),
        closes: draft.closes.map((seconds) => BigInt(now + seconds)), decide_by: BigInt(now + draft.decide),
      },
    });
  }, as);
  const id = value && scValToNative(value) as string;
  if (!id) throw new Error("The question opened, but Testnet didn't return its address. Look for it on the Positions page.");
  keepKey(id, key);
  return id;
}

/** Seals the tickets in this browser, writes down what they back, and buys them. */
export async function backAnswer(tools: Tools, market: Pick<Market, "id" | "round">, buyer: string, answer: number, count: number, as?: Who, name?: string) {
  const target = { roundKey: market.round.key, market: market.id, buyer };
  const seals = Array.from({ length: count }, () => seal(target, answer));
  // Written down first: if this page closes while Testnet works, the buyer still knows what they backed.
  rememberPicks(market.id, buyer, seals, answer);
  const text = `${name ? `${name} buys` : "Buying"} ${plural(count, "sealed ticket")}`;
  return tools.call(text, marketCall(market.id, "back", { who: buyer, seals }), as);
}

export const addAnswer = (tools: Tools, market: string, by: string, title: string, why: string) =>
  tools.call("Adding your answer", marketCall(market, "add", { by, title, why }));

export const raisePrize = (tools: Tools, market: string, more: bigint) =>
  tools.call(`Adding ${money(more)} to the prize`, marketCall(market, "raise", { more }));

export async function pickAnswers(tools: Tools, market: Market, answers: number[], sign: SignMessage, as?: Who) {
  const key = await recoverKey(market, sign);
  return tools.call("Picking, and handing over the key", marketCall(market.id, "pick", { answers, key: secretToBytes(key) }), as);
}

export const agreeToBeListed = (tools: Tools, market: string, answer: number) =>
  tools.call("Agreeing to be listed", marketCall(market, "agree", { answer }));

export const collect = (tools: Tools, market: string, tickets: number[]) =>
  tools.call("Collecting your money", marketCall(market, "pay_many", { tickets: tickets.slice(0, MOST_AT_ONCE) }));

export const collectAgain = (tools: Tools, market: string, ticket: number) =>
  tools.call("Asking for the same ticket again", marketCall(market, "pay", { ticket }));
