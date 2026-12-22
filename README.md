<p align="center">
  <a href="https://jitney-opal.vercel.app/"><img src="apps/web/public/favicon.svg" width="88" height="88" alt="Jitney shuttle logo" /></a>
</p>

<h1 align="center">Jitney</h1>

<p align="center">
  <a href="https://stellar.org/"><img src="https://img.shields.io/badge/Stellar-Testnet-F5C400?style=for-the-badge&logo=stellar&logoColor=F5C400&labelColor=20232A" alt="Stellar Testnet" /></a>
  <a href="https://developers.stellar.org/docs/build/smart-contracts"><img src="https://img.shields.io/badge/Soroban-SDK_30-F5C400?style=for-the-badge&logo=stellar&logoColor=F5C400&labelColor=20232A" alt="Soroban SDK 30" /></a>
  <a href="https://www.rust-lang.org/"><img src="https://img.shields.io/badge/Rust-Contracts-DE5B32?style=for-the-badge&logo=rust&logoColor=DE5B32&labelColor=20232A" alt="Rust contracts" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22.12%2B-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=5FA04E&labelColor=20232A" alt="Node.js 22.12 or later" /></a>
</p>
<p align="center">
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=61DAFB&labelColor=20232A" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=3178C6&labelColor=20232A" alt="TypeScript 5.9" /></a>
  <a href="https://vite.dev/"><img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=646CFF&labelColor=20232A" alt="Vite 8" /></a>
  <a href="https://jitney-opal.vercel.app/"><img src="https://img.shields.io/badge/Vercel-Live-000000?style=for-the-badge&logo=vercel&logoColor=white&labelColor=20232A" alt="Vercel live deployment" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-18764B?style=for-the-badge&labelColor=20232A" alt="MIT license" /></a>
</p>

<p align="center"><strong>Share the fare.</strong></p>
<p align="center">
  Share a shuttle quote without asking one rider to cover the whole bill.<br />
  Pledge your maximum, see the price per seat, and claim your change on Stellar Testnet.
</p>

<p align="center">
  <a href="https://jitney-opal.vercel.app/"><strong>Open the live demo</strong></a> ·
  <a href="#try-it-in-3-minutes">Judge walkthrough</a> ·
  <a href="#how-jitney-works">How it works</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#run-it-locally">Run it locally</a> ·
  <a href="#testnet-evidence">Testnet receipts</a>
</p>

<p align="center">
  <a href="https://github.com/ELLA0VICTOR/jitney/actions/workflows/ci.yml"><img src="https://github.com/ELLA0VICTOR/jitney/actions/workflows/ci.yml/badge.svg?branch=main" alt="GitHub Actions CI" /></a>
</p>

## Try it in 3 minutes

**No signup, wallet extension, or setup.** Everything runs on Stellar Testnet. Demo JNY and Testnet XLM have **no real value**. JNY's public faucet gives each address 100 JNY once. Friendbot provides Testnet XLM for fees.

Allow about three minutes for the fifth-rider replay and another minute for the full refund.

