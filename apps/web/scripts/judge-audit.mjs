import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import * as testnet from "../../../scripts/testnet.mjs";

const url = process.env.JITNEY_AUDIT_URL || "https://jitney-opal.vercel.app";
const modulePath = process.env.JITNEY_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(resolve(modulePath)).href : "playwright");
const config = await testnet.readDeployment();
const browser = await chromium.launch({ executablePath: process.env.JITNEY_CHROME_PATH || undefined });
const desktop = { width: 1440, height: 900 };
const phone = { width: 390, height: 844 };
const modes = new Set(process.argv.slice(2));
const route = (page) => new URL(page.url()).pathname;
const tripId = (page) => BigInt(route(page).split("/").at(-1));
const act = (page) => page.getByRole("region", { name: "Trip action" });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const state = (page, value) => page.locator(`[data-action-state="${value}"]`);
const visible = (locator, timeout = 45_000) => locator.first().waitFor({ timeout });
const getTrip = (id, method) => testnet.read(null, config.jitney.id, method, testnet.tripId(id));
const balance = (address) => testnet.read(null, config.token.id, "balance", testnet.address(address));
const refundButton = (page) => button(page, "Try a full refund");

async function profile(viewport = desktop) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  await context.addInitScript(() => {
    if (location.origin !== "null") window.jitneyAuditEmptyProfile = localStorage.length === 0;
  });
  const page = await context.newPage();
  return { context, page };
}

async function replay(page, click) {
  await click(page.locator(".hero").getByRole("link", { name: "Replay the fifth rider", exact: true }));
  await visible(page.getByRole("status").filter({ hasText: "Funding demo wallets" }));
  await page.waitForURL(/\/t\/\d+\?cap=12$/, { timeout: 180_000 });
  await visible(state(page, "join"));
}

async function requireExplorer(href) {
  const { hostname, pathname } = new URL(href);
  assert.equal(hostname, "stellar.expert");
  const hash = pathname.match(/^\/explorer\/testnet\/tx\/([a-f0-9]{64})$/)?.[1];
  assert.ok(hash, href);
  const since = Date.now();
  let status;
  for (let attempt = 0; attempt < 18; attempt++) {
    const response = await fetch(`https://api.stellar.expert${pathname}`, { signal: AbortSignal.timeout(7_000) }).catch(() => null);
    status = response?.status;
    if (response?.ok && (await response.json()).hash === hash) return { hash, seconds: (Date.now() - since) / 1000 };
    await delay(4_000);
  }
  throw new Error(`Stellar Expert could not resolve ${hash} (HTTP ${status ?? "timeout"}).`);
}

