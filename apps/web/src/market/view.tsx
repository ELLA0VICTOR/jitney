/** One market: the question, who joined, every answer and the panel. */
import { mostEarned, type Market } from "@market/core";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import {
  MOST_AT_ONCE, addAnswer, backAnswer, collect, collectAgain, getDollars, pickAnswers, raisePrize,
} from "../lib/actions.ts";
import { useCreated } from "../lib/ages.ts";
import { useNow } from "../lib/clock.ts";
import { PRACTICE, SAMPLES } from "../lib/config.ts";
import { finishMarket } from "../lib/finish.ts";
import { ago, longLeft, money, plural, short } from "../lib/format.ts";
import { useJob, type Tools } from "../lib/job.ts";
import { isHidden, loadMarket } from "../lib/markets.ts";
import { knownKey, recoverKey } from "../lib/round-keys.ts";
import { calm } from "../landing/motion.ts";
import { Crowd, Face, Photo } from "../ui/bits.tsx";
import { Icon } from "../ui/icons.tsx";
import { AddDialog, PickDialog } from "./dialogs.tsx";
import { Envelopes } from "./envelopes.tsx";
import { Most } from "./cell.tsx";
import { crowdLine, factsOf, mineOn, mostPicks, titleOf, titlesOf, type Facts } from "./facts.ts";
import { Panel, type Sealed } from "./panel.tsx";

const DAY = 86_400;
const FEW = 12;

function stateLine({ phase, full, market }: Facts): [string, string] {
  const word = {
    open: full ? "Full for now" : "", choosing: "Being decided", opening: "Winner picked, opening the tickets",
    paying: "Winner picked, paying everyone", finished: "Winner picked", missed: "Never picked", refunding: "Never picked, paying everyone back", refunded: "Refunded",
  }[phase];
  const sample = SAMPLES.has(market.id) ? "Sample question, opened by us" : "";
  return [market.state.revealed ? "ok" : "", [word, sample].filter(Boolean).join(" · ")];
}

/** After the pick: were the winners real people, or accounts made for this question? */
function NewAccounts({ facts }: { facts: Facts }) {
  const { market, outcome, picks } = facts;
  const right = outcome ? market.tickets.filter((_, number) => { const pick = picks[number]; return typeof pick === "number" && market.state.picked.includes(pick); }) : [];
  const created = useCreated([...new Set(right.map(({ who }) => who))].sort());
  if (!right.length || !created) return null;
  const young = right.filter(({ who, bought_at }) => { const born = created.get(who); return born !== undefined && Number(bought_at) - born < DAY; }).length;
  const unknown = right.filter(({ who }) => created.get(who) === undefined).length;
  if (young * 2 <= right.length && !unknown) return null;
  return (
    <p className="note pad">
      {young * 2 > right.length && <><b>Look twice at this one.</b> {young} of {plural(right.length, "winning ticket")} came from accounts less than a day old when they bought. {market.texts.kind === PRACTICE ? "That is expected here, because demo accounts are new. " : "One person can hold many accounts. "}</>}
      {unknown > 0 && `The age of the accounts behind ${plural(unknown, "winning ticket")} is unknown.`}
    </p>
  );
}

function Joined({ facts, me }: { facts: Facts; me: string }) {
  const { market, asked, canRead, phase } = facts;
  const people = new Set(market.tickets.map(({ who }) => who)).size;
  const count = <b>{people === 1 ? "1 person has" : `${people} people have`} joined.</b>;
  return (
    <div className="join pad">
      {people > 0 && <Crowd tickets={market.tickets} me={me} most={7} size={32} />}
      <p>
        {market.state.revealed && facts.outcome ? <><b>Every ticket is open.</b> {crowdLine(facts)}</>
          : market.state.revealed ? <>{count} The contract is opening their tickets now.</>
          : !people ? "Nobody has joined yet."
          : asked ? <>{count} {canRead ? "Only you can open their tickets." : "Only you can open their tickets, with your signature."}</>
          : <>{count} {phase === "refunded" || phase === "refunding" ? "What they chose was never opened." : "Nobody can see what they chose."}</>}
      </p>
    </div>
  );
}

