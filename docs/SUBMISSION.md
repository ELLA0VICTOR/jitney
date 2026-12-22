# DoraHacks submission

## Project name

Jitney

## Tagline

Share a fixed-price ride without anyone paying up front for the group.

## Short description

Each rider locks the most they would pay. On Stellar Testnet, Jitney finds the largest group that can split the quote, pays the driver, and lets riders claim their change. If the trip cannot go ahead, each rider can claim their full pledge.

## Full description

Booking one shuttle for a group means the organizer has to guess who will join and how much each person will pay. If the organizer books first and riders drop out, the remaining group may be left with the bill.

An organizer enters a fixed quote, a seat count, and a deadline. Each rider locks the most they would pay. Jitney shows the price and seats that would be available if the trip settled now. In the demo, four riders pledge 20, 20, 20, and 12 JNY for a trip that costs 60. The fifth rider pledges 12, so all five can ride at 12 each and the first three can claim 8 each.

A Soroban contract holds the pledges and applies each rider's limit when it settles. It pays exactly the quote to the driver when enough riders can afford a split. Riders claim the remainder or a full refund if no group qualifies. A second claim on the same pledge is rejected. Transaction receipts link to Stellar Expert Testnet.

The first group we would try this with is a Stellar meetup or hackathon team booking a fixed-price shuttle. We did not interview users. This is desk research. The contracts, pledges, payouts, and claims run on Stellar Testnet. JNY and Testnet XLM have no real value. The driver is a Testnet account, and the demo does not book a real ride. Settlement and refunds require transactions. The public RPC has limited receipt history.

## Technology

Stellar Testnet, Soroban and Rust for escrow, seat selection, and the JNY demo faucet. React, TypeScript, Vite, and the Stellar JavaScript SDK for the web app. Vitest and Cargo for tests, GitHub Actions for CI, and Vercel for hosting.

## Links

- [Live demo](https://jitney-opal.vercel.app/)
- [Public GitHub repository](https://github.com/ELLA0VICTOR/jitney)
- [Judge instructions](https://github.com/ELLA0VICTOR/jitney#try-it-in-3-minutes)

## Testnet contracts

| Contract | ID and explorer |
| --- | --- |
| Jitney escrow | [CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4](https://stellar.expert/explorer/testnet/contract/CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4) |
| JNY demo token | [CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS](https://stellar.expert/explorer/testnet/contract/CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS) |

## Five transactions

All five come from Jitney's public Testnet demo run.

1. [Create the fifth-rider trip](https://stellar.expert/explorer/testnet/tx/458c5aa9dad91fee61e2f86da3c3da08c9fd1df6e70152e0ba818ea6a42e4810)
2. [Lock 12 JNY as Rider 5](https://stellar.expert/explorer/testnet/tx/e2311bf529e2bebce87f5e7f49fde22c91831d37ec34991984039d4808ce3e76)
3. [Settle the trip and pay the driver 60 JNY](https://stellar.expert/explorer/testnet/tx/c81086aa7689c6bd92de7a6e0c86ad8ae7f166b699046f1d9ed96a7a35830f41)
4. [Claim 8 JNY in change as Rider 1](https://stellar.expert/explorer/testnet/tx/d4fb03daec1373bcf526b2693b026ed8808492e93ea2cb3725950668c48b4dad)
5. [Claim a full 20 JNY refund on the unfunded trip](https://stellar.expert/explorer/testnet/tx/17bbefe6177e70116234151244d9165b12318af69b0137df5cbbae6c268dcc10)

## Try it in 3 minutes

1. Open the [live demo](https://jitney-opal.vercel.app/) and press **Replay the fifth rider**. Jitney prepares four pledges and opens **The fifth rider** as **Rider 5**.
2. Press **Lock 12 JNY**. Check that all five seats fill at 12 JNY each and the first three riders show **8 JNY back if settled now**. Press **Take my money back**, then **Lock 12 JNY** again.
3. Wait for **Settlement opens in** and press **Settle the trip**. In the **Rider 5** wallet menu, choose **Rider 1** and press **Claim 8 JNY**. Press **Try claiming again** and check **Already claimed**. Open **Receipts** to verify the transfers.
4. To see a full refund, open **Trips** and press **Try a full refund**. Jitney opens **Your refund trip** with 8 JNY already locked for **Rider 1**. Wait for the countdown, then press **Settle the trip** and **Claim 8 JNY**. Open **Receipts** to verify the full refund.

No signup or wallet extension is needed. Everything in the demo is Testnet only and has no real value.
