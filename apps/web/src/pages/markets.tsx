import { mostEarned, phaseOf, roomIn, type Market } from "@market/core";
import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { useNow } from "../lib/clock.ts";
import { KINDS, SAMPLES } from "../lib/config.ts";
import { money, plural } from "../lib/format.ts";
import { isHidden, useMarkets } from "../lib/markets.ts";
import { CellFor, Meter, Most, fillOf, stateOf } from "../market/cell.tsx";
import { sum } from "../market/facts.ts";
import { Photo, Trouble } from "../ui/bits.tsx";
import { Icon } from "../ui/icons.tsx";
import { TABS, tabLink } from "../ui/tabs.ts";

const SHOWN = 4;
const isDone = ({ state }: Market) => state.revealed !== null || state.cancelled;

function listed(markets: Market[], tab: string, find: string, now: number): Market[] {
  const closes = ({ round }: Market) => Number(round.closes[2]);
  const text = find.trim().toLowerCase();
  const list = markets.filter((market) => (tab === "Finished" ? isDone(market) : !isDone(market)))
    .filter(({ texts }) => !(KINDS as readonly string[]).includes(tab) || texts.kind === tab)
    .filter(({ texts, answers }) => !text || [texts.question, texts.creator_name, ...answers.map(({ title }) => title)].join(" ").toLowerCase().includes(text));
  if (tab === "Most backed") list.sort((a, b) => b.tickets.length - a.tickets.length);
  // Closed questions have no time left, so they come after the open ones.
  if (tab === "Ending soon") list.sort((a, b) => Number(closes(a) <= now) - Number(closes(b) <= now) || closes(a) - closes(b));
  return list;
}

/** The open question with the biggest prize, with its answers on show. One press selects an answer. */
function Lead({ market, now }: { market: Market; now: number }) {
  const { texts, round, answers, id } = market;
  const [state, time] = stateOf(market, now);
  const open = answers.map(({ title }, answer) => ({ title, answer })).filter(({ answer }) => !isHidden(id, answer));
  return (
    <section className="lead1 pad" aria-label="The biggest open prize">
      <Link className="pic" to={`/m/${id}`} tabIndex={-1} aria-hidden="true"><Photo name={texts.photo} /></Link>
      <div>
        <p className="k">The biggest open prize{SAMPLES.has(id) && " · Sample question, opened by us"}</p>
        <h2><Link to={`/m/${id}`}>{texts.question}</Link></h2>
        <p className="wins"><b>{money(round.prize)}</b> prize from {texts.creator_name || "the creator"}</p>
        <p className="mo"><Most ticket={round.ticket} most={mostEarned(market)} /> on top of its price.</p>
        <ul>{open.slice(0, SHOWN).map(({ title, answer }) => (
          <li key={answer}><Link to={`/m/${id}`} state={{ answer }}>{title}<span>Back this<Icon name="arrow" /></span></Link></li>
        ))}</ul>
        {open.length > SHOWN && <Link className="tx" to={`/m/${id}`}>{plural(open.length - SHOWN, "more answer")}</Link>}
        <Meter filled={fillOf(market)} />
        <p className="cf"><span>{state}</span><span>{time}</span></p>
      </div>
    </section>
  );
}

function Tabs({ tab }: { tab: string }) {
  const row = useRef<HTMLElement>(null);
  useEffect(() => {
    const current = row.current?.querySelector<HTMLElement>("[aria-current=true]");
    if (current && row.current) row.current.scrollLeft = current.offsetLeft - row.current.offsetLeft - 60;
  }, [tab]);
  return <nav className="t2 pad" aria-label="Markets" ref={row}>{TABS.map((name) => <Link key={name} to={tabLink(name)} preventScrollReset aria-current={tab === name}>{name}</Link>)}</nav>;
}

export default function Markets() {
  const [search] = useSearchParams();
  const { account } = useAccounts();
  const { value, error, refresh } = useMarkets();
  const now = useNow();
  const tab = search.get("show") ?? "New";
  const find = search.get("find") ?? "";
  const list = value && listed(value, tab, find, now);
  const open = (value ?? []).filter((market) => phaseOf(market, now) === "open");
  const lead = tab === "New" && !find ? open.filter((market) => roomIn(market) > 0).sort((a, b) => Number(b.round.prize - a.round.prize))[0] : undefined;
  const rest = list?.filter((market) => market !== lead);
  return (
    <>
      <div className="title hero pad">
        <div>
          <h1>{open.length ? <><span className="slab">{money(sum(open.map(({ round }) => round.prize)))}</span> locked behind open questions</> : "Know something others don't?"}</h1>
          <p>For a person or team that must choose, and doesn't want rivals to see what the crowd thinks. Back an answer, or add the one nobody thought of.</p>
          <p className="small">{open.length > 0 && `${plural(open.length, "open question")}, in test dollars. `}Right tickets earn a limited share of a prize. The unused part goes back to the creator.</p>
        </div>
        <Link className="b b-y" to="/ask">Ask a question</Link>
      </div>
      {lead && <Lead market={lead} now={now} />}
      <Tabs tab={tab} />
      {rest
        ? rest.length
          ? <div className="grid pad">{rest.map((market) => <Link className="cell" key={market.id} to={`/m/${market.id}`}><CellFor market={market} me={account.address} now={now} /></Link>)}</div>
          : <div className="none">{lead ? "That is the only question open right now." : "No market matches that."} <Link className="tx" to="/ask">Ask one yourself</Link></div>
        : error ? <Trouble text={error} retry={() => void refresh()} /> : <div className="none" role="status">Reading the markets from Testnet</div>}
    </>
  );
}
