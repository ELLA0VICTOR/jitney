import { REPO } from "@market/core";
import { Link } from "react-router-dom";
import { DESK, TOKEN, accountLink } from "../lib/config.ts";
import { BackLink } from "../market/load.tsx";

const SURE: [string, string][] = [
  ["The prize is locked before anyone answers", "Once a ticket is in, the creator can't take it back. They can only add to it."],
  ["Only the creator can read a sealed ticket", "Until the pick, everyone else sees who bought a ticket and when, and nothing more."],
  ["No pick means a full refund", "If the date passes, anyone can press Refund everyone. Every ticket goes back whole and the creator loses the prize."],
  ["A wrong ticket loses half, never more", "The lost half is destroyed. The creator and the winners never get it."],
  ["The creator pays the same whichever answer they pick", "So a cheaper answer is never a reason to pick it."],
  ["The contract ends on zero", "There is no fee, no admin, no upgrade and no way for us to take anything out."],
];

const UNSURE: [string, string][] = [
  ["A dishonest creator can pick its own answer", "It loses at least as much as the honest backers lose together, not counting winnings they missed. It can't take their money, but it can waste half of it."],
  ["Two accounts can belong to one person", "Nobody can prove otherwise. After a pick, the app warns you when most winning tickets came from accounts less than a day old."],
  ["Every ticket becomes public after the pick", "That is how anyone can check the count. Don't back an answer you never want to be seen with."],
  ["Someone rich can fill a question to keep others out", "It costs them half of what they put in, unless they are right. The creator can add to the prize to make room again."],
  ["A creator who finds no useful answer still pays the bill", "The tickets were bought in good faith, so the prize still pays for them."],
  ["Answers are public and stay on the chain", "Nobody can delete them. This app can hide abusive questions and answers, and it does so with a small public list in its source code."],
  ["Everything here is on Testnet", "The test dollars are ours, free and worth nothing. Testnet is wiped from time to time, and every question goes with it."],
];

const DEVICE: [string, string][] = [
  ["Your own picks are written down in this browser only", "On another device your tickets are still yours and still get paid, but the app can't say what they back until the pick."],
  ["Demo accounts live in this browser", "Clear its data and they are gone, with everything they hold. If a creator's account is gone, nobody can pick, so backers get a full refund and the prize is lost."],
  ["The key that opens tickets comes from the creator's signature", "It is made again whenever it is needed and never saved. A wallet that signs the same message differently each time can't be used to ask."],
  ["Tickets are opened and paid by whoever presses the button", "Usually that is the creator's own browser, right after the pick. If it stops halfway, anyone can press Continue."],
  ["Testnet can be slow", "A step usually takes 5 to 10 seconds. Storage on Testnet is expensive right now, so some steps cost hundreds of free test XLM."],
];

const List = ({ title, rows }: { title: string; rows: [string, string][] }) => (
  <section className="read pad"><h2>{title}</h2><ul>{rows.map(([name, text]) => <li key={name}><b>{name}</b>{text}</li>)}</ul></section>
);

export default function Limits() {
  return (
    <>
      <BackLink />
      <div className="title pad"><h1>Rules and limits</h1><Link className="b b-y" to="/cheat">Try to cheat</Link></div>
      <List title="What the contract makes sure of" rows={SURE} />
      <List title="What it can't promise" rows={UNSURE} />
      <List title="What depends on this app and your device" rows={DEVICE} />
      <section className="read pad"><h2>Check it yourself</h2>
        <p>The full rules, the tests and the money formula are in the <a className="lk" href={`${REPO}/blob/main/docs/RULES.md`}>source code</a>. The <a className="lk" href={accountLink(DESK)} target="_blank" rel="noreferrer">factory contract</a> opens every question, and the <a className="lk" href={accountLink(TOKEN)} target="_blank" rel="noreferrer">test dollar</a> is the only money it takes.</p>
      </section>
    </>
  );
}
