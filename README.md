<!-- title -->
# Maven
<!-- /title -->

Ask any question and lock a prize behind it. People back the answer they believe in with a sealed ticket that only you can read, and when you pick, the contract itself opens every ticket in public and pays the right ones.

<!-- live -->
**Live on Stellar Testnet: [maven-on-stellar.vercel.app](https://maven-on-stellar.vercel.app)**
<!-- /live -->

<!-- links -->
Shortcuts: [Try it in a minute](https://maven-on-stellar.vercel.app/try) · [Try to cheat](https://maven-on-stellar.vercel.app/cheat) · [Every market](https://maven-on-stellar.vercel.app/markets) · [Rules and limits](https://maven-on-stellar.vercel.app/limits)
<!-- /links -->

It is an opportunity market: the person who asks can act on the answer, so they pay to hear it first. A public vote or prediction market shows the answer to everybody, rivals included. Here everyone sees who joined, and only the creator sees what they said.

## Try it in a minute

You need no wallet and no money. The app has three demo accounts and gets free test money by itself.

1. Open the live link, go to **Try it in a minute** and press **Open a practice question**. This opens a real private question on Testnet.
2. You are Backer. Press **Select** beside an answer, then **Seal 1 ticket for $5**.
3. Press **Switch to Passer-by**. You see that Backer joined, and 32 scrambled bytes instead of an answer.
4. Press **Switch to Creator**. Now you can read every ticket.
5. When backing closes, press **Select** beside an answer, then **Pick this answer**, and **Pick this answer** again in the box.
6. The contract opens every ticket, pays everyone and ends on zero. Each line links to its transaction.

It takes about two minutes, because the contract refuses a pick while backing is open.

Then open **Try to cheat** and press **Run this attack** three times: a creator who picks its own answer, fake accounts that push one answer, and a copied ticket. All three lose money.

## Run it yourself

You need [Node](https://nodejs.org) 22.18 or newer, and nothing else.

<!-- clone -->
```sh
git clone https://github.com/ELLA0VICTOR/jitney.git
cd jitney
npm install
npm run demo
```
<!-- /clone -->

`npm run demo` plays five real rounds on Testnet with new accounts: a full round, a refund and the three attacks. It checks every balance against the formulas, prints a table and saves every transaction to [evidence/demo.json](evidence/demo.json). It takes three to five minutes and exits with an error if one unit is missing.

If PowerShell says that running scripts is disabled, type `npm.cmd` instead of `npm`.

| Command | What it does |
|---|---|
| `npm run dev` | The web app on your computer |
| `npm test` | Unit tests of the sealing, the money and the error messages |
| `npm run lint`, `npm run typecheck`, `npm run build` | The other checks CI runs |
| `cargo test --locked` | 55 contract tests on the compiled contracts. Run `npm run build:contracts` first. Needs Rust and the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) |
| `npm run break-rules` | Breaks seven rules of the contract one at a time and shows that a test notices each |
| `npm run gate1` | The larger Testnet check: 80 tickets opened in one transaction |
| `npm run deploy` | Puts new contracts on Testnet and points the app at them, for when Testnet is reset |
| `npm run seed`, `npm run extend` | Open the sample questions, and pay to keep everything readable |

## On Testnet

| | |
|---|---|
| Factory, opens every question | [`CC2Q6LQ546XFJJH5RXGOIX54GHNFRXZKVFUY7AQEBE26LSA3SUJGAEQ3`](https://stellar.expert/explorer/testnet/contract/CC2Q6LQ546XFJJH5RXGOIX54GHNFRXZKVFUY7AQEBE26LSA3SUJGAEQ3) |
| Test dollar, the only money it takes | [`CDUJHT5UIPEMS45Z653FKBVR65OUYJZKSSPKQL5HHU67SFC3OAOSDLJP`](https://stellar.expert/explorer/testnet/contract/CDUJHT5UIPEMS45Z653FKBVR65OUYJZKSSPKQL5HHU67SFC3OAOSDLJP) |
| Market code, the same for every question | `be97c7c6e1476db40ea5ab431fc17de6209762c366e1e713cc07d7ff94f37e78` |
| Every deployment transaction | [deployments/testnet.json](deployments/testnet.json) |
| 80 tickets opened in one transaction, and 60 more transactions | [evidence/gate1.json](evidence/gate1.json) |
| Five rounds with every balance checked | [evidence/demo.json](evidence/demo.json) |

The code hash above is the SHA-256 of `target/wasm32v1-none/release/market.wasm`, so you can build it and compare.

## How the seal works

Each question has its own lock and key. The lock is public and stored in the contract. The key comes from the creator's signature, so they can make it again on any device, and it is never saved.

Your browser puts your answer in a box, closes it with the public lock, and writes your address and the question's address into the seal. Only the key opens it. If somebody copies your box, the address no longer fits and it opens to nonsense.

When the creator picks, they hand the key to the contract. The contract checks that it is the right key, opens every ticket itself and counts them in public. Nobody has to trust the creator's count, or ours. The maths is ElGamal on the BLS12-381 curve, which Stellar contracts can do natively.

## The money, and why some of it is destroyed

- A right ticket gets its price back and a share of the prize. Earlier tickets get a bigger share.
- A wrong ticket gets half back. The other half is destroyed, and so is the same amount of the prize.
- The creator pays the same bill whichever answer they pick. The rest of the prize goes back to them.
- If the creator never picks, every ticket goes back whole and the prize is destroyed.

Something has to be destroyed, because the creator chooses the winner. If the lost halves went to the creator, they would earn by picking an answer nobody backed. If they went to the winners, the creator could back their own pick from a second account and collect them. When the money goes to nobody, cheating only costs.

Winnings also have a limit, so backing every answer always loses at least a tenth. The exact formulas and two worked examples are in [docs/RULES.md](docs/RULES.md).

## What it can't promise

- A dishonest creator can still pick its own answer. It loses at least as much as honest backers lose together, not counting winnings they missed. It can't take their money, but it can waste half of it.
- Nobody can prove that two accounts belong to different people. After a pick, the app warns when most winning tickets came from accounts less than a day old.
- Every ticket becomes public after the pick.
- Someone rich can fill a question to keep others out. It costs them half of what they put in, unless they are right.
- A creator who finds no useful answer still pays the bill.
- Answers are public and can't be deleted from the chain. The app can hide them, with [a small list in this repository](apps/web/src/lib/hidden.json).
- Testnet and test dollars only.

[docs/LIMITS.md](docs/LIMITS.md) has the practical limits too, such as how long Testnet keeps data.

## What is a sample

- Twelve questions in the app are ours, with invented people and companies. Each says "Sample question, opened by us". They are real markets on Testnet and you can back most of them.
- The coffee cart example on the landing page is a worked example and says so. Its sums use the real formula.
- The test dollar is our own token. Anyone gets 1,000 once, and it is worth nothing.
- Nothing is mocked. There is no server and no database: the app reads the chain, and every hash it shows is a real transaction.

## How it compares with Bench

The idea came from the earlier opportunity markets by [Bench](https://bench.markets), and it deserves the credit for it. We don't claim to be ahead of a team that has worked on this for longer. What we set out to do differently is narrow: the contract itself opens the sealed tickets and counts them in public, nobody can earn from a wrong ticket, and a stranger can try to cheat with one press. What we lack is everything a real product needs: real money, users, a way to know who is a person, and years of testing by others.

## In this repository

| Folder | What is in it |
|---|---|
| `contracts/market` | One question from opening to the last payment |
| `contracts/desk` | The factory. Lists every market and refuses a used key |
| `contracts/demo_token` | The test dollar |
| `packages/core` | Sealing, keys, money formulas, chain reads and error messages |
| `packages/bindings` | Contract types, generated |
| `apps/web` | The web app |
| `scripts` | Everything that runs against Testnet |

No contract has an owner, an upgrade or a way for us to take money out.

[MIT licence](LICENSE). Photos are CC0, credited in [docs/PHOTOS.md](docs/PHOTOS.md). Changes are in [CHANGELOG.md](CHANGELOG.md).
