/** Three ways to cheat, played for real on Testnet with the accounts in this browser. */
import type { Market } from "@market/core";
import { Keypair, Operation } from "@stellar/stellar-sdk";
import type { Accounts, Role } from "./accounts.tsx";
import { backAnswer, ensureDollars, openMarket, pickAnswers, type Draft } from "./actions.ts";
import { PRACTICE, marketCall } from "./config.ts";
import { finishMarket } from "./finish.ts";
import { UNIT } from "./format.ts";
import { send } from "./funding.ts";
import type { Tools, Who } from "./job.ts";
import { loadMarket } from "./markets.ts";

export type Attack = "own" | "fakes" | "copy";
interface Person { name: string; address: string; as: Who }
interface Stage { tools: Tools; people: Record<Role, Person>; signAs: Accounts["signAs"]; signerOf: Accounts["signer"] }

const TICKET = 5n * UNIT;
const HONEST = 0;
const TARGET = 1;
const CLOSES: Draft["closes"] = [30, 47, 64];
/** XLM for each throwaway account: test dollars, two tickets and room to spare. */
const FAKE_XLM = "120";

const draft = (question: string): Draft => ({
  question, about: "A practice question for the page Try to cheat.", creatorName: "Creator", kind: PRACTICE, photo: "street",
  answers: ["The honest answer", "The cheat's answer", "A third answer", "A fourth answer"].map((title) => ({ title, why: "" })),
  prize: 60n * UNIT, ticket: TICKET, grant: 0n, closes: CLOSES, decide: 64 + 3_600,
});

async function reload(id: string): Promise<Market> {
  const market = await loadMarket(id);
  if (!market) throw new Error("Testnet didn't return the question. Try again.");
  return market;
}

/** Opens a question, lets `play` buy the tickets, picks an answer and pays everyone. */
async function round(stage: Stage, question: string, pick: number, play: (market: Market) => Promise<void>): Promise<Market> {
  const { tools, people, signAs } = stage;
  const market = await reload(await openMarket(tools, people.creator.address, signAs("creator"), draft(question), "creator"));
  await play(market);
  await tools.until(Number(market.round.closes[2]) + 6, "Waiting for backing to close. The contract refuses an earlier pick.");
  await pickAnswers(tools, market, [pick], signAs("creator"), "creator");
  return finishMarket(await reload(market.id), tools, () => undefined, "creator");
}

const ready = ({ tools, people }: Stage) => Promise.all([
  ensureDollars(tools, people.creator, 60n * UNIT, "creator"),
  ensureDollars(tools, people.backer, 2n * TICKET, "backer"),
  ensureDollars(tools, people.passerby, 2n * TICKET, "passerby"),
]);

async function ownAnswer(stage: Stage): Promise<Market> {
  const { tools, people } = stage;
  await ready(stage);
  return round(stage, "Attack 1: the creator picks its own answer", TARGET, async (market) => {
    tools.say("Backer honestly backs one answer. The creator secretly backs another through a second account, Passer-by.");
    await Promise.all([
      backAnswer(tools, market, people.backer.address, HONEST, 2, "backer", "Backer"),
      backAnswer(tools, market, people.passerby.address, TARGET, 2, "passerby", "The creator's second account"),
    ]);
  });
}

async function fakeAccounts(stage: Stage): Promise<Market> {
  const { tools, people, signerOf } = stage;
  await ready(stage);
  const purse = await signerOf(tools.say, "creator");
  const keys = [Keypair.random(), Keypair.random()];
  tools.say("Making two fake accounts. This takes about 6 seconds.");
  await send(purse, keys.map((key) => Operation.createAccount({ destination: key.publicKey(), startingBalance: FAKE_XLM })));
  const fakes = keys.map((key, index): Person => ({
    name: `Fake account ${index + 1}`, address: key.publicKey(),
    as: { address: key.publicKey(), async sign(tx) { tx.sign(key); return tx; } },
  }));
  try {
    await Promise.all(fakes.map((fake) => ensureDollars(tools, fake, 2n * TICKET, fake.as)));
    return await round(stage, "Attack 2: fake accounts push one answer", HONEST, async (market) => {
      tools.say("Three accounts push the same answer with two tickets each. Backer puts one ticket on another answer.");
      await Promise.all([
        backAnswer(tools, market, people.backer.address, HONEST, 1, "backer", "Backer"),
        ...[people.passerby, ...fakes].map(({ name, address, as }) => backAnswer(tools, market, address, TARGET, 2, as, name)),
      ]);
    });
  } finally {
    // What the fake accounts didn't spend goes back. If this fails, only free test XLM is lost.
    await Promise.all(keys.map((key) => send(key, [Operation.accountMerge({ destination: people.creator.address })]))).catch(() => undefined);
  }
}

async function copiedTicket(stage: Stage): Promise<Market> {
  const { tools, people } = stage;
  await ready(stage);
  return round(stage, "Attack 3: someone copies a sealed ticket", HONEST, async (market) => {
    await backAnswer(tools, market, people.backer.address, HONEST, 1, "backer", "Backer");
    const seal = (await reload(market.id)).tickets[0]?.seal;
    if (!seal) throw new Error("Testnet didn't return the ticket. Try again.");
    tools.say("Passer-by reads Backer's sealed ticket from Testnet and buys an exact copy, without knowing what is inside.");
    await tools.call("Passer-by buys the copied ticket", marketCall(market.id, "back", { who: people.passerby.address, seals: [seal] }), "passerby");
  });
}

const PLAYS: Record<Attack, (stage: Stage) => Promise<Market>> = { own: ownAnswer, fakes: fakeAccounts, copy: copiedTicket };

export async function runAttack(attack: Attack, tools: Tools, { accounts, signAs, signer }: Pick<Accounts, "accounts" | "signAs" | "signer">): Promise<Market> {
  const person = (role: Role): Person => {
    const account = accounts.find(({ id }) => id === role);
    if (!account) throw new Error("The demo accounts are missing. Load the page again.");
    return { name: account.name, address: account.address, as: role };
  };
  await signer(tools.say, "creator");
  return PLAYS[attack]({ tools, signAs, signerOf: signer, people: { creator: person("creator"), backer: person("backer"), passerby: person("passerby") } });
}

