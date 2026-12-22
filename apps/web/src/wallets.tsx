import { Keypair, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import {
  checkNetwork, fundToken, getTokenBalance, passphrase, server, type Signer, type TransactionNotice,
} from "./network";

export const demoNames = ["Organizer", "Rider 1", "Rider 2", "Rider 3", "Rider 4", "Rider 5", "Rider 6", "Operator"] as const;
export type DemoName = typeof demoNames[number];
type Active = DemoName | "Connected wallet";
const storageKey = "jitney.demo.keys";
const activeKey = "jitney.demo.active";

function loadActive(): DemoName {
  try {
    const value = localStorage.getItem(activeKey);
    return demoNames.find((name) => name === value) ?? "Organizer";
  } catch {
    return "Organizer";
  }
}

function newKeys(): Record<DemoName, Keypair> {
  return Object.fromEntries(demoNames.map((name) => [name, Keypair.random()])) as Record<DemoName, Keypair>;
}

function loadKeys(): Record<DemoName, Keypair> {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || "{}") as Record<string, unknown>;
    const keys = Object.fromEntries(demoNames.map((name) => [
      name, typeof stored[name] === "string" && StrKey.isValidEd25519SecretSeed(stored[name])
        ? Keypair.fromSecret(stored[name]) : Keypair.random(),
    ])) as Record<DemoName, Keypair>;
    persist(keys);
    return keys;
  } catch {
    return newKeys();
  }
}

function persist(keys: Record<DemoName, Keypair>) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(
      Object.fromEntries(demoNames.map((name) => [name, keys[name].secret()])),
    ));
  } catch {
    // The wallets are still usable in memory when storage is unavailable.
  }
}

async function feeAccount(address: string, notice?: TransactionNotice) {
  await checkNetwork();
  try {
    await server.getAccount(address);
    return;
  } catch (error) {
    if (!(error instanceof Error && /account not found/i.test(error.message))) throw error;
  }
  const url = new URL("https://friendbot.stellar.org");
  url.searchParams.set("addr", address);
  const attempts = 4;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let response: Response | undefined;
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    } catch {
      // A timed-out response can still fund the account.
    }
    if (response?.ok) return;
    if (await server.getAccount(address).catch(() => null)) return;
    if (response && response.status !== 429 && response.status < 500) {
      throw new Error("The Testnet fee service could not fund this demo wallet. Select Retry to try again.");
    }
    if (attempt + 1 === attempts) break;
    notice?.(null, "The Testnet fee service is busy. Retrying wallet funding…");
    await new Promise((resolve) => setTimeout(resolve, 1_000 * 2 ** attempt));
  }
  throw new Error("The Testnet fee service couldn't fund the demo wallets. Select Retry to try again.");
}

function demoSigner(key: Keypair): Signer {
  return {
    address: key.publicKey(),
    async sign(tx) {
      tx.sign(key);
      return tx;
    },
  };
}

type ExternalSigner = Signer & { disconnect: () => Promise<void> };

function walletError(cause: unknown, fallback: string) {
  const message = typeof cause === "object" && cause && "message" in cause ? String(cause.message) : String(cause);
  if (/declin|reject|denied|cancel|clos(?:ed|ing)/i.test(message)) return new Error(fallback);
  if (/lock|unavailable|not connected/i.test(message)) {
    return new Error("Open and unlock your wallet, then reconnect on Stellar Testnet.");
  }
  return new Error(`${fallback} Open your wallet on Stellar Testnet and try again.`);
}

