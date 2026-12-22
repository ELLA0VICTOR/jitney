import type { Market } from "@market/core";
import { outcomeOf } from "@market/core";
import { useState } from "react";
import { money, plural } from "../lib/format.ts";
import { Kv } from "../ui/bits.tsx";
import { Dialog } from "../ui/dialog.tsx";
import { titlesOf, type Facts } from "./facts.ts";

const TITLE = 60;
const WHY = 280;
const bytes = (text: string) => new TextEncoder().encode(text).length;
/** The contract compares titles without case, spaces and punctuation. Letters outside A to Z stay as they are. */
const plain = (title: string) => title.replace(/[\0-\x7f]/g, (letter) => (/[a-z\d]/i.test(letter) ? letter.toLowerCase() : ""));

export function AddDialog({ market, onAdd, onClose }: { market: Market; onAdd: (title: string, why: string) => void; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [why, setWhy] = useState("");
  const [error, setError] = useState("");
  const price = money(market.round.ticket);
  const grant = market.round.grant > 0n;
  const add = () => {
    const name = title.trim();
    if (!plain(name)) return setError("Write your answer first.");
    if (bytes(name) > 200 || bytes(why.trim()) > 900) return setError("That is too long for the contract. Use fewer special letters.");
    const same = market.answers.find((answer) => plain(answer.title) === plain(name));
    if (same) return setError(`“${same.title}” is already there. Back that one instead.`);
    return onAdd(name, why.trim());
  };
  return (
    <Dialog title={grant ? "Add yourself" : "Add an answer"} onClose={onClose}>
      <div className="f"><label htmlFor="an">{grant ? "Your name or project" : "Your answer"}</label><input className="i" id="an" maxLength={TITLE} autoComplete="off" value={title} onChange={(event) => { setTitle(event.target.value); setError(""); }} /></div>
      <div className="f"><label htmlFor="ad">Why this one</label><textarea className="i" id="ad" maxLength={WHY} value={why} onChange={(event) => setWhy(event.target.value)} /></div>
      <p className="err" role="alert">{error}</p>
      <p>Adding costs one ticket, {price}. It backs your answer in the open, so everyone sees you stand behind it. Tickets after that are sealed.</p>
      {grant && <p>If you are picked, the grant of {money(market.round.grant)} goes straight to this account. You can only add yourself.</p>}
      <div className="acts"><button className="b b-y" onClick={add}>Add it for {price}</button><button className="b b-o" onClick={onClose}>Cancel</button></div>
    </Dialog>
  );
}

export function PickDialog({ facts, chosen, onPick, onClose }: { facts: Facts; chosen: number[]; onPick: () => void; onClose: () => void }) {
  const { market } = facts;
  const { right, payouts, returned, destroyed } = outcomeOf(market, chosen, facts.picks.map((pick) => pick ?? null));
  const wrong = market.tickets.length - right;
  const half = market.round.ticket / 2n * BigInt(wrong);
  const total = payouts.reduce((all, amount) => all + amount, 0n);
  return (
    <Dialog above="Pick the winner" title={titlesOf(market, chosen)} onClose={onClose}>
      <Kv rows={[
        [`${plural(right, "winning ticket")}, price and prize`, money(total - half)],
        [`${plural(wrong, "other ticket")}, half back`, money(half)],
        market.round.grant > 0n && ["Grant, to the one you pick", money(market.round.grant)],
        ["Back to you", money(returned)],
        ["Destroyed", money(destroyed)],
      ]} />
      <p>Picking opens every ticket to everyone, so anyone can check the count. It cannot be undone.</p>
      <div className="acts"><button className="b b-y" onClick={onPick}>Pick {chosen.length > 1 ? "these answers" : "this answer"}</button><button className="b b-o" onClick={onClose}>Not yet</button></div>
    </Dialog>
  );
}
