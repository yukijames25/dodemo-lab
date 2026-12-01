// 画面のテスト（Playwright）。スマホ幅でレバーをひいて、報告書カードが出るかを見る。
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import { ROOT } from "../../scripts/lib/load-data.mjs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};

let server, base, browser;
test.before(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = join(ROOT, "site", path.endsWith("/") ? path + "index.html" : path);
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
test.after(async () => { await browser?.close(); server?.close(); });

async function phone(opts = {}) {
  const ctx = await browser.newContext({ ...devices["Pixel 5"], ...opts });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(base);
  await page.waitForFunction(() => document.getElementById("count-trivia").textContent !== "-");
  return { ctx, page, errors };
}

test("レバーをひくと、出典つきの報告書カードが出る（煙の演出つき）", async () => {
  const { ctx, page, errors } = await phone();
  await page.click("#lever");
  await page.waitForSelector("#smoke.on", { timeout: 3000 }); // ボンッ！
  await page.waitForSelector("#card.reveal", { timeout: 5000 });
  assert.match(await page.textContent("#card-no"), /研究報告 No\.\d{4}/);
  const links = await page.$$eval("#refs a", (as) => as.map((a) => a.href));
  assert.ok(links.length >= 1 && links.every((h) => h.startsWith("https://")));
  assert.ok((await page.textContent("#card-body")).trim().length > 5);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("何回ひいても毎回ちゃんと出る", async () => {
  const { ctx, page, errors } = await phone({ reducedMotion: "reduce" });
  for (let i = 0; i < 40; i++) {
    await page.click("#lever");
    const body = await page.textContent("#card-body");
    assert.doesNotMatch(body, /undefined|NaN|null/);
    assert.ok((await page.$$("#refs a")).length >= 1);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("動きをへらす設定では、煙を出さずにすぐ出す", async () => {
  const { ctx, page } = await phone({ reducedMotion: "reduce" });
  await page.click("#lever");
  assert.equal(await page.$("#smoke.on"), null);
  assert.ok(await page.$("#card.reveal"));
  await ctx.close();
});

test("スマホ幅（360px）で横にはみ出さない", async () => {
  const { ctx, page } = await phone({ viewport: { width: 360, height: 740 } });
  await page.click("#lever");
  await page.waitForSelector("#smoke.on", { timeout: 3000 });
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(over <= 0, `${over}px はみ出しています`);
  await page.waitForSelector("#card.reveal", { timeout: 5000 });
  await ctx.close();
});

test("一度ひらけば、オフラインでも動く", async () => {
  const { ctx, page } = await phone();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // Service Worker の管理下で読みなおす
  await page.evaluate(() => navigator.serviceWorker.ready);
  await ctx.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => document.getElementById("count-trivia").textContent !== "-");
  await page.click("#lever");
  await page.waitForSelector("#card.reveal", { timeout: 5000 });
  await ctx.close();
});
