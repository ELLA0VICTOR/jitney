# Changelog

## 2.0.0

A new product: opportunity markets with sealed tickets on Stellar Testnet. New contracts, a new web app, and new scripts that play whole rounds against the real network.

### What was checked

- 55 contract tests pass on the compiled contracts, and each of seven rules broken on purpose makes a test fail.
- The larger Testnet check passed on 22 December 2026: 15 checks, 61 transactions, and 80 tickets opened in one transaction.
- `npm run demo` passed from this repository: five rounds, 58 transactions, every balance exact and every contract left with zero.
- On the live site, Try it in a minute took 1 min 56 s on a phone screen and 1 min 57 s on a desktop screen. It cost about 242 of the 10,000 free test XLM. The three attacks cost between 228 and 273 each where it was measured.
- Asking, adding an answer, backing, filling a question, adding to the prize, picking, collecting and a full refund were all played through the app's own buttons. A stand-in for the Varial wallet (formerly Freighter) was used to test the wrong network, a refused signature and a purchase.
- All three attacks were run again on the live site on a phone and a desktop screen, six runs at once, and every attack failed as it should.
- After the prize wording changed, a full round and all three attacks were played again on the live site, signed out, at 390 and 1440 pixels wide. With everything running at once, the rounds took 2 min 5 s and 2 min 45 s.
- A new clone on Windows installed, passed all 55 contract tests, the web checks and the build, and `npm run demo` passed five of five rounds.
- All 69 markets finished by then hold exactly zero.
- With Testnet blocked the app says so and recovers with one press. With every answer 7 seconds late, a question still opened, after 25 seconds.

### Prize wording

- The market page used to say that the whole prize was waiting for the right answer. It now says how much is locked. Beside every prize the app shows the most that one right ticket can earn, and that the unused part goes back to the creator. A test checks the figure on more than 400 shared cases.
- Two sample questions, the beans and the port, got a bigger prize so that visitors find room in them.

### Known and left alone

- `npm audit` lists 29 advisories in outside packages, 8 of them high. The suggested fix forces version changes that could break connecting a wallet, so it was not applied.
- The open questions on the live site were opened by us and are labelled as samples.

### Contract size and cost

| | Before | After |
|---|---|---|
| Market code | 28,576 bytes, 6,635 XLM to upload | 20,558 bytes, 4,997 XLM |
| Factory code | 6,082 bytes, 1,567 XLM | 4,240 bytes, 1,188 XLM |
| Test dollar code | 6,149 bytes, 1,681 XLM | 5,854 bytes, 1,548 XLM |

The first column is a simulation, the second is what Testnet charged. The whole deployment cost 7,745 test XLM.

### Different from the first plan

- A question's data is kept for 7 days after its decision date, not 60, because storage on Testnet is expensive.
- `add` has no separate account to pay: you can only add yourself. The contract has no view functions, because the app reads its storage. Amounts stop at 100 million dollars, and one purchase at 20 tickets.
- The market side has a new look: solid cards, a featured question, one envelope for every ticket and a yellow footer. The landing page keeps the approved design, apart from its footer links and note.
- Asking has two extra choices: the name people see, and a length of 10 minutes.

## 1.0.0

The earlier project in this repository, Jitney, is at tag v1.0.0. Its last version is on the branch jitney-latest.
