// Run from the repository root. This captures the app by making real Stellar Testnet transactions.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as testnet from "../../../scripts/testnet.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const output = resolve(root, "docs/screens");
const base = process.env.JITNEY_SCREEN_URL || "http://127.0.0.1:4181";
const modulePath = process.env.JITNEY_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : "playwright").catch((cause) => {
  throw new Error("Install Playwright or set JITNEY_PLAYWRIGHT_MODULE to its index.mjs.", { cause });
});
const config = await testnet.readDeployment();
const sizes = [
  ["d", 1440, 900],
  ["t", 1024, 900],
  ["m", 390, 844],
];

async function capture(page, name) {
  await page.evaluate(() => document.fonts.ready);
  for (const [size, width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    const layout = await page.evaluate(() => ({
      overflows: document.documentElement.scrollWidth > innerWidth,
      main: document.querySelector(".main").getBoundingClientRect().toJSON(),
      primary: [...document.querySelectorAll(".main .btn-y")].filter((button) => button.getClientRects().length).length,
    }));
    assert.equal(layout.overflows, false, `${name} overflows at ${width}px`);
    assert.equal(layout.main.width, width - (width > 900 ? 236 : 0), `${name} does not fill the available width`);
    assert.equal(layout.primary, 1, `${name} does not have one yellow primary button`);
    const filename = `app-${size}-${name}.png`;
    await page.screenshot({ path: resolve(output, filename), fullPage: size !== "d", animations: "disabled" });
    console.log(`${new URL(page.url()).pathname} → docs/screens/${filename} (${width} × ${height})`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function waitFor(selector, page, timeout = 45_000) {
  await page.locator(selector).first().waitFor({ timeout });
}

async function wallet(page, name) {
  await page.locator(".wal-btn").click();
  await page.locator(".menu").getByRole("button", { name: new RegExp(`^${name}(?:\\s|$)`) }).click();
}

async function totals(page, balance, locked, ready) {
  for (const [label, value] of [["Balance", balance], ["Locked in trips", locked], ["Ready to claim", ready]]) {
    await page.locator(".wrow").filter({ hasText: label }).getByText(`${value} JNY`, { exact: true }).waitFor({ timeout: 45_000 });
  }
}

function button(page, name) {
  return page.getByRole("button", { name, exact: true });
}

function tripId(page) {
  return BigInt(new URL(page.url()).pathname.split("/").at(-1));
}

async function journey(browser) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(base + "/app");
  await waitFor(".tgrid a.tcard", page);
  await wallet(page, "Rider 5");
  await button(page, "Get test JNY").click();
  await totals(page, 100, 0, 0);
  await capture(page, "trips");

  await page.locator(".head-a").getByRole("link", { name: "Start a trip" }).click();
  await waitFor(".prev .seat", page);
  await capture(page, "new");
  await button(page, "15 min").click();
  assert.equal(await button(page, "30 min early").isDisabled(), true);
  await button(page, "10 min early").click();
  assert.equal(await button(page, "10 min early").getAttribute("aria-pressed"), "true");
  await page.locator(".nav").getByRole("link", { name: /^Trips/ }).click();

  await button(page, "Try it").click();
  await page.waitForURL(/\/t\/\d+\?cap=12$/, { timeout: 180_000 });
  const id = tripId(page);
  await waitFor('[data-action-state="join"]', page);
  assert.equal(await page.getByRole("textbox", { name: "Your max in JNY" }).inputValue(), "12");
  await page.locator(".filled").getByText("3 of 5", { exact: true }).waitFor();
  await page.locator(".out").getByText("5 seats at 12 JNY each.", { exact: true }).waitFor();
  await capture(page, "trip");

  await button(page, "Lock 12 JNY").click();
  await waitFor('[data-action-state="joined"] .tx a', page);
  await totals(page, 88, 12, 0);
  await capture(page, "joined");

  await button(page, "Take my money back").click();
  await waitFor('[data-action-state="join"]', page);
  await totals(page, 100, 0, 0);
  await button(page, "Lock 12 JNY").click();
  await waitFor('[data-action-state="joined"]', page);
  await totals(page, 88, 12, 0);
  console.log(`Trip ${id}: Rider 5 locked 12, took 12 back, and locked again. Wallet totals matched each change.`);

  await waitFor('[data-action-state="closing"]', page, 210_000);
  await waitFor('[data-action-state="closing"] button:not(:disabled)', page, 120_000);
  await capture(page, "closing");
  await button(page, "Settle the trip").click({ timeout: 120_000 });
  await waitFor('[data-action-state="nothing"]', page);
  await totals(page, 88, 0, 0);

  await wallet(page, "Rider 1");
  await totals(page, 80, 0, 8);
  await waitFor('[data-action-state="claim"]', page);
  await capture(page, "settled");
  await button(page, "Claim 8 JNY").click();
  await waitFor('[data-action-state="claimed"] .tx a', page);
  await totals(page, 88, 0, 0);
  const readBalance = async () => {
    const pledges = await testnet.read(null, config.jitney.id, "get_pledges", testnet.tripId(id));
    return testnet.read(null, config.token.id, "balance", testnet.address(pledges[0].rider));
  };
  const claimed = await readBalance();
  assert.equal(claimed, testnet.jny(88));
  await button(page, "Try claiming again").click();
  await page.getByRole("alert").getByText("Already claimed. The contract rejected the second claim and nothing moved.", { exact: true }).waitFor();
  assert.equal(await readBalance(), claimed);
  await capture(page, "claimed");

  await page.locator(".head-a").getByRole("link", { name: "Receipts", exact: true }).click();
  await waitFor(".receipt-table tbody tr", page);
  const events = await testnet.tripEvents(config.jitney, id);
  for (const [name, count] of [["pledged", 6], ["withdrawn", 1], ["closed", 1], ["claimed", 1]]) {
    assert.equal(events.filter((event) => event.name === name).length, count);
  }
  assert.equal(await page.locator(".receipt-table a.ext").count(), events.length);
  console.log(`Trip ${id}: settled, paid 60 JNY, claimed 8 JNY, rejected the second claim without moving funds, and showed ${events.length} RPC receipts.`);
  for (const event of events.filter((event) => event.name === "closed" || event.name === "claimed"))
    console.log(event.name, event.ledger, event.hash);
  await capture(page, "receipts");
  await page.locator(".nav").getByRole("link", { name: "About", exact: true }).click();
  await capture(page, "about");
  await page.close();
}

async function unfundedJourney(browser) {
  // Start a short-lived Testnet trip so this check needs no 15-minute form wait.
  // Pledging, settling and claiming use the browser's own demo wallets.
  const receipts = [];
  const organizer = await testnet.fundedAccount("Unfunded screenshot organizer", receipts);
  const now = await testnet.chainTime();
  const id = await testnet.makeTrip(organizer, organizer, config, {
    quote: testnet.jny(60), capacity: 5, lockTime: now + 110, deadline: now + 115, title: "Team apartment",
  }, receipts);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await page.goto(base + `/t/${id}?cap=12`);
  for (const name of ["Rider 1", "Rider 2"]) {
    await wallet(page, name);
    await page.getByRole("textbox", { name: "Your max in JNY" }).fill("20");
    await button(page, "Lock 20 JNY").click();
    await waitFor('[data-action-state="joined"]', page);
  }
  await wallet(page, "Rider 6");
  await page.getByRole("textbox", { name: "Your max in JNY" }).fill("12");
  await button(page, "Lock 12 JNY").click();
  await waitFor('[data-action-state="joined"]', page);
  await totals(page, 88, 12, 0);
  await button(page, "Settle the trip").click({ timeout: 140_000 });
  await waitFor('[data-action-state="claim"]', page);
  await totals(page, 88, 0, 12);
  await capture(page, "unfunded");
  await button(page, "Claim 12 JNY").click();
  await waitFor('[data-action-state="claimed"]', page);
  await totals(page, 100, 0, 0);
  const pledges = await testnet.read(null, config.jitney.id, "get_pledges", testnet.tripId(id));
  const pledge = pledges.find((rider) => rider.cap === testnet.jny(12));
  assert.equal(pledge.charge, 0n);
  assert.equal(pledge.refund, testnet.jny(12));
  assert.equal(pledge.claimed, true);
  console.log(`Trip ${id}: remained unfunded and Rider 6 claimed the full 12 JNY.`);
  await page.close();
}

let server;
let browser;
try {
  if (!process.env.JITNEY_SCREEN_URL) {
    server = spawn(process.execPath, [
      resolve(root, "node_modules/vite/bin/vite.js"), "--host", "127.0.0.1", "--port", "4181", "--strictPort",
    ], { cwd: resolve(root, "apps/web"), stdio: "inherit" });
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null || attempt >= 120) throw new Error("Vite did not start.");
      const response = await fetch(base, { signal: AbortSignal.timeout(1_000) }).catch(() => undefined);
      if (response?.ok) break;
      await testnet.delay(250);
    }
  }
  await mkdir(output, { recursive: true });
  browser = await chromium.launch({ headless: true, executablePath: process.env.JITNEY_CHROME_PATH || undefined });
  await Promise.all([journey(browser), unfundedJourney(browser)]);
} finally {
  await browser?.close();
  server?.kill();
}
