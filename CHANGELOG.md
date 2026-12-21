# Changelog

## 2026-12-21 · Gate 1 · Pass

- Pass. Initialized the local Git repository, scaffolded the workspace, and pinned Soroban SDK 30.0.0, Stellar JS SDK 17.4.0, and Stellar CLI 30.0.1. Stellar’s Testnet table lists JS SDK 17.3.0. The Protocol 30 upgrade guide includes 17.4.0. The 30.1.0 Rust SDK and CLI and the 17.5.0 JS SDK are newer minor releases. [Software versions](https://developers.stellar.org/docs/networks/software-versions) · [Protocol 30 upgrade guide](https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide)
- Pass. Deployed JNY `CCTHC2CC5FPLEXD7I5OHZAKGI3OQG23XD3NF73FTDTBBJHJ7YENMJBP3` and Jitney `CAANNEBW777PZSWZ7HYNMYRXVZDHCE5HS6CSUHA2OW6MWWUWR76ISOZ2` on Stellar Testnet.
- Pass. Trip 1 seated five at 12 JNY. The operator received 60 JNY, and Riders 1 through 3 each received 8 JNY. Testnet simulation rejected Rider 1’s second claim with error 15, and all balances stayed unchanged.
- Pass. Trip 2 seated zero. The operator received zero, and all three riders recovered their caps of 20, 20 and 12 JNY.
- Pass. Recorded 35 confirmed transaction hashes with ledgers and links. Rejected simulations have an error code and ledger. [Gate 1 evidence](evidence/testnet-run-2026-12-21T19-18-17-435Z.json)

Commands included `npm.cmd install`, `cargo generate-lockfile`, `cargo fmt --check`, `npm.cmd run deploy`, and `npm.cmd run demo`. PowerShell’s script execution policy blocks `npm.ps1`, so the commands used the Windows `npm.cmd` launcher. The build used native Windows Rust 1.100.1 with its GNU host toolchain, the `wasm32v1-none` target, and the official Windows Stellar CLI archive. Cargo download timeouts were resolved by fetching the remaining crates from the official registry and verifying their checksums against `Cargo.lock`.

The deploy script uses `Keypair.random()` and friendbot to keep the deployer key in memory. Stellar CLI builds the Wasm and SDK 17.4.0 submits the Testnet deployments. The Soroban token client accepts ordinary address references for the recipient. The JS SDK exposes transaction hashes as byte arrays, which the script encodes as hex for RPC polling.

## 2026-12-21 · Gate 2 · Pass

- Pass. Added withdrawals, previews, stable errors, settlement events and TTL extensions. The working pledge vector stays bounded at 16 rows. Older withdrawn pledges move into paged persistent history. The rider lookup stores the stable join order so removing an old row leaves every rider’s record addressable.
- Pass. `cargo test --locked` passed all 16 tests, including checks over 10,980,560 ordered inputs against a brute-force subset search. `cargo fmt --check` and `cargo clippy --workspace --all-targets --locked -- -D warnings` passed. Empty doctest builds are disabled to avoid a Windows GNU DLL export limit.
- Pass. Exported 89 Rust vectors with `JITNEY_EXPORT_VECTORS=1 cargo test --locked`. `npm.cmd run typecheck` and `npm.cmd test` passed the TypeScript mirror. The opt-in Testnet Vitest case was skipped in the offline suite. The demo ran the same integration directly.
- Pass. `npm.cmd run deploy` deployed JNY `CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS` and Jitney `CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4` on Testnet.
- Pass. `npm.cmd run demo` settled Trips 2, 3 and 4. Trip A seated five at 12 JNY, paid 60 and refunded 24. Trip B seated zero and refunded 52. Trip C seated three at 10, paid 30 and refunded 12. All three reconciled to the base unit. `npm.cmd run verify` authenticated no wallet and decoded the contract’s Testnet event receipts. [Gate 2 evidence](evidence/testnet-run-2026-12-21T19-36-23-309Z.json)

The first Gate 2 run stopped when a claim needed more refundable storage rent at inclusion than simulation predicted. The transaction builder adds a 0.005 test XLM resource-fee reserve. The rerun passed all assertions and left the prior trip’s escrow balance unchanged. [First attempt](evidence/testnet-run-2026-12-21T19-31-44-493Z.json)

## 2026-12-21 · Gate 3 · Pass

- Pass. Generated both contract clients using `npm.cmd run bindings` and implemented Home, Create Trip, Trip, Settlement, Receipts and About. The Stellar CLI flags the generator as deprecated and emits a manifest targeting an older JS SDK. The workspace uses the generated source with SDK 17.4.0, as verified by type checking and the browser.
- Pass. `npm.cmd run seed` created open trip 5 and settled trip 6. A private Chrome context created replay trip 7, confirmed the jump from three seats at 20 JNY to five at 12 JNY, closed, claimed 8 JNY, rejected a duplicate with unchanged balances, and decoded receipts. It also created unfunded trip 8 and reclaimed the full 12 JNY pledge. [Browser screenshots](docs/screens) · [Replay close](https://stellar.expert/explorer/testnet/tx/599f2c0fd21e48294211647bc54664be3ccf4b1fc3d9933a4cd37958678bac52) · [Unfunded refund](https://stellar.expert/explorer/testnet/tx/4d1b2f48bdd0ba3862ec02eb81f7c87a66a060f46499e05310600daf500cc3b0)
- Pass. Checked the layout at 360 px. `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run build -w apps/web` passed. The browser proof used demo wallets. An external wallet extension was unavailable for a connected-wallet signing check.
- The browser uses Jitney `CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4` and JNY `CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS`. [Scripted evidence for the deployment](evidence/testnet-run-2026-12-21T19-36-23-309Z.json)

## 2026-12-21 · Gate 4 · Pass

- Pass. A fresh local clone on Windows completed `npm.cmd install` and `npm.cmd run demo`. The local CI commands `cargo fmt --check`, `cargo clippy --workspace --all-targets --locked -- -D warnings`, `cargo test --locked`, `stellar contract build --locked`, `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run build -w apps/web` passed. [GitHub CI run](https://github.com/ELLA0VICTOR/jitney/actions/runs/50889013618)
- Pass. `npm.cmd run seed` created open trip 9 and settled trip 10. Fresh `npm.cmd run demo` settled Trips 12, 14 and 17 and reconciled each trip independently while another demo used the shared escrow. All 48 README transaction links resolved on Stellar Expert and matched their recorded ledgers. [Latest evidence](evidence/testnet-run-2026-12-21T20-04-33-705Z.json)
- Pass. Published the repo and deployed the Vite app to the signed-in Hobby project with `vercel deploy --prod`. Vercel reported that `jitney.vercel.app` was already assigned and issued `jitney-opal.vercel.app`. The live demo uses Jitney `CAFZSYFIU4YAUDPVOEEUC7X72JRXNJTCKGQLEWJTI2GDCIZAWEUOD5H4` and JNY `CDUHP7UTOIXXZQNKPH4YVAMTQ5RO56WUB5KUSZCS7MC6T3B3IU33TIDS` on Testnet. [Live site](https://jitney-opal.vercel.app) · [Public repo](https://github.com/ELLA0VICTOR/jitney)
- Pass. Private Chrome verified the production replay, fifth pledge, close, 8 JNY refund, duplicate rejection with unchanged balance, and decoded receipts for trip 18. Trip 19 seated zero and refunded the full 12 JNY. Chrome mobile emulation verified the 360 px layout and a direct receipt link signed out. [Replay close](https://stellar.expert/explorer/testnet/tx/049de18c5fa2ac03137fd8bee65b3110fa625e8920d0c3d55ccb921fc64d7e5b) · [Unfunded refund](https://stellar.expert/explorer/testnet/tx/45f1c6d2c189aa5041a26038313906100c3906bbb52d86a7dc909556e147792b) · [Mobile screenshot](docs/screens/07-live-home-mobile.png)
- Pass. Checked the UI copy and layout, README mock and limit disclosures, and the repository, its history and the web build for the Stellar secret-key pattern. The tracked environment example contains only variable names. The Vercel link command created an ignored local environment file, which was removed before deployment and commit. The web build includes the bundled dependency licences.

In the first production browser run, another creation advanced the Testnet trip counter between simulation and inclusion. The browser now prepares and signs again after this specific confirmed footprint failure. The complete signed-out production rerun passed.

## App shell reference review (2026-12-21)

Reviewed the revised archive and compared all eight reference states with the existing routes in Chromium at 1440 px and 390 px. The full-width shell adds fixed navigation, wallet totals, trip cards and one action card per trip state. Seat boxes and button status replace the van, odometer, timers and transaction timeline in the app. The landing page remains at the UI redesign baseline.

## Full-width app shell (2026-12-21)

- **Layout passed.** Compared the supplied app states in Chromium and captured all ten screens at 1440 x 900, 1024 x 900 and 390 x 844. The app fills the space beside the 236 px sidebar at desktop widths. Phones use the fixed bottom navigation. Also checked 360 px and 1920 px with both motion preferences.
- **Primary actions passed.** Every captured screen has one yellow button. Claim and settlement states without a pending wallet action use Receipts as the primary next step. About uses the requested three-step row and worked example.
- **Motion and scope passed.** The app shows static seat boxes and button progress. The landing files match the approved `ui-redesign` baseline (`8a4570f`). Wallet code, existing scripts, contracts, bindings and core logic are unchanged in the app-shell update.
- **Real data passed.** The outcome, fare ladder and hints use `packages/core`. Wallet totals, ledger, activity and transaction links come from Testnet. The six reference fixture strings had no matches in `apps/web/src`. The unfunded example in the trips hub comes from the committed Testnet evidence because the deployment lists two seeded trip IDs.
- **Browser Testnet flow passed.** Trip 24 went from three seats to five when Rider 5 locked 12 JNY. The rider took it back and locked again. The trip settled and Rider 1 claimed 8 JNY. Contract error 15 rejected the second claim and the balance stayed at 88 JNY. The receipts view showed all ten RPC events. Trip 23 stayed unfunded and Rider 6 claimed the full 12 JNY. Checked sidebar totals after each wallet action. Trip 25 verified the create form's seven-decimal price, early lock and browser trip persistence. [Trip 24 settlement](https://stellar.expert/explorer/testnet/tx/d8b9105de5654aace815b5f834ddc2e5e4492d7ff27340ea301fff21545544c3) [Trip 24 claim](https://stellar.expert/explorer/testnet/tx/96f2f54c4f46ede2923e7531415684ac97838d48849cbe571419262565111786) [Trip 23 full refund](https://stellar.expert/explorer/testnet/tx/9eb9f78160a5e24c8148849f3ac8678759d7b8611dded4bbb715dca7b916d62a)
- **Checks passed.** `npm.cmd test` passed 92 tests with one opt-in Testnet test skipped. `npm.cmd run typecheck`, `npm.cmd run build -w apps/web`, `cargo test` (16 passed), `node --check apps/web/scripts/screens.mjs` and `git diff --check` passed. The build emitted its existing Vite chunk-size and React Router directive warnings.

The screenshots show live balances, trip IDs, timestamps and receipts. UI differences from the supplied reference include the requested expanded About page, the primary action where a reference state has only secondary actions, and 44 px interactive targets. Older transaction hashes depend on RPC retention. The screenshot runner is scoped to `apps/web/scripts/screens.mjs`. It captures tablet and phone pages full length at their specified viewports, as in the archive.

| Screen | Desktop | Tablet | Phone |
| --- | --- | --- | --- |
| `/app` | `app-d-trips.png` | `app-t-trips.png` | `app-m-trips.png` |
| `/new` | `app-d-new.png` | `app-t-new.png` | `app-m-new.png` |
| `/t/24 before joining` | `app-d-trip.png` | `app-t-trip.png` | `app-m-trip.png` |
| `/t/24 after joining` | `app-d-joined.png` | `app-t-joined.png` | `app-m-joined.png` |
| `/t/24 after joining closed` | `app-d-closing.png` | `app-t-closing.png` | `app-m-closing.png` |
| `/t/24 before claiming` | `app-d-settled.png` | `app-t-settled.png` | `app-m-settled.png` |
| `/t/24 after claiming` | `app-d-claimed.png` | `app-t-claimed.png` | `app-m-claimed.png` |
| `/t/23 unfunded` | `app-d-unfunded.png` | `app-t-unfunded.png` | `app-m-unfunded.png` |
| `/t/24/receipts` | `app-d-receipts.png` | `app-t-receipts.png` | `app-m-receipts.png` |
| `/about` | `app-d-about.png` | `app-t-about.png` | `app-m-about.png` |

Implementation and screenshots verified at `d0bdf9e`. [Screenshots](docs/screens)

Fast-forwarded `app-shell` into `main` at `ae0fb1b` after the pass checks.
