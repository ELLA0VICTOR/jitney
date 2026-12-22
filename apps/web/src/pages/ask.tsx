/** Ask a question in three short steps, then check the key before anything is locked. */
import { NAME, limit } from "@market/core";
import { StrKey } from "@stellar/stellar-sdk";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAccounts } from "../lib/accounts.tsx";
import { FAUCET, getDollars, openMarket, type Draft } from "../lib/actions.ts";
import { KINDS, PICK_DAYS } from "../lib/config.ts";
import { UNIT, left, money, plural } from "../lib/format.ts";
import { useJob } from "../lib/job.ts";
import { CellBody } from "../market/cell.tsx";
import { BackLink } from "../market/load.tsx";
import { Crowd, Kv, PHOTO_NAMES, Photo, Steps } from "../ui/bits.tsx";
import { Dialog } from "../ui/dialog.tsx";
import { Icon } from "../ui/icons.tsx";

const DAY = 86_400;
const LENGTHS: [number, string][] = [[600, "10 minutes"], [DAY, "1 day"], [3 * DAY, "3 days"], [7 * DAY, "7 days"], [14 * DAY, "14 days"]];
const STEPS = ["Question", "Answers", "Prize"];
const MOST_ANSWERS = 50;
const HINTS = ["An answer you are considering", "Another one"];
const digits = (text: string) => text.replace(/\D/g, "").slice(0, 8);
const dollars = (text: string) => BigInt(text || 0) * UNIT;
const bytes = (text: string) => new TextEncoder().encode(text).length;

interface Fields {
  question: string; about: string; name: string; kind: string; photo: string;
  answers: { title: string; payee: string }[];
  prize: string; ticket: string; seconds: number; pays: boolean; grant: string;
}
const EMPTY: Fields = {
  question: "", about: "", name: "", kind: "Places", photo: "street", answers: [{ title: "", payee: "" }, { title: "", payee: "" }],
  prize: "100", ticket: "2", seconds: 3 * DAY, pays: false, grant: "200",
};

const written = ({ answers }: Fields) => {
  const seen = new Set<string>();
  return answers.map(({ title, payee }) => ({ title: title.trim(), payee: payee.trim() }))
    .filter(({ title }) => { const key = title.toLowerCase(); if (!key || seen.has(key)) return false; seen.add(key); return true; });
};
const locked = ({ prize, pays, grant }: Fields) => dollars(prize) + (pays ? dollars(grant) : 0n);

/** What is wrong with one step, or nothing. */
function wrong(step: number, fields: Fields, balance: bigint): string {
  const { question, about, answers, pays, grant } = fields;
  if (step === 1) {
    if (!question.trim()) return "Write your question first.";
    return bytes(question) > 300 || bytes(about) > 1_800 || bytes(fields.name) > 160 ? "That is too long for the contract. Use fewer special letters." : "";
  }
  if (step === 2) {
    if (answers.some(({ title }) => bytes(title) > 200)) return "One of the answers is too long for the contract.";
    return written(fields).length < 2 ? "Add at least two different answers." : "";
  }
  const prize = dollars(fields.prize);
  const ticket = dollars(fields.ticket);
  if (!prize) return "Set a prize above zero.";
  if (!ticket) return "Set a ticket price above zero.";
  if (prize < ticket * 10n) return `The prize must be worth at least 10 tickets. Lower the ticket price to ${money(prize / 10n)}, or raise the prize to ${money(ticket * 10n)}.`;
  if (pays && !dollars(grant)) return "Set an amount for the person you pick, or choose just answers.";
  if (pays && written(fields).some(({ payee }) => !StrKey.isValidEd25519PublicKey(payee))) return "Give a Stellar account for each person on your list. It starts with G.";
  return locked(fields) > balance ? `You have ${money(balance)}. Lower the prize to open this.` : "";
}

