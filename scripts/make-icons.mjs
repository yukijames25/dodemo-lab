#!/usr/bin/env node
// アイコン（PNG）と、SNS でシェアされたときのバナー画像（og.png）を Playwright で作る。
// 開発する人だけが使う道具。見る人のブラウザでは動かない。
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib/load-data.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const DOCS = join(ROOT, "docs");
const ICONS = join(DOCS, "icons");
const svg = readFileSync(join(ICONS, "icon.svg"), "utf8");
const b64 = (p) => readFileSync(join(DOCS, p)).toString("base64");
const fontFace = [500, 800, 900]
  .map((w) => `@font-face{font-family:R;font-weight:${w};src:url(data:font/woff2;base64,${b64(`fonts/mplus-rounded-${w}.woff2`)}) format("woff2")}`)
  .join("");
const img = (name) => `data:image/webp;base64,${b64(`img/${name}.webp`)}`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg}`);
  await page.screenshot({ path: join(ICONS, `icon-${size}.png`), omitBackground: true });
}

// バナー（1200×630）：左にマシン、右にロゴと見本の報告書
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<!doctype html><meta charset="utf-8"><style>${fontFace}
  *{box-sizing:border-box}
  body{margin:0;width:1200px;height:630px;font-family:R,sans-serif;color:#1b2a4a;background:#fffdf2;
    background-image:linear-gradient(#bfd8ec 2px,transparent 2px),linear-gradient(90deg,#bfd8ec 2px,transparent 2px),
      linear-gradient(#dcebf6 1px,transparent 1px),linear-gradient(90deg,#dcebf6 1px,transparent 1px);
    background-size:120px 120px,120px 120px,24px 24px,24px 24px;display:grid;grid-template-columns:420px 1fr;gap:56px;align-items:center;padding:0 72px}
  .machine{background:#18b5a4;border:6px solid #1b2a4a;border-radius:40px;box-shadow:10px 10px 0 #1b2a4a;padding:28px;display:grid;gap:22px;
    background-image:radial-gradient(rgba(255,255,255,.18) 3px,transparent 3.2px);background-size:22px 22px}
  .win{background:#fff;border:5px solid #1b2a4a;border-radius:26px;display:flex;align-items:center;gap:16px;padding:12px 18px}
  .win img{width:auto;height:170px}
  .win p{margin:0;font-weight:800;font-size:30px;line-height:1.4;white-space:nowrap}
  .reels{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;background:#1b2a4a;padding:12px;border-radius:22px}
  .reels div{background:#fff;border-radius:14px;height:96px;display:flex;align-items:center;justify-content:center}
  .reels img{width:96px;height:72px;object-fit:contain}
  .lever{background:#ffcc2e;border:6px solid #1b2a4a;border-radius:22px;box-shadow:8px 8px 0 #1b2a4a;text-align:center;font-weight:800;font-size:38px;padding:14px}
  .sub{display:inline-block;background:#ff5a5a;color:#fff;border:5px solid #1b2a4a;border-radius:999px;padding:4px 26px 4px 32px;font-weight:900;font-size:30px;letter-spacing:.3em;box-shadow:4px 4px 0 #1b2a4a}
  h1{margin:18px 0 0;font-weight:900;font-size:92px;line-height:1.1;text-shadow:6px 6px 0 #ffcc2e,10px 10px 0 #1b2a4a}
  .tag{margin:26px 0 0;font-weight:800;font-size:34px;color:#52627f;white-space:nowrap}
  .stamp{display:inline-flex;margin-top:28px;align-items:center;gap:14px;font-weight:800;font-size:28px;color:#ff5a5a;border:5px solid #ff5a5a;border-radius:999px;padding:6px 24px;transform:rotate(-4deg);background:#fff}
</style>
<div class="machine">
  <div class="win"><img src="${img("hakase-smile")}"><p>ひいて<br>みたまえ。</p></div>
  <div class="reels"><div><img src="${img("space")}"></div><div><img src="${img("compare")}"></div><div><img src="${img("animal")}"></div></div>
  <div class="lever">レバーをひく！</div>
</div>
<div>
  <span class="sub">ためにならない</span>
  <h1>どうでもいい<br>研究所</h1>
  <p class="tag">中身はどうでもいい。出典はガチ。</p>
  <span class="stamp">ぜんぶの雑学に出典URLつき</span>
</div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(ICONS, "og.png") });
await browser.close();
console.log("docs/icons/icon-192.png, icon-512.png, og.png を作りました");
