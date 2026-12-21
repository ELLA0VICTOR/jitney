import { Button, amount } from "./components";
import { Icon, type IconName } from "./icon";
import { exampleCaps, exampleQuote, exampleSeats, exampleSelection, examplePreview } from "./landing-example";

const steps: { title: string; detail: string; icon: IconName }[] = [
  { title: "Lock your max", detail: "Pick the most you'd pay. Your money stays with the contract until the trip settles or you take it back.", icon: "lock" },
  { title: "Watch the price fall", detail: "More riders can mean a lower price. The contract seats the largest group that can split the total.", icon: "drop" },
  { title: "Settle and claim your change", detail: "Anyone can settle the trip. The driver gets paid and riders can claim the money they didn't spend.", icon: "receipt" },
];

export function About() {
  const refunds = exampleCaps.map((cap, index) => cap - exampleSelection.charges[index]);
  const firstRefund = refunds[0];
  const refundCount = refunds.filter((refund) => refund === firstRefund).length;

  return <section className="view on" aria-label="About">
    <div className="head"><div><h1>About Jitney</h1><p className="meta">Jitney helps a group share a fixed price without one person paying up front.</p></div>
      <div className="head-a"><Button to="/app">Open trips<Icon name="arrow" /></Button></div>
    </div>
    <div className="about-steps">
      {steps.map(({ title, detail, icon }) => <section className="card" key={title}>
        <h3><Icon name={icon} />{title}</h3><p>{detail}</p>
      </section>)}
    </div>
    <section className="card about-example">
      <h3><Icon name="users" />A {amount(exampleQuote)} JNY trip with {exampleSeats} riders</h3>
      <p>Three riders lock {amount(exampleCaps[0])} each and two lock {amount(exampleCaps.at(-1)!)}. All {exampleSelection.seated.length} ride for <b>{amount(examplePreview.maxShareIfClosedNow)} JNY each.</b> The first {refundCount} get <b>{amount(firstRefund)} JNY back each.</b></p>
    </section>
    <div className="about-notes">
      <section className="card">
        <h3><Icon name="check" />What's real</h3>
        <ul>
          <li>Pledges, settlement and claims run on Stellar Testnet.</li>
          <li>JNY is a test token with a public faucet. The demo uses no real money and delivers no ride.</li>
        </ul>
      </section>
      <section className="card">
        <h3><Icon name="info" />Limits</h3>
        <ul>
          <li>Trip names and pledges are public. Keep personal details out of trip names.</li>
          <li>A share may round up by one base unit. Each rider must be able to cover that maximum share.</li>
          <li>The driver gets paid at settlement. The driver is responsible for the ride.</li>
        </ul>
      </section>
    </div>
  </section>;
}
