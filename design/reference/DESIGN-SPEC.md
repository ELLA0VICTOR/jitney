# Jitney design spec ("Asphalt and danfo yellow")

Companion to `landing.html` and `app.html` in this folder, the working references. Where this file and the references disagree, the references win. Written Dec 21, 2026. Replaces the look in JITNEY-SPEC.md 7.1 (pure black, IBM Plex, one muted yellow); section 3 (type) and the hero were revised the same evening after Victor's feedback; every other part of JITNEY-SPEC.md (contract, flows, routes, scripts, rules) is unchanged.

Viewable copy: https://claude.ai/artifact/QhUP5zivcWxV8b4rpggCwr (index = landing, app.html = app screens).

## 1. The idea

A jitney is a shared ride whose fare per head falls as more people get in. The page is built around one object that shows exactly that: **a top-down van whose seats fill as riders lock their max, with a fare meter that rolls down**. The same van, driven by the real seat rule, appears in four places: the hero (autoplays the fifth rider), the playground (you drag the maxes), the live trip page (real pledges) and the settled page (charges and refunds).

The look borrows from the road, not from crypto: dark asphalt, painted lane dashes, a curb where waiting riders stand, and flat danfo-bus yellow as a full colour field (the playground and the closing band), not only as an accent. Paper tickets and receipts carry the numbers.

Everything animated is computed from the real rule (JITNEY-SPEC 6.4 and 6.5). No number on screen is typed by hand except the fixed example trip (quote 60, five seats, maxes 20, 20, 20, 12, 12).

## 2. Colour

Dark only (`color-scheme: dark`, same palette when the viewer forces light).

| Token | Hex | Use |
|---|---|---|
| `--bg` | `#0C0C0B` | page, asphalt |
| `--bg2` | `#121210` | panels, meter, side cards |
| `--bg3` | `#1A1915` | waiting tokens, hovers, active tab |
| `--line` | `#25231E` | hairlines |
| `--line2` | `#383530` | borders, van outline, empty seats |
| `--ink` | `#F3EFE4` | text (warm off-white, like lane paint) |
| `--ink2` | `#B7B2A4` | secondary text |
| `--ink3` | `#827C70` | labels, muted |
| `--dim` | `#34312B` | unlit words in the scroll-lit paragraph |
| `--y` | `#F5C400` | danfo yellow: seated seats, primary buttons, route fill, yellow bands |
| `--y2` | `#FFD31F` | yellow hover |
| `--yink` | `#15130A` | text and shapes on yellow; seated rider tokens |
| `--paper` | `#F1ECDF` | tickets and receipts |
| `--pink` / `--pline` / `--pmute` | `#17160F` / `#D4CDBA` / `#6F695B` | ink, dashed rules, labels on paper |
| `--back` | `#86D9A0` | money coming back to a rider only ("+8 back", refund bar) |
| `--stop` | `#FF6B52` | rejected actions only (second claim) |

Rules: no gradients anywhere (the only "fades" are opacity transitions). No glow, no glass except the nav and app bar blur. No pill badges or chips: status is a small 8 px square plus words; choices are underlined text buttons or square segmented controls.

## 3. Type (revised Dec 21, after Victor's hero feedback)

