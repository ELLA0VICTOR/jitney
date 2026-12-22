/** A connected wallet, through Stellar Wallets Kit. The kit is loaded only when somebody asks for it. */
import type { Signer } from "@market/core";
import { StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { PASSPHRASE } from "./config.ts";
import type { SignMessage } from "./round-keys.ts";

export interface Wallet extends Signer { signMessage: SignMessage; disconnect: () => Promise<void> }

const WRONG_NETWORK = "Your wallet is on another network. Switch it to Testnet, then connect again. This app never uses real money.";
const declined = (cause: unknown) => /declin|reject|denied|cancel|clos(ed|ing)/i.test(messageOf(cause));
function messageOf(cause: unknown): string {
  return typeof cause === "object" && cause && "message" in cause ? String(cause.message) : String(cause);
}

/** Turns whatever a wallet throws into one sentence. */
function walletError(cause: unknown, refused: string): Error {
  if (declined(cause)) return new Error(refused);
  return new Error(/lock|unavailable|not connected/i.test(messageOf(cause))
    ? "Your wallet didn't answer. Open it, unlock it and try again."
    : `Your wallet couldn't do that. ${refused}`);
}

export async function connectWallet(): Promise<Wallet> {
  const [{ StellarWalletsKit }, { Networks }, { defaultModules }] = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/sdk"),
    import("@creit.tech/stellar-wallets-kit/types"),
    import("@creit.tech/stellar-wallets-kit/modules/utils"),
  ]);
  StellarWalletsKit.init({
    modules: defaultModules(),
    network: Networks.TESTNET,
    theme: {
      background: "#121210", "background-secondary": "#1B1A17", "foreground-strong": "#F2EFE6", foreground: "#F2EFE6",
      "foreground-secondary": "#B4B0A5", primary: "#F5C400", "primary-foreground": "#15130A", transparent: "transparent",
      lighter: "#24231F", light: "#24231F", "light-gray": "#383630", gray: "#8A867B", danger: "#FF8169",
      border: "#383630", shadow: "none", "border-radius": "8px", "font-family": "'Inter Variable', sans-serif",
    },
  });
  const { address } = await StellarWalletsKit.authModal().catch((cause: unknown) => {
    throw walletError(cause, "No wallet was connected.");
  });
  if (!StrKey.isValidEd25519PublicKey(address)) throw new Error("This wallet didn't give a Stellar account address.");
  const requireTestnet = async () => {
    const network = await StellarWalletsKit.getNetwork().catch((cause: unknown) => {
      throw walletError(cause, "The app couldn't see which network it is on.");
    });
    if (network.networkPassphrase !== (PASSPHRASE as string)) throw new Error(WRONG_NETWORK);
  };
  await requireTestnet().catch(async (error: unknown) => {
    await StellarWalletsKit.disconnect().catch(() => undefined);
    throw error;
  });
  return {
    address,
    disconnect: () => StellarWalletsKit.disconnect(),
    async signMessage(message) {
      await requireTestnet();
      const { signedMessage } = await StellarWalletsKit.signMessage(message, { address, networkPassphrase: PASSPHRASE })
        .catch((cause: unknown) => { throw walletError(cause, "The message wasn't signed, so nothing happened."); });
      return Uint8Array.from(atob(signedMessage), (letter) => letter.charCodeAt(0));
    },
    async sign(tx) {
      await requireTestnet();
      const { signedTxXdr } = await StellarWalletsKit.signTransaction(tx.toXdr(), { address, networkPassphrase: PASSPHRASE })
        .catch((cause: unknown) => { throw walletError(cause, "It wasn't signed, so nothing was sent."); });
      const signed = TransactionBuilder.fromXdr(signedTxXdr, PASSPHRASE);
      const before = tx.hash();
      if (signed.hash().some((byte, at) => byte !== before[at])) {
        throw new Error("The wallet signed something else than the app asked for, so nothing was sent.");
      }
      return signed as typeof tx;
    },
  };
}
