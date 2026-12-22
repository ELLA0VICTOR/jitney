import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

export function stellar(...args) {
  const result = spawnSync("stellar", args, { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`stellar ${args.join(" ")} exited ${result.status}`);
}

export async function generateBindings() {
  const scratch = await realpath(tmpdir());
  const temporary = await mkdtemp(join(scratch, "market-bindings-"));
  const target = join(root, "packages", "bindings");
  await mkdir(target, { recursive: true });
  try {
    for (const [name, wasm] of [["market", "market"], ["desk", "desk"], ["demo-token", "demo_token"]]) {
      const generated = join(temporary, name);
      stellar("contract", "bindings", "typescript", "--wasm",
        join(root, "target", "wasm32v1-none", "release", `${wasm}.wasm`),
        "--output-dir", generated);
      const source = await readFile(join(generated, "src", "index.ts"), "utf8");
      const tidy = source.split(/\r?\n/).map((line) => line.trimEnd()).join("\n").trimEnd();
      await writeFile(join(target, `${name}.ts`), `${tidy}\n`);
    }
  } finally {
    const resolved = await realpath(temporary);
    if (dirname(resolved) === scratch) await rm(resolved, { recursive: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await generateBindings();
}
