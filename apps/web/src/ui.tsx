import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countdown, jny, short } from "./format";
import {
  deployment, displayError, explorer, getTrip, jitneyId, tokenId,
  type TransactionNotice, type TripSnapshot,
} from "./network";
import { demoNames, useWallets } from "./wallets";

export function BusMark() {
  return <svg width="26" height="24" viewBox="0 0 26 24" fill="none" aria-hidden="true">
    <path d="M4 17V6l2-3h14l2 3v11H4Zm0-9h18M8 17v3m10-3v3M7 13h3m6 0h3" stroke="currentColor" strokeWidth="1.3" />
  </svg>;
}

export function Copy({ value, label, abbreviated = false }: { value: string; label: string; abbreviated?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const timeout = useRef<number>(0);
  useEffect(() => () => window.clearTimeout(timeout.current), []);
  return <button type="button" className="copy mono" title={value} aria-label={`Copy ${label}`} onClick={async () => {
    try {
      await navigator.clipboard.writeText(value);
      setFeedback("Copied");
    } catch {
      setFeedback("Copy failed");
    }
    window.clearTimeout(timeout.current);
    timeout.current = window.setTimeout(() => setFeedback(""), 1_600);
  }}>
    <span>{abbreviated ? short(value) : value}</span>
    <span className="copy-feedback" aria-live="polite">{feedback || "Copy"}</span>
  </button>;
}

export function ErrorLine({ error, retry }: { error: string; retry?: () => void }) {
  return <div className="error-line" role="alert">
    <span>{error}</span>
    {retry && <button type="button" className="text-link" onClick={retry}>Retry</button>}
  </div>;
}

export function Header() {
  const wallets = useWallets();
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    setConnecting(true);
    setError("");
    try {
      await wallets.connect();
    } catch (cause) {
      setError(displayError(cause));
    } finally {
      setConnecting(false);
    }
  }
  return <header className="header">
    <div className="shell nav-row">
      <Link to="/" className="brand"><BusMark /> Jitney</Link>
      <nav aria-label="Main navigation">
        <Link to="/new">Start a trip</Link>
        <Link to="/about">About</Link>
      </nav>
      <div className="wallet-control">
        <label className="sr-only" htmlFor="active-wallet">Active wallet</label>
        <select id="active-wallet" value={wallets.active} onChange={(event) => {
          setError("");
          wallets.select(event.target.value as Parameters<typeof wallets.select>[0]);
        }}>
          {demoNames.map((name) => <option key={name}>{name}</option>)}
          {wallets.connected && <option>Connected wallet</option>}
        </select>
        <button className="text-link" type="button" onClick={() => void connect()} disabled={connecting}>
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    </div>
    <div className="shell wallet-note">
      <span>{wallets.active === "Connected wallet" ? "Connected wallet, Testnet only" : "Demo wallet in this browser, Testnet only"}</span>
      <span className="mono">{short(wallets.address)}</span>
    </div>
    {error && <div className="shell"><ErrorLine error={error} retry={() => void connect()} /></div>}
  </header>;
}

export function Footer() {
  return <footer className="shell footer">
    <div className="footer-links">
      <span className="mono">Stellar Testnet</span>
      {deployment.repositoryUrl && <a href={deployment.repositoryUrl}>GitHub</a>}
      <Link to="/about">Limits and demo wallets</Link>
    </div>
    <dl className="contract-list">
      <div><dt>Jitney contract</dt><dd><Copy value={jitneyId} label="Jitney contract ID" /></dd></div>
      <div><dt>JNY token</dt><dd><Copy value={tokenId} label="JNY token contract ID" /></dd></div>
    </dl>
  </footer>;
}

