/** Try it in a minute: one real private question on Testnet, seen by three people in turn. */
import type { Market } from "@market/core";
import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ROLES, useAccounts, type Account, type Role } from "../lib/accounts.tsx";
import { backAnswer, ensureDollars, openMarket, type Draft } from "../lib/actions.ts";
import { useNow } from "../lib/clock.ts";
import { PRACTICE } from "../lib/config.ts";
import { UNIT, money } from "../lib/format.ts";
import { useJob } from "../lib/job.ts";
import { loadMarket, useMarket } from "../lib/markets.ts";
import { recall, remember } from "../lib/storage.ts";
import { factsOf, payoutOf } from "../market/facts.ts";
import { MarketView } from "../market/view.tsx";
import { Face, Steps, Trouble } from "../ui/bits.tsx";

const SAVED = "market.try";
const TICKET = 5n * UNIT;
const DRAFT: Draft = {
  question: "Where should the practice coffee cart go?",
  about: "A practice question with short periods. It is real: the prize is locked on Testnet and the tickets are sealed. Only the money is worthless.",
  creatorName: "Creator", kind: PRACTICE, photo: "cart",
  answers: [
    { title: "The ferry terminal", why: "Two boats an hour, and the only drink there is a vending machine." },
    { title: "The university gate", why: "Steady all week, dead in the holidays." },
    { title: "Outside the cinema", why: "Two rushes a night, both of them cold and late." },
    { title: "Inside the night market", why: "Four hundred people eat there and nobody sells anything hot to drink." },
  ],
  prize: 60n * UNIT, ticket: TICKET, grant: 0n, closes: [45, 60, 75], decide: 75 + 3_600,
};
/** What Passer-by backs. The visitor finds out like everyone else, after the pick. */
const PASSERBY_BACKS = 1;

const STEPS = ["Back an answer", "Look as a rival", "Look as the creator", "Pick", "Everyone is paid"];
const hex = (bytes: Uint8Array) => Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

interface Hint { step: number; title: string; text: string; next?: { label: string; press: () => void }; code?: string }

function Guide({ hint }: { hint: Hint }) {
  const { account } = useAccounts();
  return (
    <>
      <ol className="steps pad only">{STEPS.map((name, index) => <li key={name} aria-current={hint.step === index ? "step" : undefined}>{index + 1}. {name}</li>)}</ol>
      <section className="guide pad" aria-live="polite">
        <Face address={account.address} size={56} />
        <div><span className="k">You are {account.name}</span><h2>{hint.title}</h2><p>{hint.text}</p>{hint.code && <code>{hint.code}</code>}</div>
        {hint.next && <button className="b b-y" onClick={hint.next.press}>{hint.next.label}</button>}
      </section>
    </>
  );
}

function Practice({ market, put, onAgain, took }: { market: Market; put: (market: Market) => void; onAgain: () => void; took: string }) {
  const { account, accounts, choose, purse } = useAccounts();
  const now = useNow();
  const facts = factsOf(market, account.address, undefined, now);
  const { phase } = facts;
  const backer = accounts.find(({ id }) => id === "backer")?.address ?? "";
  const ticket = market.tickets.find(({ who }) => who === backer);
  const [seenAsRival, setSeenAsRival] = useState(false);
  const at = account.id;
  const switchTo = (id: Role) => ({
    label: `Switch to ${ROLES.find((role) => role.id === id)?.name}`,
    press: () => { if (at === "passerby") setSeenAsRival(true); choose(id); },
  });
  const seconds = Math.max(0, Math.ceil(Number(market.round.closes[2]) - now));
  const again = { label: "Open another question", press: onAgain };

  const hint = ((): Hint => {
    if (phase === "finished") {
      const mine = facts.mine.length ? ` This account got ${money(payoutOf(facts, facts.mine))} for its ticket${purse ? `, and now has ${money(purse.dollars)}` : ""}.` : "";
      return {
        step: 4, title: "Every ticket is open and everyone is paid",
        text: `The contract opened the tickets by itself, and it now holds exactly zero.${mine}${took}`,
        ...(at === "backer" ? { next: again } : { next: switchTo("backer") }),
      };
    }
    if (phase === "missed" || phase === "refunding" || phase === "refunded") return { step: 3, title: "Nobody picked in time", text: "The creator had an hour. Now every ticket goes back whole, and the prize is destroyed.", next: again };
    if (phase === "opening" || phase === "paying") return { step: 4, title: "The contract is opening the tickets", text: "The pick handed over the key. Now the contract opens every ticket in public, pays everyone and settles. Each line in the panel is a real transaction. This takes about 20 seconds." };
    if (!ticket) {
      if (phase === "choosing") return { step: 0, title: "Backing closed before you bought a ticket", text: "Practice questions close after 75 seconds. Open another one, which takes about 10 seconds.", next: again };
      return at === "backer"
        ? { step: 0, title: "Select an answer, then press Seal 1 ticket for $5", text: `Your ticket is sealed on this device before it is sent. Backing closes in ${seconds} seconds.` }
        : { step: 0, title: "Backer goes first", text: "Switch to Backer to seal a ticket.", next: switchTo("backer") };
    }
    if (phase === "open" && !seenAsRival) {
      return at === "passerby"
        ? { step: 1, title: "You can see that Backer joined, and not what they chose", text: "This is Backer's whole ticket, as it is stored on Testnet. Nobody but the creator can turn it into an answer.", ...(ticket.seal && { code: hex(ticket.seal.hidden) }), next: switchTo("creator") }
        : { step: 1, title: "Your ticket is sealed", text: "Now look at the same question as a rival would.", next: switchTo("passerby") };
    }
    if (at !== "creator") return { step: phase === "open" ? 2 : 3, title: phase === "open" ? "Now look as the one who asked" : "Backing has closed", text: phase === "open" ? "Only the creator has the key." : "The creator can pick now.", next: switchTo("creator") };
    return phase === "open"
      ? { step: 2, title: "Only you can read the tickets", text: `The count beside each answer is yours alone. The contract refuses a pick while backing is open, so you can pick in ${seconds} seconds.` }
      : { step: 3, title: "Select an answer, then press Pick this answer", text: "Pick whichever you like. Everyone who backed it wins, and everyone else gets half back." };
  })();
  return <><Guide hint={hint} /><MarketView key={market.id} market={market} put={put} guided /></>;
}

