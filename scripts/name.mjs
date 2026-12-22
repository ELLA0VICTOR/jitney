/**
 * Writes the product's name and addresses, kept once in packages/core/src/name.ts, into the README.
 * `--check` changes nothing and fails if the README is behind.
 */
import { readFile, writeFile } from "node:fs/promises";
import { NAME, REPO, SITE } from "../packages/core/src/name.ts";

const file = new URL("../README.md", import.meta.url);
const text = await readFile(file, "utf8");
const FINISHED = "CBZRHLE456LV2MJX2OMW23H77UBEQLVPZDN5G7PAE5JPH5SQPVPYSLE4";
const link = (path, name) => `<a href="${SITE}${path}">${name}</a>`;
const parts = {
  title: `<p align="center"><img src="apps/web/public/favicon.svg" width="96" height="96" alt="${NAME} logo" /></p>\n\n<h1 align="center">${NAME}</h1>\n\n<p align="center"><a href="${REPO}/actions/workflows/ci.yml"><img src="${REPO}/actions/workflows/ci.yml/badge.svg?branch=main" alt="Checks on the main branch" /></a></p>`,
  live: `<p align="center"><strong>Live: ${link("", new URL(SITE).host)}</strong><br />\n${link("/try", "Try it in a minute")} · ${link("/cheat", "Try to cheat")} · ${link("/markets", "Every market")} · ${link("/limits", "Rules and limits")}</p>`,
  steps: [
    `1. **Play a round.** Open [Try it in a minute](${SITE}/try) and follow the yellow button. You back an answer, look at it as a passer-by who sees only scrambled bytes, then become the creator and pick. The contract opens every ticket, pays everyone and ends on zero.`,
    `2. **Try to cheat.** Open [Try to cheat](${SITE}/cheat) and press **Run this attack** on any of the three: a creator who picks its own answer, fake accounts that push one answer, and a copied ticket. Each one loses money.`,
    "3. **Look at the proof.** Open [the transaction](https://stellar.expert/explorer/testnet/tx/110c64e652c02b3f7d4ff666721343ea067bd228fcb864046fd7b392d7ea42db) that opened 80 sealed tickets at once.",
  ].join("\n"),
  sample: `[Open this sample](${SITE}/m/${FINISHED}), see [its receipts](${SITE}/m/${FINISHED}/receipts), or back an answer in [one that is still open](${SITE}/markets).`,
  clone: `\`\`\`sh\ngit clone ${REPO}.git\ncd ${REPO.split("/").at(-1)}\nnpm install\nnpm run demo\n\`\`\``,
};
let next = text.replace(/\r\n/g, "\n");
for (const [name, content] of Object.entries(parts)) {
  const place = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(<!-- /${name} -->)`);
  if (!place.test(next)) throw new Error(`README.md has no place marked ${name}`);
  next = next.replace(place, (_, start, end) => `${start}\n${content}\n${end}`);
}
if (next === text.replace(/\r\n/g, "\n")) console.log("The README is up to date.");
else if (process.argv.includes("--check")) {
  console.error("The README has another name or address than packages/core/src/name.ts. Run npm run name.");
  process.exitCode = 1;
} else {
  await writeFile(file, next);
  console.log("The README now matches packages/core/src/name.ts.");
}
