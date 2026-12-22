import type { Market } from "@market/core";
import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { FAUCET, collect, getDollars } from "../lib/actions.ts";
import { useNow } from "../lib/clock.ts";
import { left, money, plural } from "../lib/format.ts";
import { useJob } from "../lib/job.ts";
import { useMarkets } from "../lib/markets.ts";
import { factsOf, payoutOf, sum, titleOf, type Facts } from "../market/facts.ts";
import { Face, Photo, Steps, Trouble } from "../ui/bits.tsx";
import { Dialog } from "../ui/dialog.tsx";

const unpaid = ({ mine, market }: Facts) => mine.filter((number) => !market.tickets[number]?.paid);
const hasWon = ({ mine, picks, market }: Facts) => mine.some((number) => { const pick = picks[number]; return typeof pick === "number" && market.state.picked.includes(pick); });

function Backed({ facts, busy, onCollect }: { facts: Facts; busy: boolean; onCollect: () => void }) {
  const { market, mine, picks, phase, now, payouts } = facts;
  const titles = [...new Set(mine.map((number) => { const pick = picks[number]; return typeof pick === "number" ? titleOf(market, pick) : market.state.revealed || market.state.cancelled ? "Never opened" : "Sealed on another device"; }))];
  const refund = market.state.cancelled;
  const won = !refund && hasWon(facts);
  const owed = payoutOf(facts, unpaid(facts));
  const end = phase === "open" ? `Closes in ${left(Number(market.round.closes[2]) - now)}`
    : phase === "choosing" ? "Being decided"
    : phase === "missed" ? <Link className="tx" to={`/m/${market.id}`}>Get your refund</Link>
    : !payouts ? <Link className="tx" to={`/m/${market.id}`}>Open the tickets</Link>
    : owed > 0n ? <button className={`b ${won ? "b-y" : "b-o"}`} onClick={onCollect} disabled={busy}>{won ? "Collect" : "Take back"} {money(owed)}</button>
    : `${money(payoutOf(facts, mine))} is in your account`;
  return (
    <Row market={market} end={end}>
      {titles.join(", ")} · {plural(mine.length, "ticket")}, {money(BigInt(mine.length) * market.round.ticket)}
      {payouts && <><br />{refund ? "The creator never picked" : won ? "Your answer won" : "Another answer won"}</>}
    </Row>
  );
}

const Row = ({ market, end, children }: { market: Market; end: ReactNode; children: ReactNode }) => (
  <div className="row">
    <Link to={`/m/${market.id}`} tabIndex={-1} aria-hidden="true"><Photo name={market.texts.photo} /></Link>
    <div><h3><Link to={`/m/${market.id}`}>{market.texts.question}</Link></h3><p>{children}</p></div>
    <div className="end">{end}</div>
  </div>
);

export default function Positions() {
  const { account, purse, isDemo, startOver } = useAccounts();
  const { value, error, refresh } = useMarkets();
  const now = useNow();
  const job = useJob();
  const [tab, setTab] = useState<"Backed" | "Asked">("Backed");
  const [asking, setAsking] = useState(false);
  const { address } = account;
  const all = (value ?? []).map((market) => factsOf(market, address, undefined, now));
  const backed = all.filter(({ mine }) => mine.length);
  const asked = all.filter((facts) => facts.asked);
  const due = backed.filter((facts) => facts.payouts && unpaid(facts).length);
  const running = backed.filter(({ phase }) => phase === "open" || phase === "choosing");
  const take = (facts: Facts) => job.run(async (tools) => {
    await collect(tools, facts.market.id, unpaid(facts));
    await refresh();
  });
  const order = (facts: Facts) => (due.includes(facts) ? 0 : facts.phase === "open" ? 1 : 2);
  return (
    <>
      <div className="who pad"><Face address={address} size={88} /><div>
        <h1>{account.name}</h1><p style={{ overflowWrap: "anywhere" }}>{address}</p>
        <p>This picture is drawn from your Stellar address, so it is yours on any device.</p>
        {isDemo && <button className="tx" onClick={() => setAsking(true)}>Get new demo accounts</button>}
      </div></div>
      <div className="three">
        <div><small>In open markets</small><b>{money(sum(running.map(({ mine, market }) => BigInt(mine.length) * market.round.ticket)))}</b></div>
        <div><small>To collect</small><b>{money(sum(due.map((facts) => payoutOf(facts, unpaid(facts)))))}</b></div>
        <div><small>Balance</small><b>{purse ? money(purse.dollars) : "$..."}</b></div>
      </div>
      {purse && !purse.hadFaucet && (
        <div className="lead pad"><p>This account has no test dollars yet. They are free, worth nothing, and each account gets them once.</p>
          <button className="b b-y" disabled={job.busy} onClick={() => void job.run((tools) => getDollars(tools, address))}>{job.busy ? "Getting them" : FAUCET}</button></div>
      )}
      {(job.lines.length > 0 || job.error) && <div className="run"><Steps job={job} /></div>}
      <div className="tb pad">
        <button onClick={() => setTab("Backed")} aria-pressed={tab === "Backed"}>Answers you backed</button>
        <button onClick={() => setTab("Asked")} aria-pressed={tab === "Asked"}>Questions you asked</button>
      </div>
      {!value ? error ? <Trouble text={error} retry={() => void refresh()} /> : <div className="none" role="status">Reading your tickets from Testnet</div>
        : tab === "Backed"
          ? backed.length
            ? [...backed].sort((a, b) => order(a) - order(b)).map((facts) => <Backed key={facts.market.id} facts={facts} busy={job.busy} onCollect={() => void take(facts)} />)
            : <div className="none">No tickets yet. <Link className="tx" to="/markets">Find a question you know the answer to</Link></div>
          : asked.length
            ? asked.map(({ market, phase }) => (
              <Row key={market.id} market={market} end={<Link className="tx" to={`/m/${market.id}`}>{phase === "open" ? "Read the tickets" : phase === "choosing" ? "Pick a winner" : "See the result"}</Link>}>
                {plural(market.answers.length, "answer")} · {plural(market.tickets.length, "ticket")}
              </Row>
            ))
            : <div className="none">You have not asked anything yet. <Link className="tx" to="/ask">Ask a question</Link></div>}
      {asking && (
        <Dialog title="Get new demo accounts" onClose={() => setAsking(false)}>
          <p>This throws away Backer, Creator and Passer-by in this browser and makes three new ones, each with a fresh 1,000 test dollars to fetch.</p>
          <p>You can't get the old ones back. Questions the old Creator hasn't decided can never be picked, so their prizes are lost.</p>
          <div className="acts"><button className="b b-y" onClick={() => { startOver(); setAsking(false); }}>Make new accounts</button><button className="b b-o" onClick={() => setAsking(false)}>Keep these</button></div>
        </Dialog>
      )}
    </>
  );
}
