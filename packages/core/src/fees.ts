/**
 * Network fees. Testnet sometimes asks for more than an ordinary transaction can pay, because its
 * fee field stops at about 429 XLM. A fee bump has a bigger field. So the inner transaction
 * carries only the smallest fee, its resource fee is written straight into the envelope, and the
 * wrapper around it pays for both.
 */
import { Transaction, TransactionBuilder, rpc, xdr } from "@stellar/stellar-sdk";
import type { FeeBumpTransaction } from "@stellar/stellar-sdk";

const ORDINARY_LIMIT = 4_294_967_295n;
const INCLUSION_FEE = 1_000n;
export const STROOPS = 10_000_000n;

export interface PreparedCall {
  /** What the sender signs. */
  call: Transaction;
  /** The most the network can take, in stroops. Whatever isn't used comes back. */
  mostFee: bigint;
  /** Wraps the signed call. The payer signs the wrapper. Only for calls above the ordinary limit. */
  wrap: ((payer: string, signed: Transaction) => FeeBumpTransaction) | undefined;
}

/** Adds the simulated resources and a fee with a 15% margin to a call. */
export function prepareCall(
  tx: Transaction, simulation: rpc.Api.SimulateTransactionSuccessResponse, passphrase: string,
): PreparedCall {
  const asked = BigInt(simulation.minResourceFee);
  const resourceFee = asked + (asked * 15n) / 100n + 100_000n;
  const mostFee = resourceFee + 2n * INCLUSION_FEE;
  const data = simulation.transactionData;
  if (mostFee <= ORDINARY_LIMIT) {
    data.setResourceFee(resourceFee);
    return { call: rpc.assembleTransaction(tx, simulation).build(), mostFee, wrap: undefined };
  }
  data.setResourceFee(0n);
  const envelope = rpc.assembleTransaction(tx, simulation).build().toEnvelope();
  if (envelope.type !== "envelopeTypeTx") throw new Error("The SDK built an unknown kind of transaction");
  const { tx: inner, signatures } = envelope.value;
  const ext = xdr.TransactionExt.sorobanData(data.setResourceFee(resourceFee).build());
  const call = new Transaction(xdr.TransactionEnvelope.envelopeTypeTx(
    new xdr.TransactionV1Envelope({ tx: new xdr.Transaction({ ...fields(inner), ext }), signatures }),
  ), passphrase);
  return {
    call,
    mostFee,
    wrap: (payer, signed) => TransactionBuilder.buildFeeBumpTransaction(payer, INCLUSION_FEE.toString(), signed, passphrase),
  };
}


const fields = ({ sourceAccount, fee, seqNum, cond, memo, operations }: xdr.Transaction) =>
  ({ sourceAccount, fee, seqNum, cond, memo, operations });