export default function Try() {
  const { accounts, choose, signer, signAs, refreshPurse } = useAccounts();
  const [id, setId] = useState(() => recall<string>(SAVED, ""));
  const opening = useJob();
  const rival = useJob();
  const { value: market, error, refresh, put } = useMarket(id);
  const show = (fresh: Market) => {
    if (fresh.state.settled) setEnded((before) => before ?? Date.now());
    put(fresh);
  };
  const [started, setStarted] = useState<number>();
  const [ended, setEnded] = useState<number>();
  const finished = market?.state.settled === true;
  const address = useCallback((role: Role) => accounts.find((account) => account.id === role) ?? accounts[0] as Account, [accounts]);
  const top = useRef<HTMLDivElement>(null);

  // A practice question belongs to the accounts that played it.
  const stale = market && !accounts.some((account) => account.address === market.round.creator);
  const forget = useCallback(() => { setId(""); remember(SAVED, ""); setStarted(undefined); setEnded(undefined); }, []);

  const start = async () => {
    forget();
    choose("backer");
    const begun = Date.now();
    const opened = await opening.run(async (tools) => {
      await signer(tools.say, "creator");
      await Promise.all(([["creator", DRAFT.prize], ["backer", TICKET], ["passerby", TICKET]] as const)
        .map(([role, need]) => ensureDollars(tools, address(role), need, role)));
      const made = await openMarket(tools, address("creator").address, signAs("creator"), DRAFT, "creator");
      await refreshPurse();
      return loadMarket(made);
    });
    if (!opened) return;
    setStarted(begun);
    remember(SAVED, opened.id);
    setId(opened.id);
    top.current?.scrollIntoView();
    // A second person joins, so there is something to lose or to share.
    void rival.run((tools) => backAnswer(tools, opened, address("passerby").address, PASSERBY_BACKS, 1, "passerby")).then(refresh);
  };

  const took = started && ended ? ` It took ${Math.floor((ended - started) / 60_000)} min ${Math.floor((ended - started) / 1_000 % 60)} s from your first press.` : "";
  const intro = !id || stale;
  return (
    <div ref={top}>
      {intro && (
        <>
          <div className="title pad"><h1>Try it in a minute</h1></div>
          <div className="lead pad">
            <p>One press opens a real private question on Testnet. You play three people, one after the other, and see what each of them can see. You need no wallet and no money.</p>
            <p>Backing stays open for 75 seconds, so the whole thing takes a little over two minutes.</p>
            <button className="b b-y" onClick={() => void start()} disabled={opening.busy}>{opening.busy ? "Opening it on Testnet" : "Open a practice question"}</button>
          </div>
          {(opening.lines.length > 0 || opening.error) && <div className="run"><Steps job={opening} /></div>}
          <div className="cast">{ROLES.map(({ id: role, name }) => (
            <div key={role}><Face address={address(role).address} size={56} /><h2>{name}</h2>
              {{ backer: "Has a hunch. Seals a ticket on one answer.", creator: "Asked the question and locked the prize. Reads every ticket and picks.", passerby: "Anyone else, such as a rival. Sees that people joined, and nothing more." }[role]}</div>
          ))}</div>
        </>
      )}
      {!intro && market && !stale && <Practice key={market.id} market={market} put={show} onAgain={() => void start()} took={took} />}
      {!intro && !market && (error ? <Trouble text={error} retry={() => void refresh()} />
        : market === null ? <div className="none"><p>That practice question is gone.</p><button className="tx" onClick={forget}>Start again</button></div>
        : <div className="none" role="status">Reading your practice question from Testnet</div>)}
      {finished && <Link className="see pad" to="/cheat">Next: try to cheat</Link>}
    </div>
  );
}
