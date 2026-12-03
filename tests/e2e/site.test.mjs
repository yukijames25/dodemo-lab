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
    const file = join(ROOT, "docs", path.endsWith("/") ? path + "index.html" : path);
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

/** レバーをひいて、報告書が出おわる（レバーがまた押せる）まで待つ */
async function pull(page) {
  await page.click("#lever");
  await page.waitForFunction(() => !document.getElementById("lever").disabled && document.getElementById("card").classList.contains("reveal"), null, { timeout: 8000 });
}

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
  for (let i = 0; i < 20; i++) {
    await pull(page);
    const body = await page.textContent("#card-body");
    assert.doesNotMatch(body, /undefined|NaN|null/);
    assert.ok((await page.$$("#refs a")).length >= 1);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("動きをへらす設定では、煙は出るが動かない（ふわっと出て消えるだけ）", async () => {
  const { ctx, page } = await phone({ reducedMotion: "reduce" });
  const pulled = page.click("#lever");
  await page.waitForSelector("#smoke.on.soft", { timeout: 2000 });
  // 煙の動きは「こさ（opacity）」だけで、位置・大きさ・回転は変えない
  const moving = await page.$$eval("#smoke *", (els) => els.flatMap((el) =>
    el.getAnimations().flatMap((a) => a.effect.getKeyframes()).filter((k) => k.transform && k.transform !== "none")));
  assert.deepEqual(moving, []);
  // 画面もゆれない
  assert.equal(await page.$eval("#page", (el) => el.getAnimations().length), 0);
  await pulled;
  await page.waitForSelector("#card.reveal", { timeout: 4000 });
  await ctx.close();
});

test("スマホが「動きをへらす」でも、ボタンで「おおげさ」にすると大げさなモクモクが出る（次にひらいても覚えている）", async () => {
  const { ctx, page } = await phone({ reducedMotion: "reduce" }); // iPhone で「動きをへらす」がオンのとき
  assert.equal(await page.textContent("#motion-label"), "ひかえめ");
  await page.click("#motion-toggle");
  assert.equal(await page.textContent("#motion-label"), "おおげさ");
  assert.equal(await page.evaluate(() => document.documentElement.classList.contains("motion-calm")), false);
  await page.click("#lever");
  await page.waitForSelector(".reel.spinning", { timeout: 1500 }); // リールが回る
  await page.waitForSelector("#smoke.on:not(.soft)", { timeout: 5000 }); // 大げさなほうの煙
  const moving = await page.$$eval("#smoke .cloud", (els) => els.filter((el) =>
    el.getAnimations().some((a) => a.effect.getKeyframes().some((k) => k.transform && k.transform !== "none"))).length);
  assert.ok(moving > 10, `動いている雲が ${moving} こ`);
  await page.waitForSelector("#card.reveal", { timeout: 6000 });
  // 次にひらいても「おおげさ」のまま
  await page.reload();
  await page.waitForFunction(() => document.getElementById("count-trivia").textContent !== "-");
  assert.equal(await page.textContent("#motion-label"), "おおげさ");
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

test("JS なしでも雑学が HTML に書いてある（検索エンジン向け）", async () => {
  const { readdirSync } = await import("node:fs");
  const { loadTrivia } = await import("../../scripts/lib/load-data.mjs");
  const trivia = loadTrivia();
  // 全ページがそろっている
  assert.equal(readdirSync(join(ROOT, "docs", "r")).length, trivia.length);
  // JS を切ったブラウザで、1ページの中身と出典リンクが見える
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  const t = trivia[0];
  await page.goto(new URL(`r/${t.id}.html`, base).href);
  const h1 = (await page.textContent("h1")).replace(/\s/g, "");
  assert.ok(h1.length > 5);
  assert.match(await page.title(), /どうでもいい研究所/);
  assert.equal(await page.getAttribute(".refs a", "href"), t.source.url);
  assert.ok((await page.getAttribute('meta[name="description"]', "content")).length > 20);
  // トップ → ジャンル一覧 → 雑学ページ と、ふつうのリンクでたどれる
  await page.goto(base);
  await page.click('.genre-nav a[href="g/space.html"]');
  const n = await page.$$eval(".genre-list a", (as) => as.length);
  assert.equal(n, trivia.filter((x) => x.genre === "space").length);
  await page.click(".genre-list a >> nth=0");
  assert.match(page.url(), /\/r\/space-\d+\.html$/);
  await ctx.close();
});

test("「このまま X にポストする」に、雑学・ページのリンク・ハッシュタグが入る", async () => {
  const { ctx, page } = await phone({ reducedMotion: "reduce" });
  for (let i = 0; i < 15; i++) {
    await pull(page);
    const href = await page.getAttribute("#post-x", "href");
    const u = new URL(href);
    assert.equal(u.origin + u.pathname, "https://x.com/intent/post");
    assert.equal(u.searchParams.get("hashtags"), "どうでもいい研究所");
    const text = u.searchParams.get("text");
    assert.match(text, /^【研究報告 No\.\d{4}】/);
    assert.doesNotMatch(text, /[{}|\u200B]/); // ふりがなの記法や改行の印が残っていない
    assert.ok(text.length <= 120, `長すぎる: ${text.length}`);
    const link = new URL(u.searchParams.get("url"));
    assert.ok(link.pathname.endsWith("/") || /\/r\/[a-z]+-[a-z]?\d+\.html$/.test(link.pathname));
    assert.equal(await page.getAttribute("#post-x", "target"), "_blank");
  }
  // 雑学ページにも同じボタンがある
  await page.goto(new URL("r/space-001.html", base).href);
  assert.match(await page.getAttribute(".btn-x", "href"), /^https:\/\/x\.com\/intent\/post\?/);
  await ctx.close();
});

test("ふりがなは、漢字の真上にのっていて、漢字にかぶらない", async () => {
  const { ctx, page } = await phone({ viewport: { width: 360, height: 740 }, reducedMotion: "reduce" });
  const check = async (where) => {
    const bad = await page.$$eval(".rb", (els) => els.map((rb) => {
      const rt = rb.querySelector(".rt");
      const a = rb.getBoundingClientRect(), b = rt.getBoundingClientRect();
      if (!a.width) return null; // 見えていないもの
      const centerGap = Math.abs((a.left + a.right) / 2 - (b.left + b.right) / 2);
      const overlap = b.bottom - (a.top + a.height * 0.12); // 漢字の上の方に少しでもかぶったらだめ
      return centerGap > 1.5 || overlap > 0 ? `${rb.textContent}: ずれ ${centerGap.toFixed(1)}px / かぶり ${overlap.toFixed(1)}px` : null;
    }).filter(Boolean));
    assert.deepEqual(bad, [], where);
  };
  for (let i = 0; i < 10; i++) { await pull(page); await check(`トップ ${i}`); }
  for (const p of ["r/animal-032.html", "r/word-001.html", "g/space.html"]) {
    await page.goto(new URL(p, base).href);
    await check(p);
  }
  await ctx.close();
});

test("研究報告いちらんのタイルは、ぜんぶ同じ大きさで3×8", async () => {
  for (const width of [320, 390]) {
    const { ctx, page } = await phone({ viewport: { width, height: 800 } });
    for (const p of ["", "g/japan.html", "g/world.html"]) {
      await page.goto(new URL(p, base).href);
      const sizes = await page.$$eval(".genre-nav li a", (as) => as.map((a) => {
        const r = a.getBoundingClientRect();
        return `${Math.round(r.width)}x${Math.round(r.height)}`;
      }));
      assert.equal(sizes.length, 24, `${width}px ${p || "トップ"}`);
      assert.equal(new Set(sizes).size, 1, `${width}px ${p || "トップ"}: ${[...new Set(sizes)].join(", ")}`);
    }
    await ctx.close();
  }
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

test("雑学wiki：さがすページで見つかり、出典元いちらんがある。カードにはレア度の札がつく", async () => {
  const { ctx, page, errors } = await phone({ viewport: { width: 360, height: 780 } });
  await pull(page);
  assert.match(await page.textContent("#card-rarity"), /^(N|R|SR|SSR)/);
  await page.goto(new URL("w/search.html?q=" + encodeURIComponent("きょうりゅう"), base).href);
  await page.waitForFunction(() => document.querySelectorAll("#search-results li").length > 0);
  const href = await page.$eval("#search-results a", (a) => a.getAttribute("href"));
  assert.match(href, /^\.\.\/r\/[a-z]+(-[a-z]+)?-\d+\.html$/);
  await page.goto(new URL("w/sources.html", base).href);
  assert.ok((await page.$$(".sources-list > li")).length > 50);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("新発見のお知らせ：トップに最新3件まで出て、一覧ページの同じお知らせへ飛べる", async () => {
  const { ctx, page, errors } = await phone({ viewport: { width: 390, height: 844 } });
  await page.goto(base);
  await page.waitForSelector("#news:not([hidden])");
  const items = await page.$$eval("#news-list a", (as) => as.map((a) => ({ href: a.getAttribute("href"), text: a.textContent })));
  assert.ok(items.length >= 1 && items.length <= 3);
  assert.match(items[0].text, /新しい「どうでもいい雑学」が\d+こ発見されたぞ！/);
  await page.click("#news-list a");
  await page.waitForURL(/w\/news\.html#news-/);
  const id = new URL(page.url()).hash.slice(1);
  const n = await page.$$eval(`[id="${id}"] ol a`, (as) => as.length);
  assert.ok(n >= 1, "お知らせの雑学へのリンクがある");
  assert.deepEqual(errors, []);
  await ctx.close();
});

test("下にスクロールすると、研究マシンが画面のまんなかで一回止まる。もう一回スクロールすれば先へ進める", async () => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 800 }]) {
    const { ctx, page } = await phone({ viewport, isMobile: false, hasTouch: false });
    const offCenter = () => page.evaluate(() => {
      const r = document.querySelector(".machine").getBoundingClientRect();
      return Math.round(r.top + r.height / 2 - innerHeight / 2);
    });
    await page.evaluate(() => scrollTo(0, 400)); // 止まる位置をこえてスクロール
    await page.waitForTimeout(100);
    assert.ok(Math.abs(await offCenter()) <= 2, `${viewport.width}px: まんなかで止まっていません（${await offCenter()}px）`);
    assert.ok((await page.evaluate(() => scrollY)) < 400, "止まる位置まで、もどされる");
    await page.waitForTimeout(1300); // 落ち着いたら
    await page.mouse.move(viewport.width / 2, viewport.height / 2);
    for (let i = 0; i < 8; i++) { await page.mouse.wheel(0, 150); await page.waitForTimeout(80); }
    await page.waitForTimeout(300);
    assert.ok((await offCenter()) < -200, `${viewport.width}px: もう一回スクロールしたら先へ進めるはず（${await offCenter()}px）`);
    await ctx.close();
  }
});

for (const viewport of [{ width: 390, height: 844 }, { width: 1920, height: 1080 }]) test(`「もういっかい！」をおすと、研究マシンが画面のまんなかに来る位置へもどる（${viewport.width}×${viewport.height}）`, async () => {
  const { ctx, page } = await phone({ viewport, reducedMotion: "reduce" });
  await pull(page);
  await page.click("#again");
  await page.waitForTimeout(300);
  const off = await page.evaluate(() => {
    const r = document.querySelector(".machine").getBoundingClientRect();
    return Math.round(r.top + r.height / 2 - innerHeight / 2);
  });
  assert.ok(Math.abs(off) <= 2, `まんなかから ${off}px ずれています`);
  await ctx.close();
});
