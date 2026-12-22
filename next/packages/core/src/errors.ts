/** What went wrong, in one plain sentence. The numbers are the contracts' own error codes. */
const SENTENCES: Record<number, string> = {
  1: "The market refused this. Something is missing, too long or out of range.",
  2: "This market has closed for that.",
  3: "It is too early for that. The market has to reach the next step first.",
  4: "That was already done, so nothing moved.",
  5: "That answer or ticket is not in this market.",
  6: "This market is already decided, and a decision is final.",
  7: "The seal on this ticket is broken, so the market refused it. Try again.",
  8: "This key doesn't fit the question. Use the account that asked it.",
  9: "That answer is already there. Back that one instead.",
  10: "This person hasn't agreed to be listed, so they can't be picked.",
  11: "This market is full for now. The creator can make room by adding to the prize.",
  101: "This key was used for an earlier question. Ask again to get a new one.",
  201: "This account already had its test dollars. The faucet gives them once.",
  202: "That amount is not possible.",
  203: "This account doesn't have enough test dollars for that.",
  204: "This account was not allowed to spend that much.",
  205: "That date is out of range.",
};

/** A refusal by one of our contracts. */
export class ContractError extends Error {
  readonly code: number;
  constructor(code: number) {
    super(SENTENCES[code] ?? `The contract refused this, with error ${code}.`);
    this.code = code;
  }
}

/** Finds the contract's error number in a message from the network. */
export function contractErrorCode(text: string): number | undefined {
  const code = /Error\(Contract, #(\d+)\)/.exec(text)?.[1];
  return code === undefined ? undefined : Number(code);
}

export const knownErrorCodes = Object.keys(SENTENCES).map(Number);

/** Any error as one plain sentence. */
export function plainError(error: unknown): string {
  if (error instanceof ContractError) return error.message;
  const text = error instanceof Error ? error.message : String(error);
  const code = contractErrorCode(text);
  if (code !== undefined) return new ContractError(code).message;
  if (/fetch failed|network error|failed to fetch|timeout/i.test(text)) {
    return "Testnet didn't answer. Check your connection and try again.";
  }
  if (/insufficient.*balance|InsufficientBalance/i.test(text)) return "This account doesn't have enough test XLM for the network fee.";
  if (/account not found/i.test(text)) return "This account doesn't exist on Testnet yet.";
  return text.length < 200 && !/[{}<>]|0x|HostError/.test(text) ? text : "Testnet could not do this right now. Try again.";
}
