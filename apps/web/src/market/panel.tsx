/** The one panel beside a market. It always says where you stand and what you can do next. */
import { mostFor, outcomeOf, periodOf, type Market } from "@market/core";
import { Link } from "react-router-dom";
import { FAUCET, MOST_AT_ONCE } from "../lib/actions.ts";
import type { Purse } from "../lib/accounts.tsx";
import { money, plural, when } from "../lib/format.ts";
import type { Job } from "../lib/job.ts";
import { Kv, Steps } from "../ui/bits.tsx";
import { Icon } from "../ui/icons.tsx";
import { mineOn, mostPicks, payoutOf, titleOf, titlesOf, type Facts } from "./facts.ts";

export interface Sealed { answer: number; count: number; open: boolean }

export interface PanelProps {
  facts: Facts;
  purse: Purse | undefined;
  job: Job;
  /** On the practice page the prize stays as it is. */
  guided: boolean;
  selected: number | undefined;
  chosen: number[];
  count: number;
  more: number;
  sealed: Sealed | undefined;
  raised: boolean;
  setCount: (count: number) => void;
  setMore: (tickets: number) => void;
  onDollars: () => void;
  onBack: () => void;
  onMore: () => void;
  onRaise: () => void;
  onRead: () => void;
  onPick: () => void;
  onFinish: () => void;
  onCollect: () => void;
  onCollectAgain: () => void;
}

const by = ({ texts }: Market) => texts.creator_name || "The creator";

function RoomLine({ market, room, staked, full }: Facts) {
  return <p className="sub">{money(market.round.prize)} prize · {money(staked)} staked · {full ? "no tickets left" : `${plural(room, "ticket")} left`}</p>;
}

function YourTickets({ facts }: { facts: Facts }) {
  const { market, mine, picks } = facts;
  if (!mine.length) return null;
  const rows = market.answers.map((_, answer) => [answer, mineOn(facts, answer)] as const).filter(([, count]) => count);
  const unknown = mine.filter((number) => picks[number] === undefined).length;
  const price = (count: number) => `${count} for ${money(BigInt(count) * market.round.ticket)}`;
  return (
    <div className="yt">
      <h3>Your tickets</h3>
      {rows.map(([answer, count]) => <div key={answer}><span>{titleOf(market, answer)}</span><b>{price(count)}</b></div>)}
      {unknown > 0 && <div><span>Sealed on another device</span><b>{price(unknown)}</b></div>}
      {!market.state.revealed && <p className="fine">What you backed is written down in this browser only. Nobody else but the creator can read it.</p>}
    </div>
  );
}

/** One button, or the reason why this account can't buy anything. */
function NoDollars({ purse, need, onDollars, busy }: { purse: Purse; need: bigint; onDollars: () => void; busy: boolean }) {
  if (!purse.hadFaucet) {
    return (
      <>
        <button className="b b-y b-w" onClick={onDollars} disabled={busy}>{busy ? "Getting them" : FAUCET}</button>
        <p className="fine">This account has no test dollars yet. They are free, worth nothing, and each account gets them once.</p>
      </>
    );
  }
  return <p className="fine">This account has {money(purse.dollars)} left, and this needs {money(need)}. <Link className="tx" to="/positions">Get new demo accounts</Link></p>;
}

function CreatorPanel(props: PanelProps) {
  const { facts, purse, job, guided, chosen, more, setMore, raised, onRaise, onRead, onPick, onDollars } = props;
  const { market, phase, full, room, canRead, picks } = facts;
  const { round } = market;
  const extra = BigInt(more) * round.ticket;
  if (!canRead) {
    return (
      <>
        <h2>Only you can read these tickets</h2>
        <p className="sub">Sign one message with the wallet that asked. The signature makes the key again, and the key never leaves this page.</p>
        <button className="b b-y b-w" onClick={onRead} disabled={job.busy}>Read the tickets</button>
      </>
    );
  }
  if (phase === "open") {
    return (
      <>
        <h2>{full ? "Full for now" : "Tickets are still coming in"}</h2><RoomLine {...facts} />
        {!guided && purse && purse.dollars < extra && purse.dollars < round.ticket * 5n && <NoDollars purse={purse} need={extra} onDollars={onDollars} busy={job.busy} />}
        {!guided && (!purse || purse.dollars >= round.ticket * 5n) && (
          <>
            <div className="amt">
              <button onClick={() => setMore(more - 5)} aria-label="Less"><Icon name="minus" /></button>
              <label><output className="big" aria-live="polite">{money(extra)}</output></label>
              <button onClick={() => setMore(more + 5)} aria-label="More"><Icon name="plus" /></button>
            </div>
            <button className="b b-y b-w" onClick={onRaise} disabled={job.busy || !purse || purse.dollars < extra}>{job.busy ? "Adding" : "Add to the prize"}</button>
            <p className="fine" role="status">{raised ? `Added. There is room for ${plural(room, "more ticket")} now.` : `Makes room for ${more} more tickets. You can't take it back out.`}</p>
          </>
        )}
        <Kv rows={[["Closes", when(round.closes[2])], ["Pick before", when(round.decide_by)]]} />
      </>
    );
  }
  if (!chosen.length) {
    return (
      <>
        <h2>Select the winning answer</h2>
        <p className="sub">You have until {when(round.decide_by)}. If you never pick, every ticket goes back whole and you lose the prize.</p>
        <button className="b b-y b-w" disabled>Pick a winner</button>
      </>
    );
  }
  const { right, payouts, returned } = outcomeOf(market, chosen, picks.map((pick) => pick ?? null));
  const prize = payouts.filter((amount) => amount >= round.ticket).reduce((all, amount) => all + amount - round.ticket, 0n);
  return (
    <>
      <small>You are picking</small><h2>{titlesOf(market, chosen)}</h2>
      <Kv rows={[["Winning tickets", `${right} of ${market.tickets.length}`], ["Prize paid to them", money(prize)], ["Everyone else", "gets half back"], ["Back to you", money(returned)]]} />
      <button className="b b-y b-w" onClick={onPick} disabled={job.busy}>{job.busy ? "Picking" : `Pick ${chosen.length > 1 ? "these answers" : "this answer"}`}</button>
      <p className="fine">{mostPicks(market) > 1 && "Two answers that say the same thing? Select both. "}A pick cannot be undone.</p>
    </>
  );
}