function KeyCheck({ fields, creator, onClose }: { fields: Fields; creator: string; onClose: () => void }) {
  const { signMessage, isDemo } = useAccounts();
  const job = useJob();
  const navigate = useNavigate();
  const open = async () => {
    const third = fields.seconds / 3;
    const draft: Draft = {
      question: fields.question.trim(), about: fields.about.trim(), creatorName: fields.name.trim() || "A creator", kind: fields.kind, photo: fields.photo,
      answers: written(fields).map(({ title, payee }) => ({ title, why: "", ...(fields.pays && { payee }) })),
      prize: dollars(fields.prize), ticket: dollars(fields.ticket), grant: fields.pays ? dollars(fields.grant) : 0n,
      closes: [third, third * 2, fields.seconds], decide: fields.seconds + PICK_DAYS * DAY,
    };
    const id = await job.run((tools) => openMarket(tools, creator, signMessage, draft));
    if (id) void navigate(`/m/${id}`);
  };
  return (
    <Dialog above="Before it opens" title="Check the key that opens the tickets" onClose={() => { if (!job.busy) onClose(); }}>
      <p>{NAME} makes the key from your signature. You sign the same message twice, and both signatures must give the same key. If they don't, nothing is locked.</p>
      <p>That matters because a lost key means you can't pick, and then you lose the prize. The key is never saved. You get it back on any device by signing again with this account.</p>
      <p>{isDemo ? "This demo account signs by itself." : "Your wallet will ask you to sign the message twice, and then to lock the prize."}</p>
      {!(job.busy || job.lines.length) && <Kv rows={[["You lock now", money(locked(fields))]]} />}
      <button className="b b-y b-w" onClick={() => void open()} disabled={job.busy}>{job.busy ? "Opening the question" : job.error ? "Try again" : `Check the key and lock ${money(locked(fields))}`}</button>
      <Steps job={job} />
    </Dialog>
  );
}

