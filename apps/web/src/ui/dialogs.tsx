import { plainError } from "@market/core";
import { useState } from "react";
import { useAccounts } from "../lib/accounts.tsx";
import { Dialog } from "./dialog.tsx";

export const HowDialog = ({ onClose }: { onClose: () => void }) => (
  <Dialog title="How a market works" onClose={onClose}>
    <ol className="how">
      <li><div><b>Someone asks</b><span>They lock a prize behind a question. Once a ticket is in, they cannot take it back.</span></div></li>
      <li><div><b>Anyone answers</b><span>Back an answer that is there, or add the one that is missing.</span></div></li>
      <li><div><b>You seal a ticket</b><span>Others see that you joined. Until the pick, only the person who asked can see what you backed.</span></div></li>
      <li><div><b>They pick, you get paid</b><span>The right tickets share the prize. Wrong ones get half back. Then every ticket is opened, so anyone can check.</span></div></li>
    </ol>
    <button className="b b-y b-w" onClick={onClose}>Got it</button>
  </Dialog>
);

export function ConnectDialog({ onClose }: { onClose: () => void }) {
  const { connect } = useAccounts();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [choosing, setChoosing] = useState(false);
  const start = async () => {
    setBusy(true);
    setError("");
    setChoosing(true);
    try {
      await connect();
      onClose();
    } catch (cause) {
      setError(plainError(cause));
      setChoosing(false);
      setBusy(false);
    }
  };
  // The wallet list opens on the page itself, which an open dialog would cover.
  if (choosing) return null;
  return (
    <Dialog title="Connect a wallet" onClose={onClose}>
      <p>You don't need one. The three demo accounts in this browser can do everything here.</p>
      <p>If you want to use your own, set the wallet to Testnet first. This app never uses real money.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <div className="acts"><button className="b b-y" onClick={() => void start()} disabled={busy}>Choose a wallet</button><button className="b b-o" onClick={onClose}>Keep the demo accounts</button></div>
    </Dialog>
  );
}
