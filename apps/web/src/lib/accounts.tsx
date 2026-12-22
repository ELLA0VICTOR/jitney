/** Who the visitor is: one of three demo accounts kept in this browser, or a connected wallet. */
import { readStored, storageKey, type Signer } from "@market/core";
import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../ui/dialog.tsx";
import { TOKEN, server } from "./config.ts";
import { xlm } from "./format.ts";
import { friendbot, fundDemo, xlmOf, type Say } from "./funding.ts";
import type { SignMessage } from "./round-keys.ts";
import { recall, remember } from "./storage.ts";
import { connectWallet, type Wallet } from "./wallet.ts";

export const ROLES = [
  { id: "backer", name: "Backer", what: "Someone with a hunch" },
  { id: "creator", name: "Creator", what: "The one who asks" },
  { id: "passerby", name: "Passer-by", what: "A rival, or anyone else" },
] as const;
export type Role = typeof ROLES[number]["id"];
export interface Account { id: Role | "wallet"; name: string; address: string }
export interface Purse { dollars: bigint; hadFaucet: boolean }

const KEYS = "market.demo.keys";
const ACTIVE = "market.demo.active";
/** Above this many stroops a connected wallet is asked first. An ordinary call costs far less than 1 XLM. */
const HIGH_FEE = 50_000_000n;

type Keys = Record<Role, Keypair>;
function loadKeys(fresh = false): Keys {
  const saved = fresh ? {} : recall<Partial<Record<Role, string>>>(KEYS, {});
  const keys = Object.fromEntries(ROLES.map(({ id }) => {
    const secret = saved[id];
    return [id, secret && StrKey.isValidEd25519SecretSeed(secret) ? Keypair.fromSecret(secret) : Keypair.random()];
  })) as Keys;
  remember(KEYS, Object.fromEntries(ROLES.map(({ id }) => [id, keys[id].secret()])));
  return keys;
}

const demoSigner = (key: Keypair): Signer => ({
  address: key.publicKey(),
  async sign(tx) { tx.sign(key); return tx; },
});

export interface Accounts {
  account: Account;
  accounts: Account[];
  choose: (id: Account["id"]) => void;
  connect: () => Promise<void>;
  disconnect: () => void;
  /** Throws the three demo accounts away and makes new ones. */
  startOver: () => void;
  /** Makes sure an account can pay network fees, then lets it sign. */
  signer: (say: Say, id?: Account["id"]) => Promise<Signer>;
  signMessage: SignMessage;
  /** Signs a message with one of the demo accounts, whoever is looking. */
  signAs: (id: Role) => SignMessage;
  /** Demo accounts sign without asking anyone. */
  isDemo: boolean;
  approveFee: ((most: bigint) => Promise<boolean>) | undefined;
  purse: Purse | undefined;
  refreshPurse: () => Promise<Purse>;
}

const Context = createContext<Accounts | null>(null);

