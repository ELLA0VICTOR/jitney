/**
 * The worked example on the landing page. It is invented, and the page says so. Its sums come from
 * the same money rule as every real market.
 */
import { settlement, type Settlement } from "@market/core";
import { UNIT } from "../lib/format.ts";
import type { Drawing } from "./art.tsx";

export function hash(text: string): number {
  let value = 2_166_136_261;
  for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16_777_619);
  return value >>> 0;
}

interface SampleAnswer { name: string; art: Drawing; votes: number }

const answers: SampleAnswer[] = [
  { name: "The ferry terminal", art: "ferry", votes: 3 },
  { name: "The university gate", art: "gate", votes: 4 },
  { name: "Bottom of the library steps", art: "steps", votes: 1 },
  { name: "Next to the bus park", art: "bus", votes: 5 },
  { name: "Outside the cinema", art: "cinema", votes: 2 },
  { name: "The swimming pool", art: "pool", votes: 1 },
  { name: "Inside the night market", art: "night", votes: 9 },
  { name: "Roof of the print works", art: "roof", votes: 2 },
];

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ234567";
function sampleAddress(seed: string): string {
  const value = hash(seed);
  const letter = (at: number) => LETTERS[(value >>> (at * 4)) % 30];
  return `G${letter(0)}${letter(1)}${letter(2)}...${letter(3)}${letter(4)}${letter(5)}${letter(6)}`;
}

const DAYS = 7;
const HOURS_LEFT = 100;
const HOURS_RUN = DAYS * 24 - HOURS_LEFT;

/** The sample tickets in the order they were bought. */
const mixed = answers.flatMap(({ votes }, answer) => Array.from({ length: votes }, () => answer))
  .map((answer, index) => ({ answer, order: hash(`cart${index * 31}`) }))
  .sort((left, right) => left.order - right.order);

export const tickets = mixed.map(({ answer }, index) => {
  const boughtAt = ((index + 0.6) / mixed.length) * HOURS_RUN;
  const period = boughtAt < DAYS * 8 ? 0 : boughtAt < DAYS * 16 ? 1 : 2;
  return { answer, period: period as 0 | 1 | 2, who: sampleAddress(`cart${index}`) };
});

export const sample = {
  question: "Where should our second coffee cart go?",
  by: "Kettle & Kerb",
  prize: 180n * UNIT,
  price: 5n * UNIT,
  openings: 6,
  answers,
};
export const total = tickets.length;
export const votes = answers.map((answer) => answer.votes);
export const favourite = votes.indexOf(Math.max(...votes));
export const addedBy = (answer: number) => tickets.find((ticket) => ticket.answer === answer)?.who;

/** The whole settlement if this answer is picked. */
export function settled(answer: number): Settlement {
  const won: [number, number, number] = [0, 0, 0];
  for (const ticket of tickets) if (ticket.answer === answer) won[ticket.period] += 1;
  return settlement({
    ticket: sample.price, prize: sample.prize, base: sample.openings, picked: 1,
    tickets: total, favourite: Math.max(...votes), won,
  });
}

/** The earliest period in which somebody bought this answer. */
export const firstPeriod = (answer: number) =>
  Math.min(...tickets.filter((ticket) => ticket.answer === answer).map(({ period }) => period)) as 0 | 1 | 2;
export const hasPeriod = (answer: number, period: number) =>
  tickets.some((ticket) => ticket.answer === answer && ticket.period === period);