1. On the [landing page](https://jitney-opal.vercel.app/), press **Replay the fifth rider**. You can also open [Trips](https://jitney-opal.vercel.app/app) and press **Try it** in **Try the fifth rider**. Jitney funds the demo wallets and adds four pledges while you watch the progress.
2. Jitney opens **The fifth rider** as **Rider 5**. Press **Lock 12 JNY**. The price falls from 20 to 12 JNY and all five seats fill. Under **Riders**, the first three show **8 JNY back if settled now**.
3. Press **Take my money back**, then **Lock 12 JNY** again. Watch **Settlement opens in**. When the countdown finishes, press **Settle the trip**.
4. Open the **Rider 5** wallet menu in the top right and select **Rider 1**. Press **Claim 8 JNY**, then **Try claiming again**. The first claim returns 8 JNY. The second shows **Already claimed** and the balance stays the same.
5. Open **Receipts** and select any transaction link to see it on Stellar Expert Testnet.
6. Go back to **Trips** and press **Try a full refund**. Jitney opens **Your refund trip** as **Rider 1** and locks 8 JNY for you. When **Settlement opens in** reaches zero, press **Settle the trip**, then **Claim 8 JNY**. All 8 JNY come back. Open **Receipts** to verify the transfer.

You can reload the trip or open its link in another tab in the same browser. Your demo wallets and confirmed pledges are still there.

[Open sample trip](https://jitney-opal.vercel.app/t/26) · [Settled sample](https://jitney-opal.vercel.app/t/27) · [Shared unfunded example](https://jitney-opal.vercel.app/t/29)

[Browser screenshots](docs/screens)

## How Jitney works

Jitney is a Stellar Testnet prototype for groups that already have a fixed quote from a driver. A meetup group might have five people headed the same way and a shuttle that costs 60 JNY. The organizer can share a trip link before collecting money. Each rider chooses a maximum, and the contract holds those pledges until the group knows how much each seat costs.

| Step | What happens |
| --- | --- |
| Create | The organizer enters the quote, seat count, driver address, and deadline. Riders open the same trip link. |
| Pledge | A rider locks the most they would pay. The page shows the seats and price the current pledges can support. Riders can withdraw before joining locks. |
| Settle | After the deadline, anyone can settle. The contract picks the largest group that can cover the quote within each rider's limit and pays the driver's Testnet address. |
| Claim | Seated riders can claim the difference between their pledge and their share. Riders left on the waitlist get their full pledge back. If the trip fails to fund, every rider gets a full refund. |
| Verify | **Receipts** shows the Testnet transactions for creation, pledges, withdrawals, settlement, and claims. |

### The fifth rider

| Pledges on a 60 JNY trip | Seats filled | Price each |
| --- | ---: | ---: |
| 20, 20, 20 | 3 | 20 JNY |
| 20, 20, 20, 12 | 3 | 20 JNY |
| 20, 20, 20, 12, 12 | 5 | 12 JNY |

The first three riders each lock 20 JNY. The fifth pledge makes the 12 JNY split possible, so those first three riders can each claim 8 JNY after settlement. The driver receives exactly 60 JNY.

<p align="center">
  <img src="docs/screens/judge-fifth-rider.png" width="880" alt="Jitney on Stellar Testnet with all five seats filled at 12 JNY and 8 JNY projected back for the first three riders" />
</p>

### How the contract chooses seats

The contract starts with the largest group the trip can seat. It divides the quote by that group size and rounds the required pledge up to the smallest token unit. If too few riders can cover that share, it tries the next smaller group. If more riders qualify than there are seats, earlier qualifying pledges take those seats.

At settlement, the actual charges sum to the quote down to the base unit. Riders claim the difference individually. The refund always goes to the recorded rider, and a second claim on the same pledge is rejected.

## Architecture

```mermaid
flowchart LR
    UI["React web app on Vercel"] --> Wallet["Browser demo wallet or Varial"]
    UI -->|Read trips and receipts| RPC["Stellar Testnet RPC"]
    Wallet -->|Sign transactions| UI
    UI -->|Submit signed transactions| RPC
    RPC --> Escrow["Jitney Soroban escrow"]
    RPC --> Token["JNY token and faucet"]
    Escrow -->|Lock, pay, and refund JNY| Token
```

| Layer | Responsibilities |
| --- | --- |
| React, TypeScript and Vite | Trip screens, wallet selection, price previews, and receipt links. Demo keys and created trip IDs stay in the browser. |
| Stellar JS SDK and contract bindings | Read contract state, prepare transactions with Stellar RPC, and submit them after signing. The wallet signs for the selected rider or organizer. |
| Rust and Soroban | Hold pledged funds, enforce deadlines, choose seats, pay the driver, and record each claim. The separate JNY contract supplies the public faucet. |
| GitHub Actions and Vercel | Build and test the repo on GitHub. Vercel deploys the web app from pushes to `main`. |

Vercel serves the web app. The contract on Stellar Testnet is the source of truth for pledges and settlements. The TypeScript preview mirrors the Rust selection rule so the UI can show the effect of a proposed pledge before the rider signs.

## Who it could help

- We did not interview users. This is desk research.
- Two public posts describe groups covering booking costs after people dropped out.
- Kickstarter uses a funding target, and WeTravel helps collect trip payments. Jitney calculates what each rider in the affordable group pays.
- Our first user hypothesis is a Stellar meetup organizer booking a shuttle for a group that already uses Stellar wallets. Familiar local payments are the biggest adoption risk.
- Conference groups have used on-chain dollars for stipends and bounties. [Read the dated sources](docs/MARKET.md)

## Run it locally

Install [Git](https://git-scm.com/downloads), a [Node.js LTS release](https://nodejs.org/en/download) (22.12 or newer), and [stable Rust](https://www.rust-lang.org/tools/install) for the contract tests. On Windows, use the native Rust installer and follow its linker setup. With the MSVC toolchain, select **Desktop development with C++** in Visual Studio Build Tools. Open a new terminal after installing.

```sh
git clone https://github.com/ELLA0VICTOR/jitney.git
cd jitney
npm install
npm run demo
cargo test
```

In Windows PowerShell, use `npm.cmd install` and `npm.cmd run demo` if the execution policy blocks `npm.ps1`. The demo uses the committed Testnet deployment and waits for real ledger deadlines, so it takes several minutes. It needs an internet connection and creates its own temporary Testnet accounts. Cargo compiles the contract dependencies on its first run. Stellar CLI is only needed if you want to build or deploy the contracts to Testnet.

Expected demo results

```text
Trip A: 5 seated, 60 JNY paid, 24 JNY refunded
Trip B: 0 seated, 0 JNY paid, 52 JNY refunded
Trip C: 3 seated, 30 JNY paid, 12 JNY refunded
```

The script checks settled balances and prints the path to its evidence file under `evidence/`. Open the app locally or inspect the public settled sample from the same checkout.

```sh
npm run dev -w apps/web
npm run verify -- 27
```

The dev command prints the local URL. The verify command prints trip state, pledge amounts, and recent Testnet events as JSON.

### Configuration

The web app uses the public deployment data committed in the repo. For a custom Testnet deployment, put these optional public values in a root `.env` file. [Deployment data](deployments/testnet.json) · [Environment template](.env.example)

| Variable | Purpose |
| --- | --- |
| `PUBLIC_RPC_URL` | Stellar Testnet RPC endpoint used by the web app. |
| `PUBLIC_NETWORK_PASSPHRASE` | Expected network passphrase. The app checks that the value and RPC are both Stellar Testnet. |
| `PUBLIC_JITNEY_CONTRACT_ID` | Jitney escrow contract ID. |
| `PUBLIC_TOKEN_CONTRACT_ID` | JNY faucet and token contract ID. |

### Checks and deployment

```sh
npm test
npm run typecheck
npm run build
cargo test --locked
```

GitHub Actions also checks Rust formatting and Clippy, compiles the contracts to WebAssembly with Stellar CLI, installs the locked JavaScript dependencies, and builds the web app. Vercel builds the React app from `main`. Browser receipts and the command-line demo read the same committed Testnet deployment by default. [CI workflow](.github/workflows/ci.yml) · [Vercel configuration](apps/web/vercel.json) · [Build and deployment commands](AGENTS.md)

## Testnet evidence

| Contract | Stellar Testnet ID |
| --- | --- |
| Jitney escrow | [CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4](https://stellar.expert/explorer/testnet/contract/CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4) |
| JNY demo token | [CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS](https://stellar.expert/explorer/testnet/contract/CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS) |

These receipts come from the recorded demo run. [Full evidence](evidence/testnet-run-2026-12-21T20-04-33-705Z.json)

<details>
<summary>Transaction hashes from deployment and all three trips</summary>

| Action | Ledger | Transaction |
| --- | ---: | --- |
| Deployer: friendbot | 6371557 | [`c7354786aad0352eee31d97ae533e97c610fe526d6fc6698244d6981b536e69c`](https://stellar.expert/explorer/testnet/tx/c7354786aad0352eee31d97ae533e97c610fe526d6fc6698244d6981b536e69c) |
| demo_token: upload wasm | 6371558 | [`97265cb94c1371ec3514c03fb35061dcc4ce3a63f64adffc76fca5e029516259`](https://stellar.expert/explorer/testnet/tx/97265cb94c1371ec3514c03fb35061dcc4ce3a63f64adffc76fca5e029516259) |
| demo_token: deploy | 6371559 | [`127271d5e859cdefc95e788358dbfa26c842e41c7b99bc0bb28c923f5800baf3`](https://stellar.expert/explorer/testnet/tx/127271d5e859cdefc95e788358dbfa26c842e41c7b99bc0bb28c923f5800baf3) |
| jitney: upload wasm | 6371560 | [`3941c238e8d0954c92cbcb4aeef51f0eb7394361b83c53712122973bf0614e12`](https://stellar.expert/explorer/testnet/tx/3941c238e8d0954c92cbcb4aeef51f0eb7394361b83c53712122973bf0614e12) |
| jitney: deploy | 6371561 | [`0fd8db18579e2a9c8aae26f8efca219c7ce3f9953e5a53542d7ebe3e49df4681`](https://stellar.expert/explorer/testnet/tx/0fd8db18579e2a9c8aae26f8efca219c7ce3f9953e5a53542d7ebe3e49df4681) |
| Organizer: friendbot | 6371957 | [`ac6f163f29a32254b8f2cb0efa9ff2a851d76ca2e13d1b2130bf8f4a87862fce`](https://stellar.expert/explorer/testnet/tx/ac6f163f29a32254b8f2cb0efa9ff2a851d76ca2e13d1b2130bf8f4a87862fce) |
| Operator: friendbot | 6371958 | [`02c4d44f69194efdbec51037b39c8d4b4038f3fa67182224820f4b5940705b0d`](https://stellar.expert/explorer/testnet/tx/02c4d44f69194efdbec51037b39c8d4b4038f3fa67182224820f4b5940705b0d) |
| Rider 1: friendbot | 6371959 | [`07b03a3c2af1fd611666bf71d5e7c6a03deddaf6281b2f81df7eaf3e9b7bdef6`](https://stellar.expert/explorer/testnet/tx/07b03a3c2af1fd611666bf71d5e7c6a03deddaf6281b2f81df7eaf3e9b7bdef6) |
| Rider 2: friendbot | 6371960 | [`5e6c44e0451e78a67713643d90936f815c7c774e2e900040bc7f5f06a3221b22`](https://stellar.expert/explorer/testnet/tx/5e6c44e0451e78a67713643d90936f815c7c774e2e900040bc7f5f06a3221b22) |
| Rider 3: friendbot | 6371961 | [`2c16a841e04e6f3111ec662e83a40916bfaf1ed628407573921ec87f86e9c65a`](https://stellar.expert/explorer/testnet/tx/2c16a841e04e6f3111ec662e83a40916bfaf1ed628407573921ec87f86e9c65a) |
| Rider 4: friendbot | 6371962 | [`ecb0d7e76fd027f0b49f935fab664224ae688dd918b4e93b59ccead246bda871`](https://stellar.expert/explorer/testnet/tx/ecb0d7e76fd027f0b49f935fab664224ae688dd918b4e93b59ccead246bda871) |
| Rider 5: friendbot | 6371963 | [`027bbf96dfe9d6c185e023541b48e2aae928faf6a2efaa28549da0407c7e6afc`](https://stellar.expert/explorer/testnet/tx/027bbf96dfe9d6c185e023541b48e2aae928faf6a2efaa28549da0407c7e6afc) |
| Rider 6: friendbot | 6371964 | [`6b4ed108fb120c1b9bb5e628d1ea070e98ba213dc106616af3131fc8c239c45e`](https://stellar.expert/explorer/testnet/tx/6b4ed108fb120c1b9bb5e628d1ea070e98ba213dc106616af3131fc8c239c45e) |
| Rider 1: JNY faucet | 6371966 | [`5f6c187ac1f073ab10488331f3df26e5fbc1a463e8896f6c1654701c0f09749d`](https://stellar.expert/explorer/testnet/tx/5f6c187ac1f073ab10488331f3df26e5fbc1a463e8896f6c1654701c0f09749d) |
| Rider 5: JNY faucet | 6371966 | [`c229653586d764c15e09f74e076e1b9172b8f293e2e8eda63fb275ae79317224`](https://stellar.expert/explorer/testnet/tx/c229653586d764c15e09f74e076e1b9172b8f293e2e8eda63fb275ae79317224) |
| Rider 2: JNY faucet | 6371966 | [`0eeaa6851771be57c28bac4176d25576686379a268e5ea9ba7ccb09329f0bf1e`](https://stellar.expert/explorer/testnet/tx/0eeaa6851771be57c28bac4176d25576686379a268e5ea9ba7ccb09329f0bf1e) |
| Rider 3: JNY faucet | 6371966 | [`ec38324faab79e9edc333196c97dbc23b9690bdcc25639bc90eeb6e5f074fabc`](https://stellar.expert/explorer/testnet/tx/ec38324faab79e9edc333196c97dbc23b9690bdcc25639bc90eeb6e5f074fabc) |
| Rider 6: JNY faucet | 6371966 | [`f80eba537d7f9d67c06d3d2955386ac69e1d63e81db18fe6b5d769429d4b2fe4`](https://stellar.expert/explorer/testnet/tx/f80eba537d7f9d67c06d3d2955386ac69e1d63e81db18fe6b5d769429d4b2fe4) |
| Rider 4: JNY faucet | 6371966 | [`24d8a9c008edbbaec20e1f4ef164ee323435e5bccc999fad7de7f00a175e43dd`](https://stellar.expert/explorer/testnet/tx/24d8a9c008edbbaec20e1f4ef164ee323435e5bccc999fad7de7f00a175e43dd) |
| Trip A: create_trip | 6371968 | [`458c5aa9dad91fee61e2f86da3c3da08c9fd1df6e70152e0ba818ea6a42e4810`](https://stellar.expert/explorer/testnet/tx/458c5aa9dad91fee61e2f86da3c3da08c9fd1df6e70152e0ba818ea6a42e4810) |
| Trip A: Rider 1 join | 6371969 | [`41510ec5e35a72bbdbf4b0bdf8b146f32369ccb0415a5f5b6b8046c032b87fc8`](https://stellar.expert/explorer/testnet/tx/41510ec5e35a72bbdbf4b0bdf8b146f32369ccb0415a5f5b6b8046c032b87fc8) |
| Trip A: Rider 2 join | 6371970 | [`597c35990c3e78da53bc965c22dfb4596ea2fd7a313d32be9743250fc4c6e915`](https://stellar.expert/explorer/testnet/tx/597c35990c3e78da53bc965c22dfb4596ea2fd7a313d32be9743250fc4c6e915) |
| Trip A: Rider 3 join | 6371971 | [`a108edd4d634de7195a66c667ef45a106763507ac790d2f8f11ba96262f9e405`](https://stellar.expert/explorer/testnet/tx/a108edd4d634de7195a66c667ef45a106763507ac790d2f8f11ba96262f9e405) |
| Trip A: Rider 4 join | 6371972 | [`9715e7cc15c0ead672c6ab7749a61cb7cf5e7c5b6611e98b0815810e978cde34`](https://stellar.expert/explorer/testnet/tx/9715e7cc15c0ead672c6ab7749a61cb7cf5e7c5b6611e98b0815810e978cde34) |
| Trip A: Rider 5 join | 6371973 | [`e2311bf529e2bebce87f5e7f49fde22c91831d37ec34991984039d4808ce3e76`](https://stellar.expert/explorer/testnet/tx/e2311bf529e2bebce87f5e7f49fde22c91831d37ec34991984039d4808ce3e76) |
| Trip A: close | 6371981 | [`c81086aa7689c6bd92de7a6e0c86ad8ae7f166b699046f1d9ed96a7a35830f41`](https://stellar.expert/explorer/testnet/tx/c81086aa7689c6bd92de7a6e0c86ad8ae7f166b699046f1d9ed96a7a35830f41) |
| Trip A: Rider 1 claim | 6371982 | [`d4fb03daec1373bcf526b2693b026ed8808492e93ea2cb3725950668c48b4dad`](https://stellar.expert/explorer/testnet/tx/d4fb03daec1373bcf526b2693b026ed8808492e93ea2cb3725950668c48b4dad) |
| Trip A: Rider 2 claim | 6371983 | [`d2c5d5a4e968092557ba730ba82fd577c6179312ade85242022362b9b081cacd`](https://stellar.expert/explorer/testnet/tx/d2c5d5a4e968092557ba730ba82fd577c6179312ade85242022362b9b081cacd) |
| Trip A: Rider 3 claim | 6371984 | [`4efc8fa086cdc064b9fbd5a2bc4c44c6a6803337f1887fc25e5ee4c8b7bcbaef`](https://stellar.expert/explorer/testnet/tx/4efc8fa086cdc064b9fbd5a2bc4c44c6a6803337f1887fc25e5ee4c8b7bcbaef) |
| Trip B: create_trip | 6371986 | [`c24ab91d466b8c0cd8de5d128105722cc9712bf5dea564eec72e00340ca6f114`](https://stellar.expert/explorer/testnet/tx/c24ab91d466b8c0cd8de5d128105722cc9712bf5dea564eec72e00340ca6f114) |
| Trip B: Rider 1 join | 6371987 | [`03ac2187cd1f261433a401ed011b85f3b75cd571ba5b749263b0d9deb8076769`](https://stellar.expert/explorer/testnet/tx/03ac2187cd1f261433a401ed011b85f3b75cd571ba5b749263b0d9deb8076769) |
| Trip B: Rider 2 join | 6371988 | [`1f0311d3d426f809f9c4070469cdf68b3e869a84d9e6bb1c811d016a691e6939`](https://stellar.expert/explorer/testnet/tx/1f0311d3d426f809f9c4070469cdf68b3e869a84d9e6bb1c811d016a691e6939) |
| Trip B: Rider 3 join | 6371989 | [`1b6bfeb930f243b6a7f63d8e365b47300703ecca840e9bbff8f82a59d570b1d2`](https://stellar.expert/explorer/testnet/tx/1b6bfeb930f243b6a7f63d8e365b47300703ecca840e9bbff8f82a59d570b1d2) |
| Trip B: close | 6371998 | [`734ea285fca3bc37af218ee861423a7200b952f38322a8972539e6f06625ec2f`](https://stellar.expert/explorer/testnet/tx/734ea285fca3bc37af218ee861423a7200b952f38322a8972539e6f06625ec2f) |
| Trip B: Rider 1 claim | 6371999 | [`17bbefe6177e70116234151244d9165b12318af69b0137df5cbbae6c268dcc10`](https://stellar.expert/explorer/testnet/tx/17bbefe6177e70116234151244d9165b12318af69b0137df5cbbae6c268dcc10) |
| Trip B: Rider 2 claim | 6372000 | [`920e9db26ee740f10af3d0999f1d6bd214266bb2ccf26e9074fdc10b14dbd465`](https://stellar.expert/explorer/testnet/tx/920e9db26ee740f10af3d0999f1d6bd214266bb2ccf26e9074fdc10b14dbd465) |
| Trip B: Rider 3 claim | 6372001 | [`b8cfe15fc1f5ab394f75cb6bb94c9ecc7db9e9c53124fb1915921a9c2d3f088b`](https://stellar.expert/explorer/testnet/tx/b8cfe15fc1f5ab394f75cb6bb94c9ecc7db9e9c53124fb1915921a9c2d3f088b) |
| Trip C: create_trip | 6372003 | [`1f43e749a37eae4abbd3f289734e023447cea772279bdf8aca3df16511cff0c5`](https://stellar.expert/explorer/testnet/tx/1f43e749a37eae4abbd3f289734e023447cea772279bdf8aca3df16511cff0c5) |
| Trip C: Rider 1 join | 6372004 | [`a14fe30733a69469ac3d13b06571a9141b4807603afce1b5ae145ca58d1c752e`](https://stellar.expert/explorer/testnet/tx/a14fe30733a69469ac3d13b06571a9141b4807603afce1b5ae145ca58d1c752e) |
| Trip C: Rider 2 join | 6372005 | [`cd1d6ebbfab8e8044835c6d66d1edfbd24eab1962d59bb8ee2355db92e2f65e5`](https://stellar.expert/explorer/testnet/tx/cd1d6ebbfab8e8044835c6d66d1edfbd24eab1962d59bb8ee2355db92e2f65e5) |
| Trip C: Rider 3 join | 6372006 | [`82801c0550df689d2ec42b7dcc99d4b2ef9448f9d2db794e42c68483f1f4a746`](https://stellar.expert/explorer/testnet/tx/82801c0550df689d2ec42b7dcc99d4b2ef9448f9d2db794e42c68483f1f4a746) |
| Trip C: Rider 4 join | 6372007 | [`43d9dbb657c51b0409c1a27132d697fa307720e010d92af279766dfbd148a836`](https://stellar.expert/explorer/testnet/tx/43d9dbb657c51b0409c1a27132d697fa307720e010d92af279766dfbd148a836) |
| Trip C: Rider 5 join | 6372008 | [`1bf6c52cb1a1b63b046f3be0089ca3ea61c4286f292a431116e6f55c1f16ba70`](https://stellar.expert/explorer/testnet/tx/1bf6c52cb1a1b63b046f3be0089ca3ea61c4286f292a431116e6f55c1f16ba70) |
| Trip C: Rider 6 join | 6372009 | [`e9899a71a6851d52693e8b0aa980daf5c0afb3a42888e4245b705033a216e2e6`](https://stellar.expert/explorer/testnet/tx/e9899a71a6851d52693e8b0aa980daf5c0afb3a42888e4245b705033a216e2e6) |
| Trip C: close | 6372019 | [`15b148a63a7b29224fc68b97b92b5b6df220c50806ff906d4117be119f7ed65a`](https://stellar.expert/explorer/testnet/tx/15b148a63a7b29224fc68b97b92b5b6df220c50806ff906d4117be119f7ed65a) |
| Trip C: Rider 1 claim | 6372020 | [`1cece75573d532c6d14c4f5dbaea7a84d62d6edf60b0f0bed581d608f825d555`](https://stellar.expert/explorer/testnet/tx/1cece75573d532c6d14c4f5dbaea7a84d62d6edf60b0f0bed581d608f825d555) |
| Trip C: Rider 2 claim | 6372021 | [`a849f18bf8082ab60b72c4be244569128ace454bffbc709dace17e5dec4fc9ab`](https://stellar.expert/explorer/testnet/tx/a849f18bf8082ab60b72c4be244569128ace454bffbc709dace17e5dec4fc9ab) |
| Trip C: Rider 3 claim | 6372022 | [`74eab7689332416811a85ce828368447c56c3055694c25da14b4dcd08d8b2703`](https://stellar.expert/explorer/testnet/tx/74eab7689332416811a85ce828368447c56c3055694c25da14b4dcd08d8b2703) |

</details>

Testnet simulation rejected the second Trip A claim with error 15. The operator and rider balances stayed unchanged.

## Optional wallet and demo limits

- **Connect a real wallet** is optional. Freighter is now called **Varial**. The official extension loaded in a separate Chromium profile. Signing with Varial on Testnet is untested. [Official browser extension](https://chromewebstore.google.com/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk)
- The driver is a Testnet account. Jitney shows the payment flow without delivering a ride.
- Trip names and pledges are public. A rider must be able to cover the share rounded up to the smallest unit. Transfer tokens through **Lock** so the contract knows the refund address. The RPC has a limited receipt history. [Full limits](docs/LIMITS.md)

### Optional Varial check in Edge

1. In a separate Edge profile, open the [official Varial listing](https://chromewebstore.google.com/detail/freighter/bcacfldlkkdogcmkkibnjlakofdplcbk). Press **Get extension**, **Allow** if prompted, and **Add extension**. Create a throwaway wallet and keep its recovery phrase private.
2. In Varial, choose **Settings → Network → Current Network → Test Net**, then choose **Fund with Friendbot** from the wallet home screen. Open [Trips](https://jitney-opal.vercel.app/app), choose **Connect a real wallet → Varial** from the top-right wallet menu, and press **Get test JNY**. Approve the Testnet request.
3. Open the [sample trip](https://jitney-opal.vercel.app/t/26), or use **Start a trip** to create an open Testnet trip with time to test. Lock a small amount of JNY and approve, then press **Take my money back** and approve again. Compare the two Testnet receipts.
4. Try locking a pledge again and decline the signature. Check that no new pledge appears. Choose **Disconnect wallet**, switch Varial to a different network, and try connecting. Jitney should ask you to switch to Stellar Testnet. Return Varial to **Test Net**. Keep the test on Stellar Testnet.
5. Reconnect on Testnet and choose **Disconnect wallet**. Jitney should return to a demo wallet. In Varial, **Connected Apps** lets you remove Jitney's site permission.

## Project map

| Area | What it contains |
| --- | --- |
| `apps/web` | The React app, demo wallets, and Testnet transaction UI |
| `contracts/jitney` and `contracts/demo_token` | The Rust seat selection, escrow, and JNY faucet contracts |
| `packages/core` and `packages/bindings` | The TypeScript pricing mirror and contract clients |
| `scripts`, `deployments`, and `evidence` | Demo commands, committed Testnet addresses, and public transaction records |
| `.github/workflows/ci.yml` | GitHub Actions for the Rust and JavaScript checks and the web build |

## Documentation

| Document | What to find |
| --- | --- |
| [Build spec](JITNEY-SPEC.md) | Hackathon rules, contract and web behavior, and acceptance checks. |
| [Limits](docs/LIMITS.md) | Testnet scope, rounding, public keys and receipts, and storage lifetime. |
| [Market evidence](docs/MARKET.md) | Dated sources and the first-user hypothesis. |
| [Submission](docs/SUBMISSION.md) | DoraHacks copy, contract IDs, and five proof transactions. |
| [Changelog](CHANGELOG.md) | Judge runs, fixes, and release verification. |

## License

Jitney is MIT licensed. The web build includes notices for the Stellar SDKs, Stellar Wallets Kit, React, React Router, Vite, and the Funnel and Geist fonts. [MIT license](LICENSE) · [Bundled third-party notices](https://jitney-opal.vercel.app/third-party-licenses.txt)
