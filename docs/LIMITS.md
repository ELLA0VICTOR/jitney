# Limits

## What the market can't promise

- **A dishonest creator can pick its own answer.** It loses at least as much as honest backers lose together, not counting winnings they missed. It can't take their money, but it can waste half of it.
- **Two accounts can belong to one person.** Nobody can prove otherwise. The app warns after a pick when most winning tickets came from accounts less than a day old. Someone patient can wait a day.
- **Every ticket becomes public after the pick.** That is how anyone can check the count.
- **Someone rich can fill a question to keep others out.** It costs them half of what they put in, unless they are right. The creator can make room again by adding to the prize.
- **A creator who finds no useful answer still pays the bill.**
- **Answers are public and can't be deleted from the chain.** The app can hide them, with the list in `apps/web/src/lib/hidden.json`.
- **A winner never gets the whole prize.** Winnings have a limit, which the app shows beside every prize. The unused part goes back to the creator.
- **Testnet and test dollars only.** The contracts have not been audited. `npm audit` lists 29 advisories in outside packages, 8 of them high.

## What depends on your device

- **Your own picks are written down in one browser.** On another device your tickets are still yours and still get paid, but the app can't say what they back until the pick.
- **Demo accounts live in one browser.** Clear its data and they are gone. If a creator's account is gone, nobody can pick, so backers get a full refund and the prize is lost.
- **The key comes from the creator's signature.** The app checks before it locks anything that the wallet signs the same message the same way twice. A wallet that can't do that can't be used to ask.

## What depends on Testnet

- **Speed.** A step usually takes 5 to 10 seconds. Opening, paying and settling are separate transactions, sent by whoever presses the button. If they stop halfway, anyone can press Continue.
- **Price.** Storage on Testnet is expensive now. Opening a question with four answers costs about 130 free test XLM, one ticket about 17, and a question that runs for a month about 1,000. A whole practice round costs about 240, and friendbot gives 10,000. Actions above the ordinary limit of 429 XLM are sent as a fee-bump transaction, and a connected wallet is asked first.
- **Memory.** Testnet forgets stored data after a while. A question stays until 7 days after its decision date. An account's test dollars stay for 7 days after they were last used. After that they come back when they are used again, but until then the app shows them as zero. We pay to keep our own contracts and sample questions until late January 2027.
- **Receipts.** Testnet's servers list about a week of transactions. Older ones are on stellar.expert.
- **Resets.** Testnet is wiped from time to time, and every question goes with it. `npm run deploy` and `npm run seed` put everything back.
- **Account age.** It is read from Horizon. If Horizon doesn't answer or doesn't know, the app says the age is unknown.
