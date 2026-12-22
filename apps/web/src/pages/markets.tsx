import type { Market } from "@market/core";
import { Link, useSearchParams } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { useNow } from "../lib/clock.ts";
import { KINDS } from "../lib/config.ts";
import { useMarkets } from "../lib/markets.ts";
import { CellFor } from "../market/cell.tsx";
import { Trouble } from "../ui/bits.tsx";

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

export default function Markets() {
  const [search] = useSearchParams();
  const { account } = useAccounts();
  const { value, error, refresh } = useMarkets();
  const now = useNow();
  const list = value && listed(value, search.get("show") ?? "New", search.get("find") ?? "", now);
  return (
    <>
      <div className="title pad"><h1>Markets</h1><Link className="b b-y" to="/ask">Ask a question</Link></div>
      {list
        ? list.length
          ? <div className="grid">{list.map((market) => <Link className="cell" key={market.id} to={`/m/${market.id}`}><CellFor market={market} me={account.address} now={now} /></Link>)}</div>
          : <div className="none">No market matches that. <Link className="tx" to="/ask">Ask it yourself</Link></div>
        : error ? <Trouble text={error} retry={() => void refresh()} /> : <div className="none" role="status">Reading the markets from Testnet</div>}
    </>
  );
}