async function judge(device, viewport) {
  const { context, page } = await profile(viewport);
  const total = Date.now();
  let clicks = 0;
  let friendbotStart;
  let friendbotEnd;
  const log = [];
  const progress = new Map();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.url().includes("friendbot.stellar.org")) friendbotStart ??= Date.now();
  });
  page.on("requestfinished", (request) => {
    if (request.url().includes("friendbot.stellar.org")) friendbotEnd = Date.now();
  });
  const sample = setInterval(async () => {
    const lines = await page.locator(".note[role=status],.act button,.act-status,.app-layout .meta").allTextContents().catch(() => []);
    const now = new Date().toISOString();
    for (const line of lines.map((item) => item.trim())) {
      const plain = line.replace(/(?:Closes|Settlement opens) in \S+/, (text) => text.slice(0, text.lastIndexOf(" ") + 1) + "[countdown]");
      if (plain && !progress.has(plain)) progress.set(plain, now);
    }
  }, 500);
  const click = async (locator, options) => {
    clicks++;
    await locator.click(options);
  };
  const step = async (name, work) => {
    const start = Date.now();
    const before = clicks;
    let result;
    try {
      result = await work();
    } catch (error) {
      console.error(device, name, "FAIL", error.message);
      throw error;
    } finally {
      const entry = { name, start: new Date(start).toISOString(), seconds: (Date.now() - start) / 1000, clicks: clicks - before };
      log.push(entry);
      console.log(device, JSON.stringify(entry));
    }
    return result;
  };

  try {
    await step("Find replay", async () => {
      await page.goto(url + "/", { waitUntil: "domcontentloaded" });
      assert.equal(await page.evaluate(() => window.jitneyAuditEmptyProfile), true);
      const replayLink = page.locator(".hero").getByRole("link", { name: "Replay the fifth rider" });
      await visible(replayLink, 10_000);
      const bounds = await replayLink.boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= viewport.height, "Replay button is below the first viewport");
    });
    const started = Date.now();
    await step("Fund wallets and add four pledges", () => replay(page, click));
    const id = tripId(page);
    let joinHash;
    await step("Rider 5 locks 12 JNY", async () => {
      assert.equal(await page.locator(".wal-btn b").textContent(), "Rider 5");
      await click(button(page, "Lock 12 JNY"));
      await visible(state(page, "joined").locator(".tx a.ext"));
      assert.equal(await page.locator(".filled b").textContent(), "5 of 5");
      assert.equal(await page.locator(".price .big").textContent(), "12JNY");
      assert.equal(await page.getByText("8 JNY back if settled now", { exact: true }).count(), 3);
      joinHash = await state(page, "joined").locator(".tx a.ext").getAttribute("href");
    });
    const toSeat = (Date.now() - started) / 1000;
    assert.ok(toSeat < 90, `Rider 5 took ${toSeat}s to get a seat`);
    await step("Reload and open the same trip in a second tab", async () => {
      const name = await page.locator(".wal-btn b").textContent();
      const address = await page.locator(".wal-btn .mono").textContent();
      await page.reload({ waitUntil: "domcontentloaded" });
      await visible(state(page, "joined"));
      assert.equal(await page.locator(".wal-btn b").textContent(), name);
      const second = await context.newPage();
      await second.goto(page.url());
      await visible(state(second, "joined"));
      assert.equal(await second.locator(".wal-btn b").textContent(), name);
      assert.equal(await second.locator(".wal-btn .mono").textContent(), address);
      assert.equal(await second.locator(".filled b").textContent(), "5 of 5");
      await second.close();
      await page.bringToFront();
    });
    await step("Withdraw", async () => {
      await click(button(page, "Take my money back"));
      await visible(state(page, "join"));
      assert.equal(await page.locator(".filled b").textContent(), "3 of 5");
    });
    await step("Join again", async () => {
      await click(button(page, "Lock 12 JNY"));
      await visible(state(page, "joined"));
      assert.equal(await page.locator(".filled b").textContent(), "5 of 5");
    });
    await step("Wait for the deadline", async () => {
      await visible(state(page, "closing").locator("button:not(:disabled)"), 180_000);
    });
    await step("Settle", async () => {
      await click(button(page, "Settle the trip"));
      await visible(state(page, "nothing"));
    });
    await step("Switch to Rider 1 and claim 8 JNY", async () => {
      await click(page.locator(".wal-btn"));
      await click(page.locator(".menu").getByRole("button", { name: /^Rider 1(?:\s|$)/ }));
      await click(button(page, "Claim 8 JNY"));
      await visible(state(page, "claimed").locator(".tx a.ext"));
    });
    await step("Reject the second claim without a transfer", async () => {
      const [rider] = await getTrip(id, "get_pledges");
      assert.equal(rider.claimed, true);
      const before = await balance(rider.rider);
      assert.equal(before, testnet.jny(88));
      await click(button(page, "Try claiming again"));
      await visible(page.getByRole("alert").getByText("Already claimed. The contract rejected the second claim and nothing moved.", { exact: true }));
      assert.equal(await balance(rider.rider), before);
    });
    const receiptLinks = await step("Open Receipts and follow the join hash", async () => {
      await click(page.locator(".head-a").getByRole("link", { name: "Receipts", exact: true }));
      await visible(page.locator(".receipt-table tbody tr"));
      const links = await page.locator(".receipt-table a.ext").evaluateAll((items) => items.map((item) => item.href));
      const current = await testnet.tripEvents(config.jitney, id);
      assert.equal(links.length, current.length);
      assert.equal(current.filter((item) => item.name === "claimed").length, 1);
      const opened = context.waitForEvent("page");
      await click(page.locator(`a[href="${joinHash}"]`).first());
      const explorer = await opened;
      await explorer.waitForURL(joinHash, { waitUntil: "commit", timeout: 20_000 });
      await explorer.close();
      await page.bringToFront();
      return links;
    });
    let refundLinks = [];
    let refundId;
    let refundTime;
    if (!modes.has("--replay-only")) {
      const refundStart = Date.now();
      await step("Open Trips and set up your refund trip", async () => {
        const nav = page.locator(viewport.width < 900 ? ".tabbar" : ".nav");
        await click(nav.getByRole("link", { name: /^Trips/ }));
        await click(refundButton(page));
        await visible(page.getByRole("heading", { name: "Your refund trip", exact: true }), 120_000);
        assert.equal(await page.locator(".wal-btn b").textContent(), "Rider 1");
        refundId = tripId(page);
        assert.notEqual(String(refundId), String(config.seeded.unfunded));
        assert.equal(await page.locator(".filled b").textContent(), "0 of 5");
      });
      await step("Reload your refund trip and reopen it in a second tab", async () => {
        const second = await context.newPage();
        await second.goto(url + "/app");
        await click(refundButton(second));
        await visible(second.getByRole("heading", { name: "Your refund trip", exact: true }));
        assert.equal(tripId(second), refundId);
        await second.close();
        await page.bringToFront();
        await page.reload({ waitUntil: "domcontentloaded" });
        await visible(page.getByRole("heading", { name: "Your refund trip", exact: true }));
        assert.equal(tripId(page), refundId);
        assert.equal(await page.locator(".wal-btn b").textContent(), "Rider 1");
      });
      await step("Wait for and settle your refund trip", async () => {
        await visible(state(page, "closing").locator("button:not(:disabled)"), 90_000);
        await click(button(page, "Settle the trip"));
        await visible(state(page, "claim"));
      });
      await step("Claim the full 8 JNY and check the refund receipt", async () => {
        const before = await getTrip(refundId, "get_pledges");
        assert.equal(before.length, 2);
        const [beneficiary] = before;
        assert.equal(beneficiary.cap, testnet.jny(8));
        assert.equal(beneficiary.refund, beneficiary.cap);
        const beforeBalance = await balance(beneficiary.rider);
        await click(button(page, "Claim 8 JNY"));
        await visible(state(page, "claimed").locator(".tx a.ext"));
        const after = await getTrip(refundId, "get_pledges");
        const returned = after.filter((pledge, index) => pledge.claimed && !before[index].claimed);
        assert.equal(returned.length, 1);
        assert.equal(returned[0].rider, beneficiary.rider);
        assert.equal(returned[0].refund, returned[0].cap);
        assert.equal(await balance(beneficiary.rider) - beforeBalance, beneficiary.cap);
      });
      refundTime = (Date.now() - refundStart) / 1000;
      refundLinks = await step("Open Receipts for your refund trip", async () => {
        await click(page.locator(".head-a").getByRole("link", { name: "Receipts", exact: true }));
        await visible(page.locator(".receipt-table tbody tr"));
        const links = await page.locator(".receipt-table a.ext").evaluateAll((items) => items.map((item) => item.href));
        assert.equal(links.length, 5);
        return links;
      });
    }
    const time = (Date.now() - total) / 1000;
    const explorer = await step("Verify every displayed receipt hash independently", () => Promise.all(
      [...new Set([...receiptLinks, ...refundLinks])].map(requireExplorer),
    ));
    assert.deepEqual(errors, []);
    console.log("RESULT", JSON.stringify({
      device, id: String(id), refundId: refundId?.toString(), refundTime, time, toSeat, clicks, friendbotSeconds: (friendbotEnd - friendbotStart) / 1000,
      log, progress: Object.fromEntries(progress), explorer,
    }));
  } finally {
    clearInterval(sample);
    await context.close();
  }
}

