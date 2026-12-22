/**
 * A steadier way to talk to Testnet. Its public address is many machines behind one name, and one
 * can be a few seconds behind another. So an answer older than the last thing we know happened is
 * asked for again, and so is one that never arrived. Sending the same transaction twice is safe,
 * because it has the same hash and the network runs it once.
 */
import { Keypair, rpc, xdr } from "@stellar/stellar-sdk";

const TRIES = 8;
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const REPEATABLE = [
  "getNetwork", "getLatestLedger", "getLedgerEntries", "simulateTransaction", "sendTransaction", "getTransaction", "getEvents",
] as const;
/** These answers describe the ledger as one machine sees it. */
const DATED = new Set<string>(["getLedgerEntries", "simulateTransaction"]);

export interface SteadyServer extends rpc.Server {
  /** Tells the server object about a ledger, so that older answers are refused. */
  sawLedger(ledger: number): void;
}

/** The connection dropped, or the machine was too busy to answer. */
function worthAsking(error: unknown): boolean {
  if (!(error instanceof Error && "isAxiosError" in error)) return false;
  const status = (error as { response?: { status?: number } }).response?.status;
  return status === undefined || status === 429 || status >= 500;
}

/** The SDK says "Account not found" for every failure, a dropped connection included. */
async function accountEntry(server: rpc.Server, address: string): Promise<xdr.AccountEntry> {
  const accountId = Keypair.fromPublicKey(address).xdrPublicKey();
  const { entries } = await server.getLedgerEntries(xdr.LedgerKey.account(new xdr.LedgerKeyAccount({ accountId })));
  const val = entries[0]?.val;
  if (val?.type !== "account") throw new Error(`Account not found: ${address}`);
  return val.value;
}

export function steadyServer(url: string): SteadyServer {
  const server = new rpc.Server(url, { timeout: 25_000 }) as SteadyServer;
  let seen = 0;
  server.sawLedger = (ledger) => { seen = Math.max(seen, ledger); };
  for (const name of REPEATABLE) {
    const ask = server[name].bind(server) as (...input: unknown[]) => Promise<unknown>;
    const steady = async (...input: unknown[]) => {
      for (let attempt = 1; ; attempt += 1) {
        try {
          const answer = await ask(...input);
          const behind = DATED.has(name) && (answer as { latestLedger: number }).latestLedger < seen;
          if (!behind) return answer;
          if (attempt === TRIES) throw new Error("Testnet's servers are far behind each other right now");
        } catch (error) {
          if (!worthAsking(error) || attempt === TRIES) throw error;
        }
        await delay(Math.min(500 * attempt, 3_000));
      }
    };
    Object.assign(server, { [name]: steady });
  }
  server.getAccountEntry = (address) => accountEntry(server, address);
  return server;
}