export async function readPurse(address: string): Promise<Purse> {
  const [dollars, had] = await readStored(server, TOKEN, [storageKey("Balance", address), storageKey("Funded", address)]);
  return { dollars: typeof dollars === "bigint" ? dollars : 0n, hadFaucet: had === true };
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const [keys, setKeys] = useState(loadKeys);
  const [active, setActive] = useState<Account["id"]>(() => {
    const saved = recall<string>(ACTIVE, "backer");
    return ROLES.find(({ id }) => id === saved)?.id ?? "backer";
  });
  const [wallet, setWallet] = useState<Wallet>();
  const [purses, setPurses] = useState<Record<string, Purse>>({});
  const [fee, setFee] = useState<{ most: bigint; answer: (yes: boolean) => void }>();
  const funding = useRef<{ keys: Keys; done: Promise<void> } | undefined>(undefined);

  const accounts = useMemo<Account[]>(() => [
    ...ROLES.map(({ id, name }) => ({ id, name, address: keys[id].publicKey() })),
    ...(wallet ? [{ id: "wallet" as const, name: "Your wallet", address: wallet.address }] : []),
  ], [keys, wallet]);
  const account = useMemo<Account>(() => accounts.find(({ id }) => id === active)
    ?? { id: "backer", name: "Backer", address: keys.backer.publicKey() }, [accounts, active, keys]);
  const { address } = account;

  const refreshPurse = useCallback(async () => {
    const fresh = await readPurse(address);
    setPurses((before) => ({ ...before, [address]: fresh }));
    return fresh;
  }, [address]);
  useEffect(() => {
    let stopped = false;
    readPurse(address).then((fresh) => { if (!stopped) setPurses((before) => ({ ...before, [address]: fresh })); }, () => undefined);
    return () => { stopped = true; };
  }, [address]);

  const choose = useCallback((id: Account["id"]) => {
    setActive(id);
    if (id !== "wallet") remember(ACTIVE, id);
  }, []);

  const signer = useCallback(async (say: Say, id: Account["id"] = account.id) => {
    if (id === "wallet") {
      if (!wallet) throw new Error("Connect your wallet again.");
      if (!(await xlmOf([wallet.address]))[0]) {
        say("This wallet is new on Testnet, so friendbot is giving it test XLM. This takes about 6 seconds.");
        await friendbot(wallet.address, say);
      }
      return wallet;
    }
    if (funding.current?.keys !== keys) {
      const done = fundDemo([keys.creator, keys.backer, keys.passerby], say);
      funding.current = { keys, done };
      // The next action checks again, so accounts that run low are filled up.
      done.catch(() => undefined).finally(() => { funding.current = undefined; });
    }
    await funding.current.done;
    return demoSigner(keys[id]);
  }, [account.id, keys, wallet]);

  const signAs = useCallback((id: Role): SignMessage =>
    async (message) => Uint8Array.from(keys[id].signMessage(message)), [keys]);
  const signMessage = useMemo<SignMessage>(() =>
    (account.id === "wallet" ? wallet?.signMessage ?? signAs("backer") : signAs(account.id)), [account.id, signAs, wallet]);

  const value = useMemo<Accounts>(() => ({
    account, signMessage, signAs, accounts, choose, signer, refreshPurse,
    purse: purses[address],
    isDemo: account.id !== "wallet",
    approveFee: account.id !== "wallet" ? undefined : (most) =>
      (most < HIGH_FEE ? Promise.resolve(true) : new Promise((resolve) => setFee({ most, answer: resolve }))),
    connect: async () => {
      setWallet(await connectWallet());
      setActive("wallet");
    },
    disconnect: () => {
      void wallet?.disconnect().catch(() => undefined);
      setWallet(undefined);
      choose("backer");
    },
    startOver: () => { setKeys(loadKeys(true)); choose("backer"); },
  }), [account, accounts, address, choose, purses, refreshPurse, signAs, signMessage, signer, wallet]);

  const answer = (yes: boolean) => { fee?.answer(yes); setFee(undefined); };
  return (
    <Context value={value}>
      {children}
      {fee && (
        <Dialog title="A high network fee" onClose={() => answer(false)}>
          <p>Testnet is asking for up to {xlm(fee.most)} test XLM for this one action. That is far more than usual, because storage on Testnet is expensive right now. Whatever isn't used comes back.</p>
          <p>Test XLM is free and worth nothing. {fee.most > 4_290_000_000n && "Your wallet will ask you to sign twice."}</p>
          <div className="acts"><button className="b b-y" onClick={() => answer(true)}>Pay up to {xlm(fee.most)} XLM</button><button className="b b-o" onClick={() => answer(false)}>Cancel</button></div>
        </Dialog>
      )}
    </Context>
  );
}

export function useAccounts(): Accounts {
  const accounts = use(Context);
  if (!accounts) throw new Error("AccountProvider is missing");
  return accounts;
}