function Answers({ facts, me, selected, onSelect }: { facts: Facts; me: string; selected: number[]; onSelect: (answer: number) => void }) {
  const { market, asked, canRead, counts, phase, now } = facts;
  const { picked, revealed } = market.state;
  const grant = market.round.grant > 0n;
  const canSelect = phase === "open" && !asked || phase === "choosing" && asked && canRead;
  const order = market.answers.map((_, answer) => answer).filter((answer) => !isHidden(market.id, answer) || picked.includes(answer));
  if (canRead) order.sort((a, b) => Number(picked.includes(b)) - Number(picked.includes(a)) || (counts[b] ?? 0) - (counts[a] ?? 0));
  const most = Math.max(1, ...counts);
  return (
    <div className="answers pad">
      {order.map((answer) => {
        const { title, why, by, payee, agreed } = market.answers[answer] as Market["answers"][number];
        const mine = mineOn(facts, answer);
        const isSelected = selected.includes(answer);
        const waiting = grant && !agreed;
        const mayAgree = waiting && payee === me && now < Number(market.round.closes[0]);
        const notes = [
          revealed && picked.includes(answer) && `Picked by ${asked ? "you" : "the creator"}`,
          mine > 0 ? `You have ${plural(mine, "ticket")} here` : by === me && !asked && "You added this",
          waiting && "Hasn't agreed to be listed, so it can't be picked yet",
        ].filter(Boolean).join(" · ");
        const hidden = isHidden(market.id, answer);
        return (
          <div className={`ans ${isSelected ? "sel" : ""} ${canSelect ? "can" : ""} ${picked.includes(answer) ? "won" : ""}`} key={answer} style={{ "--share": canRead ? (counts[answer] ?? 0) / most : 0 }}>
            <div>
              <h3>{hidden ? titleOf(market, answer) : title}</h3>{why && !hidden && <p>{why}</p>}{notes && <em>{notes}</em>}
              {mayAgree && <Link className="tx" to={`/m/${market.id}/agree`}>This is you. Agree to be listed</Link>}
            </div>
            <div className="ae">
              {canRead && <span className="ct">{counts[answer] ?? 0}<small>{counts[answer] === 1 ? "ticket" : "tickets"}</small></span>}
              {canSelect && <button className="b b-o" onClick={() => onSelect(answer)} aria-pressed={isSelected} aria-label={`Select ${title}`} disabled={asked && waiting}>{isSelected ? "Selected" : "Select"}</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Tickets({ facts, me }: { facts: Facts; me: string }) {
  const { market, picks, payouts, now } = facts;
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const total = market.tickets.length;
  if (!total) return null;
  const latest = market.tickets.map((ticket, number) => ({ ...ticket, number })).reverse();
  const shown = all ? latest : latest.slice(0, FEW);
  return (
    <>
      <button className="see pad" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? "Latest tickets" : total === 1 ? "See the ticket" : `See all ${total} tickets`}<Icon name={open ? "up" : "down"} /></button>
      {open && (
        <ul className="act pad">
          {shown.map(({ who, seal, number, bought_at }) => {
            const pick = picks[number];
            const payout = market.state.revealed ? payouts?.[number] : undefined;
            const answer = typeof pick === "number" ? <b>{titleOf(market, pick)}</b> : null;
            return (
              <li key={number}>
                <Face address={who} size={28} />
                <span>{who === me ? "You" : short(who)} {!answer ? pick === null ? "backed no real answer" : "sealed a ticket" : <>{seal ? "backed" : "added and backed"} {answer}</>}</span>
                <time>{payout === undefined ? ago(now - Number(bought_at)) : `got ${money(payout)}`}</time>
              </li>
            );
          })}
          {!all && total > FEW && <li><button className="tx" onClick={() => setAll(true)}>Show the other {total - FEW}</button></li>}
        </ul>
      )}
    </>
  );
}

export interface MarketViewProps { market: Market; put: (market: Market) => void; guided?: boolean; first?: number | undefined }

export function MarketView({ market, put, guided = false, first }: MarketViewProps) {
  const { account, purse, isDemo, signMessage } = useAccounts();
  const { address } = account;
  const { id, round, state, texts } = market;
  const now = useNow();
  const job = useJob();
  const panel = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState(first);
  const [chosen, setChosen] = useState<number[]>([]);
  const [count, setCount] = useState(1);
  const [more, setMore] = useState(10);
  const [sealed, setSealed] = useState<Sealed>();
  const [raised, setRaised] = useState(false);
  const [dialog, setDialog] = useState<"add" | "pick">();
  const [key, setKey] = useState(() => knownKey(id));
  const facts = factsOf(market, address, round.creator === address ? key ?? knownKey(id) : undefined, now);
  const { asked, phase, full, canRead } = facts;

  // Another person at the same screen starts with nothing selected.
  const { clear } = job;
  const [seenAs, setSeenAs] = useState(address);
  if (seenAs !== address) {
    setSeenAs(address);
    setSelected(undefined); setChosen([]); setSealed(undefined); setRaised(false); setDialog(undefined);
  }
  useEffect(() => { clear(); }, [address, clear]);
  // A demo creator signs without being asked, so their tickets are readable straight away.
  useEffect(() => {
    if (asked && isDemo && !canRead) recoverKey(market, signMessage).then(setKey, () => undefined);
  }, [asked, canRead, isDemo, market, signMessage]);

  /** Runs one action, then shows the market as it is afterwards. */
  const act = async <T,>(work: (tools: Tools) => Promise<T>) => {
    const result = await job.run(async (tools) => {
      const value = await work(tools);
      const fresh = await loadMarket(id);
      if (fresh) put(fresh);
      return { value };
    });
    return result !== undefined;
  };
  const buy = async () => {
    if (selected === undefined) return;
    const most = Math.min(count, facts.room, MOST_AT_ONCE, purse ? Number(purse.dollars / round.ticket) : 1);
    if (await act((tools) => backAnswer(tools, market, address, selected, most))) {
      setSealed({ answer: selected, count: most, open: false });
      setSelected(undefined);
      setCount(1);
    }
  };
  const add = async (title: string, why: string) => {
    setDialog(undefined);
    if (await act((tools) => addAnswer(tools, id, address, title, why))) {
      setSelected(undefined);
      setSealed({ answer: state.answers, count: 1, open: true });
    }
  };
  const pick = async () => {
    setDialog(undefined);
    scrollTo({ top: guided ? scrollY : 0 });
    await act(async (tools) => {
      // Testnet's ledgers can be a few seconds behind the clock.
      await tools.until(Number(round.closes[2]) + 6, "Waiting for Testnet's clock to pass the closing time.");
      await pickAnswers(tools, market, chosen, signMessage);
      const picked = await loadMarket(id);
      if (picked) { put(picked); await finishMarket(picked, tools, put); }
    });
    setChosen([]);
  };
  const select = (answer: number) => {
    if (!asked) { setSealed(undefined); setSelected(selected === answer ? undefined : answer); return; }
    const most = mostPicks(market);
    setChosen(chosen.includes(answer) ? chosen.filter((other) => other !== answer) : [...chosen, answer].slice(-most));
  };

  const [tone, line] = stateLine(facts);
  const live = phase === "open";
  const canAdd = live && now < Number(round.closes[1]);
  const marked = asked ? chosen : selected === undefined || !live ? [] : [selected];
  const unpaid = facts.mine.filter((number) => !market.tickets[number]?.paid);
  return (
    <>
      <div className="two"><div className="main">
        <div className="head pad"><Photo name={texts.photo} /><div>
          {line && <p className={`stat ${tone}`}>{line}</p>}
          <h1>{texts.question}</h1>
          <p className="by"><Face address={round.creator} size={28} /><Link to={`/creator/${round.creator}`}>{asked ? "Asked by you" : texts.creator_name || short(round.creator)}</Link></p>
        </div></div>
        <div className="facts pad">
          <div className="big"><small>{state.cancelled || phase === "missed" ? "Prize, destroyed" : "Prize"}</small><b>{money(round.prize)}</b></div>
          <div><small>Staked</small><b>{money(facts.staked)}</b></div>
          {live
            ? <><div><small>Tickets left</small><b>{facts.room}</b></div><div><small>Closes in</small><b>{longLeft(Number(round.closes[2]) - now)}</b></div></>
            : <><div><small>Tickets</small><b>{state.tickets}</b></div><div><small>One ticket</small><b>{money(round.ticket)}</b></div></>}
        </div>
        {!state.cancelled && phase !== "missed" && <p className="mo pad"><Most ticket={round.ticket} most={mostEarned(market)} over={state.revealed !== null} /> on top of its price. The unused part of the prize {state.revealed ? "went" : "goes"} back to the creator.</p>}
        <Envelopes facts={facts} />
        <Joined facts={facts} me={address} />
        <NewAccounts facts={facts} />
        {(texts.about || round.grant > 0n) && <div className="about pad"><p>{texts.about}{round.grant > 0n && ` The picked project is also paid ${money(round.grant)}, locked with the prize.`}</p></div>}
        <div className="ah pad"><h2>Answers</h2>
          {live && !asked && !full && !guided && (canAdd
            ? <button className="tx" onClick={() => setDialog("add")} disabled={job.busy}>{round.grant > 0n ? "Add yourself" : "Add an answer"}</button>
            : <span className="dim small">Adding has closed</span>)}
        </div>
        <Answers facts={facts} me={address} selected={marked} onSelect={select} />
        <Tickets facts={facts} me={address} />
        <Link className="see pad" to={`/m/${id}/receipts`}>Receipts, with every transaction<Icon name="arrow" /></Link>
      </div><aside><div className="side pan" ref={panel}>
        <Panel facts={facts} purse={purse} job={job} guided={guided} selected={selected} chosen={chosen} count={count} more={more} sealed={sealed} raised={raised}
          setCount={setCount} setMore={(tickets) => { setMore(Math.max(5, tickets)); setRaised(false); }}
          onDollars={() => void act((tools) => getDollars(tools, address))}
          onBack={() => void buy()}
          onMore={() => { setSealed(undefined); setCount(1); job.clear(); }}
          onRaise={() => void act((tools) => raisePrize(tools, id, BigInt(more) * round.ticket)).then(setRaised)}
          onRead={() => void job.run(async () => setKey(await recoverKey(market, signMessage)))}
          onPick={() => setDialog("pick")}
          onFinish={() => void act((tools) => finishMarket(market, tools, put))}
          onCollect={() => void act((tools) => collect(tools, id, unpaid))}
          onCollectAgain={() => void act((tools) => collectAgain(tools, id, facts.mine[0] ?? 0))} />
      </div></aside></div>
      {marked.length > 0 && !job.busy && (
        <div className="dock on"><strong>{titlesOf(market, marked)}</strong>
          <button className="b b-y" onClick={() => panel.current?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" })}>{asked ? "Pick this" : full ? "Full for now" : "Back this"}</button></div>
      )}
      {dialog === "add" && <AddDialog market={market} onAdd={(title, why) => void add(title, why)} onClose={() => setDialog(undefined)} />}
      {dialog === "pick" && <PickDialog facts={facts} chosen={chosen} onPick={() => void pick()} onClose={() => setDialog(undefined)} />}
    </>
  );
}
