# The rules of a market

These are the rules the contracts follow. The tests in `contracts/market/tests` check each one on the compiled contracts. "Creator" is the only word for the person who asks.

## A round, start to finish

1. **Open.** The creator locks a prize behind a question and gives 2 to 50 opening answers, a ticket price and three periods. A factory contract opens every market, so the token and the code are the same for all of them.
2. **Add an answer.** Anyone, until the third period starts. It costs one ticket, and that ticket openly backs the new answer. Nobody approves or blocks it.
3. **Back an answer.** Anyone buys sealed tickets at the fixed price, as many as there is room for. Everyone sees who bought a ticket and when. Only the creator can read which answer it backs. A ticket can't be sold or taken back.
4. **Pick.** After the third period and before the decision date, the creator picks one answer, or up to five if that is no more than half the opening answers. The pick hands over the round's key and is final.
5. **Open the tickets.** Anyone can press it. The contract unseals every ticket with that key and counts them in public. A ticket that doesn't open to a real answer simply loses.
6. **Pay.** Anyone can press it. Money goes straight to the ticket's buyer. No deadline.
7. **Settle.** Anyone can press it, once. It destroys what has to be destroyed and sends the rest of the prize back to the creator. After every ticket is paid, the contract holds exactly zero.

## The money

Let `s` be the ticket price, `h` the half that is lost (`s - floor(s / 2)`), `n` all tickets, `M` the opening answers, `g` the answers picked, and `P` the prize.

- **Room.** `P` is at least `10 * s`. A ticket or a new answer is refused when `(n + 1) * s > P`. The creator can add to the prize until the third period ends, and can't take it back out.
- **Wrong ticket:** `floor(s / 2)` back.
- **Right ticket:** `s` back, plus its share of the pot. The pot is `P - wrong * h`. Shares are weighted 3, 2 and 1 for the first, second and third period.
- **Limit** on that extra, per ticket: `cap(g) = max(0, (s * M * 9 / 10 - floor(s / 2) * (M - g) - s * g) / g)`. It makes "back every answer" lose at least 10%. `M` counts opening answers only, so junk answers can't raise it. In a grant round, `M` counts the opening people who agreed.
- **The creator's bill:** `min(P, max(h * n + max(0, cap(1) - h) * F, wrong * h + all extras paid))`, where `F` is the ticket count of the crowd's favourite. So the bill is the same whichever answer is picked.
- **Back to the creator:** `P` minus the bill.
- **Destroyed:** everything left: at least the lost halves and the same amount of the prize.
- **No pick by the decision date:** anyone can cancel. Every ticket is refunded in full and the whole prize is destroyed.
- **Nobody took part:** the whole prize goes back.

All sums are whole numbers in the token's smallest unit, rounded down. The order of the divisions is in `contracts/market/src/money.rs`, and `packages/core/src/money.ts` gives the same result to the last unit.

**Test values, tickets at 5, prize 255, 6 opening answers, 28 tickets, 10 right, all in the same period, the pick is the favourite:** winners share 95.00, wrong tickets get 45.00 back, 115.00 goes back to the creator, 90.00 is destroyed.
**Tickets at 100, prize 6,000, 8 opening answers, votes 3, 4, 1, 5, 2, 9, 2, 0:** the bill is 3,280 for every one of the eight picks.

## The seal

- Each round has its own key pair on BLS12-381 G1. The market stores the public key.
- To seal: random `r`, `R = r * G`, shared point `r * key`, pad = SHA-256(shared point, 96 bytes uncompressed, then the market address XDR, then the buyer address XDR). The sealed pick is the answer number as 4 big-endian bytes and 28 zero bytes, XORed with the pad.
- The buyer's address is in the pad, so a copied ticket is worthless to the copier. Refuse an `R` that is not on the curve or not in the subgroup.
- A pick counts only if that answer existed when the ticket was bought.
- A creator can never use the same round key twice. The factory refuses it.

## Grant rounds (optional)

The creator also locks a grant. Every answer is then a person or project with its own account. Someone on the opening list must agree with their own signature before the first period ends. Anyone else can add themselves, never someone else. Only one answer can be picked, it must have agreed, and picking it sends the grant in the same step. If the round is cancelled, the grant goes back to the creator.

## Limits in the contract

1. **Time** is in seconds, from the ledger. Each period lasts at least 15 seconds, the time to pick at least 60 seconds, the whole round at most 60 days.
2. **Text is on chain,** so no server is needed. In bytes: question 300, what people should know 1,800, creator's name 160, kind 20, photo name 32, an answer's title 200 and its "why" 900. The app allows 90, 600, 40, 60 and 280 letters. Two answers are the same if their titles match without capitals, spaces and punctuation.
3. **Tickets at once:** 1 to 20 in one purchase. Testnet can open 80 in one transaction, and the app opens 40. It pays 20 at a time, because each payment writes two events.
4. **Amounts** are at most 100 million dollars.
5. **The factory lists markets:** a total, one by number, and one creator's rounds.
6. **Stored data** is kept until the decision date plus 7 days, or 7 days if that is longer. Anyone can pay to keep it for longer with the network's own operation. An expired entry comes back when somebody pays to restore it, so no money is lost.
7. **Events:** opened, agreed, added, backed, raised, picked, unsealed, paid, cancelled, settled.
8. **A zero key is refused.** There is no admin, no upgrade and no owner withdrawal anywhere.

## What it can't promise

- A dishonest creator can still pick its own answer. It loses at least as much as honest backers lose together, not counting winnings they missed. It can't take their money, but it can waste half of it.
- Nobody can prove that two accounts belong to different people.
- Every ticket becomes public after the pick.
- Someone rich can fill a round to block others. It costs them half of what they put in, unless they are right.
- A creator who finds no useful answer still pays the bill.
- Answers are public and can't be deleted from the chain. The app can hide them.
- Testnet and test dollars only.
