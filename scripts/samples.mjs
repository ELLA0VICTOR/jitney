/**
 * The sample questions we open on Testnet so that a visitor finds every state. The people and the
 * companies are invented, and the app marks each one "Sample question, opened by us".
 */

/**
 * `buyers` is what each person backs, by answer number. `added` answers come from the first buyers,
 * and each one buys a ticket. `raise` is what the creator adds to the prize at the end.
 */
export const SAMPLES = [
  {
    id: "cart", state: "open", creator: "Kettle & Kerb", kind: "Places", photo: "cart",
    prize: 180, ticket: 5,
    question: "Where should our second coffee cart go?",
    about: "Our first cart is full every morning and we can afford one more. We listed the obvious spots. We want the one we have not thought of, and we would rather our competitors did not read the replies.",
    answers: [
      { title: "The ferry terminal", why: "Two boats an hour until ten at night, and the only drink there is a vending machine." },
      { title: "The university gate", why: "Steady all week, dead in the holidays. The 8 am queue would be long." },
      { title: "Bottom of the library steps", why: "Quiet, but the same people come back every single day." },
      { title: "Next to the bus park", why: "People wait there for twenty minutes with nothing to do." },
      { title: "Outside the cinema", why: "Two rushes a night, and both of them are cold and late." },
      { title: "The swimming pool", why: "Every parent there is holding a towel and wishing for a coffee." },
    ],
    added: [
      { title: "Inside the night market", why: "Four hundred people eat there on a Friday and nobody sells anything hot to drink." },
      { title: "Roof of the print works", why: "It opens to the public in spring. Whoever is up there first keeps it." },
    ],
    buyers: [[6, 6], [0], [3, 3], [1], [6], [5, 2]],
  },
  {
    id: "crop", state: "open", creator: "Long Acre Co-op", kind: "Business", photo: "harvest",
    prize: 300, ticket: 5,
    question: "Which crop should our co-op plant after the wheat?",
    about: "The wheat is in by August. We have sixty hectares, one combine and no irrigation on the east side. We plant whatever we pick.",
    answers: [
      { title: "Chickpeas", why: "Good for the soil, and two buyers have already asked." },
      { title: "Sunflowers", why: "They stand a dry autumn better than anything else on the list." },
      { title: "Winter barley", why: "The machines are set up for it." },
      { title: "Mustard", why: "Cheap seed, and it is out of the ground early." },
    ],
    added: [
      { title: "Leave half of it fallow", why: "The east side has not rested in nine years." },
    ],
    buyers: [[1, 1], [0], [3], [1], [2, 2], [0, 4]],
  },
  {
    id: "solar", state: "open", creator: "Millbrook Town Energy", kind: "Places", photo: "solar",
    prize: 500, ticket: 10,
    question: "Where should the town build its next solar array?",
    about: "The first array covers a third of the town. The budget allows one more, up to two megawatts, on land we already own.",
    answers: [
      { title: "The old quarry floor", why: "Flat, fenced, and nobody looks at it." },
      { title: "School roofs, all six", why: "The power is used right where it is made." },
      { title: "The closed landfill", why: "You cannot build anything else on it." },
      { title: "Along the bypass", why: "Nine kilometres of empty bank facing south." },
    ],
    added: [
      { title: "Over the station car park", why: "Shade for the cars, and the grid connection is already there." },
    ],
    buyers: [[2], [0, 0], [2, 2], [4], [1]],
  },
  {
    id: "room", state: "open", creator: "Friends of the Reading Room", kind: "Places", photo: "library",
    prize: 120, ticket: 2,
    question: "What should the old reading room become?",
    about: "The books move to the new building in spring. The hall is listed, so the shelves and the windows have to stay.",
    answers: [
      { title: "A repair workshop", why: "Benches fit between the shelves without moving anything." },
      { title: "Study rooms, open all night", why: "The nearest quiet table is an hour away by bus." },
      { title: "A small concert hall", why: "The echo in there is already right for strings." },
      { title: "The town archive", why: "It would keep the room exactly as it is." },
      { title: "A public kitchen", why: "There is water in the back room, and a hatch." },
    ],
    added: [
      { title: "A nursery", why: "Forty families are on the list." },
    ],
    buyers: [[2, 2], [0], [4, 4], [1], [5], [2]],
  },
  {
    id: "host", state: "waiting", creator: "Harbour Community Radio", kind: "People", photo: "microphone",
    prize: 240, ticket: 2,
    question: "Who should host the Saturday breakfast show?",
    about: "Five stand-ins have each had a turn since the summer. We pick one of them for the year.",
    answers: [
      { title: "The baker from slot two", why: "Laughs at the right moments, and never at the callers." },
      { title: "The retired ferry captain", why: "Knows every name on the coast." },
      { title: "The student with the records", why: "Best music by a distance." },
      { title: "The two sisters", why: "They disagree well." },
      { title: "The night nurse", why: "Wide awake at six, for real." },
    ],
    buyers: [[2, 2], [0, 0], [4], [0], [1], [2], [3]],
  },
  {
    id: "port", state: "open", creator: "Loom & Ladder", kind: "Business", photo: "port",
    prize: 100, ticket: 10, raise: 100,
    question: "Which port should we ship through next year?",
    about: "We import furniture, about forty containers a year. Our contract ends in March, and delays cost us more than the fees do.",
    answers: [
      { title: "Stay where we are", why: "You know the people. That is worth two days." },
      { title: "The northern port", why: "Slower road, but no queue at the gate." },
      { title: "The new inland terminal", why: "Rail all the way, and customs is done on site." },
    ],
    added: [
      { title: "Split it between two", why: "One strike should not stop the whole year." },
    ],
    buyers: [[2, 2], [0, 0], [2], [3, 3], [0, 1]],
  },
  {
    id: "grant", state: "open", creator: "Eastside Makers Fund", kind: "Grants", photo: "workshop",
    prize: 200, ticket: 5, grant: 500,
    question: "Which student project deserves the workshop grant?",
    about: "One project gets the bench, the tools and a mentor for a term. Picking a project also pays its team, in the same step. Every team here agreed to be listed.",
    answers: [
      { title: "A wheelchair ramp that folds flat", why: "It already works. It needs a lighter hinge." },
      { title: "Bricks from market waste", why: "They have stacked forty and none broke." },
      { title: "A braille label printer", why: "Costs less than a phone." },
      { title: "Fridge sensors for corner shops", why: "My aunt lost a freezer of fish last month." },
    ],
    buyers: [[1, 1], [0], [2], [1], [3]],
  },
  {
    id: "bus", state: "open", creator: "Night Line Riders", kind: "Places", photo: "nightbus",
    prize: 90, ticket: 1,
    question: "Which night bus route should we bring back first?",
    about: "Five routes were cut. The city will fund one of them for a trial of six months, and asked us which.",
    answers: [
      { title: "The hospital loop", why: "Shifts end at one in the morning. The last bus is at eleven." },
      { title: "Harbour to the airport", why: "Every early flight needs a taxi now." },
      { title: "The university line", why: "It was full every weekend it ran." },
      { title: "Eastside, via the market", why: "Traders start at four." },
    ],
    added: [
      { title: "The ring road", why: "It touches all the others." },
    ],
    buyers: [[2, 2], [0, 0], [2], [3], [4, 1], [0]],
  },
  {
    id: "beans", state: "open", creator: "Kettle & Kerb", kind: "Business", photo: "beans",
    prize: 30, ticket: 3, raise: 30,
    question: "Which beans should we roast this winter?",
    about: "We buy one lot for the season and sell it until it runs out. Four samples are on our bench.",
    answers: [
      { title: "The washed Ethiopian", why: "Light, and it survives milk better than you expect." },
      { title: "The Sumatran", why: "It is winter. People want something heavy." },
      { title: "A blend of the last two years", why: "Regulars still ask for it." },
      { title: "The decaf nobody expects", why: "Half of your evening trade would switch." },
    ],
    buyers: [[0, 0], [1], [2, 2], [0, 3], [1, 3], [0]],
  },
  {
    id: "film", state: "picked", creator: "The Aisle Cinema", kind: "Business", photo: "cinema",
    prize: 40, ticket: 4, picks: [1],
    question: "Which film should open our winter season?",
    about: "One screen, two hundred seats, and a first night we would like to fill.",
    answers: [
      { title: "The ferry documentary", why: "Half the town is in it." },
      { title: "The silent one, with a live pianist", why: "You cannot get that at home." },
      { title: "An evening of short films", why: "Something for everyone to argue about." },
      { title: "Let the audience vote on the night", why: "They come early and they stay." },
    ],
    buyers: [[1, 1], [0], [2, 2], [3], [0, 2], [1]],
  },
  {
    id: "street", state: "picked", creator: "City Walks Group", kind: "Places", photo: "street",
    prize: 35, ticket: 3, picks: [0],
    question: "Which street should go car-free on Sundays?",
    about: "The council gave us one street and one summer to show that it works.",
    answers: [
      { title: "Station Parade", why: "The buses already go round it." },
      { title: "The market street", why: "Traders would put tables out." },
      { title: "The hill road", why: "Cyclists would come from everywhere." },
    ],
    buyers: [[0, 0], [1], [2], [0, 1], [0, 2]],
  },
  {
    id: "letter", state: "refunded", creator: "A resident", kind: "People", photo: "newspaper",
    prize: 25, ticket: 2,
    question: "What should the neighbourhood paper cover first?",
    about: "One sheet through every door, once a month. The first one has to get read.",
    answers: [
      { title: "Who owns the empty shops", why: "Everyone asks. Nobody has looked it up." },
      { title: "The school crossing", why: "It has been about to happen for four years." },
      { title: "A map of every bench", why: "Useful on day one." },
    ],
    buyers: [[0, 0], [1], [2, 2]],
  },
];
