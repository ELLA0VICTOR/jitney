/**
 * Writes the product's name and addresses, kept once in packages/core/src/name.ts, into the README.
 * `--check` changes nothing and fails if the README is behind.
 */
import { readFile, writeFile } from "node:fs/promises";
import { NAME, REPO, SITE } from "../packages/core/src/name.ts";

const file = new URL("../README.md", import.meta.url);
const text = await readFile(file, "utf8");
const parts = {
  title: `# ${NAME}`,
  live: `**Live on Stellar Testnet: [${new URL(SITE).host}](${SITE})**`,
  clone: `\`\`\`sh\ngit clone ${REPO}.git\ncd ${REPO.split("/").at(-1)}\nnpm install\nnpm run demo\n\`\`\``,
  links: `Shortcuts: [Try it in a minute](${SITE}/try) · [Try to cheat](${SITE}/cheat) · [Every market](${SITE}/markets) · [Rules and limits](${SITE}/limits)`,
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
