# Jitney: build spec

Stellar Hacks: Full Orbit (DoraHacks). **Hard deadline Tue Dec 29, 2026, 21:00 WAT (20:00 UTC).** Target submit Mon Dec 28, 17:00 WAT.

> Everyone says the most they'll pay. The contract seats the biggest group that can split the fare, pays the driver, and gives everyone the rest back.

This file is the single source of truth for the build. Read all of it before writing code. Section 2 (rules) overrides everything else, including your own judgment about what would be "better". When this file and your instinct disagree, follow this file and say so in your report.

---

## 1. Product in one paragraph

A group wants a fixed-price shared booking: a shuttle home after a meetup, a car to a conference, an apartment for a hackathon team. The organizer can't get people to commit without a price, and the price depends on how many commit. Someone usually fronts the money and eats the dropouts. In Jitney, the organizer creates a trip with the operator's fixed quote, the seat count and a deadline. Each rider pledges **the most they are willing to pay** and that amount is locked in a Soroban contract. At any moment anyone can see the **price per seat if it closed now** and a hint such as "one more rider willing to pay 12 unlocks both waiting seats". At the deadline, anyone can close the trip. The contract seats the largest group that can split the quote with nobody paying above their own limit, pays the operator exactly the quote, and lets every rider claim the difference. If no group can afford it, everyone claims their full pledge. No organizer ever holds the money.

**Hero moment for judges (the "fifth rider"):** quote 60, five seats. Pledges 20, 20, 20: three seats at 20. A fourth rider pledges 12: still three at 20 (four would need 15 each). A fifth pledges 12: **five seats at 12**, two people get seats, and each of the first three gets 8 back.

---

## 2. Hackathon rules: hard constraints (do not break any)

From the live DoraHacks details and Official Rules (last updated Dec 9, 2026), checked Dec 21.

### Must do
1. **Public repo** (GitHub) with the full source and a clear README: what it does, who it's for, how to run it, and **anything unfinished or mocked, said plainly**.
2. **Runs on Stellar** Testnet (our choice). README lists the contract IDs and a set of transaction hashes so judges can verify.
3. **"How to run"** section (and an `AGENTS.md`) with setup steps, env var names (no secrets) and **one command that starts the demo**. Plus a live link.
4. **Only work done Dec 14 to Dec 29 counts.** This is a new repo started during the window. Do not import code from older projects (including Quits).
5. Original work; third-party code only under its licence, attributed.

### Must not
- No secret keys or seed phrases anywhere: repo, git history, client bundle, screenshots, logs. Demo keypairs are generated at run time and funded by Testnet friendbot.
- No claim the judges can't confirm ("claims the judges can't confirm count as not done"). If the README says it, the code does it on Testnet.
- No hidden or misleading content aimed at judges or judging agents (rules s.5: disqualifies). AGENTS.md contains build and run instructions only.
- No fake or borrowed on-chain evidence. Every hash in the README comes from our own runs.
- No W-address (CAP-84) claims. We don't use them (see section 6.9).
- No real money, no mainnet, no real USDC.

### Optional
- Demo video is optional. If we make one, it is a silent, captioned screen capture (section 13). Nothing in the rules asks for a voice, face or pitch.

---

## 3. Judging (out of 100) and what each part means for the build

| Criterion | Points | What judges will actually do | What we build for it |
|---|---|---|---|
| Working product | 30 (tie-break) | Clone, build, run, check on-chain refs | `npm run demo` works from a clean clone on Windows/macOS/Linux; live site works signed out; every README hash resolves on stellar.expert |
| Innovation | 25 | "New for Stellar, or a real twist?" | Group formation with personal price ceilings and a falling per-seat price, settled atomically; the fifth-rider moment |
| Market fit | 25 | "Who is it for, would they use it?" | Clear first users (crypto meetups, hackathon teams, conference groups who already hold dollars on chain); real organizer quotes from Victor in `docs/MARKET.md` (section 14) |
| Code quality | 20 | "Would another developer trust it and build on it?" | Small contract, pure selection module with exhaustive tests, failure-path tests, typed bindings, CI, pinned versions, honest limits |

---

## 4. Architecture

