import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useLocation, useMatch } from "react-router-dom";
import { Button, Identicon, Toast } from "./components";
import { jny, short } from "./format";
import { Icon } from "./icon";
import { checkNetwork, displayError, fundToken, getTokenBalance, server } from "./network";
import { seedOpen, seedSettled } from "./demo-trips";
import { AppDataProvider, useAppData } from "./app-data";
import { ErrorLine, useAction } from "./ui";
import type { IconName } from "./icon";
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

function useBalance(address: string) {
  const [balance, setBalance] = useState<{ address: string; amount: bigint }>();
  useEffect(() => {
    let current = true;
    if (address) void getTokenBalance(address).then((amount) => {
      if (current) setBalance({ address, amount });
    }).catch(() => {
      if (current) setBalance(undefined);
    });
    return () => { current = false; };
  }, [address]);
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
  const [walletError, setWalletError] = useState("");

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
    setWalletError("");
    try {
      await wallets.connect();
      setOpen(false);
    } catch (error) {
      setWalletError(displayError(error));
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
        <Identicon seed={wallets.demoAddress(name)} /><b>{name}</b>{open && <DemoBalance address={wallets.demoAddress(name)} />}<Icon name="check" className={wallets.active === name ? "ck selected" : "ck"} />
      </button>)}
      {wallets.connected && <button type="button" className="mi" aria-pressed={wallets.active === "Connected wallet"} onClick={() => choose("Connected wallet")}>
        <Icon name="wallet" /><b>Connected wallet</b>
      </button>}
      <div className="menu-f">
        {wallets.connected ? <button type="button" className="mi" onClick={() => {
          setWalletError("");
          void wallets.disconnect().then(() => {
            setOpen(false);
            setFeedback("Wallet disconnected from Jitney.");
            trigger.current?.focus();
          }).catch(() => setWalletError("Jitney cleared the connection. To remove site access, disconnect Jitney in your wallet."));
        }}><Icon name="wallet" />Disconnect wallet</button>
          : <button type="button" className="mi" disabled={connecting} onClick={() => void connect()}><Icon name="wallet" />{connecting ? "Connecting…" : "Connect a real wallet"}</button>}
        {walletError && <ErrorLine error={walletError} />}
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


function LedgerBox() {
  const ledger = useLatestLedger();
  return <div className="net"><i />Stellar Testnet<b>ledger <span aria-label="Latest ledger">{ledger?.toLocaleString("en-US") ?? "–"}</span></b></div>;
}

function WalletCard() {
  const wallets = useWallets();
  const data = useAppData();
  const action = useAction();
  const phase = action.phase;
  const busyLabel = phase === "signing" ? "Confirm in your wallet..." : "Getting test JNY...";

  return <>
    <div className="side-lbl">Your wallet</div>
    <section className="wcard" aria-label="Your wallet totals">
      <div className="top">
        <Identicon seed={wallets.address} /><div><b>{wallets.active}</b><small title={wallets.address}>{short(wallets.address)}</small></div>
      </div>
      <div className="wrow"><span>Balance</span><b>{data.balance === undefined ? "–" : jny(data.balance)}</b></div>
      <div className="wrow"><span>Locked in trips</span><b>{data.totalsReady ? jny(data.locked) : "–"}</b></div>
      <div className="wrow"><span>Ready to claim</span><b>{data.totalsReady ? jny(data.ready) : "–"}</b></div>
      <Button tone="g" small wide disabled={action.busy} onClick={() => void action.run(async (notice) => {
        const signer = await wallets.activeSigner(notice);
        await fundToken(signer, notice);
        data.refresh();
      })}><Icon name="drop" />{action.busy ? busyLabel : "Get test JNY"}</Button>
      {action.error && <ErrorLine error={action.error} />}
    </section>
  </>;
}

type NavItem = { name: string; mobile?: string; icon: IconName; to: string; active: boolean };

function AppNavigation({ items, mobile = false, count }: { items: NavItem[]; mobile?: boolean; count: number }) {
  return <nav className={mobile ? "tabbar" : "nav"} aria-label="App navigation">
    {items.map((item) => <Link to={item.to} key={item.name} aria-current={item.active ? "page" : undefined}>
      <Icon name={item.icon} />{mobile ? item.mobile || item.name : item.name}
      {!mobile && item.name === "Trips" && <span className="cnt">{count}</span>}
    </Link>)}
  </nav>;
}

function Shell() {
  const { pathname } = useLocation();
  const id = useMatch("/t/:id/*")?.params.id;
  const isReceipts = pathname.endsWith("/receipts");
  const data = useAppData();
  const lastTrip = data.trips.at(-1)?.trip.id.toString();
  const receiptTrip = id ?? seedOpen ?? seedSettled ?? lastTrip;
  const known = data.trips.find(({ trip }) => trip.id.toString() === id)?.trip.title;
  const crumbs = pathname === "/new" ? "Start a trip" : pathname === "/about" ? "About" : isReceipts ? "Receipts" : "Trips";
  const items: NavItem[] = [
    { name: "Trips", to: "/app", icon: "grid", active: pathname === "/app" || (!!id && !isReceipts) },
    { name: "Start a trip", mobile: "Start", to: "/new", icon: "newtrip", active: pathname === "/new" },
    { name: "Receipts", to: receiptTrip ? "/t/" + receiptTrip + "/receipts" : "/app", icon: "receipt", active: isReceipts },
    { name: "About", to: "/about", icon: "info", active: pathname === "/about" },
  ];
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return <div className="app-layout">
    <a className="skip-link" href="#app-content">Skip to content</a>
    <header className="bar">
      <Link className="logo" to="/" aria-label="Jitney home"><Icon name="logo" />Jitney</Link>
      <nav className="crumbs" aria-label="Breadcrumbs">
        {id && <><Link to="/app">Trips</Link><Icon name="right" /></>}
        {isReceipts && id && <><Link to={"/t/" + id}>{known || "Trip " + id}</Link><Icon name="right" /></>}
        <b aria-current="page">{id && !isReceipts ? known || "Trip " + id : crumbs}</b>
      </nav>
      <div className="bar-r"><LedgerBox /><WalletMenu /></div>
    </header>
    <div className="shell">
      <aside className="side">
        <AppNavigation items={items} count={data.trips.length} />
        <div className="side-sep" />
        <WalletCard />
        <p className="side-foot">Testnet only. No real money moves.</p>
      </aside>
      <main className="main" id="app-content"><Outlet /></main>
    </div>
    <AppNavigation items={items} count={data.trips.length} mobile />
  </div>;
}

export function AppShell() {
  return <AppDataProvider><Shell /></AppDataProvider>;
}