export function SeatPlan({ capacity, seated, waiting }: { capacity: number; seated: number; waiting: number }) {
  return <div className="seat-plan" role="img" aria-label={`${seated} of ${capacity} seats filled, ${waiting} waiting`}>
    <div className="vehicle">
      <div className="windshield" aria-hidden="true"><span /><span /></div>
      <div className="seat-grid" aria-hidden="true">
        {Array.from({ length: capacity }, (_, i) => <span key={i} className={`seat${i < seated ? " is-seated" : ""}`}>{i + 1}</span>)}
      </div>
      <div className="tail" aria-hidden="true"><span /><span /></div>
    </div>
    <div className="waitlist" aria-hidden="true">
      <span>Waitlist</span>
      {waiting > 0 ? <div className="waiting-seats">
        {Array.from({ length: waiting }, (_, index) => <span key={index} className="seat wait-seat" />)}
      </div> : <span className="mono">0</span>}
    </div>
  </div>;
}

export function UnlockHint({ snapshot }: { snapshot: TripSnapshot }) {
  const { unlock_cap: cap, unlock_seated: seats } = snapshot.preview;
  return <p className="hint">{cap != null
    ? <>One more rider who can pay up to <span className="mono">{jny(cap)}</span> seats <span className="mono">{seats}</span> at up to <span className="mono">{jny(cap)}</span> each.</>
    : "No single pledge can add a seat right now."}</p>;
}

export function useTrip(id: bigint | undefined) {
  const [snapshot, setSnapshot] = useState<TripSnapshot>();
  const [error, setError] = useState("");
  const [time, setTime] = useState(Date.now);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    if (id === undefined) return;
    const request = ++version.current;
    try {
      const result = await getTrip(id);
      if (request === version.current) {
        setSnapshot(result);
        setError("");
        setTime(Date.now());
      }
    } catch (cause) {
      if (request === version.current) setError(displayError(cause));
    }
  }, [id]);
  useEffect(() => {
    let mounted = true;
    let polling = 0;
    async function tick() {
      await refresh();
      if (mounted) polling = window.setTimeout(tick, 8_000);
    }
    void tick();
    const clock = window.setInterval(() => setTime(Date.now()), 1_000);
    return () => {
      mounted = false;
      version.current++;
      window.clearTimeout(polling);
      window.clearInterval(clock);
    };
  }, [refresh]);
  const current = snapshot?.trip.id === id ? snapshot : undefined;
  const timestamp = current
    ? current.ledger.timestamp + Math.max(0, time - current.fetchedAt) / 1_000
    : 0;
  return { snapshot: current, error, refresh, timestamp };
}

export function TimeRemaining({ deadline, now }: { deadline: bigint; now: number }) {
  return <span className="mono">{countdown(Number(deadline) - now)}</span>;
}

type Action = (notice: TransactionNotice) => Promise<void>;

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ label: string; hash: string | null }>();
  const previous = useRef<{ work: Action; lock?: number }>(undefined);
  const active = useRef(false);

  async function run(work: Action, lock?: number) {
    if (active.current) return;
    active.current = true;
    previous.current = { work, lock };
    setBusy(true);
    setError("");
    setNotice(undefined);
    try {
      await work((hash, label) => setNotice({ label, hash }));
    } catch (cause) {
      setError(displayError(cause, lock));
    } finally {
      active.current = false;
      setBusy(false);
    }
  }

  function retry() {
    const last = previous.current;
    if (last) void run(last.work, last.lock);
  }
  return { busy, notice, error, run, retry };
}

export function ActionStatus({ action }: { action: ReturnType<typeof useAction> }) {
  return <>
    {action.notice && <p className="transaction-status" aria-live="polite">
      <span>{action.busy ? `${action.notice.label}…` : action.error ? action.notice.label : "Confirmed on Testnet"}</span>
      {action.notice.hash && <a className="mono" href={`${explorer}/tx/${action.notice.hash}`} target="_blank" rel="noreferrer">
        {short(action.notice.hash, 9, 7)}
      </a>}
    </p>}
    {action.error && <ErrorLine error={action.error} retry={action.retry} />}
  </>;
}

export function Facts({ children }: { children: ReactNode }) {
  return <dl className="facts">{children}</dl>;
}

export function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt>{label}</dt><dd className="mono">{children}</dd></div>;
}

export function parseTripId(input: string | undefined): bigint | undefined {
  if (input && /^[1-9]\d{0,19}$/.test(input)) {
    const id = BigInt(input);
    if (id <= (1n << 64n) - 1n) return id;
  }
}