```
jitney/
  contracts/
    jitney/            # Soroban contract (Rust): trips, pledges, close, claim, preview
      src/lib.rs
      src/select.rs    # pure seat-selection math, no soroban types except i128/u32
      src/types.rs
      src/errors.rs
      src/events.rs
      src/test/        # unit, failure-path, exhaustive tests
    demo_token/        # SEP-41 demo token "JNY" with a public faucet (Testnet only)
  packages/
    bindings/          # generated TS bindings: `stellar contract bindings typescript`
    core/              # TS mirror of select.rs + preview math (used by UI, tested against Rust vectors)
  apps/
    web/               # Vite + React 19 + TypeScript, static, deployed to Vercel Hobby
  scripts/
    deploy.mjs         # build wasm, deploy both contracts to Testnet, write deployments/testnet.json
    demo.mjs           # fresh accounts, fifth-rider trip + unfunded trip, claims, duplicate claim; writes evidence
    seed.mjs           # creates the long-lived demo trips the live site shows
    verify.mjs         # prints a trip's state and decodes its events from RPC
  deployments/testnet.json
  evidence/            # testnet-run-<timestamp>.json from demo.mjs (committed)
  docs/MARKET.md
  docs/LIMITS.md
  README.md  AGENTS.md  LICENSE (MIT)  CHANGELOG.md
  .github/workflows/ci.yml
```

### Stack and versions (pin exactly; re-check https://developers.stellar.org/docs/networks/software-versions on day 1)

- Protocol 30 "Bell" (Testnet and mainnet).
- Stellar CLI **30.0.1**; `soroban-sdk` **30.0.0** (Rust stable, target `wasm32v1-none` per current docs); `@stellar/stellar-sdk` **17.4.0**; Node **22.12+**.
- Contracts: no external crates beyond `soroban-sdk` (and `soroban-sdk` testutils in dev). The demo token may use OpenZeppelin Stellar Contracts v0.8 fungible token if it builds cleanly against SDK 30; otherwise write the minimal SEP-41 token by hand (transfer, transfer_from, approve, allowance, balance, decimals, name, symbol, burn not needed).
- Web: Vite, React 19, TypeScript strict, `@stellar/stellar-sdk`, generated bindings, Stellar Wallets Kit (optional "connect wallet" path), no UI kit. IBM Plex Sans + IBM Plex Mono.
- RPC: `https://soroban-testnet.stellar.org`; friendbot `https://friendbot.stellar.org`; explorer links `https://stellar.expert/explorer/testnet/...`.
- Hosting: Vercel Hobby (static build of `apps/web`). Domain: `jitney.dixmail.xyz` if Victor adds the DNS record; otherwise the vercel.app URL.

### Env vars (names only; `.env.example` has placeholders)

`PUBLIC_RPC_URL`, `PUBLIC_NETWORK_PASSPHRASE`, `PUBLIC_JITNEY_CONTRACT_ID`, `PUBLIC_TOKEN_CONTRACT_ID`. Scripts read `deployments/testnet.json`. **No secret env vars exist anywhere.** The deployer key is generated per run with `stellar keys generate --fund` and never committed.

---

## 5. Demo token (`contracts/demo_token`)

- SEP-41 token, name "Jitney Test Dollar", symbol `JNY`, 7 decimals. Display amounts as whole JNY in the UI ("12 JNY") but store base units.
- `faucet(to: Address)`: `to.require_auth()`; mints 100 JNY once per address (store a `Claimed(to)` flag); error `AlreadyFunded` after. No admin mint after deploy except the constructor's zero supply.
- README states clearly: "JNY is a Testnet demo token with a public faucet. Jitney's contract works with any SEP-41 token, including a Stellar Asset Contract such as USDC on mainnet; mainnet is out of scope."

Why not testnet USDC: every protocol uses its own testnet USDC and judges can't easily get it; a public faucet lets a judge play with zero setup.

---

## 6. Jitney contract (`contracts/jitney`)

### 6.1 Types (`types.rs`)

