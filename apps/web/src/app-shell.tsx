import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useParams } from "react-router-dom";
import { Button, Identicon, Toast } from "./components";
import { jny, short } from "./format";
import { Icon } from "./icon";
import { checkNetwork, displayError, getTokenBalance, server } from "./network";
import { seedOpen, seedSettled, exampleUnfunded } from "./demo-trips";
import { demoNames, useWallets } from "./wallets";
import "./app.css";

function useLatestLedger() {
  const [ledger, setLedger] = useState<number>();
  useEffect(() => {
    let timeout = 0;
    let revision = 0;
    async function read(version: number) {
      try {
        await checkNetwork();
        if (version !== revision || document.hidden) return;
        const latest = await server.getLatestLedger();
        if (version === revision && !document.hidden) setLedger(latest.sequence);
      } catch {
        if (version === revision) setLedger(undefined);
      } finally {
        if (version === revision && !document.hidden) {
          timeout = window.setTimeout(() => void read(version), 5_000);
        }
      }
    }
    const update = () => {
      clearTimeout(timeout);
      const version = ++revision;
      if (!document.hidden) void read(version);
    };
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      revision++;
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return ledger;
}

export function useBalance(address: string, revision?: unknown) {
  const [balance, setBalance] = useState<{ address: string; amount: bigint }>();
  useEffect(() => {
    let current = true;
    if (address) void getTokenBalance(address).then((amount) => {
      if (current) setBalance({ address, amount });
    }).catch(() => {
      if (current) setBalance(undefined);
    });
    return () => { current = false; };
  }, [address, revision]);
  return balance?.address === address ? balance.amount : undefined;
}

function DemoBalance({ address }: { address: string }) {
  const balance = useBalance(address);
  return <span>{balance === undefined ? "–" : jny(balance)}</span>;
}

function ResetWallets({ reset, cancel }: { reset: () => void; cancel: () => void }) {
  return <div className="menu-reset">
    <p>Replace the demo keys in this browser? Refunds still go to the original pledge addresses.</p>
    <div className="head-a"><Button small onClick={reset}>Confirm reset</Button><Button small tone="g" onClick={cancel}>Cancel</Button></div>
  </div>;
}

function WalletMenu() {
  const wallets = useWallets();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.current?.contains(event.target)) {
        setOpen(false);
        setConfirm(false);
      }
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setConfirm(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(() => setFeedback(""), 2300);
    return () => window.clearTimeout(timeout);
  }, [feedback]);

  function choose(name: Parameters<typeof wallets.select>[0]) {
    wallets.select(name);
    setOpen(false);
    trigger.current?.focus();
  }

  async function connect() {
    setConnecting(true);
    try {
      await wallets.connect();
      setOpen(false);
    } catch (error) {
      setFeedback(displayError(error));
    } finally {
      setConnecting(false);
      trigger.current?.focus();
    }
  }

  return <div className="wal" ref={menu}>
    <button className="wal-btn" type="button" aria-expanded={open} aria-controls="wallet-switcher" ref={trigger}
      onClick={() => { setOpen(!open); setConfirm(false); }}>
      <Identicon seed={wallets.address} /><b>{wallets.active}</b><span className="mono">{short(wallets.address)}</span><Icon name="down" size={16} />
    </button>
    <div className={`menu${open ? " open" : ""}`} id="wallet-switcher" aria-label="Wallets" inert={!open}>
      <div className="menu-h">Demo wallets made in this browser. Testnet only, funded by friendbot and the JNY faucet.</div>
      {demoNames.map((name) => <button type="button" className="mi" aria-pressed={wallets.active === name} key={name} onClick={() => choose(name)}>
        <Identicon seed={wallets.demoAddress(name)} /><b>{name}</b>{open && <DemoBalance address={wallets.demoAddress(name)} />}
      </button>)}
      {wallets.connected && <button type="button" className="mi" aria-pressed={wallets.active === "Connected wallet"} onClick={() => choose("Connected wallet")}>
        <Icon name="wallet" /><b>Connected wallet</b>
      </button>}
      <div className="menu-f">
        <button type="button" className="mi" disabled={connecting} onClick={() => void connect()}><Icon name="wallet" />{connecting ? "Connecting…" : "Connect a real wallet"}</button>
        {confirm ? <ResetWallets reset={() => {
          wallets.reset();
          setConfirm(false);
          setOpen(false);
          setFeedback("New demo wallets are ready.");
          trigger.current?.focus();
        }} cancel={() => setConfirm(false)} /> : <button type="button" className="mi" onClick={() => setConfirm(true)}><Icon name="reset" />Reset demo wallets</button>}
      </div>
    </div>
    <Toast>{feedback}</Toast>
  </div>;
}

export function AppShell() {
  const ledger = useLatestLedger();
  const { pathname } = useLocation();
  const { id } = useParams();
  const live = seedOpen ? `/t/${seedOpen}` : undefined;
  const settled = seedSettled ? `/t/${seedSettled}` : undefined;
  const receiptTrip = id ?? seedOpen ?? seedSettled;
  const tabs = [
    ["Trips", "/app"], ["Start a trip", "/new"], ["Live trip", live],
    ["Settled", settled], ["Receipts", receiptTrip ? `/t/${receiptTrip}/receipts` : undefined], ["About", "/about"],
  ];
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return <div className="app-layout">
    <a className="skip-link" href="#app-content">Skip to content</a>
    <header className="bar"><div className="bar-in">
      <Link className="logo" to="/" aria-label="Jitney home"><Icon name="logo" />Jitney</Link>
      <nav className="tabs" aria-label="App">
        {tabs.map(([name, to]) => to && <Link key={name} to={to} aria-current={pathname === to ? "page" : undefined}>{name}</Link>)}
      </nav>
      <div className="bar-r">
        <div className="net"><i />Testnet<b aria-label="Latest ledger">{ledger?.toLocaleString("en-US") ?? "–"}</b></div>
        <WalletMenu />
      </div>
    </div></header>
    <nav className="ref" aria-label="Demo links">
      <Link to="/app">Trips</Link><Link to="/app?replay=1">Replay the fifth rider</Link>
      {exampleUnfunded && <Link to={`/t/${exampleUnfunded}`}>Unfunded trip</Link>}
      <Link to="/about">About and limits</Link>
    </nav>
    <main id="app-content"><Outlet /></main>
  </div>;
}