One coherent family plus a quiet mono, all free on Google Fonts (OFL):
- **Funnel Display** for every heading, the logo and the hero. A modern grotesk with slightly squared, open curves; at weight 500 it reads confident without shouting, close in spirit to the Base page Victor likes but with more character. Never above 600 (the tilted hero block word only).
- **Funnel Sans** for body, buttons, labels and tables. Same skeleton as Funnel Display, so headings and text sit together.
- **Geist Mono** for every number, amount, address, hash and the meter. Neutral and narrow, so long addresses fit and digits roll cleanly.
- Weights: headings 500, card titles 500 to 600, body 400, buttons 600, numbers 400 to 500. Nothing at 700 or 800.
- Scale (landing): hero h1 `clamp(40px, 6.2vw, 86px)` line height 1.04, tracking -0.045em; section h2 `clamp(30px, 3.5vw, 50px)`; scroll-lit paragraph `clamp(24px, 3vw, 42px)` weight 400; closing band h2 `clamp(34px, 4.6vw, 64px)`; step titles `clamp(19px, 1.6vw, 23px)`; meter `clamp(40px, 4.4vw, 58px)`.
- Scale (app): page h1 `clamp(26px, 2.6vw, 38px)`; result line the same; section titles 19 px; card titles 18 px; meter 38 px.
- Sentence case everywhere, no mono eyebrows, no 01/02/03 numbering.
- The real app self-hosts them with `@fontsource-variable/funnel-display`, `@fontsource-variable/funnel-sans` and `@fontsource-variable/geist-mono` (or woff2 in `public/fonts` if a package is missing), `font-display: swap`.

## 4. Icons and marks

- Custom line icons in one SVG sprite, 24 grid, stroke 1.6, round caps and joins: arrow, arrow-up-right (external), copy, check, x, lock, seat, spark (hint), clock, back (refund), plus, minus, chevron, wallet, reset, shield, GitHub. Port them as one `Icon` component; if one more is needed, take it from `react-icons/lu` (Lucide line set) at the same stroke. Nothing else: no emoji, no heartbeat, no generic AI icons.
- **Jitney mark:** a top-down van (rounded rectangle with the cab line) holding four seats, the last one yellow. In the sprite as `#logo`. Wordmark: Funnel Display 600.
- **Identicons:** every address gets a 5 x 5 mirrored yellow-on-`--bg3` identicon (FNV hash of the address). Used in the wallet switcher, pledge and claim rows.

## 5. Space and shape

- Content max 1240 px (landing) and 1360 px (app); side padding `clamp(18px, 4vw, 48px)`.
- Section padding `clamp(88px, 11vw, 150px)`. Rows separated by 1 px hairlines rather than cards wherever possible.
- Radius: buttons 10 px (9 small), panels 14 px, tickets 14 px with punched half-circle notches, inputs 11 px, identicons 6 to 7 px. Buttons are 48 to 50 px tall (40 small), touch targets never under 44 px.

## 6. Motion system

| Token | Value | Use |
|---|---|---|
| `--out` | `cubic-bezier(.16,1,.3,1)` | reveals, tokens moving into seats, bars growing |
| `--io` | `cubic-bezier(.65,0,.35,1)` | the van driving in and out, route line |
| `--spring` | `cubic-bezier(.3,1.45,.45,1)` | meter digits, pledge rows dropping in, stamp |
| Micro | 150 to 250 ms | hover, press (scale .97), colour |
| State | 450 ms to 1 s | seat fill (450), token move (1 s), digit roll (900) |
| Reveal | 900 ms, rise 22 to 26 px, stagger 70 to 90 ms per item (`--i`) | every section's items as they scroll in |
| Travel | 1.5 s | van arriving and departing; seated tokens and refund labels move with it |

- Scroll reveals use one IntersectionObserver (threshold .12, bottom margin -8%). Headline lines rise out of an overflow mask, 90 ms apart.
- Loops (hero van, scan table) run only while on screen.
- `prefers-reduced-motion: reduce`: no loops, no travel, no digit roll, no reveals. Every animated block shows its final readable state (hero shows the settled trip, scan shows its result, receipt printed, stamp on).
- Performance: only `transform` and `opacity` animate (plus background colour on seats). No canvas, no filters, no libraries on the landing page.

## 7. Signature animations