```rust
pub struct Trip {
    pub id: u64,
    pub organizer: Address,
    pub operator: Address,      // receives the quote at close
    pub token: Address,         // SEP-41 token
    pub quote: i128,            // base units, > 0
    pub capacity: u32,          // 2..=8 seats
    pub max_pledges: u32,       // = 2 * capacity (waitlist)
    pub lock_time: u64,         // unix seconds; joins and withdrawals allowed strictly before
    pub deadline: u64,          // unix seconds; close allowed at or after; deadline >= lock_time
    pub title: String,          // <= 48 bytes; UI says "no names, phone numbers or addresses"
    pub status: TripStatus,     // Open | Closed
    pub seated: u32,            // set at close
    pub next_order: u32,        // join counter
}
pub enum TripStatus { Open, Closed }
pub struct Pledge {
    pub rider: Address,
    pub cap: i128,
    pub order: u32,             // join order, never reused within a trip
    pub active: bool,           // false after withdraw
    pub seated: bool,           // set at close
    pub charge: i128,           // set at close
    pub refund: i128,           // set at close: cap - charge (cap if not seated)
    pub claimed: bool,
}
pub struct Preview {
    pub active_pledges: u32,
    pub seated_if_closed_now: u32,
    pub max_share_if_closed_now: i128,   // ceil(quote / seated), 0 if none
    pub unlock_cap: Option<i128>,        // smallest cap one more rider needs to raise the seated count
    pub unlock_seated: u32,              // seated count that cap would produce
    pub full: bool,                      // active pledges == max_pledges
}
```

### 6.2 Storage

- Instance: `NextTripId: u64`.
- Persistent: `Trip(u64) -> Trip`, `Pledges(u64) -> Vec<Pledge>` (at most 16 entries), `RiderIdx(u64, Address) -> u32` (index into the Vec).
- TTL: on every write, extend `Trip`, `Pledges` and the touched `RiderIdx` entries to at least 30 days of ledgers; instance extended on every call. Compute ledgers per day from a constant documented in the code (`LEDGERS_PER_DAY`), with a comment that Protocol 28 shortened ledger times, so the value is a conservative over-estimate. Document expiry and restoration in `docs/LIMITS.md`.

### 6.3 Functions

| Function | Auth | Rules | Effects |
|---|---|---|---|
| `create_trip(organizer, operator, token, quote, capacity, lock_time, deadline, title) -> u64` | organizer | `2 <= capacity <= 8`; `quote >= capacity` (no zero-cost seat); `now <= lock_time <= deadline`; `deadline - now <= 30 days`; `title.len() <= 48`; operator != contract | Store trip with `max_pledges = 2*capacity`, status Open. Event `trip_created`. |
| `join(trip_id, rider, cap)` | rider | Trip Open; `now < lock_time`; rider has no active pledge in this trip (a withdrawn rider may rejoin with a new order number); active pledges < max_pledges; `0 < cap <= quote` | Record pledge (order = next_order++), then `token.transfer(rider, contract, cap)`. Event `pledged(trip_id, rider, cap, order)`. |
| `withdraw(trip_id, rider)` | rider | Trip Open; `now < lock_time`; rider has an active pledge | Mark inactive, then transfer `cap` back to rider. Event `withdrawn`. |
| `close(trip_id)` | none (anyone) | Trip Open; `now >= deadline` | Run selection (6.4) over active pledges in join order. Write seated/charge/refund for every pledge and `status = Closed`, `seated = k`. Then, if `k > 0`, `token.transfer(contract, operator, quote)`. Event `closed(trip_id, k, base_share, remainder)`. |
| `claim(trip_id, rider)` | none (anyone may trigger; money only goes to `rider`) | Trip Closed; pledge exists; `refund > 0`; not claimed | Set `claimed = true`, then transfer `refund` to rider. Event `claimed`. |
| `get_trip(trip_id) -> Trip` | none | | |
| `get_pledges(trip_id) -> Vec<Pledge>` | none | | |
| `preview(trip_id) -> Preview` | none | Works in Open state; in Closed state returns the final numbers | Section 6.5 |

Withdrawn pledges keep their row (active = false, refund already paid, claimed = true) so the history stays visible.

### 6.4 Selection (`select.rs`, pure)