/** After the pick, while tickets are opened and paid, or after the creator missed the date. */
function UnfinishedPanel({ facts, job, onFinish, onCollect }: PanelProps) {
  const { market, phase, mine } = facts;
  const { opened, tickets, paid } = market.state;
  const owed = mine.filter((number) => !market.tickets[number]?.paid);
  const amount = phase === "paying" || phase === "refunding" ? payoutOf(facts, owed) : 0n;
  const [title, text, press] = {
    missed: ["The creator never picked", `The date passed on ${when(market.round.decide_by)}. Anyone can send every ticket back whole now, and the prize is destroyed.`, "Refund everyone"],
    opening: ["The contract is opening the tickets", `${opened} of ${tickets} are open. Anyone can press Continue, not only the creator.`, "Continue"],
    paying: ["Every ticket is open", `${paid} of ${tickets} are paid. Anyone can press Continue, not only the creator.`, "Continue"],
    refunding: ["Every ticket goes back whole", `${paid} of ${tickets} are paid back. Anyone can press Continue.`, "Continue"],
  }[phase as "missed" | "opening" | "paying" | "refunding"];
  if (job.busy) return <><h2>{title}</h2><p className="sub">These are real transactions on Testnet, one after the other.</p></>;
  return (
    <>
      <h2>{title}</h2><p className="sub">{text}</p>
      {amount > 0n && <button className="b b-y b-w" onClick={onCollect}>Collect {money(amount)}</button>}
      <button className={`b ${amount > 0n ? "b-o" : "b-y"} b-w`} onClick={onFinish}>{amount > 0n ? "Pay everyone" : press}</button>
    </>
  );
}

function FinishedPanel({ facts, job, onCollectAgain }: PanelProps) {
  const { market, phase, mine, outcome, asked, picks } = facts;
  const { round, state } = market;
  const refunded = phase === "refunded";
  if (asked && refunded) return <><h2>You never picked</h2><p className="sub">Every ticket went back whole, and the prize was destroyed.</p></>;
  const total = outcome && (
    <Kv rows={[
      ["Winning tickets", `${outcome.right} of ${state.tickets}`],
      ["Prize paid to them", money(outcome.payouts.reduce((all, amount) => all + amount, 0n)
        - BigInt(outcome.right) * round.ticket - BigInt(state.tickets - outcome.right) * (round.ticket / 2n))],
      round.grant > 0n && ["Grant, paid at the pick", money(round.grant)],
      [asked ? "Back to you" : "Back to the creator", money(outcome.returned)],
      ["Destroyed", money(outcome.destroyed)],
    ]} />
  );
  if (asked) return <><small>You picked</small><h2>{titlesOf(market, state.picked)}</h2>{total}<p className="fine">This market is settled, and nothing about it can change.</p></>;
  if (!mine.length) {
    return (
      <>
        <h2>{refunded ? "This market was refunded" : "This market is settled"}</h2>
        <p className="sub">You had no ticket here. {refunded ? "The creator never picked, so every ticket went back whole and the prize was destroyed." : "The creator picked, so the contract opened every ticket."}</p>
        {total}
      </>
    );
  }
  const amount = payoutOf(facts, mine);
  const winners = mine.filter((number) => { const pick = picks[number]; return typeof pick === "number" && state.picked.includes(pick); });
  const won = winners.length > 0;
  const paid = BigInt(mine.length) * round.ticket;
  const best = picks[winners[0] ?? mine[0] ?? 0];
  return (
    <>
      <small>You backed {typeof best === "number" ? titleOf(market, best) : refunded ? "an answer that was never opened" : "no real answer"}</small>
      <h2>{refunded ? "The creator never picked" : won ? "Your answer won" : "Another answer won"}</h2>
      <Kv rows={[
        ["You paid", money(paid)],
        refunded && ["Back, in full", money(amount)],
        won && ["Your tickets back", money(amount < paid ? amount : paid)],
        won && ["Your share of the prize", money(amount > paid ? amount - paid : 0n)],
        !refunded && !won && ["Half of it back", money(amount)],
        !refunded && !won && ["Destroyed", money(paid - amount)],
      ]} />
      <button className="b b-y b-w" disabled>{money(amount)} is in your account</button>
      <button className="b b-o b-w" onClick={onCollectAgain} disabled={job.busy}>Try to collect it again</button>
    </>
  );
}

