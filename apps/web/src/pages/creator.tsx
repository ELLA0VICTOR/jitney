/** What a creator did with earlier questions. Everything here can be counted on Testnet. */
import { mostEarned, phaseOf, type Market } from "@market/core";
import { StrKey } from "@stellar/stellar-sdk";
import { Link, useParams } from "react-router-dom";
import { useNow } from "../lib/clock.ts";
import { accountLink } from "../lib/config.ts";
import { money, plural } from "../lib/format.ts";
import { useRoundsOf } from "../lib/markets.ts";
import { Most, shortState } from "../market/cell.tsx";
import { BackLink } from "../market/load.tsx";
import { Face, Photo, Trouble } from "../ui/bits.tsx";

/** Whether the crowd's favourite was picked. `undefined` until every ticket is open. */
function agreedWithCrowd({ state, heat }: Market): boolean | undefined {
  if (!state.revealed || state.opened < state.tickets || !state.tickets) return undefined;
  const most = Math.max(...heat);
  return most > 0 && state.picked.some((answer) => heat[answer] === most);
}

function Record({ address }: { address: string }) {
  const { value: rounds, error, refresh } = useRoundsOf(address);
  const now = useNow();
  if (!rounds) return error ? <Trouble text={error} retry={() => void refresh()} /> : <div className="none" role="status">Reading this record from Testnet</div>;
  const picked = rounds.filter(({ state }) => state.revealed).length;
  const missed = rounds.filter((market) => ["missed", "refunding", "refunded"].includes(phaseOf(market, now))).length;
  const known = rounds.map(agreedWithCrowd).filter((agreed) => agreed !== undefined);
  const names = [...new Set(rounds.map(({ texts }) => texts.creator_name).filter(Boolean))];
  return (
    <>
      <div className="who pad"><Face address={address} size={88} /><div>
        <h1>{names[0] ?? "A creator"}</h1>
        <p style={{ overflowWrap: "anywhere" }}><a className="lk" href={accountLink(address)} target="_blank" rel="noreferrer">{address}</a></p>
        <p>{names.length > 1 ? `Also used the names ${names.slice(1).join(", ")}. ` : ""}Creators choose their own names, so nobody has checked this one.</p>
      </div></div>
      <div className="three">
        <div><small>Questions asked</small><b>{rounds.length}</b></div>
        <div><small>Picked in time</small><b>{picked + missed ? `${picked} of ${picked + missed}` : "None due yet"}</b></div>
        <div><small>Picked the crowd's favourite</small><b>{known.length ? `${known.filter(Boolean).length} of ${known.length}` : "None yet"}</b></div>
      </div>
      {rounds.map((market) => (
        <div className="row" key={market.id}>
          <Link to={`/m/${market.id}`} tabIndex={-1} aria-hidden="true"><Photo name={market.texts.photo} /></Link>
          <div><h3><Link to={`/m/${market.id}`}>{market.texts.question}</Link></h3><p>{plural(market.answers.length, "answer")} · {plural(market.tickets.length, "ticket")} · {money(market.round.prize)} prize. <Most ticket={market.round.ticket} most={mostEarned(market)} over={market.state.revealed !== null || market.state.cancelled} />.</p></div>
          <div className="end">{shortState(market, now)}</div>
        </div>
      ))}
      {!rounds.length && <div className="none">This account hasn't asked anything yet.</div>}
    </>
  );
}

export default function Creator() {
  const { address = "" } = useParams();
  return <><BackLink />{StrKey.isValidEd25519PublicKey(address) ? <Record address={address} /> : <div className="none">This isn't a Stellar account address.</div>}</>;
}