Input: `quote: i128`, `caps: &[i128]` in join order (active pledges only), `capacity: u32`.

1. `n = caps.len()`. For `k` from `min(n, capacity)` down to 1:
   - `limit = ceil(quote / k)` using checked integer math (`(quote + k - 1) / k`, with overflow checks).
   - `qualified` = indexes with `cap >= limit`, in join order.
   - If `qualified.len() >= k`: seat the **first k** of `qualified`. Stop.
2. If no k works: nobody is seated.
3. Charges for seated riders: `base = quote / k`, `rem = quote % k`. The first `rem` seated riders in join order pay `base + 1`; the rest pay `base`. Sum equals `quote` exactly. Every charge is `<= limit <= cap`.
4. Refund = `cap - charge` for seated, `cap` for everyone else.

Properties that must hold (tested exhaustively, section 9): the seated count equals the brute-force maximum over all subsets of size `<= capacity`; charges sum to the quote; no charge exceeds a cap; adding one more pledge at the end never unseats a previously seated rider (verified Dec 21 over 9,882,432 cases in `capacity-check.mjs`); total out of the contract for a trip = total pledged.

Disclose in the UI and README: everyone seated pays the rounded-up share at most, so a few groups that could fund with uneven shares are not formed; the difference is at most one base unit per rider.

### 6.5 Preview

- `seated_if_closed_now`, `max_share_if_closed_now` = run selection on current active pledges.
- `unlock_cap`: if `full`, None. Otherwise, for `k2` from `capacity` down to `current_seated + 1`: `need = ceil(quote / k2)`; if `count(caps >= need) + 1 >= k2`, then `unlock_cap = need`, `unlock_seated = k2`, stop (the largest reachable group gives the smallest cap). If none, None.
- The UI hint is built only from this result, e.g. "One more rider who can pay up to 12 JNY seats 5 and drops everyone's price to 12." Never written by a model.

### 6.6 Errors (`errors.rs`, `#[contracterror]`, stable numbers)

1 `TripNotFound`, 2 `TripClosed`, 3 `TripStillOpen`, 4 `TooEarlyToClose`, 5 `JoinWindowOver`, 6 `AlreadyPledged`, 7 `TripFull`, 8 `InvalidCap`, 9 `InvalidQuote`, 10 `InvalidCapacity`, 11 `InvalidTimes`, 12 `TitleTooLong`, 13 `NoPledge`, 14 `NothingToClaim`, 15 `AlreadyClaimed`, 16 `Overflow`.

### 6.7 Events (`events.rs`)

Topics `("jitney", <name>, trip_id)`; data structs with the fields above. `verify.mjs` and the web Receipts view decode these.

### 6.8 Security rules (each has a test)

- State is written before every outgoing transfer.
- No admin, no upgrade function, no owner sweep, no way to change quote, operator, token or times after creation.
- `close` is permissionless and runs once; `claim` pays only the recorded rider.
- Unauthorized `join`/`withdraw` for another address fails (tests use explicit auth, not `mock_all_auths`, for these cases).
- A plain token transfer sent straight to the contract does nothing and is not attributed to anyone (documented in LIMITS).
- Bounded loops: at most 16 pledges, at most 8 iterations of k.

### 6.9 Why no W addresses (put a short version in LIMITS.md)

Protocol 30 muxed contract addresses only tag the token event with an ID; a transfer to a W address doesn't run the receiving contract, so it can't record a cap or a refund address. Jitney's own `join` records every pledge, so W would add nothing a judge can see.

---

## 7. Web app (`apps/web`)

### 7.1 Design rules (Victor's, non-negotiable)

- Pure black background (`#000`), text `#EDEDED`, secondary `#8A8A8A`, hairline borders `1px #1F1F1F`. One accent: `#E8C547` (bus yellow) used only for the seated state and primary button.
- IBM Plex Sans for text, IBM Plex Mono for every number, address and hash.
- No gradients, no glow, no glassmorphism, no emoji, **no pill badges or chips**, no heartbeat or generic AI icons. Lucide icons or custom SVG only.
- Sections separated by hairlines. Flat row-based layouts. Motion under 400 ms, springs where state changes (a seat filling, a price dropping). Small real details (hash copy feedback, live countdown, ledger number).
- Mobile first; works at 360 px wide.