async function loadExternalSigner(): Promise<ExternalSigner> {
  const [{ StellarWalletsKit }, { defaultModules }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/modules/utils"),
  ]);
  StellarWalletsKit.init({
    modules: defaultModules(),
    network: passphrase,
    theme: {
      background: "#000",
      "background-secondary": "#000",
      "foreground-strong": "#EDEDED",
      foreground: "#EDEDED",
      "foreground-secondary": "#8A8A8A",
      primary: "#E8C547",
      "primary-foreground": "#000",
      transparent: "transparent",
      lighter: "#1F1F1F",
      light: "#1F1F1F",
      "light-gray": "#1F1F1F",
      gray: "#8A8A8A",
      danger: "#EDEDED",
      border: "#1F1F1F",
      shadow: "none",
      "border-radius": "0",
      "font-family": "'IBM Plex Sans', sans-serif",
    },
  });
  const { address } = await StellarWalletsKit.authModal().catch((cause: unknown) => {
    throw walletError(cause, "Wallet connection was not completed. Select Connect a real wallet to try again.");
  });
  if (!StrKey.isValidEd25519PublicKey(address)) throw new Error("Connect a Stellar account address.");
  let connected = true;
  const requireTestnet = async () => {
    if (!connected) throw new Error("Reconnect your Testnet wallet.");
    const network = await StellarWalletsKit.getNetwork().catch((cause: unknown) => {
      throw walletError(cause, "Jitney could not read your wallet network.");
    });
    if (network.networkPassphrase !== passphrase) {
      throw new Error("Switch your wallet to Stellar Testnet, then reconnect.");
    }
  };
  await requireTestnet();
  return {
    address,
    async disconnect() {
      connected = false;
      await StellarWalletsKit.disconnect();
    },
    async sign(tx) {
      await requireTestnet();
      const { signedTxXdr } = await StellarWalletsKit.signTransaction(tx.toXDR(), {
        address, networkPassphrase: passphrase,
      }).catch((cause: unknown) => {
        throw walletError(cause, "Signature not approved. Nothing was sent. Try again when you are ready.");
      });
      if (!connected) throw new Error("Your wallet was disconnected. Reconnect on Testnet to try again.");
      const signed = TransactionBuilder.fromXDR(signedTxXdr, passphrase);
      if (!("source" in signed) || signed.source !== address) {
        throw new Error("Wallet returned a transaction for a different account.");
      }
      const expectedHash = tx.hash();
      if (signed.hash().some((byte, i) => byte !== expectedHash[i])) {
        throw new Error("Wallet returned a different transaction.");
      }
      return signed;
    },
  };
}

type WalletContextValue = {
  active: Active;
  address: string;
  connected: boolean;
  select: (name: Active) => void;
  demoAddress: (name: DemoName) => string;
  ensure: (name: DemoName, notice?: TransactionNotice) => Promise<Signer>;
  activeSigner: (notice?: TransactionNotice) => Promise<Signer>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  reset: () => void;
};

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: ReactNode }) {
  const [keys, setKeys] = useState(loadKeys);
  const [active, setActive] = useState<Active>(loadActive);
  const [external, setExternal] = useState<ExternalSigner>();
  const funding = useRef(new Map<string, Promise<Signer>>());
  const demoAddress = (name: DemoName) => keys[name].publicKey();

  function select(name: Active) {
    setActive(name);
    if (name === "Connected wallet") return;
    try {
      localStorage.setItem(activeKey, name);
    } catch {
      // In private contexts without storage, keep the selection for this tab.
    }
  }

  function ensure(name: DemoName, notice?: TransactionNotice): Promise<Signer> {
    const signer = demoSigner(keys[name]);
    const existing = funding.current.get(signer.address);
    if (existing) return existing;
    const job = (async () => {
      notice?.(null, `Preparing ${name}`);
      await feeAccount(signer.address, notice);
      if (name !== "Operator" && await getTokenBalance(signer.address) === 0n) {
        await fundToken(signer, notice);
      }
      return signer;
    })().catch((error: unknown) => {
      funding.current.delete(signer.address);
      throw error;
    });
    funding.current.set(signer.address, job);
    return job;
  }

  const value: WalletContextValue = {
    active,
    address: active === "Connected wallet" ? external?.address || "" : demoAddress(active),
    connected: !!external,
    select,
    demoAddress,
    ensure,
    activeSigner: async (notice) => {
      if (active !== "Connected wallet") return ensure(active, notice);
      if (!external) throw new Error("Reconnect your Testnet wallet.");
      await server.getAccount(external.address).catch((cause: unknown) => {
        if (cause instanceof Error && /account not found/i.test(cause.message)) {
          throw new Error("Fund this wallet with Testnet XLM using Friendbot, then try again.");
        }
        throw cause;
      });
      return external;
    },
    connect: async () => {
      const signer = await loadExternalSigner();
      setExternal(signer);
      select("Connected wallet");
    },
    disconnect: async () => {
      if (!external) return;
      setExternal(undefined);
      if (active === "Connected wallet") select(loadActive());
      await external.disconnect();
    },
    reset: () => {
      const fresh = newKeys();
      persist(fresh);
      funding.current.clear();
      void external?.disconnect().catch(() => {});
      setKeys(fresh);
      setExternal(undefined);
      select("Organizer");
    },
  };
  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallets() {
  const wallets = useContext(WalletContext);
  if (!wallets) throw new Error("WalletProvider is missing.");
  return wallets;
}
