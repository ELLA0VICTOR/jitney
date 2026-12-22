/** Every dollar and every transaction of one market. */
import type { Market } from "@market/core";
import { useEffect, useState } from "react";
import { readPurse, useAccounts } from "../lib/accounts.tsx";
import { useNow } from "../lib/clock.ts";
import { accountLink, txLink } from "../lib/config.ts";
import { money, short, when } from "../lib/format.ts";
import { useReceipts } from "../lib/receipts.ts";
import { knownKey } from "../lib/round-keys.ts";
import { factsOf, sum, titleOf, titlesOf, type Facts } from "../market/facts.ts";
import { BackLink, WithMarket } from "../market/load.tsx";
import { Face, Kv } from "../ui/bits.tsx";

const EVENTS: Record<string, (count: number) => string> = {
  opened: () => "The question opened and the prize was locked",
  agreed: () => "Someone agreed to be listed",
  added: () => "Someone added an answer",
  backed: () => "Someone bought sealed tickets",
  raised: () => "The creator added to the prize",
  picked: () => "The creator picked and handed over the key",
  unsealed: () => "The contract opened tickets",
  paid: (count) => `${count} ${count === 1 ? "ticket was" : "tickets were"} paid`,
  cancelled: () => "The question was cancelled, because nobody picked in time",
  settled: () => "The rest of the prize was destroyed or sent back",
};

function Sums({ facts }: { facts: Facts }) {
  const { market, phase, outcome, payouts, staked } = facts;
  const { round, state, id } = market;
  const [held, setHeld] = useState<bigint>();
  const version = `${state.tickets}.${state.paid}.${state.settled}.${round.prize}`;
  useEffect(() => {
    let stopped = false;
    readPurse(id).then(({ dollars }) => { if (!stopped) setHeld(dollars); }, () => undefined);
    return () => { stopped = true; };
  }, [id, version]);
  const paid = payouts && sum(payouts.filter((_, number) => market.tickets[number]?.paid));
  const settled = state.settled;
  const grant = round.grant > 0n;
  return (
    <div className="sums">
      <div className="pan"><h2>What went in</h2><Kv rows={[["Prize", money(round.prize)], grant && ["Grant", money(round.grant)], [`${state.tickets} tickets at ${money(round.ticket)}`, money(staked)], ["Total", money(round.prize + round.grant + staked)]]} /></div>
      <div className="pan"><h2>What came out</h2><Kv rows={[
        ["Paid to tickets", money(paid ?? 0n)],
        grant && [state.cancelled ? "Grant, back to the creator" : "Grant, to the one picked", money(state.cancelled && settled || state.picked.length ? round.grant : 0n)],
        ["Back to the creator", money(settled && outcome ? outcome.returned : 0n)],
        ["Destroyed", money(!settled ? 0n : outcome ? outcome.destroyed : state.tickets ? round.prize : 0n)],
        ["Held by the contract now", held === undefined ? "Reading" : money(held)],
      ]} />{phase === "finished" && held === 0n && <p className="fine">Everything that went in has come out. The contract holds exactly zero.</p>}</div>
    </div>
  );
}

function Transactions({ market }: { market: Market }) {
  const { state, round, id } = market;
  const version = [state.tickets, state.answers, state.opened, state.paid, state.settled, state.picked.length, round.prize].join();
  const { value, failed } = useReceipts(id, Number(round.opened_at), version);
  return (
    <div className="tbl pad">
      <h2>Transactions</h2>
      {value && value.list.length > 0 && (
        <table className="tl"><tbody>{value.list.map(({ hash, name, at, count }) => (
          <tr key={`${hash}.${name}`}><td>{EVENTS[name]?.(count) ?? name}<br /><a className="lk" href={txLink(hash)} target="_blank" rel="noreferrer">{hash.slice(0, 8)}...{hash.slice(-8)}</a></td><td>{when(at)}</td></tr>
        ))}</tbody></table>
      )}
      {!value && <p className="dim">{failed ? "Testnet didn't hand over the list right now." : "Reading the transactions from Testnet"}</p>}
      {value?.cut && <p className="fine">Testnet's servers keep about a week of these, so older ones are missing here.</p>}
      <p className="fine"><a className="lk" href={accountLink(id)} target="_blank" rel="noreferrer">See the whole contract on stellar.expert</a></p>
    </div>
  );
}

function ReceiptsView({ market }: { market: Market }) {
  const { account } = useAccounts();
  const now = useNow();
  const facts = factsOf(market, account.address, market.round.creator === account.address ? knownKey(market.id) : undefined, now);
  const { picks, payouts } = facts;
  const { picked, revealed } = market.state;
  return (
    <>
      <div className="title pad"><h1>Receipts</h1></div>
      <div className="lead pad"><p>{market.texts.question}</p>{revealed && <p>Picked: {titlesOf(market, picked)}</p>}</div>
      <Sums facts={facts} />
      <div className="tbl pad">
        <h2>Every ticket</h2>
        {market.tickets.length
          ? <table className="tl"><thead><tr><th>Bought by</th><th>Backs</th><th>{revealed || market.state.cancelled ? "Got" : "Bought"}</th></tr></thead><tbody>{market.tickets.map(({ who, paid, bought_at }, number) => {
            const pick = picks[number];
            return (
              <tr key={number}>
                <td><span className="pn"><Face address={who} size={26} /><a className="lk" href={accountLink(who)} target="_blank" rel="noreferrer">{who === account.address ? "You" : short(who)}</a></span></td>
                <td className={typeof pick === "number" && picked.includes(pick) ? "win" : ""}>{typeof pick === "number" ? titleOf(market, pick) : pick === null ? "No real answer" : "Sealed"}</td>
                <td>{payouts ? `${money(payouts[number] ?? 0n)}${paid ? "" : ", not paid yet"}` : when(bought_at)}</td>
              </tr>
            );
          })}</tbody></table>
          : <p className="dim">Nobody bought a ticket.</p>}
      </div>
      <Transactions market={market} />
    </>
  );
}

export default function ReceiptsPage() {
  return <WithMarket>{(market) => <><BackLink to={`/m/${market.id}`}>Back to the question</BackLink><ReceiptsView market={market} /></>}</WithMarket>;
}