### 7.2 Wallets

- **Demo wallets (default):** "Rider 1" to "Rider 6" plus "Organizer" keypairs generated in the browser, stored in `localStorage` under `jitney.demo.keys`, funded with friendbot (XLM for fees) and the JNY faucet on first use. A header switcher picks the active wallet. Labelled everywhere as "demo wallet in this browser, Testnet only". A "reset demo wallets" button.
- **Connect a real wallet (optional):** Stellar Wallets Kit (Varial and others), Testnet only. If the wallet is on the wrong network, say so.

### 7.3 Screens and flows

1. **Home `/`**
   - One-line pitch, the hero: a live demo trip card (5-seat bus drawing, seats filled or empty, price if closed now, countdown).
   - **"Replay the fifth rider" button:** using the browser's demo wallets, creates a fresh trip (quote 60, 5 seats, lock in 3 minutes, deadline in 4) and signs pledges 20, 20, 20, 12 from Riders 1 to 4, then opens the trip with Rider 5 selected and the join box prefilled with 12. Every judge gets an untouched trip; shared seeded trips can fill up.
   - "Start a trip" button. "How it works" in four lines. Footer: contract IDs (mono, copy), network, GitHub link.
2. **Create trip `/new`** (Organizer wallet)
   - Fields: title (48 chars, hint "no names or phone numbers"), quote (JNY), seats (2 to 8), operator address (default: a demo "Operator" wallet), join closes in (minutes or hours), trip closes at.
   - Disclosure block before submit: "Pledges lock until [lock time]. If nobody can afford the quote, everyone can take their pledge back in full."
   - Submit signs `create_trip`; redirect to the trip.
3. **Trip `/t/:id`**
   - Seat drawing (N seats + waitlist row). Seated-if-closed-now seats in accent; waiting pledges as outlined seats in the waitlist row.
   - Facts row (mono): quote, seats, pledges/max, price if closed now, lock countdown, deadline countdown, ledger.
   - Hint line from `preview` (6.5). If no unlock is possible: "No single pledge can add a seat right now."
   - Pledges table: order, rider (short address), cap, status now (seated at X / waiting / withdrawn).
   - Join panel (before lock): cap input with the line "Up to X JNY locked until [time]. You may get no seat and a full refund." and the effect preview ("If you join with 12: 5 seated, everyone pays 12"). Join button signs `join`.
   - Withdraw button for the active wallet's pledge (before lock).
   - After deadline and while Open: "Close trip" button (anyone).
