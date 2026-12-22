/** Try to cheat: three real attacks, each on one press, and what each of them cost. */
import type { Market } from "@market/core";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { runAttack, type Attack } from "../lib/attacks.ts";
import { money, plural } from "../lib/format.ts";
import { useJob, type Job } from "../lib/job.ts";
import { useMarket } from "../lib/markets.ts";
import { recall, remember } from "../lib/storage.ts";
import { factsOf, sum } from "../market/facts.ts";
import { Kv, Steps } from "../ui/bits.tsx";

const SAVED = "market.cheat";

interface Result { rows: [string, string][]; why: string }
/** Losses are what an account put in, minus what it got back. */
function resultOf(attack: Attack, market: Market, backer: string): Result | undefined {
  const { payouts, outcome, picks } = factsOf(market, "", undefined, Number.MAX_SAFE_INTEGER);
  if (!payouts || !outcome) return undefined;
  const { ticket, prize } = market.round;
  const loss = (isTheirs: (who: string) => boolean) =>
    sum(market.tickets.map(({ who }, number) => (isTheirs(who) ? ticket - (payouts[number] ?? 0n) : 0n)));
  const honest = loss((who) => who === backer);
  const others = loss((who) => who !== backer);
  if (attack === "own") {
    const creator = prize - outcome.returned + others;
    return {
      rows: [["The cheating creator lost", money(creator)], ["The honest backer lost", money(honest)]],
      why: "It failed because the winnings come out of the creator's own prize, and part of that prize is always destroyed. Cheating cost the creator at least as much as it cost the honest side.",
    };
  }
  if (attack === "fakes") {
    const count = market.tickets.filter(({ who }) => who !== backer).length;
    return {
      rows: [[`${plural(count, "ticket")} from 3 accounts lost`, money(others)], ["The one honest ticket won", money(-honest)]],
      why: "It failed because the crowd doesn't decide. The creator does, and every ticket on another answer loses half, however many there are.",
    };
  }
  return {
    rows: [["The copied ticket opened to", picks[1] === null ? "no real answer" : "an answer"], ["The copier lost", money(others)], ["The original won", money(-honest)]],
    why: "It failed because the seal is tied to the buyer's own address. In anyone else's hands, the same bytes open to nonsense.",
  };
}

const TRICKS: { id: Attack; title: string; text: string }[] = [
  { id: "own", title: "The creator picks its own answer", text: "The creator secretly backs an answer through a second account, then picks it and collects the winnings." },
  { id: "fakes", title: "Fake accounts push one answer", text: "One person makes three accounts and puts six tickets on the same answer, to make it look like the crowd's favourite." },
  { id: "copy", title: "Someone copies a sealed ticket", text: "A rival can't read a ticket, so they buy an exact copy of it and hope to win with it." },
];

function Outcome({ attack, id, backer }: { attack: Attack; id: string; backer: string }) {
  const { value: market, error } = useMarket(id);
  const result = market && resultOf(attack, market, backer);
  if (!result) return <p className="dim">{error || (market === null ? "That question is gone from Testnet. Run it again." : "Reading the result from Testnet")}</p>;
  return <><Kv rows={result.rows} /><p>{result.why}</p><Link className="tx" to={`/m/${id}/receipts`}>Every ticket and transaction</Link></>;
}

function Trick({ order, trick, job, running, first, saved, backer, onRun }: {
  order: number; trick: typeof TRICKS[number]; job: Job; running: boolean; first: boolean; saved: string | undefined; backer: string; onRun: () => void;
}): ReactNode {
  const mine = running && (job.lines.length > 0 || job.error);
  return (
    <section className="trick">
      <div>
        <span className="k">Attack {order}</span><h2>{trick.title}</h2><p>{trick.text}</p>
        <button className={`b ${first ? "b-y" : "b-o"}`} onClick={onRun} disabled={job.busy}>{running && job.busy ? "Running on Testnet" : saved ? "Run it again" : "Run this attack"}</button>
        {mine && <Steps job={job} />}
      </div>
      <div>{saved && !(running && job.busy) ? <Outcome attack={trick.id} id={saved} backer={backer} /> : <p className="dim">{running && job.busy ? "The result appears here once the contract has paid everyone." : "Nothing has run yet. It takes about a minute and a half."}</p>}</div>
    </section>
  );
}

type Saved = Partial<Record<Attack, { market: string; backer: string }>>;

export default function Cheat() {
  const demo = useAccounts();
  const job = useJob();
  const [saved, setSaved] = useState<Saved>(() => recall<Saved>(SAVED, {}));
  const [running, setRunning] = useState<Attack>();
  const backer = demo.accounts.find(({ id }) => id === "backer")?.address ?? "";
  const run = async (attack: Attack) => {
    setRunning(attack);
    const market = await job.run((tools) => runAttack(attack, tools, demo));
    if (!market) return;
    const next = { ...saved, [attack]: { market: market.id, backer } };
    setSaved(next);
    remember(SAVED, next);
  };
  const first = TRICKS.find(({ id }) => !saved[id])?.id;
  return (
    <>
      <div className="title pad"><h1>Try to cheat</h1></div>
      <div className="lead pad">
        <p>Three attacks, each on one press. They are real: every line is a transaction on Testnet, sent by the demo accounts in this browser, and the result is read back from the contract.</p>
        <p>One thing they can't show away: a dishonest creator can still waste other people's money. It can't take it, and it loses at least as much itself, but honest backers do lose half.</p>
      </div>
      {TRICKS.map((trick, index) => (
        <Trick key={trick.id} order={index + 1} trick={trick} job={job} running={running === trick.id} first={trick.id === first && !job.busy}
          saved={saved[trick.id]?.market} backer={saved[trick.id]?.backer ?? ""} onRun={() => void run(trick.id)} />
      ))}
    </>
  );
}
