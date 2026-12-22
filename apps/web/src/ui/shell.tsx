/** The bar above and the columns below every market page. */
import { NAME, REPO } from "@market/core";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import "../styles/market.css";
import "../styles/pages.css";
import { AccountProvider, ROLES, useAccounts } from "../lib/accounts.tsx";
import { DESK, TOKEN, accountLink } from "../lib/config.ts";
import { money, short } from "../lib/format.ts";
import { Face } from "./bits.tsx";
import { ConnectDialog, HowDialog } from "./dialogs.tsx";
import { Icon, Logo, Mark } from "./icons.tsx";
import { tabLink } from "./tabs.ts";

function AccountMenu({ onConnect }: { onConnect: () => void }) {
  const { account, accounts, choose, disconnect, purse } = useAccounts();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPress = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      box.current?.querySelector("button")?.focus();
    };
    addEventListener("pointerdown", onPress);
    addEventListener("keydown", onKey);
    return () => { removeEventListener("pointerdown", onPress); removeEventListener("keydown", onKey); };
  }, [open]);
  const wallet = accounts.find(({ id }) => id === "wallet");
  return (
    <div className="acct" ref={box}>
      <button className="ab" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Account: ${account.name}`}>
        <span className="bal">{purse ? money(purse.dollars) : "$..."}</span><Face address={account.address} size={30} /><span className="nm">{account.name}</span><Icon name="down" />
      </button>
      {open && (
        <div className="menu">
          <p>Demo accounts in this browser</p>
          {accounts.map(({ id, name, address }) => (
            <button key={id} onClick={() => { choose(id); setOpen(false); }}>
              <Face address={address} size={36} />
              <span><b>{name}</b><small>{ROLES.find((role) => role.id === id)?.what ?? short(address)}</small></span>
              {id === account.id && <Icon name="check" />}
            </button>
          ))}
          {wallet
            ? <button className="lone" onClick={() => { disconnect(); setOpen(false); }}><b>Disconnect your wallet</b></button>
            : <button className="lone" onClick={() => { setOpen(false); onConnect(); }}><b>Connect a wallet</b></button>}
          <Link className="tx" to="/positions" onClick={() => setOpen(false)}>Your positions</Link>
        </div>
      )}
    </div>
  );
}

function Top({ onHow, onConnect }: { onHow: () => void; onConnect: () => void }) {
  const { pathname } = useLocation();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const list = pathname === "/markets";
  const find = (text: string) => {
    const next = new URLSearchParams(list ? search : undefined);
    if (text) next.set("find", text); else next.delete("find");
    void navigate({ pathname: "/markets", search: next.toString() }, { replace: list });
  };
  return (
    <header className="top"><div className={`col t1 pad ${list ? "list" : ""}`}>
      <Link className="logo" to="/" aria-label={`${NAME} home`}><Logo /></Link>
      <nav aria-label="Main">
        <Link to="/markets" aria-current={list}>Markets</Link>
        <Link to="/positions" aria-current={pathname === "/positions"}>Positions</Link>
        <Link to="/try" aria-current={pathname === "/try"}>Try it</Link>
        <button className="howb" onClick={onHow}>How it works</button>
      </nav>
      <label className="find"><Icon name="search" /><span className="sr">Search markets</span><input type="search" placeholder="Search markets" autoComplete="off" value={list ? search.get("find") ?? "" : ""} onChange={(event) => find(event.target.value)} /></label>
      <AccountMenu onConnect={onConnect} />
    </div></header>
  );
}

/** A yellow slab with a slanted edge, like the one behind the first words of the landing page. */
const Foot = ({ onHow }: { onHow: () => void }) => (
  <footer><div className="col pad">
    <div className="fg">
      <p className="say">Somebody out there knows. Ask them.</p>
      <div><h2>Markets</h2>{["New", "Most backed", "Ending soon", "Finished"].map((name) => <Link key={name} to={tabLink(name)}>{name}</Link>)}<Link to="/ask">Ask a question</Link></div>
      <div><h2>See it for yourself</h2><Link to="/try">Try it in a minute</Link><Link to="/cheat">Try to cheat</Link><Link to="/limits">Rules and limits</Link><button onClick={onHow}>How it works</button></div>
      <div><h2>Check it</h2><a href={REPO} target="_blank" rel="noreferrer">Source code</a><a href={accountLink(DESK)} target="_blank" rel="noreferrer">The contract</a><a href={accountLink(TOKEN)} target="_blank" rel="noreferrer">The test dollar</a><Link to="/">About {NAME}</Link></div>
    </div>
    <p className="tiny">Runs on Stellar Testnet. The money is test money and worth nothing.</p>
    <div className="wm" aria-hidden="true" style={{ "--letters": NAME.length }}><Mark /><span>{NAME}</span></div>
  </div></footer>
);

function Frame() {
  const [open, setOpen] = useState<"how" | "connect">();
  const { pathname } = useLocation();
  useEffect(() => { scrollTo(0, 0); }, [pathname]);
  const close = () => setOpen(undefined);
  return (
    <div className="mk">
      <Top onHow={() => setOpen("how")} onConnect={() => setOpen("connect")} />
      <main className="col"><Suspense fallback={null}><Outlet /></Suspense></main>
      <Foot onHow={() => setOpen("how")} />
      {open === "how" && <HowDialog onClose={close} />}
      {open === "connect" && <ConnectDialog onClose={close} />}
    </div>
  );
}

export default function Shell() {
  return <AccountProvider><Frame /></AccountProvider>;
}