0. **Hero (revised Dec 21).** Centered, in the arrangement of Base's Stocks Maxxing page that Victor picked. Behind everything, the curved fare lines: route curves with stop circles, one yellow route that draws itself on load, and small yellow rider dots travelling along two routes (SVG animateMotion, removed under reduced motion). In front of them, a full-width **seat band**: a canvas of rounded seat squares in columns riding a slowly moving fare curve, yellow in the core of each column and dark grey at its edges, with thin ticks above and below. Columns near the middle are drawn at low opacity so the headline stays clear (the middle half on phones). The band is pinned to the headline's vertical centre by script. Headline in Funnel Display 500: "Name your max." then "Ride for less." on a solid yellow block tilted -2.4 degrees that sweeps in from the left after the lines rise. Then a centered two-line lede, a mono facts line (Stellar Testnet, Open source, No wallet needed to try) with small yellow squares, two buttons, and a small scroll cue.
1. **The van, the fifth rider (loops about 15 s), in its own "Watch the fifth rider" section right under the hero.** Empty van drives in. Rider tokens (circles showing their max) walk in to the curb. With one or two pledges of 20 nobody sits: the meter shows a dash, because no group can split 60. The third 20 seats all three at once and the meter rolls to 20. A 12 waits on the curb and the hint line appears: "One more rider who can pay up to 12 JNY seats 5 and drops everyone's price to 12." The second 12 arrives: both waiting tokens move into seats, the meter rolls 20 to 12. Then close: tokens switch to what each pays, "+8 back" rises over the first three, the log line reads `close() -> operator +60, riders 1 to 3 get 8 back`, and the van drives off with its riders. A mono log line above the van shows each call (`join(rider 4, max 12) -> 3 seated at 20`).
2. **Scroll-lit paragraph.** The problem statement lights word by word as it scrolls past.
3. **How it works as a route.** A sticky section, 4.2 screens tall. On the left a transit line with four stops fills in yellow with scroll; on the right the panel for the current stop swaps in:
   - Post the quote: a paper ticket prints; the fare ladder (1 to 5 riders: 60, 30, 20, 15, 12) grows bar by bar.
   - Lock your max: pledges drop into the "Soroban contract" panel one by one with lock icons; the locked total rolls to 84.
   - Anyone closes it: the seat rule runs as a table, biggest group first. With 20, 20, 20, 12: 4 riders at 15 fails (3 can), 3 at 20 works. Then a new 12 lights up and the rescan seats 5 at 12. This is the "programmable" moment: the contract's loop, visible.
   - Claim the difference: operator +60, each rider's bar split into paid (yellow) and back (green), and "84 locked = 60 paid + 24 back".
   - On phones the route is static and each panel sits under its step and plays when it scrolls in.
4. **Playground on yellow.** Presets (Fifth rider, Not enough, Waitlist), quote and seat steppers, one slider per rider, add and remove riders up to the 2x waitlist. The van, the meter, the hint and the per-rider table update live from the same rule.
5. **Receipt.** A paper receipt with zigzag edges prints line by line (110 ms per line, every amount to 7 decimals), then a red "Second claim rejected, nothing moved" stamp lands with a spring.
6. **Closing band.** Yellow band, lane dashes scroll under a small bus that crosses the screen.
7. **App:** seats and tokens animate from real state changes (join, withdraw); transaction steps show signing, submitted with hash, confirmed with ledger; the reconcile bar grows on the settled page; a new pledge row flashes yellow for 2 s.

## 8. Landing sections (top to bottom)

