# Market evidence

We did not interview users. This is desk research.

## What happens when someone drops out

| Source | Read | What it reports |
| --- | --- | --- |
| [Group Airbnb organizer's post](https://www.reddit.com/r/AmItheAsshole/comments/1daoq26/aita_for_asking_for_contribution/) | 2026-12-22 | The writer says they prepaid for a place for four people. After two friends backed out, the writer asked them to pay, find replacements, or help cover the difference for new accommodation. |
| [Annual group trip participant's post](https://www.reddit.com/r/AITAH/comments/1iw2u03/friend_cancelled_day_before_annual_girls_trip_and/) | 2026-12-22 | The writer says a participant who had yet to pay cancelled the day before the trip. The remaining group split her share. With more notice they could have booked a smaller place. |

These posts describe two incidents. They give us examples to design for. They cannot tell us how often the problem happens or whether people would use Jitney.

## Existing products

| Source | Read | What it covers and where Jitney differs |
| --- | --- | --- |
| [Kickstarter's explanation of all-or-nothing funding](https://updates.kickstarter.com/why-is-funding-all-or-nothing/) | 2026-12-22 | A project sets a goal and a deadline. Funds are released if it hits the goal. The workflow addresses funding a project. Jitney has to pick a group size and calculate a share each rider can afford. |
| [WeTravel payment plans](https://help.wetravel.com/en/articles/1270486-payment-plans-how-they-work-setup) and [refund requests](https://help.wetravel.com/en/articles/7053111-how-do-i-cancel-my-booking-and-or-request-a-refund) | 2026-12-22 | WeTravel collects package payments through installments or in full. Its help center directs refund requests to the organizer. Jitney uses a fixed group quote and computes what each rider can claim from escrow after the deadline. |

## Event groups using on-chain dollars

| Source | Read | What it reports |
| --- | --- | --- |
| [Decaf's IAS conference case study](https://www.decaf.so/blog/stablecoin-disbursements-ngos) | 2026-12-22 | The International AIDS Society distributed scholarship stipends in USDC on Stellar for its 2025 conference in Kigali. Recipients could hold the funds in Decaf or withdraw them locally. |
| [Rise In's Stellar Builder Day İzmir recap](https://www.risein.com/blog/stellar-builder-day-izmir-bringing-stellar-to-local-developers) | 2026-12-22 | The event team put its community bounty budget in USDC escrow. A participant was paid after review and the unused budget returned to the funder. The recap links to the on-chain transfer. |

## First user and adoption risk

Our first user hypothesis is a Stellar meetup or hackathon organizer booking one shuttle at a fixed quote for a small group that already uses Stellar wallets. A spreadsheet can track promises and transfers. Jitney holds pledges directly, settles an affordable share against each rider's own limit, and makes the result and refund receipts visible to everyone. The biggest reason the organizer might stay with bank transfers is that riders or the driver may prefer familiar local payments. We have yet to test whether the escrow solves enough of their problem to justify the wallet steps.
