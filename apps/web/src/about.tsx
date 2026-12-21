import { Crumb } from "./ui";

export function About() {
  return <section className="view on about" aria-label="About">
    <Crumb><span>About</span></Crumb>
    <h1 className="h1">About and limits</h1>
    <h2>Who it's for</h2>
    <p>Groups that already hold dollars on chain and keep sharing fixed-price bookings: meetup shuttles, conference cars, hackathon apartments.</p>
    <h2>Testnet demo</h2>
    <ul>
      <li>The contract, every pledge, close and claim run on Stellar Testnet.</li>
      <li>JNY is a Testnet demo token with a public faucet. No real money moves.</li>
      <li>The operator is a test account. No ride is delivered.</li>
      <li>Demo wallets live in this browser. The faucet gives each address 100 JNY once. Use the wallet menu to reset the demo wallets.</li>
    </ul>
    <h2>Limits</h2>
    <ul>
      <li>Pledges and trip titles are public on chain. Keep names, phone numbers and addresses out of titles.</li>
      <li>Shares round up by at most one base unit, so some uneven groups cannot form.</li>
      <li>The operator is paid at close. The contract handles payments. Delivery depends on the operator.</li>
      <li>Close and claim are open to any wallet. The operator and riders receive the money at their recorded addresses.</li>
      <li>A direct token transfer to the contract creates no pledge and has no recovery path. Use the pledge form. This demo supports ordinary Stellar addresses.</li>
      <li>Writes extend trip storage lifetimes. Archived entries may need restoration. Testnet can reset and RPC receipt history is limited.</li>
    </ul>
  </section>;
}
