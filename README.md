<!-- title -->
<p align="center"><img src="apps/web/public/favicon.svg" width="96" height="96" alt="Maven logo" /></p>

<h1 align="center">Maven</h1>

<p align="center"><a href="https://github.com/ELLA0VICTOR/maven/actions/workflows/ci.yml"><img src="https://github.com/ELLA0VICTOR/maven/actions/workflows/ci.yml/badge.svg?branch=main" alt="Checks on the main branch" /></a></p>
<!-- /title -->

<p align="center">
  <img src="https://img.shields.io/badge/Stellar-Testnet-F5C400?style=for-the-badge&logo=stellar&logoColor=F5C400&labelColor=0C0C0B" alt="Stellar Testnet" />
  <img src="https://img.shields.io/badge/soroban--sdk-30.1-F5C400?style=for-the-badge&logo=stellar&logoColor=F5C400&labelColor=0C0C0B" alt="soroban-sdk 30.1" />
  <img src="https://img.shields.io/badge/Rust-stable-CE422B?style=for-the-badge&logo=rust&logoColor=CE422B&labelColor=0C0C0B" alt="Rust stable" />
  <img src="https://img.shields.io/badge/BLS12--381-sealed_tickets-F5C400?style=for-the-badge&labelColor=0C0C0B" alt="BLS12-381 sealed tickets" />
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Node.js-22.18%2B-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E&labelColor=0C0C0B" alt="Node.js 22.18 or newer" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=3178C6&labelColor=0C0C0B" alt="TypeScript 5.9" />
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=61DAFB&labelColor=0C0C0B" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=646CFF&labelColor=0C0C0B" alt="Vite 8" />
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-F3EFE4?style=for-the-badge&labelColor=0C0C0B" alt="MIT license" /></a>
</p>

<p align="center"><strong>Ask any question and lock a prize behind it. People back an answer with a sealed ticket only you can read, and when you pick, the contract opens every ticket in public and pays the right ones.</strong></p>

<!-- live -->
<p align="center"><strong>Live: <a href="https://maven-on-stellar.vercel.app">maven-on-stellar.vercel.app</a></strong><br />
<a href="https://maven-on-stellar.vercel.app/try">Try it in a minute</a> · <a href="https://maven-on-stellar.vercel.app/cheat">Try to cheat</a> · <a href="https://maven-on-stellar.vercel.app/markets">Every market</a> · <a href="https://maven-on-stellar.vercel.app/limits">Rules and limits</a></p>
<!-- /live -->

<p align="center">Proof: <a href="https://stellar.expert/explorer/testnet/tx/110c64e652c02b3f7d4ff666721343ea067bd228fcb864046fd7b392d7ea42db">one transaction in which the contract opened 80 tickets</a></p>

<p align="center"><a href="https://youtu.be/udjwaVbIirg"><img src="docs/two-views.png" width="800" alt="The same ticket seen twice. Your rival sees that GCE7...4WXD sealed a ticket, and scrambled bytes. You see that GCE7...4WXD backed Inside the night market." /></a><br /><a href="https://youtu.be/udjwaVbIirg">Watch the demo (1 min 51 s)</a></p>

## Contents