export default function Ask() {
  const { account, purse, isDemo } = useAccounts();
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const job = useJob();
  const named = { ...fields, name: fields.name || (isDemo ? account.name : "") };
  const balance = purse?.dollars ?? 0n;
  const set = (part: Partial<Fields>) => { setFields({ ...fields, ...part }); setError(""); };
  const setAnswer = (at: number, part: Partial<Fields["answers"][number]>) =>
    set({ answers: fields.answers.map((answer, index) => (index === at ? { ...answer, ...part } : answer)) });
  const go = (to: number) => { setStep(to); setError(""); scrollTo(0, 0); };
  const next = () => {
    const problem = wrong(step, named, balance);
    if (problem) setError(problem); else go(step + 1);
  };
  const lock = () => {
    const bad = [1, 2, 3].find((number) => wrong(number, named, balance));
    if (!bad) { setChecking(true); return; }
    setStep(bad);
    setError(wrong(bad, named, balance));
  };
  const prize = dollars(fields.prize);
  const ticket = dollars(fields.ticket);
  const answers = written(fields);
  const room = ticket ? prize / ticket : 0n;
  const cap = limit(ticket, answers.length);
  const lacksDollars = purse && !purse.hadFaucet && purse.dollars < locked(fields);
  return (
    <>
      <BackLink />
      <div className="two"><div className="main">
        <div className="title pad"><h1>Ask a question</h1></div>
        <ol className="steps pad">{STEPS.map((name, index) => <li key={name} aria-current={step === index + 1 ? "step" : undefined}>{index + 1}. {name}</li>)}</ol>
        <form className="form pad" onSubmit={(event) => { event.preventDefault(); if (step < 3) next(); else lock(); }}>
          {step === 1 && (
            <>
              <div className="f"><label htmlFor="cq">Your question</label><input className="i" id="cq" maxLength={90} placeholder="Where should our second coffee cart go?" value={fields.question} onChange={(event) => set({ question: event.target.value })} /></div>
              <div className="f"><label htmlFor="cb">What people should know</label><textarea className="i" id="cb" maxLength={600} placeholder="What you have tried, what you can spend, what would surprise you." value={fields.about} onChange={(event) => set({ about: event.target.value })} /></div>
              <div className="f"><span className="lab">Photo</span><div className="phs">{PHOTO_NAMES.map(([photo, name]) => <button type="button" key={photo} onClick={() => set({ photo })} aria-pressed={fields.photo === photo} aria-label={name}><Photo name={photo} /></button>)}</div></div>
              <div className="f2">
                <div className="f"><label htmlFor="cc">Kind of question</label><select className="i" id="cc" value={fields.kind} onChange={(event) => set({ kind: event.target.value })}>{KINDS.map((kind) => <option key={kind}>{kind}</option>)}</select></div>
                <div className="f"><label htmlFor="cn">Your name, as people will see it</label><input className="i" id="cn" maxLength={40} placeholder={isDemo ? account.name : "A person, a shop, a team"} value={fields.name} onChange={(event) => set({ name: event.target.value })} /></div>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <div className="f"><span className="lab">The answers you already have in mind</span>
                <div className="al">{fields.answers.map(({ title }, index) => (
                  <div key={index}>
                    <input className="i" maxLength={60} aria-label={`Answer ${index + 1}`} placeholder={HINTS[index] ?? "One more"} value={title} onChange={(event) => setAnswer(index, { title: event.target.value })} />
                    {fields.answers.length > 2 && <button type="button" className="sq" onClick={() => set({ answers: fields.answers.filter((_, other) => other !== index) })} aria-label={`Remove answer ${index + 1}`}><Icon name="x" /></button>}
                  </div>
                ))}</div>
                {fields.answers.length < MOST_ANSWERS && <div><button type="button" className="tx" onClick={() => set({ answers: [...fields.answers, { title: "", payee: "" }] })}>Add another</button></div>}
              </div>
              <p className="dim">Two at least. Anyone can add the ones you missed, and the more you open with, the more a winning ticket can earn.</p>
            </>
          )}
          {step === 3 && (
            <>
              <div className="f2">
                <div className="f"><label htmlFor="cp">Prize</label><div className="pre"><span>$</span><input className="i" id="cp" inputMode="numeric" value={fields.prize} onChange={(event) => set({ prize: digits(event.target.value) })} /></div><small>You have {purse ? money(balance) : "$..."}</small></div>
                <div className="f"><label htmlFor="ct">Price of one ticket</label><div className="pre"><span>$</span><input className="i" id="ct" inputMode="numeric" value={fields.ticket} onChange={(event) => set({ ticket: digits(event.target.value) })} /></div><small className={room < 10n ? "err" : ""}>{room < 10n ? "The prize must hold at least 10 tickets" : `Room for ${room} tickets`}</small></div>
                <div className="f"><label htmlFor="cd">Closes in</label><select className="i" id="cd" value={fields.seconds} onChange={(event) => set({ seconds: Number(event.target.value) })}>{LENGTHS.map(([seconds, name]) => <option key={seconds} value={seconds}>{name}</option>)}</select><small>Then you have {PICK_DAYS} days to pick</small></div>
                <div className="f"><label htmlFor="cg0">Pay the person you pick?</label><select className="i" id="cg0" value={fields.pays ? 1 : 0} onChange={(event) => set({ pays: event.target.value === "1" })}><option value={0}>No, just answers</option><option value={1}>Yes, when I pick</option></select>
                  {fields.pays && <><div className="pre"><span>$</span><input className="i" inputMode="numeric" value={fields.grant} aria-label="Amount for the person you pick" onChange={(event) => set({ grant: digits(event.target.value) })} /></div><small>Each person has to agree to be listed.</small></>}</div>
              </div>
              {fields.pays && (
                <div className="f"><span className="lab">Where each person is paid</span><div className="al">{fields.answers.map(({ title, payee }, index) => title.trim() && (
                  <div className="f" key={index}><label htmlFor={`cy${index}`}>{title}</label><input className="i" id={`cy${index}`} autoComplete="off" spellCheck={false} placeholder="Their Stellar account, starting with G" value={payee} onChange={(event) => setAnswer(index, { payee: event.target.value })} /></div>
                ))}</div><small>Send them the question's address afterwards. They have {plural(Math.round(fields.seconds / 3 / 60) >= 120 ? Math.round(fields.seconds / 3 / 3_600) : Math.round(fields.seconds / 180), fields.seconds / 3 / 60 >= 120 ? "hour" : "minute")} to say yes, and nobody can be picked without that.</small></div>
              )}
              <div style={{ marginBlock: "-20px" }}><Kv rows={[["You lock now", money(locked(fields))], ["If you never pick", fields.pays ? "you lose the prize" : "you lose it"], ["If nobody takes part", "it comes back"]]} /></div>
              <p className="dim">With {plural(answers.length, "opening answer")}, a winning ticket earns up to {money(cap < prize ? cap : prize)} on top of its price. Each wrong ticket costs its buyer half, and costs your prize the same. Both are destroyed. You pay the same whichever answer you pick, and the rest of the prize comes back to you.</p>
            </>
          )}
          <p className="err" role="alert">{error}</p>
          <div className="go">
            {step > 1 && <button type="button" className="b b-o" onClick={() => go(step - 1)}>Back</button>}
            {step < 3 ? <button className="b b-y">Continue</button>
              : lacksDollars ? <button type="button" className="b b-y" disabled={job.busy} onClick={() => void job.run((tools) => getDollars(tools, account.address))}>{job.busy ? "Getting them" : FAUCET}</button>
              : <button className="b b-y" disabled={!purse}>Lock {money(locked(fields))} and open</button>}
          </div>
          {step === 3 && (job.busy || job.error) && <Steps job={job} />}
        </form>
      </div><aside><div className="side"><p className="k" style={{ marginBottom: 16 }}>How it will look in the list</p>
        <div className="cell"><CellBody photo={fields.photo} question={fields.question || "Your question goes here"} prize={prize} ticket={ticket} most={cap < prize ? cap : prize} state={`${plural(Number(room), "ticket")} left`} time={`Closes in ${left(fields.seconds)}`} filled={0} crowd={<Crowd tickets={[]} me="" most={6} size={30} />} /></div>
      </div></aside></div>
      {checking && <KeyCheck fields={named} creator={account.address} onClose={() => setChecking(false)} />}
    </>
  );
}