async function fundingFailure(refund = false) {
  const { context, page } = await profile();
  const start = Date.now();
  let blocked = 0;
  let rateLimited = true;
  await page.route("https://friendbot.stellar.org/**", (request) => {
    if (!rateLimited) return request.continue();
    blocked++;
    return request.fulfill({ status: 429, headers: { "Access-Control-Allow-Origin": "*" }, body: "Audit simulated rate limit" });
  });
  try {
    await page.goto(url + (refund ? "/app" : ""));
    await (refund ? refundButton(page) : page.locator(".hero").getByRole("link", { name: "Replay the fifth rider", exact: true })).click();
    await visible(page.getByRole("status").filter({ hasText: "Retrying wallet funding" }));
    await visible(page.getByRole("alert").filter({ hasText: "Select Retry" }));
    assert.ok(blocked > 7, `Expected actual automatic retries, saw ${blocked} requests`);
    const failureAt = Date.now();
    rateLimited = false;
    await button(page, "Retry").click();
    try {
      await page.waitForURL(refund ? /\/t\/\d+$/ : /\/t\/\d+\?cap=12$/, { timeout: 120_000 });
    } catch (error) {
      const diagnostic = await page.locator("[role=alert], .note[role=status]").allTextContents();
      throw new Error(`Retry did not open a trip. ${diagnostic.join(" ")}`, { cause: error });
    }
    await visible(state(page, refund ? "joined" : "join"));
    console.log("FRIENDBOT", new Date().toISOString(), "PASS", JSON.stringify({
      blocked, failureSeconds: (failureAt - start) / 1000, recoverySeconds: (Date.now() - failureAt) / 1000,
    }));
  } finally {
    await context.close();
  }
}

