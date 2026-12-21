# Jitney

[![CI](https://github.com/ELLA0VICTOR/jitney/actions/workflows/ci.yml/badge.svg)](https://github.com/ELLA0VICTOR/jitney/actions/workflows/ci.yml)

[Live demo](https://jitney-opal.vercel.app) · [GitHub repository](https://github.com/ELLA0VICTOR/jitney)

Jitney lets a group share a fixed-price booking on Stellar Testnet. Each rider pledges the most they’re willing to pay. At the deadline, a Soroban contract seats the largest group that can split the operator’s quote within everyone’s cap, pays the operator, and lets riders claim their change. If the trip fails to fund, riders can claim their full pledges.

The first users are meetup organizers, conference groups and hackathon teams who already hold dollars on chain. Jitney takes the price uncertainty out of collecting money for one shuttle, car or group booking. The contract holds the pledges throughout settlement.

## How it works

1. The organizer posts an operator address, fixed quote, seat count and deadline.
2. Riders lock their individual caps. They can withdraw before the join window closes.
3. At the deadline, anyone can close. The contract checks group sizes from largest to smallest and seats eligible riders in join order.
4. The operator gets exactly the quote if the trip funds. Riders claim their change or their full pledge if they didn’t get a seat.

### The fifth rider

The operator quotes 60 JNY for up to five seats.

| Pledges | Seats if closed now | Share | Outcome |
| --- | ---: | ---: | --- |
| 20, 20, 20 | 3 | 20 JNY | Three riders can split the fare. |
| 20, 20, 20, 12 | 3 | 20 JNY | Four seats would require 15 JNY each. |
| 20, 20, 20, 12, 12 | 5 | 12 JNY | Both waiting riders get seats. The first three can each claim 8 JNY. |

## Try it in 3 minutes

1. Press **Replay the fifth rider**. Jitney creates a fresh trip and locks four pledges from demo wallets in your browser.
2. **Rider 5** is selected with a 12 JNY cap. Press **Join trip** to see the seat count rise from three to five and the share drop from 20 to 12 JNY.
3. The trip’s real Testnet deadline is four minutes after creation. When **Close trip** becomes available, close it, claim an 8 JNY refund, and press **Claim again** to verify the duplicate is rejected.
4. Open **Receipts** to see the contract events and their transaction hashes. The home page also links to a completed trip.

[Browser screenshots](docs/screens)

## How to run

Use Node 22.12 or later on an LTS release. Run from the repository root:

```sh
npm install
npm run demo
```

PowerShell users can invoke `npm.cmd install` and `npm.cmd run demo` when the execution policy blocks `npm.ps1`. The demo uses the committed Testnet deployment and waits for actual ledger deadlines. Initial account funding and the three deadlines usually take several minutes.

```text
Trip A · 5 seated · 60 JNY paid · 24 JNY refunded
Trip B · 0 seated · 0 JNY paid · 52 JNY refunded
Trip C · 3 seated · 30 JNY paid · 12 JNY refunded
Evidence: evidence/testnet-run-<UTC timestamp>.json
```

Run `npm run dev -w apps/web` for the browser demo and `npm run verify -- <tripId>` for Testnet state and receipts. To rebuild or redeploy the contracts, install stable Rust, the `wasm32v1-none` target and Stellar CLI 30.0.1. Then run `npm run deploy` and `npm run seed`. See [AGENTS.md](AGENTS.md) for build commands and public configuration names.

The browser defaults to the committed deployment. The optional public overrides are `PUBLIC_RPC_URL`, `PUBLIC_NETWORK_PASSPHRASE`, `PUBLIC_JITNEY_CONTRACT_ID`, and `PUBLIC_TOKEN_CONTRACT_ID`.

## Testnet evidence

| Contract | Stellar Testnet ID |
| --- | --- |
| Jitney escrow | [CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4](https://stellar.expert/explorer/testnet/contract/CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4) |
| JNY demo token | [CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS](https://stellar.expert/explorer/testnet/contract/CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS) |

These receipts come from the latest scripted run. [Full evidence](evidence/testnet-run-2026-12-21T20-04-33-705Z.json)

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

Testnet simulation rejected the second Trip A claim with error 15. The operator and rider balances stayed unchanged.

## What is mocked

JNY is a Testnet demo token with a public faucet. The operator is a Testnet account, and ride delivery is outside the demo. Jitney’s contract works with SEP-41 tokens, including a Stellar Asset Contract such as USDC on mainnet. Mainnet and real payments are out of scope.

The signed-out browser flow uses runtime-generated demo wallets. **Connect wallet** is an optional Stellar Wallets Kit path for an existing wallet on Testnet. Bring Testnet XLM for fees and JNY for pledges when using that path.

## Limits

Pledges and titles are public. An address represents a wallet. Seated riders must cover the rounded-up share, and some groups that could split the quote unevenly will not form. The difference is at most one base unit per rider. Receipts are limited by RPC history, and archived state may need restoration. Transfer tokens through **Join trip** so the contract can record the cap and refund address. [Full limits](docs/LIMITS.md)

## Architecture and tests

- `contracts/jitney` holds trip escrow, bounded seat selection, previews and settlement.
- `contracts/demo_token` provides the JNY faucet and token operations.
- `packages/core` mirrors selection and preview in TypeScript and tests them against 89 vectors exported from Rust.
- `packages/bindings` contains the generated Soroban clients used by the Vite and React site.

The Rust suite includes 10,980,560 ordered selection inputs checked against a brute-force subset search, contract errors, authorization, and token conservation. Run `cargo test --locked`, `npm run typecheck`, and `npm test`. Set `JITNEY_TESTNET=1` to include the separate Testnet integration case in Vitest.

## Licence

Jitney is MIT licensed. The app uses the Stellar SDKs, Stellar Wallets Kit, React, React Router, Vite, and IBM Plex through Fontsource under their respective upstream licences. [Jitney MIT licence](LICENSE) · [Bundled dependency licences](https://jitney-opal.vercel.app/third-party-licenses.txt)
