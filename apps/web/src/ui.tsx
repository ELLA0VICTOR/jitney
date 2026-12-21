import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button, TxSteps, type TxStep } from "./components";
import { Icon } from "./icon";
import { countdown, contractErrorCode } from "./format";
import { displayError, getTrip, TransactionError, type TransactionNotice, type TripSnapshot } from "./network";

export function ErrorLine({ error, retry }: { error: string; retry?: () => void }) {
  return <div className="err" role="alert"><Icon name="x" /><span>{error}</span>{retry && <Button small tone="g" onClick={retry}>Retry</Button>}</div>;
}

export function Crumb({ children }: { children: ReactNode }) {
  return <div className="crumb"><Link to="/">Jitney</Link><span aria-hidden="true">/</span>{children}</div>;
}

export function PageHead({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return <div className="head"><div><h1 className="h1">{title}</h1>{children && <div className="status">{children}</div>}</div>
    {actions && <div className="head-a">{actions}</div>}
  </div>;
}

export function State({ children, tone = "open" }: { children: ReactNode; tone?: "open" | "done" | "no" }) {
  return <span className="trip-state"><i className={"sq " + tone} />{children}</span>;
}

export function AmountInput({ id, value, label, onChange, onStep, stepLabels, suffix, required }: {
  id: string; value: string; label: string; onChange: (value: string) => void; onStep: (delta: number) => void;
  stepLabels: [string, string]; suffix?: string; required?: boolean;
}) {
  return <div className="amt">
    <button type="button" aria-label={stepLabels[0]} onClick={() => onStep(-1)}><Icon name="minus" /></button>
    <input id={id} value={value} onChange={(event) => onChange(event.target.value)} inputMode={suffix ? "decimal" : "numeric"}
      autoComplete="off" aria-label={label} required={required} />
    {suffix && <span className="u">{suffix}</span>}
    <button type="button" aria-label={stepLabels[1]} onClick={() => onStep(1)}><Icon name="plus" /></button>
  </div>;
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
  const [errorCode, setErrorCode] = useState<number>();
  const [steps, setSteps] = useState<TxStep[]>([]);
  const previous = useRef<{ work: Action; lock?: number }>(undefined);
  const active = useRef(false);

  async function run(work: Action, lock?: number) {
    if (active.current) return;
    active.current = true;
    previous.current = { work, lock };
    setBusy(true);
    setError("");
    setErrorCode(undefined);
    setSteps([]);
    try {
      await work((hash, label, progress) => {
        setSteps((current) => {
          const step: TxStep = { label, hash: hash ?? undefined, phase: progress?.phase ?? "ready", ledger: progress?.ledger };
          const index = current.findIndex((entry) => entry.label === label);
          return index < 0 ? [...current, step] : current.map((entry, i) => i === index ? step : entry);
        });
      });
    } catch (cause) {
      setErrorCode(cause instanceof TransactionError ? cause.code : contractErrorCode(cause));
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
  return { busy, error, errorCode, steps, run, retry };
}

export function ActionStatus({ action, showError = true }: { action: ReturnType<typeof useAction>; showError?: boolean }) {
  return <>
    <TxSteps steps={action.steps} busy={action.busy} />
    {showError && action.error && <ErrorLine error={action.error} retry={action.errorCode ? undefined : action.retry} />}
  </>;
}

export function parseTripId(input: string | undefined): bigint | undefined {
  if (input && /^[1-9]\d{0,19}$/.test(input)) {
    const id = BigInt(input);
    if (id <= (1n << 64n) - 1n) return id;
  }
}
