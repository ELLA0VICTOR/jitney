/** Someone on a grant round's opening list says yes with their own signature. */
import type { Market } from "@market/core";
import { Link } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { agreeToBeListed } from "../lib/actions.ts";
import { useNow } from "../lib/clock.ts";
import { money, short, when } from "../lib/format.ts";
import { useJob } from "../lib/job.ts";
import { loadMarket } from "../lib/markets.ts";
import { BackLink, WithMarket } from "../market/load.tsx";
import { Face, Steps } from "../ui/bits.tsx";

function AgreeView({ market, put }: { market: Market; put: (market: Market) => void }) {
  const { account, accounts, choose } = useAccounts();
  const now = useNow();
  const job = useJob();
  const { round, texts, answers, id } = market;
  const open = now < Number(round.closes[0]) && !market.state.revealed && !market.state.cancelled;
  if (round.grant === 0n) return <div className="none"><p>Nobody has to agree to anything here. This question pays no grant.</p><Link className="tx" to={`/m/${id}`}>See the question</Link></div>;
  const agree = (answer: number) => job.run(async (tools) => {
    await agreeToBeListed(tools, id, answer);
    const fresh = await loadMarket(id);
    if (fresh) put(fresh);
  });
  return (
    <>
      <div className="title pad"><h1>Agree to be listed</h1></div>
      <div className="lead pad">
        <p>{texts.creator_name} asks: {texts.question}</p>
        <p>The one who is picked is paid {money(round.grant)} in the same step. Nobody can be picked without saying yes first, with their own account. {open ? `You can say yes until ${when(round.closes[0])}.` : "The time to say yes has passed."}</p>
      </div>
      <div className="answers pad">{answers.map(({ title, why, payee, agreed }, answer) => {
        const mine = payee === account.address;
        const other = accounts.find(({ address }) => address === payee);
        return (
          <div className="ans" key={answer}>
            <div><h3>{title}</h3>{why && <p>{why}</p>}<p>{payee && short(payee)}</p>{agreed && <em>Agreed</em>}</div>
            <div className="ae">
              {payee && <Face address={payee} size={32} />}
              {!agreed && open && mine && <button className="b b-y" disabled={job.busy} onClick={() => void agree(answer)}>{job.busy ? "Signing" : "Agree to be listed"}</button>}
              {!agreed && open && !mine && other && <button className="b b-o" onClick={() => choose(other.id)}>Switch to {other.name}</button>}
              {!agreed && !(open && (mine || other)) && <span className="dim small">Hasn't agreed</span>}
            </div>
          </div>
        );
      })}</div>
      <div className="run"><Steps job={job} /></div>
    </>
  );
}

export default function Agree() {
  return <WithMarket>{(market, put) => <><BackLink to={`/m/${market.id}`}>Back to the question</BackLink><AgreeView market={market} put={put} /></>}</WithMarket>;
}