4. **Settlement (same page after close)**
   - Result line: "5 seated at 12 JNY. Operator paid 60. 24 JNY returned." or "Not enough to fund the trip. Everyone gets their full pledge back."
   - Per pledge: charge, refund, claim state, Claim button (any wallet can trigger a rider's claim; funds go to that rider).
   - Totals that reconcile to the base unit: pledged = paid to operator + refunds.
5. **Receipts `/t/:id/receipts`**
   - Every event for the trip from RPC (`getEvents`), decoded, with tx hash and ledger, each linked to stellar.expert. Note that RPC keeps limited history and the evidence files are the permanent record.
6. **About `/about`**
   - Who it's for, limits (LIMITS.md content), what is mocked (operator is a test account, no ride is delivered, demo token).

### 7.4 Errors in the UI

Map every contract error number to plain English ("Joining closed at 18:05"; "You already pledged on this trip"; "Nothing to claim: your whole pledge paid your seat"). Show RPC failures with a retry, never fake success. A pending transaction shows its hash immediately.

---

## 8. Scripts

- `npm run deploy` (`scripts/deploy.mjs`): build both wasm files, generate a deployer key with the CLI (`--fund`), deploy token then Jitney, write `deployments/testnet.json` (contract IDs, wasm hashes, ledger, timestamp), regenerate TS bindings.
- `npm run demo` (`scripts/demo.mjs`, **the one command judges run**): uses the deployed contracts from `deployments/testnet.json` (or deploys if missing); creates fresh keypairs (organizer, operator, riders 1 to 6), funds with friendbot and faucet; runs
  - **Trip A** (quote 60, 5 seats, short lock/deadline in seconds): pledges 20, 20, 20; prints preview; pledge 12; preview; pledge 12; preview shows 5 at 12; waits for deadline; close; operator +60; riders 1 to 3 claim 8 each; rider 1 claims again and fails with `AlreadyClaimed`; riders 4 and 5 have nothing to claim.
  - **Trip B** (quote 60, 5 seats): pledges 20, 20, 12; close; nobody seated; all three claim full caps.
  - **Trip C** (waitlist): capacity 3, quote 30, pledges 4, 4, 4, 10, 10, 10 → 3 seated at 10, three full refunds.
  - Prints a table of balances before and after and asserts the reconciliation; writes `evidence/testnet-run-<UTC timestamp>.json` with every tx hash, ledger and explorer link; exits non-zero on any mismatch.
- `npm run seed`: creates two long-lived trips on the live site (one at 3/5 waiting for riders, one closed and settled) with a 7-day deadline so judges always find something to see.
- `npm run verify -- <tripId>`: prints state and decoded events.

All scripts run on Windows (PowerShell), macOS and Linux. No bash-only syntax in npm scripts.

---

## 9. Tests

### 9.1 Rust (`cargo test`)
- Scenario tests: fifth rider (A), fifth cap 11 (3 seated, two full refunds), unfunded (B), waitlist (C), withdraw then rejoin, exact-deadline close, close one second early fails.
- Failure paths: every error code in 6.6 has a test.
- Auth: join for another address without its auth fails; withdraw for another fails.
- Token conservation: after close and all claims, contract balance for the trip is 0; operator got exactly the quote or 0.
- Double close fails; double claim fails and moves nothing.
- **Exhaustive selection test:** quotes 1..=40, capacity in {3,5}, up to 6 pledges, caps from {1,2,3,4,7,12,20}: seated count equals brute force; conservation; caps respected; no unseating when a pledge is appended.
- Test vectors exported to `packages/core/test/vectors.json` from Rust for the TS mirror.

### 9.2 TypeScript (`npm test`, Vitest)
- `packages/core` select and preview match the Rust vectors exactly.
- UI formatting: base units to JNY strings, countdowns, error mapping.
- One integration test (skipped without network) that runs `scripts/demo.mjs` logic against Testnet.

### 9.3 CI (`.github/workflows/ci.yml`)
- On push: `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`, wasm build, `npm ci`, `npm run typecheck`, `npm test`, `npm run build -w apps/web`. No network steps in CI.

---

## 10. Deployment

1. `npm run deploy` → `deployments/testnet.json` committed.
2. `npm run seed` → trip IDs saved in `deployments/testnet.json` under `seeded`.
3. `npm run demo` → evidence committed.
4. Vercel: project root `apps/web`, build `npm run build`, output `dist`, env vars from `deployments/testnet.json` (public values only). Victor creates/links the Vercel project (his sign-in); Codex prepares everything else.
5. Test the live site in a private window on desktop and phone.

---

## 11. README outline

1. Jitney in one paragraph + live link + 20-second GIF (optional).
2. Who it's for (first users) and the problem, with the organizer quotes from MARKET.md if Victor collected them.
3. How it works (four steps) and the fifth-rider table.
4. **How to run** (Node 22.12+, Rust + Stellar CLI only needed to rebuild contracts): `npm install` then `npm run demo`. Expected output excerpt.
5. Testnet evidence table: contract IDs, and for Trip A/B/C each tx hash with stellar.expert links (from the latest evidence file).
6. What's real and what's mocked (demo token, operator is a test account, no ride is delivered).
7. Limits (from LIMITS.md): pledges are public on chain; an address isn't a person; rounding rule; RPC history window; state TTL; no W addresses.
8. Architecture and tests (how to run `cargo test`, exhaustive test, CI badge).
9. Licence (MIT).

`AGENTS.md`: the same How-to-run commands and repo layout, nothing else.

---

## 12. Judge walkthrough (put in README as "Try it in 3 minutes")

1. Open the live site and press "Replay the fifth rider". A fresh trip shows 3 of 5 seats at 20, one 12 pledge waiting, and the hint "one more rider who can pay up to 12 seats 5 and drops everyone's price to 12".
2. Pick "Rider 5", join with 12 (real Testnet tx). Seats go to 5 at 12; the first three show 8 back.
3. Open the settled trip: claim a rider's 8, press claim again: rejected, no transfer.
4. Open Receipts: every event with a hash.
5. Clone and run `npm run demo`: fresh hashes in about two minutes; run `cargo test` for the exhaustive check.

---

## 13. Optional demo video (silent, captioned, under 2 minutes)

Victor's rules: no on-screen "sped up" labels, word-matched subtitles; video is optional here, so default is **silent with captions** (no voice needed). Shot list:
1. 0:00 Title card: "Jitney. Everyone says the most they'll pay." (3 s)
2. Trip page at 3/5, hint line visible (8 s).
3. Rider 4 joins at 12: still 3 seated (8 s).
4. Rider 5 joins at 12: seats animate to 5, price drops to 12, early riders show 8 back (12 s).
5. Close, claim 8, duplicate claim rejected (15 s).
6. Unfunded trip: full refunds (10 s).
7. Receipts + stellar.expert tx page (10 s).
8. Terminal: `npm run demo` finishing, evidence file (10 s).
9. End card: live link and repo (4 s).

---

## 14. Market evidence (`docs/MARKET.md`)

We did not interview users. This is desk research. [Market evidence](docs/MARKET.md) gives dated public sources for shared booking dropouts, existing threshold and payment products, and event groups using on-chain dollars. The first-user hypothesis is a Stellar meetup or hackathon organizer booking a fixed-price shuttle for a small group that already uses Stellar wallets. The wallet and local payment preferences of riders and drivers are an adoption risk. The research does not establish demand.

---

## 15. Build plan with gates (WAT)

| Gate | When | Done means |
|---|---|---|
| **G1: 90-minute proof** | first session (Dec 22 if a Codex seat is free, else Dec 24 morning) | Both contracts deployed to Testnet; scripted Trip A and Trip B run end to end with correct balances; duplicate claim fails; evidence JSON written. **If G1 fails, stop and report.** |
| G2: contract complete | Dec 24 | All functions, errors, events, TTL; all Rust tests including exhaustive pass; `npm run demo` (A, B, C) passes |
| G3: web app | Dec 25 to 26 | All screens in 7.3 against Testnet with demo wallets; preview hint; receipts; error mapping |
| G4: polish and proof | Dec 27 | CI green; seed trips live; Vercel deploy; clean-clone test in a new folder on Windows; README, LIMITS, MARKET; optional video |
| G5: submit | Dec 28 17:00 | Victor submits on DoraHacks; links tested signed out. Dec 29 is recovery only (hard stop 21:00). |

---

## 16. Acceptance checks (all must pass before submit)

- [ ] Fresh clone on Windows: `npm install && npm run demo` completes and asserts balances.
- [ ] `cargo test` passes, exhaustive test included; CI green.
- [ ] Live site: join, close, claim, duplicate-claim rejection all work from a private window with demo wallets.
- [ ] Every hash in README opens on stellar.expert Testnet.
- [ ] `grep` of the repo and history finds no secret key (`S` + 55 base32 chars) and no `.env` with values.
- [ ] README states mocked parts and limits; no W-address claim; no claim without code.
- [ ] Pledges reconcile to the base unit on every settled trip shown.
- [ ] Text contains no em dashes in UI copy, no emoji, no pill badges in UI.

---

## 17. Risks

| Risk | Mitigation |
|---|---|
| SDK 30 / CLI quirks on Windows | G1 first; use WSL only if native fails, and document it |
| Friendbot rate limits during judging | Seeded trips + demo wallets reuse funded keys in the browser; demo script retries with backoff |
| RPC event history window | Evidence files are the record; Receipts view says so |
| State expiry | 30-day TTL extension on writes; LIMITS documents restore |
| Market fit thin | MARKET.md honest; pitch to on-chain communities only |
| Someone griefs the live trips | Seeded trips are many and cheap; "Start a trip" makes a private one in seconds |