async function parallelReplay(refund = false) {
  const profiles = await Promise.all([profile(), profile(phone)]);
  try {
    const outcomes = await Promise.all(profiles.map(async ({ page }) => {
      await page.goto(url + (refund ? "/app" : ""));
      if (refund) {
        await refundButton(page).click();
        await visible(page.getByRole("heading", { name: "Your refund trip", exact: true }), 120_000);
      } else await replay(page, (locator) => locator.click());
      return { id: tripId(page).toString(), wallet: await page.locator(".wal-btn .mono").textContent() };
    }));
    assert.notEqual(outcomes[0].id, outcomes[1].id);
    assert.notEqual(outcomes[0].wallet, outcomes[1].wallet);
    console.log("PARALLEL", new Date().toISOString(), "PASS", "Trips", outcomes.map(({ id }) => id).join(" and "));
  } finally {
    await Promise.all(profiles.map(({ context }) => context.close()));
  }
}

async function reloadDuringSetup() {
  const { context, page } = await profile();
  await context.route("https://friendbot.stellar.org/**", (request) => request.fulfill({
    status: 429, headers: { "Access-Control-Allow-Origin": "*" }, body: "Audit simulated rate limit",
  }));
  try {
    await page.goto(url);
    await page.locator(".hero").getByRole("link", { name: "Replay the fifth rider", exact: true }).click();
    await visible(page.getByRole("status").filter({ hasText: /Funding demo wallets|Retrying wallet funding/ }));
    await page.waitForURL(url + "/app");
    await page.reload();
    await visible(button(page, "Try it"));
    assert.equal(await button(page, "Try it").isEnabled(), true);
    assert.equal(await page.getByRole("status").filter({ hasText: /Funding demo wallets|Retrying wallet funding/ }).count(), 0);
    console.log("RELOAD DURING SETUP", new Date().toISOString(), "PASS", "The replay link is consumed once.");
  } finally {
    await context.close();
  }
}

try {
  if (modes.has("--friendbot")) await fundingFailure();
  else if (modes.has("--refund-friendbot")) await fundingFailure(true);
  else if (modes.has("--parallel")) await parallelReplay();
  else if (modes.has("--parallel-refund")) await parallelReplay(true);
  else if (modes.has("--reload-setup")) await reloadDuringSetup();
  else {
    if (!modes.has("--phone-only")) await judge("desktop", desktop);
    if (!modes.has("--desktop-only")) await judge("phone", phone);
  }
} finally {
  await browser.close();
}
