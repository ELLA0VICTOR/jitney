# Submission

Text for the DoraHacks form of Stellar Hacks: Full Orbit. The form could not be read without signing in, so the headings below are ours and may not match its field names.

## Name

Maven

## One line

Ask a question, lock a prize behind it, and read the crowd's sealed answers before your rivals do.

## Description

Some questions are expensive to ask in public. If a cinema polls the town about its opening film, every other cinema reads the result. Maven is an opportunity market: the person who asks can act on the answer, so they pay to hear it first.

A creator asks a question and locks a prize. Anyone backs an answer with sealed tickets, or adds the answer nobody thought of. Everyone sees who joined, and only the creator can read what they backed. When the creator picks, the contract itself opens every ticket in public, counts them and pays. A right ticket gets its price back and winnings. A wrong ticket gets half back. The unused part of the prize goes back to the creator, and the contract ends on zero.

It is for a person or team that must choose something and doesn't want rivals to see what the crowd thinks. We have no users yet. The questions in the app are samples we opened, and they say so.

A judge needs no wallet. "Try it in a minute" plays a whole round on Testnet in about two minutes. "Try to cheat" runs three real attacks, and each one loses money.

## What is new

- The contract opens the sealed tickets and does the counting. Nobody has to trust the creator's count, or ours.
- A ticket is sealed to its buyer and its question, so a copied ticket opens to nonsense.
- Half of a wrong ticket is destroyed, with as much of the prize. The creator pays the same bill whichever answer they pick, so picking dishonestly never saves money.
- Winnings have a limit, so backing every answer always loses. The app shows that limit beside every prize.
- Paradigm proposed opportunity markets, and Bench built an early one. The README compares this project with Bench and with ScoutX.

## How Stellar is used

- Contracts written in Rust with soroban-sdk: a factory, one market contract for each question, and a test dollar.
- Stellar's built-in BLS12-381 functions check the creator's key and open the tickets inside the contract. One Testnet transaction opened 80.
- Contract events feed the receipts page, where every step links to its transaction.
- The creator's key is made from a signed message, so it is never stored.
- Fee-bump transactions pay for calls above the ordinary fee limit.

## Links

- Live app: https://maven-on-stellar.vercel.app
- Try it in a minute: https://maven-on-stellar.vercel.app/try
- Try to cheat: https://maven-on-stellar.vercel.app/cheat
- Source code: https://github.com/ELLA0VICTOR/maven
- 80 tickets opened in one transaction: https://stellar.expert/explorer/testnet/tx/110c64e652c02b3f7d4ff666721343ea067bd228fcb864046fd7b392d7ea42db
- Demo video: https://youtu.be/udjwaVbIirg

## Contract addresses, Stellar Testnet

- Factory: `CC2Q6LQ546XFJJH5RXGOIX54GHNFRXZKVFUY7AQEBE26LSA3SUJGAEQ3`
- Test dollar: `CDUJHT5UIPEMS45Z653FKBVR65OUYJZKSSPKQL5HHU67SFC3OAOSDLJP`
- Market code hash: `be97c7c6e1476db40ea5ab431fc17de6209762c366e1e713cc07d7ff94f37e78`

## How to run it

Node 22.18 or newer is enough:

```sh
git clone https://github.com/ELLA0VICTOR/maven.git
cd maven
npm install
npm run demo
```

It plays five real rounds on Testnet in three to five minutes and exits with an error if a balance is off.

## Known limits

- A dishonest creator can still pick its own answer. It loses at least as much as honest backers lose together, not counting winnings they missed.
- Nobody can prove that two accounts belong to different people. The app warns when most winning tickets came from new accounts.
- Every ticket becomes public after the pick.
- Someone rich can fill a question to keep others out. It costs them half of what they put in, unless they are right.
- Testnet and test dollars only. The contracts have not been audited.

## Earlier work in the same repository

The repository also holds an earlier project, Jitney, at tag v1.0.0. Its first commit is from December 21, 2026. Maven's contracts and app were written from December 22, 2026.
