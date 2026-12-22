/**
 * Breaks one rule of the market at a time, in a copy, and shows that a test notices. A rule whose
 * test still passes is not protected, and this script then exits with an error.
 */
import { spawn } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const TESTS = ["rounds", "refusals", "attacks", "grants"];

const RULES = [
  {
    name: "a wrong ticket also destroys as much of the prize", file: "money.rs",
    from: "let pot = self.prize - self.wrong() * self.half_lost();", to: "let pot = self.prize;",
    // The bill would hide it, so the bill forgets the matching part as well.
    also: ["let actual = self.wrong() * self.half_lost() + self.extras();", "let actual = self.extras();"],
  },
  {
    name: "the bill is the same whichever answer is picked", file: "money.rs",
    from: "favourite.max(actual).min(self.prize)", to: "{ let _ = favourite; actual.min(self.prize) }",
  },
  {
    name: "tickets stop when the prize is covered", file: "state.rs",
    from: "(tickets as i64 + count as i64) * self.ticket <= self.prize", to: "{ let _ = (tickets, count); true }",
  },
  {
    name: "winnings have a limit", file: "money.rs",
    from: ".min(self.limit(self.picked))", to: "",
  },
  {
    name: "a wrong ticket gets half back", file: "money.rs",
    from: "self.ticket / 2", to: "self.ticket",
  },
  {
    name: "the buyer's address is part of the seal", file: "seal.rs",
    from: "bytes.append(&buyer.to_xdr(env));", to: "let _ = buyer;",
  },
  {
    name: "a ticket can only back an answer that existed", file: "opening.rs",
    from: ".filter(|answer| *answer < ticket.answers)", to: "",
  },
];

function run(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let output = "";
    child.stdout.on("data", (text) => { output += text; });
    child.stderr.on("data", (text) => { output += text; });
    child.on("error", reject);
    child.on("close", (status) => resolve({ status, output }));
  });
}

async function breakRule({ name, file, from, to, also }, folder) {
  const path = join(folder, "contracts", "market", "src", file);
  const good = await readFile(path, "utf8");
  let bad = good;
  for (const [before, after] of [[from, to], ...(also ? [also] : [])]) {
    if (bad.split(before).length !== 2) throw new Error(`${name}: the line to break was not found once in ${file}`);
    bad = bad.replace(before, after);
  }
  await writeFile(path, bad);
  try {
    const built = await run("stellar", ["contract", "build", "--package", "market"], { cwd: folder });
    if (built.status !== 0) throw new Error(`${name}: the broken contract did not compile\n${built.output}`);
    // The tests are the ones already built. They only load another contract file.
    const env = { ...process.env, WASM_DIR: join(folder, "target", "wasm32v1-none", "release") };
    const results = await Promise.all(TESTS.map((test) =>
      run("cargo", ["test", "--quiet", "--locked", "--package", "market", "--test", test], { cwd: root, env })));
    return results.flatMap(({ output }) => [...output.matchAll(/^test (\S+) ... FAILED|^---- (\S+) stdout/gm)].map((found) => found[1] ?? found[2]));
  } finally {
    await writeFile(path, good);
  }
}

const folder = await mkdtemp(join(tmpdir(), "market-broken-"));
let unprotected = 0;
try {
  for (const part of ["Cargo.toml", "Cargo.lock", "contracts"]) await cp(join(root, part), join(folder, part), { recursive: true });
  await run("cargo", ["test", "--locked", "--package", "market", "--no-run"], { cwd: root });
  const whole = await run("stellar", ["contract", "build", "--locked"], { cwd: folder });
  if (whole.status !== 0) throw new Error(whole.output);
  for (const rule of RULES) {
    const caught = [...new Set(await breakRule(rule, folder))];
    if (!caught.length) unprotected += 1;
    console.log(`${caught.length ? "CAUGHT" : "MISSED"}  ${rule.name}\n        ${caught.join(", ") || "no test failed"}`);
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
console.log(unprotected ? `${unprotected} rules are not protected` : `All ${RULES.length} broken rules were caught`);
process.exitCode = unprotected ? 1 : 0;
