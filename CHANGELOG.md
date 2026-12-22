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

## Judge audit (2026-12-22)

GitHub `main` and the public Vercel deployment both reported `88371183a55b4bf4d6ea69690f6e979c30984cef` when the browser tests ran. Vercel reports GitHub `main` as the deployment source. The merge deployed automatically. [Public demo](https://jitney-opal.vercel.app/) [Production build](https://vercel.com/victor-ellas-projects/jitney/7UgX6xqKcLaQtXpn3gNLi393JZgb)

The signed-out desktop run used trip 48 and the signed-out phone run used trip 53. The first stage measured from public page load. The columns list each start in UTC, duration, and clicks. Reloads and opening a second tab count as browser commands.

| Step | Result | Desktop 1440 x 900 | Phone 390 x 844 |
| --- | --- | --- | --- |
| Find replay | Pass | 06:54:30.227 / 2.3 s / 0 | 06:57:12.155 / 2.0 s / 0 |
| Fund wallets and add four pledges | Pass | 06:54:32.548 / 37.6 s / 1 | 06:57:14.115 / 37.0 s / 1 |
| Rider 5 locks 12 JNY | Pass | 06:55:10.143 / 5.4 s / 1 | 06:57:51.146 / 3.9 s / 1 |
| Reload and open the same trip in a second tab | Pass | 06:55:15.586 / 3.1 s / 0 | 06:57:55.072 / 2.9 s / 0 |
| Withdraw | Pass | 06:55:18.694 / 6.0 s / 1 | 06:57:58.015 / 6.1 s / 1 |
| Join again | Pass | 06:55:24.653 / 5.5 s / 1 | 06:58:04.072 / 5.4 s / 1 |
| Wait for the deadline | Pass | 06:55:30.134 / 79.5 s / 0 | 06:58:09.500 / 78.7 s / 0 |
| Settle | Pass | 06:56:49.610 / 5.5 s / 1 | 06:59:28.204 / 7.5 s / 1 |
| Switch to Rider 1 and claim 8 JNY | Pass | 06:56:55.088 / 4.7 s / 3 | 06:59:35.676 / 4.0 s / 3 |
| Reject the second claim without a transfer | Pass | 06:56:59.739 / 2.3 s / 1 | 06:59:39.714 / 2.1 s / 1 |
| Open Receipts and follow the join hash | Pass | 06:57:02.005 / 2.3 s / 2 | 06:59:41.810 / 2.4 s / 2 |
| Open the unfunded seed and return the full pledge | Pass | 06:57:04.301 / 6.8 s / 3 | 06:59:44.169 / 6.6 s / 3 |
| Verify every displayed receipt hash independently | Pass | 06:57:11.076 / 0.8 s / 0 | 06:59:50.806 / 0.6 s / 0 |

Desktop took **160.8 seconds** and phone took **158.7 seconds**, with 14 clicks each before the independent API check. Rider 5 was seated at 12 JNY in **43.0 s** on desktop and **41.0 s** on phone after pressing replay. Funding both types of test tokens took about 12.1 s and 10.6 s, respectively. Friendbot requests covered 6.3 s and 5.0 s of that time. The four pledges took about 19.7 s and 21.9 s, including the transition into the trip.

The longest step was waiting for the real Testnet deadline. The action card shows the settlement countdown and then a ledger confirmation message. During other waits, the page showed wallet funding, trip opening, pledge 1 through 4, Locking, Taking back, Settling, Claiming, or Returning pledge as applicable. Reloading and opening a second tab kept the selected wallet and seat. A separate test reloaded during setup and confirmed that the landing link does not start another trip.

All 22 checked hashes resolved on Stellar Expert Testnet. Both second claims were rejected with contract error 15 and the rider balance stayed at 88 JNY. Both seeded full refunds went back to the original rider. [Desktop join](https://stellar.expert/explorer/testnet/tx/1e27da0bda4bdc24ea4ce9dd9f97bce3300e3d64563c712c598de214b756bfe3) [Phone join](https://stellar.expert/explorer/testnet/tx/de1dba11aadd7d369bb96427876d052078183d1a01aef3b3838b2531c321690f) [Desktop full refund](https://stellar.expert/explorer/testnet/tx/de156a31117961e63cb991d969a4c330b221e37a2d6ee2dc05c62b35bbf78ea2) [Phone full refund](https://stellar.expert/explorer/testnet/tx/dcce1bf6b992b72298bd3223e8601a365294765ba6c65a44916da4c84e62a4e3)

- **Pass.** The signed-out public board displayed trips 26, 27, and 29. The open seed closes January 19, 2027 at 07:32 WAT. Eight contract instance and seed storage entries each had over 1.29 million ledgers left, above the approximately 1.07 million required through January 15 at two seconds per ledger.
- **Pass.** Two concurrent fresh profiles got separate wallets and trips 50 and 51. The rate-limit test simulated 28 Friendbot HTTP 429 responses. The app showed automatic retry progress and a clear Retry action after 11.8 s. After lifting the simulated limit, Retry opened a real trip in 38.7 s.
- **Pass.** A fresh Windows GitHub clone of `71d2bfb` took 4.7 s. `npm.cmd install` added 495 packages in 3m 03s. `npm.cmd run demo` finished in 5m 32s. Driver payments and rider refunds were 60/24 JNY on trip 38, 0/52 JNY on trip 40, and 30/12 JNY on trip 42. `cargo test` took 6m 04s with a cold build and passed all 16 tests.
- **Pass.** `npm test` reported 92 passed and the opt-in Testnet test skipped. The same Testnet demo ran directly in the clean clone. `npm run typecheck`, `npm run build`, and `cargo test` passed. No secret patterns matched in Git history, tracked source, or the web bundle. CI passed. [GitHub Actions](https://github.com/ELLA0VICTOR/jitney/actions/runs/50994284756)
- **Pass.** The README opens with the live URL and exact button names, identifies both tokens as Testnet-only with no real value, and links the MIT license and the actual build and deployment tooling. Freighter signing and its wrong-network prompt were not verified because the isolated browser had no installed extension. The README marks it optional.

Fixes merged from `judge-audit`

- `555ea68` made wallet funding and the four pledges visible, shortened the demo window, and preserved the selected demo wallet. `0028b54` let all fee-funding requests finish before offering Retry.
- `15a8b1a` showed projected rider change and restored the original-rider refund action on the seeded unfunded trip. `66c3141` refreshed the three seeds and extended the open seed through January 15.
- `77bc3d7` exposed the root build command. `00913c4` rebuilt the README around the judge instructions. `39471d4` removed the manual-signing prompt for automatic demo wallet signing.
- `b80a420` added the settlement countdown beside the rider action. `8837118` stopped an in-progress replay from starting again on reload.
- `71d2bfb` added the timed browser audit. `466f7ca` added the HTTP 429 recovery scenario. [Audit script](apps/web/scripts/judge-audit.mjs)

## 2026-12-22 · Final submission check

Production and `main` both reported `058a557837985c1c641aaa579e1c799c543b8b5c` while the browser checks ran. Vercel received the commit through the GitHub link and served `/assets/index-0nJSE_Se.js`. The `v1.0.0` tag identifies the release with this report and the completed README. [Tagged release tree](https://github.com/ELLA0VICTOR/jitney/tree/v1.0.0) · [Tested commit CI](https://github.com/ELLA0VICTOR/jitney/actions/runs/51002895609)

### Signed-out production walkthrough

Fresh Chromium desktop at 1440 × 900 and phone emulation at 390 × 844 started at 08:44:47 WAT. Desktop replay was trip 66 and refund trip 71. Phone replay was trip 67 and refund trip 70. Each cell shows elapsed seconds and clicks. Both profiles started with empty browser storage.

| Check | Result | Desktop | Phone |
| --- | --- | ---: | ---: |
| Find the replay button | Pass | 2.8 s / 0 | 3.1 s / 0 |
| Fund demo wallets and add four pledges | Pass | 39.7 s / 1 | 43.7 s / 1 |
| Seat Rider 5 at 12 JNY | Pass | 5.5 s / 1 | 5.5 s / 1 |
| Reload and open the replay in a second tab | Pass | 3.5 s / 0 | 3.8 s / 0 |
| Withdraw the pledge | Pass | 6.5 s / 1 | 6.1 s / 1 |
| Rejoin | Pass | 3.9 s / 1 | 5.5 s / 1 |
| Wait for the real Testnet deadline | Pass | 79.7 s / 0 | 70.4 s / 0 |
| Settle | Pass | 5.6 s / 1 | 3.5 s / 1 |
| Switch rider and claim 8 JNY | Pass | 4.7 s / 3 | 5.8 s / 3 |
| Reject a second claim with unchanged balance | Pass | 3.0 s / 1 | 2.3 s / 1 |
| Verify the replay receipt link from the app | Pass | 3.1 s / 2 | 2.7 s / 2 |
| Create a personal refund trip from Trips | Pass | 24.5 s / 2 | 19.7 s / 2 |
| Reload and reopen the same refund in a second tab | Pass | 4.9 s / 1 | 5.4 s / 1 |
| Wait for and settle the refund trip | Pass | 16.1 s / 1 | 25.8 s / 1 |
| Claim the full 8 JNY and reconcile the balance | Pass | 9.7 s / 1 | 9.7 s / 1 |
| Open refund Receipts | Pass | 1.0 s / 1 | 1.0 s / 1 |
| Check all displayed hashes against Stellar Expert Testnet | Pass | 0.9 s / 0 | 1.1 s / 0 |

The full runs took 214.1 s on desktop and 213.9 s on phone, with 17 clicks each. From replay click to a seat at 12 JNY took 45.2 s and 49.2 s. The personal refund took 55.1 s and 60.6 s from Trips through the confirmed claim, with five clicks including the second-tab check. Waiting for the replay deadline was slowest because settlement requires a confirmed ledger at or after the deadline. Funding, pledge setup, transaction confirmations and the countdown all showed status in the app.

All 30 production receipt hashes resolved. Two concurrent fresh profiles got their own refund trip and each recovered 8 JNY. A separate production test reloaded immediately after sending the create transaction and resumed the same refund trip, 69. On production, the refund demo retried 12 simulated Friendbot HTTP 429 responses, showed a Retry action after 10.9 s and recovered in 32.1 s after Retry. Shared trip 29 stayed available as an example. Seed 26 closes January 19 at 07:32 WAT. [Desktop refund](https://stellar.expert/explorer/testnet/tx/6da3cb2bcf7b73172fe65770ee7f35b79a69f334dd50ad7f5baa7e1feba791c3) · [Phone refund](https://stellar.expert/explorer/testnet/tx/99ee4a3472e694e1f990d2ce48d83db2d2bb67ba8e241429e059ed6dba37abc7)

### Optional Varial wallet

| Check | Result |
| --- | --- |
| Official extension loads in isolated Chromium | Pass. Loaded Chrome Web Store Varial 5.54.0. |
| Create throwaway wallet, switch networks, and fund | Untested. Onboarding reached the Terms of Use checkbox and setup was left for the user. |
| Connect, lock, withdraw, and decline a signature | Untested. No wallet was created or funded in that profile. |
| Wrong-network message and disconnect | Untested with the extension. The signed-out app exposes the disconnect action after connecting and checks the wallet network before signing. |

The isolated browser profile was moved to the Recycle Bin. The [five-step Edge check](README.md#optional-varial-check-in-edge) uses the official extension and a separate Testnet profile.

### Market sources

- [Group Airbnb organizer](https://www.reddit.com/r/AmItheAsshole/comments/1daoq26/aita_for_asking_for_contribution/) described paying up front and then facing dropouts.
- [Annual group trip participant](https://www.reddit.com/r/AITAH/comments/1iw2u03/friend_cancelled_day_before_annual_girls_trip_and/) described splitting the cost of a last-minute cancellation.
- [Kickstarter](https://updates.kickstarter.com/why-is-funding-all-or-nothing/) explained when it releases pledges after a funding threshold.
- [WeTravel payment plans](https://help.wetravel.com/en/articles/1270486-payment-plans-how-they-work-setup) covered installment collection and [WeTravel refund requests](https://help.wetravel.com/en/articles/7053111-how-do-i-cancel-my-booking-and-or-request-a-refund) directed refunds to the organizer.
- [Decaf's IAS case study](https://www.decaf.so/blog/stablecoin-disbursements-ngos) described conference attendees receiving USDC on Stellar.
- [Rise In's Builder Day recap](https://www.risein.com/blog/stellar-builder-day-izmir-bringing-stellar-to-local-developers) documented a USDC bounty held and paid on Stellar.

All were read December 22. We did not interview users. This is desk research. The signed-out link check included the 48 existing README transaction hashes and the five submission links, all drawn from those same verified transactions. A GitHub rate limit on the judge anchor cleared when opened through the signed-out README navigation.

### SPEC section 16

| Acceptance check | Result |
| --- | --- |
| Fresh Windows clone and `npm run demo` | Pass. Clone 3.7 s, npm install 1m 40s, demo 5m 35s. Trips 63, 64 and 65 asserted payments/refunds of 60/24, 0/52 and 30/12 JNY. |
| Cargo exhaustive checks and CI | Pass. Cold clone `cargo test` took 5m 06s and passed 16 tests. GitHub CI was green on the tested production commit. |
| Live demo wallets, join, close, claim and duplicate rejection | Pass on desktop and phone. |
| README hashes resolve | Pass. All 48 histories resolved on Stellar Expert Testnet. |
| No secret seed or populated environment file in Git history or public build | Pass. No matching values in the tracked Git objects or built bundle. |
| Mocked parts and limitations disclosed | Pass. The README describes the Testnet driver, manual steps, rounding and receipt limits. |
| Escrow amounts reconcile to the base unit | Pass. The seeded and fresh settled examples reconcile pledge caps to charges and refunds. |
| UI copy and status styling | Pass. Reviewed the app copy for em dashes and emoji and the status CSS for pill badges. |

`npm test` passed 92 tests and skipped the opt-in integration case. The fresh clone script exercised real Testnet independently. Typecheck and production build passed. npm reported 29 dependency advisories at install. Vite reported chunk size and directive warnings. [Submission text](docs/SUBMISSION.md)

Fixes are in `fcf9ddf` (per-browser refunds and browser audit), `de0919f` (market sources), `5c1862a` (wallet errors and disconnect), `bbebd75` (submission), `313af72` (README branding), and `058a557` (public deployment link). The release also includes the expanded README workflow and architecture. The remaining submission action is to paste the prepared text into DoraHacks. Varial remains optional for judges.