[Check it in three minutes](#check-it-in-three-minutes) · [The four judging criteria](#the-four-judging-criteria) · [Who it is for](#who-it-is-for) · [Run it yourself](#run-it-yourself) · [How it works](#how-it-works) · [The money](#the-money) · [The seal](#the-seal) · [On Testnet](#on-testnet) · [Limits](#limits) · [Credits and comparison](#credits-and-comparison) · [Repository](#repository) · [Contributing](#contributing) · [License](#license)

## Check it in three minutes

You need no wallet, no sign-up and no money. The app makes demo accounts in your browser and gets them free test money.

<!-- steps -->
1. **Play a round.** Open [Try it in a minute](https://maven-on-stellar.vercel.app/try) and follow the yellow button. You back an answer, look at it as a passer-by who sees only scrambled bytes, then become the creator and pick. The contract opens every ticket, pays everyone and ends on zero.
2. **Try to cheat.** Open [Try to cheat](https://maven-on-stellar.vercel.app/cheat) and press **Run this attack** on any of the three: a creator who picks its own answer, fake accounts that push one answer, and a copied ticket. Each one loses money.
3. **Look at the proof.** Open [the transaction](https://stellar.expert/explorer/testnet/tx/110c64e652c02b3f7d4ff666721343ea067bd228fcb864046fd7b392d7ea42db) that opened 80 tickets at once.
<!-- /steps -->

Every line the app prints links to its transaction. A practice round and each attack take about two minutes, because the contract refuses a pick while backing is open.

## The four judging criteria

### Working product

| Claim | Check it |
|---|---|
| Whole rounds run on Testnet, and every balance is right to the last unit | `npm run demo` plays five and exits with an error if one is off. Last run: [evidence/demo.json](evidence/demo.json) |
| One transaction opens 80 tickets | [The transaction](https://stellar.expert/explorer/testnet/tx/110c64e652c02b3f7d4ff666721343ea067bd228fcb864046fd7b392d7ea42db), with the 60 around it in [evidence/gate1.json](evidence/gate1.json) |
| Nothing in the app is mocked. There is no server and no database | The app reads the chain directly: [packages/core/src/ledger.ts](packages/core/src/ledger.ts) |
| A finished question holds exactly zero | [The market of a finished sample](https://stellar.expert/explorer/testnet/contract/CBZRHLE456LV2MJX2OMW23H77UBEQLVPZDN5G7PAE5JPH5SQPVPYSLE4). `npm run demo` checks it for each of its rounds |

### Innovation

| Claim | Check it |
|---|---|
| The contract opens the sealed tickets and counts them itself. Nobody has to trust the creator's count, or ours | [contracts/market/src/seal.rs](contracts/market/src/seal.rs) and [opening.rs](contracts/market/src/opening.rs), using Stellar's built-in BLS12-381 functions |
| A copied ticket is worthless to the copier | Attack 3 on **Try to cheat**, and [tests/attacks.rs](contracts/market/tests/attacks.rs) |
| Nobody can earn from a wrong ticket, and the creator pays the same bill whichever answer they pick | [contracts/market/src/money.rs](contracts/market/src/money.rs), explained in [The money](#the-money) |
| Three ways to cheat, open to anyone to try, each lose money | **Try to cheat** in the app, or `npm run demo` |

### Market fit

| Claim | Check it |
|---|---|
| Somebody who must choose can hear the crowd without rivals hearing it too | [One use from start to finish](#one-use-from-start-to-finish) |
| Stellar already keeps choices private when it gives out money | [Tansu's report on the Public Goods Award](https://tansu.dev/blog/public-goods-award-q2), explained in [Who it is for](#who-it-is-for) |

We have no users yet, and we don't claim any.

### Code quality

| Claim | Check it |
|---|---|
| 55 contract tests run on the compiled contracts | `npm run build:contracts`, then `cargo test --locked` |
| Each of seven rules, broken on purpose, makes a test fail | `npm run break-rules` |
| The app and the contract calculate the same money, on more than 400 shared cases | `npm test`, with [vectors.json](packages/core/test/vectors.json) |
| Formatting, lint, types, tests and builds run on every push | [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| No contract has an owner, an upgrade or a way for us to take money out | All public functions: [market](contracts/market/src/lib.rs), [factory](contracts/desk/src/lib.rs), [test dollar](contracts/demo_token/src/lib.rs) |

## Who it is for

A person or team that must choose something, and doesn't want rivals to see what the crowd thinks: where to open next, what to stock, whom to fund. A public poll or prediction market shows the answer to everybody. Here everyone sees who joined, and only the creator sees what they said until the pick.

### One use from start to finish

This is a **sample question, opened by us**, with an invented cinema and invented backers. The market and the money movements are real on Testnet.

1. The Aisle Cinema has one screen and wants to know which film should open its winter season. It locks a prize of $40 and lists four answers. A ticket costs $4.
2. Six accounts buy nine sealed tickets. Another cinema could see that they joined, but not that two answers were ahead.
3. The cinema reads the tickets, thinks about it, and picks "The silent one, with a live pianist".
4. The contract opens all nine tickets in public. Three were right, and each gets its $4 back plus $4.40. Six were wrong, and each gets $2 back.
5. $14.80 of the prize goes back to the cinema, $24 is destroyed, and the contract holds zero.

<!-- sample -->
[Open this sample](https://maven-on-stellar.vercel.app/m/CBZRHLE456LV2MJX2OMW23H77UBEQLVPZDN5G7PAE5JPH5SQPVPYSLE4), see [its receipts](https://maven-on-stellar.vercel.app/m/CBZRHLE456LV2MJX2OMW23H77UBEQLVPZDN5G7PAE5JPH5SQPVPYSLE4/receipts), or back an answer in [one that is still open](https://maven-on-stellar.vercel.app/markets).
<!-- /sample -->

### Why on Stellar

Stellar already keeps choices private when it gives out money. In the second quarter of 2026 the Stellar Community Fund's Public Goods Award funded 17 projects with more than $400,000, and [Tansu, which ran the vote, reports](https://tansu.dev/blog/public-goods-award-q2) that ballots were encrypted on the voter's device, stored on chain as commitments and stayed secret. That round ran on Testnet. [Lumen Loop covered it too](https://lumenloop.com/news/public-goods-award-q2-17-projects-privacy-preserving-votes).

What is different here: a vote doesn't pay the person who spotted the right answer. This does, and it charges the people who were wrong. The other side of that is that our tickets become public after the pick, while those ballots stay secret.

## Run it yourself

You need [Node](https://nodejs.org) 22.18 or newer, Git, and nothing else.

<!-- clone -->
```sh
git clone https://github.com/ELLA0VICTOR/maven.git
cd maven
npm install
npm run demo
```
<!-- /clone -->

`npm run demo` plays five real rounds on Testnet with new accounts: a full round, a refund and the three attacks. It checks every balance against the formulas, prints a table and saves every transaction to [evidence/demo.json](evidence/demo.json). It takes three to five minutes. If PowerShell says that running scripts is disabled, type `npm.cmd` instead of `npm`.

`npm run dev` starts the web app at http://127.0.0.1:5173. It needs no settings file: it uses the contracts in [deployments/testnet.json](deployments/testnet.json).

| Command | What it does |
|---|---|
| `npm run dev` | The web app on your computer |
| `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` | The web checks CI runs |
| `npm run build:contracts` | Compiles the contracts. Needs stable Rust with the `wasm32v1-none` target and the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30.0.1 |
| `cargo test --locked` | 55 contract tests, after `npm run build:contracts` |
| `npm run break-rules` | Breaks seven rules of the contract one at a time and shows that a test notices each |
| `npm run gate1` | The larger Testnet check, with 80 tickets opened in one transaction |
| `npm run costs` | What Testnet asks today for uploading the contracts and playing a round |
| `npm run deploy` | Puts new contracts on Testnet and points the app at them, for when Testnet is reset |
| `npm run seed`, `npm run extend` | Open the sample questions, and pay to keep everything readable |

Scripts that spend test XLM keep their keys in `.secrets/`, which Git ignores.

## How it works

```mermaid
sequenceDiagram
    actor C as Creator
    actor B as Backers
    participant F as Factory
    participant M as Market contract
    C->>F: Question, answers, prize and public lock
    F->>M: Opens one contract for this question
    B->>M: Sealed tickets, all at one price
    Note over B,M: Everyone sees who joined. Only the creator can read what they back.
    C->>M: The pick, and the key
    M->>M: Checks the key, opens every ticket, counts in public
    M->>B: Right tickets: price back and winnings. Wrong tickets: half back
    M->>C: The unused part of the prize
    Note over M: The contract holds zero
```

```mermaid
flowchart LR
    Browser["Web app (React)"] --> Core["packages/core: seal, money, chain reads"]
    Scripts["Scripts (Node)"] --> Core
    Core --> RPC["Stellar RPC"]
    Wallet["Demo account or your wallet"] --> Browser
    RPC --> Desk["Factory contract"]
    Desk --> Market["One market contract for each question"]
    Market --> Token["Test dollar contract"]
```

**What it uses from Stellar**

| Part of Stellar | What for |
|---|---|
| BLS12-381 functions in contracts | Checking the key and opening tickets: [seal.rs](contracts/market/src/seal.rs) |
| Contracts that create contracts | One market for each question, so no two questions share money: [desk/src/lib.rs](contracts/desk/src/lib.rs) |
| Contract events | The receipts page and its transactions: [events.rs](contracts/market/src/events.rs) |
| Signed messages | The creator's key comes from a signature, so it is never saved: [round-key.ts](packages/core/src/round-key.ts) |
| Fee-bump transactions | Calls that cost more than an ordinary transaction can pay: [fees.ts](packages/core/src/fees.ts) |
| Storage that anyone can pay to keep | Keeping questions readable: [extend.mjs](scripts/extend.mjs) |

If a creator never picks, anyone can cancel after the date. Every ticket goes back whole, and the creator loses the prize. In a **grant round** the creator also locks a grant, and picking a person or project pays it in the same step.

## The money

- A right ticket gets its price back and winnings from the prize. Earlier tickets get a bigger share.
- A wrong ticket gets half back. The other half is destroyed, and so is the same amount of the prize.
- The creator pays the same bill whichever answer they pick. The unused part of the prize goes back to them.
- If the creator never picks, every ticket goes back whole and the prize is destroyed.

**Winners don't share the whole prize.** Winnings have a limit, so backing every answer always loses at least a tenth. A right $5 ticket in a question with four opening answers earns at most $5.50, however big the prize is. The app shows that figure beside every prize, and [a test](packages/core/test/money.test.ts) checks that no right ticket is ever paid more.

Something has to be destroyed, because the creator chooses the winner. If the lost halves went to the creator, they would earn by picking an answer nobody backed. If they went to the winners, the creator could back their own pick from a second account and collect them. When the money goes to nobody, cheating only costs.

The exact formulas and two worked examples are in [docs/RULES.md](docs/RULES.md).

## The seal

Each question has its own lock and key. The lock is public and stored in the contract. The key comes from the creator's signature, so they can make it again on any device, and it is never saved.

Your browser puts your answer in a box, closes it with the public lock, and writes your address and the question's address into the seal. Only the key opens it. If somebody copies your box, the address no longer fits and it opens to nonsense.

When the creator picks, they hand the key to the contract. The contract checks that it is the right key, opens every ticket itself and counts them in public. The maths is ElGamal on the BLS12-381 curve.

## On Testnet

| | |
|---|---|
| Factory, opens every question | [`CC2Q6LQ546XFJJH5RXGOIX54GHNFRXZKVFUY7AQEBE26LSA3SUJGAEQ3`](https://stellar.expert/explorer/testnet/contract/CC2Q6LQ546XFJJH5RXGOIX54GHNFRXZKVFUY7AQEBE26LSA3SUJGAEQ3) |
| Test dollar, the only money it takes | [`CDUJHT5UIPEMS45Z653FKBVR65OUYJZKSSPKQL5HHU67SFC3OAOSDLJP`](https://stellar.expert/explorer/testnet/contract/CDUJHT5UIPEMS45Z653FKBVR65OUYJZKSSPKQL5HHU67SFC3OAOSDLJP) |
| Market code, the same for every question | `be97c7c6e1476db40ea5ab431fc17de6209762c366e1e713cc07d7ff94f37e78` |
| Every deployment transaction | [deployments/testnet.json](deployments/testnet.json) |

The code hash is the SHA-256 of `target/wasm32v1-none/release/market.wasm`, so you can build it and compare.

**What is a sample.** Twelve questions in the app are ours, with invented people and companies. Each says "Sample question, opened by us". They are real markets on Testnet, and you can back the open ones. The coffee cart on the landing page is a worked example and says so. The test dollar is our own token: anyone gets 1,000 once, and it is worth nothing.

## Limits

- A dishonest creator can still pick its own answer. It loses at least as much as honest backers lose together, not counting winnings they missed. It can't take their money, but it can waste half of it.
- Nobody can prove that two accounts belong to different people. After a pick, the app warns when most winning tickets came from accounts less than a day old.
- Every ticket becomes public after the pick.
- Someone rich can fill a question to keep others out. It costs them half of what they put in, unless they are right.
- A creator who finds no useful answer still pays the bill.
- Answers are public and can't be deleted from the chain. The app can hide them, with [a small list in this repository](apps/web/src/lib/hidden.json).
- Testnet and test dollars only. The contracts have not been audited.

[docs/LIMITS.md](docs/LIMITS.md) has the practical limits too, such as how long Testnet keeps data.

## Credits and comparison

Dave White and Matt Liston at Paradigm [proposed opportunity markets](https://www.paradigm.xyz/writing/opportunity-markets) in August 2025: private prediction markets whose prices only the sponsor can see. Bench built an early one, and it deserves the credit for that. This table says only what each project's own pages, and the article that introduced Bench, show.

| | Bench, as [introduced in April 2026](https://arcium.substack.com/p/introducing-bench-opportunity-markets) | [ScoutX](https://ethglobal.com/showcase/scoutx-1vdce), HackMoney 2026 | This project |
|---|---|---|---|
| Runs on | Solana Devnet, with Arcium | State channels from Yellow Network, settled on chain | Stellar Testnet |
| Kept private by | Arcium's encrypted computing | Prices visible only to the person who opened the market | Tickets sealed in the browser with the question's public lock |
| Who sees the signal | Only the creator | Only the initiator | Only the creator, until the pick. Then everybody |
| Who decides | The creator | The page doesn't say | The creator |
| A wrong stake | Refunded in full | The page doesn't say | Half back, half destroyed |

[Bench's own docs](https://bench.markets/docs.md) say that it started in January 2026 as a protocol for opportunity markets. Today it trades tokens tied to people, so the first column describes its earlier version.

We don't claim to be ahead of either. What we set out to do is narrow: the contract itself opens the tickets and counts them in public, nobody can earn from a wrong ticket, and a stranger can try to cheat with one press. What we lack is what a real product needs: real money, users, a way to know who is a person, an audit, and testing by others.

## Repository

```text
.
├── contracts/
│   ├── market/          One question, from opening to the last payment, and its 55 tests
│   ├── desk/            The factory. Opens every market and refuses a used key
│   ├── demo_token/      The test dollar
│   └── shared/          What the contracts have in common
├── packages/
│   ├── core/            Sealing, keys, money formulas, chain reads, sending and error messages
│   └── bindings/        Contract types, generated from the compiled contracts
├── apps/web/            The web app: landing page, markets, practice round, attacks and receipts
├── scripts/             Everything that runs against Testnet: demo, deploy, checks and samples
├── deployments/         Contract addresses and sample questions
├── evidence/            Transactions of the checks this page mentions
├── docs/                Rules, limits, photo credits and the submission text
└── .github/workflows/   The checks that run on every push
```

| Document | What is in it |
|---|---|
| [docs/RULES.md](docs/RULES.md) | Every rule the contracts follow, with the formulas |
| [docs/LIMITS.md](docs/LIMITS.md) | Everything it can't promise, and what depends on Testnet |
| [docs/SUBMISSION.md](docs/SUBMISSION.md) | The hackathon submission |
| [CHANGELOG.md](CHANGELOG.md) | What changed, what was checked, sizes and costs |
| [AGENTS.md](AGENTS.md) | The commands in short, for coding agents |

## Contributing

1. Read [docs/RULES.md](docs/RULES.md) first. A change to the money has to change the Rust, the TypeScript and the shared test values together.
2. Add a test that fails without your change.
3. Run the web checks and, for contracts, `cargo fmt --check`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --locked` and `npm run break-rules`.
4. Keep keys out of the repository.

## License

[MIT](LICENSE). The photos are CC0 and credited in [docs/PHOTOS.md](docs/PHOTOS.md).