function BackerPanel(props: PanelProps) {
  const { facts, purse, job, selected, count, setCount, sealed, onBack, onMore, onDollars } = props;
  const { market, phase, full, room, now } = facts;
  const { round } = market;
  const price = money(round.ticket);
  const yours = <YourTickets facts={facts} />;
  if (phase === "choosing") {
    return <><h2>The creator is choosing</h2><p className="sub">Backing has closed. {by(market)} has until {when(round.decide_by)} to pick. If they don't, every ticket goes back whole.</p>{yours}</>;
  }
  if (sealed) {
    return (
      <>
        <div role="status">
          {sealed.open
            ? <><small>Added, and backed openly</small><h2>{titleOf(market, sealed.answer)}</h2><p className="sub">Everyone can see that you added this one. Any more tickets you put on it are sealed.</p></>
            : <><h2>{plural(sealed.count, "ticket")} sealed</h2><p className="sub">Everyone can see that you joined. Until the pick, only {by(market)} can see what you backed.</p></>}
        </div>
        <button className="b b-o b-w" onClick={onMore}>Back another answer</button>{yours}
      </>
    );
  }
  if (full) {
    return (
      <>
        {selected !== undefined && <small>{titleOf(market, selected)}</small>}
        <h2>Full for now</h2><RoomLine {...facts} />
        <p className="sub">Every ticket this prize can hold is taken. {by(market)} can add to the prize until {when(round.closes[2])}, and each {price} makes room for one more.</p>
        <Link className="b b-y b-w" to="/markets">See questions with room</Link>{yours}
      </>
    );
  }
  const poor = purse && purse.dollars < round.ticket;
  if (selected === undefined) {
    return (
      <>
        <h2>Select an answer to back</h2><RoomLine {...facts} />
        <p className="sub">One ticket is {price}. Nobody but the creator sees what you back until the pick.</p>
        {poor ? <NoDollars purse={purse} need={round.ticket} onDollars={onDollars} busy={job.busy} /> : <button className="b b-y b-w" disabled>Seal a ticket</button>}
        {yours}
      </>
    );
  }
  const most = Math.max(1, Math.min(room, MOST_AT_ONCE, purse ? Number(purse.dollars / round.ticket) : 1));
  const buying = Math.min(count, most);
  const cost = BigInt(buying) * round.ticket;
  const period = periodOf(market, now) ?? 2;
  return (
    <>
      <small>You are backing</small><h2>{titleOf(market, selected)}</h2><RoomLine {...facts} />
      <div className="amt">
        <button onClick={() => setCount(Math.max(1, buying - 1))} aria-label="One ticket fewer"><Icon name="minus" /></button>
        <label><input inputMode="numeric" type="number" min={1} max={most} value={buying} aria-label="Number of tickets"
          onChange={(event) => setCount(Math.max(1, Math.min(most, Number.parseInt(event.target.value, 10) || 1)))} /> {buying === 1 ? "ticket" : "tickets"} at {price}</label>
        <button onClick={() => setCount(Math.min(most, buying + 1))} aria-label="One ticket more"><Icon name="plus" /></button>
      </div>
      <div className="odds">
        <div><small>If it is picked, up to</small><b>{money(mostFor(market, buying))}</b></div>
        <div><small>If it is not, half back</small><b>{money(BigInt(buying) * (round.ticket / 2n))}</b></div>
      </div>
      {poor
        ? <NoDollars purse={purse} need={round.ticket} onDollars={onDollars} busy={job.busy} />
        : <button className="b b-y b-w" onClick={onBack} disabled={job.busy || !purse}>{job.busy ? "Sealing on your device" : `Seal ${plural(buying, "ticket")} for ${money(cost)}`}</button>}
      <p className="fine">If the creator picks another answer, you get half back. The creator's choice is final.{period < 2 && ` Early tickets earn a bigger share: yours counts ${period === 0 ? "three times" : "twice"} until ${when(round.closes[period])}.`}</p>
      {yours}
    </>
  );
}

export function Panel(props: PanelProps) {
  const { phase, asked } = props.facts;
  const Part = phase === "finished" || phase === "refunded" ? FinishedPanel
    : phase !== "open" && phase !== "choosing" ? UnfinishedPanel
    : asked ? CreatorPanel : BackerPanel;
  return <><Part {...props} /><Steps job={props.job} /></>;
}