1. Nav: mark, How it works, Try the math, Receipts, Who it's for, GitHub icon, "Open the app" (yellow). Becomes solid with blur after 8 px of scroll. Links hide under 1000 px.
2. Hero: centered, as in section 7 item 0 (curved fare lines, seat band, headline with the tilted yellow block, lede, facts line, two buttons).
3. Watch the fifth rider: heading, three-line explanation and a legend (waiting, seated, money back) on the left; the meter, the van and the hint line on the right.
4. Scroll-lit problem paragraph.
5. How it works (route + four panels).
6. Playground on yellow ("Try the fifth rider").
7. Receipt ("Every unit accounted for") with three hairline points.
8. Who it's for: meetup shuttles, conference cars, team apartments, each with a small line drawing that draws its yellow stroke on reveal.
9. Promises and non-promises, two hairline lists (guarantees vs. not: the ride arriving, privacy, real money, address is not a person).
10. Run it yourself: terminal block with copy, contract and token IDs with copy, network line.
11. Closing yellow band: "Get the group in. Let the price fall." with "Start a trip" and "Replay the fifth rider", moving lane and bus.
12. Footer: mark, links, one honest line (Testnet, demo token, hackathon build).

## 9. App screens

Routes in the real app (hash names in the reference): `/` landing, `/app` trips hub (`#trips`), `/new` (`#new`), `/t/:id` live or settled (`#trip`, `#settled`, `#unfunded`), `/t/:id/receipts` (`#receipts`), `/about` (`#about`).

- **App bar** (64 px, sticky, blur): mark (to `/`), tabs, Testnet square with the live ledger number, wallet switcher (identicon, name, short address) opening a menu of demo wallets with JNY balances, "Connect a real wallet" and "Reset demo wallets", with the line "Demo wallets made in this browser. Testnet only."
- **Trips hub:** "Replay the fifth rider" panel with its five transaction steps shown as a checklist that ticks as each lands, then opens the new trip with Rider 5 selected and 12 prefilled. Below, seeded trips as rows (name, seats, per seat now, state).
- **Start a trip:** fields on the left (name with 48 character counter and the no-personal-details hint, quote stepper, seats stepper with a live mini seat row, operator address prefilled with the demo Operator, joining closes as a four-way segmented control, trip closes as a three-way one), the lock disclosure, "Create trip" with transaction steps. Right: a paper ticket preview that updates live, including the fare ladder for every group size.
- **Live trip:** title, Open square, live countdown; meter strip (per seat if it closed now as rolling digits, seated, pledges out of max, locked); the van with waiting riders on the curb and the active wallet's token ringed; hint line from `preview`; pledge table (order, identicon and address, max, Seated at X / Waiting / Withdrawn, "you"). Sticky side: join card (max stepper with JNY, balance, "If you join with N" effect list computed by running the rule with the new pledge, lock disclosure, "Lock N JNY", transaction steps), then "You're in" with Withdraw; timers card with both countdowns and the disabled "Close trip" until the deadline. Phones get a fixed bottom bar with the max and the Lock button.
- **Settled:** result headline ("5 seated at 12 JNY." / "Not enough to fund the trip."), the van in settled state, the reconcile bar (paid to operator yellow, back to riders green) with its key, claims table with Claim buttons, "Claimed" with hash, "Nothing to claim", and a "Claim again" link that shows the contract's rejection inline in red. Side card: where the money went, reconciling to 0 left in the contract.
- **Receipts:** decoded events table (event, plain sentence, ledger, hash linking to stellar.expert) with the note about RPC history.
- **About:** who it's for, what's real and mocked, limits.

## 10. Copy rules

Plain sentences, no em dashes, no emoji, no slogans with coloured words. Every claim on the landing page must be true of the shipped build (JITNEY-SPEC section 2): no user counts, quotes or awards. Market quotes appear only if Victor collects them (MARKET.md).

## 11. What is a fixture in the references

The seat and price math is real. Addresses, hashes, ledger numbers, trip ids, balances and the contract and token IDs are placeholders: the app reads real values from `deployments/testnet.json`, the RPC and the demo wallets. The reference transaction steps are timed fakes; the app shows real pending and confirmed states.

## 12. Screenshots

Real headless Chromium screenshots of the references (desktop 1440 x 900, tablet 820 x 1000, phone 390 x 844) are in `shots/` beside this file. On phones the van stage is drawn at 150% width inside a clipping box so the van fills the screen; waiting riders line up under the van.
