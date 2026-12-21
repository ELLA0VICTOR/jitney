import { useState } from "react";
import { Link } from "react-router-dom";
import { useWallets } from "./wallets";

export function About() {
  const wallets = useWallets();
  const [confirm, setConfirm] = useState(false);
  const [reset, setReset] = useState(false);
  return <section className="page narrow about">
    <Link className="text-link back" to="/">← Jitney</Link>
    <h1>About Jitney</h1>
    <p>Jitney is for meetup organizers, conference groups and hackathon teams sharing a fixed booking. One quote, individual spending limits, and a contract that handles the split.</p>
    <section>
      <h2>Testnet demo</h2>
      <p>JNY is a Testnet demo token with a public faucet. The operator is a test account. The demo delivers no ride or accommodation and uses no real money.</p>
      <p>Demo wallets are generated and saved in this browser for Testnet only. The public faucet gives each address 100 JNY once.</p>
      {confirm ? <div className="reset-confirm">
        <p>Replace the demo keys stored in this browser? Refunds still go to the original pledge addresses.</p>
        <div className="actions">
          <button type="button" className="button secondary" onClick={() => {
            wallets.reset();
            setConfirm(false);
            setReset(true);
          }}>Confirm reset</button>
          <button type="button" className="text-link" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      </div> : <button type="button" className="button secondary" onClick={() => {
        setReset(false);
        setConfirm(true);
      }}>Reset demo wallets</button>}
      {reset && <p role="status">New demo wallets are ready.</p>}
    </section>
    <section>
      <h2>Limits</h2>
      <ul>
        <li>Pledges and trip titles are public. An address represents a wallet. Keep names, phone numbers and addresses out of titles.</li>
        <li>Each rider must cover the rounded-up share. Some groups that could fund with uneven shares won’t form. The difference is at most one base unit per rider.</li>
        <li>Close and claim are transactions. Anyone can trigger them. The operator and riders receive the money at their recorded addresses.</li>
        <li>A direct token transfer to the contract creates no pledge and has no recovery path.</li>
        <li>The contract extends trip storage lifetimes on writes. Archived entries may need restoration. Testnet can reset, and RPC receipt history is limited.</li>
        <li>Record pledges through Join. The demo has no muxed contract address flow.</li>
      </ul>
    </section>
  </section>;
}
