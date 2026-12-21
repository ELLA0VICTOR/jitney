import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { expect, test } from "vitest";

test.skipIf(process.env.JITNEY_TESTNET !== "1")("settles all demo trips on Testnet", async () => {
  const root = fileURLToPath(new URL("../../..", import.meta.url));
  const { stdout } = await promisify(execFile)(process.execPath, ["scripts/demo.mjs"], {
    cwd: root,
    timeout: 600_000,
  });
  expect(stdout).toContain("Trip A · 5 seated · 60 JNY paid · 24 JNY refunded");
  expect(stdout).toContain("Trip B · 0 seated · 0 JNY paid · 52 JNY refunded");
  expect(stdout).toContain("Trip C · 3 seated · 30 JNY paid · 12 JNY refunded");
}, 610_000);
