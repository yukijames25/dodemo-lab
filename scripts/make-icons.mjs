#!/usr/bin/env node
// アイコン（PNG）と、SNS でシェアされたときの画像（og.png）を Playwright で作る。
// 開発する人だけが使う道具。見る人のブラウザでは動かない。
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./lib/load-data.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ICONS = join(ROOT, "docs", "icons");
const svg = readFileSync(join(ICONS, "icon.svg"), "utf8");

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg}`);
  await page.screenshot({ path: join(ICONS, `icon-${size}.png`), omitBackground: true });
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`
<style>
  body{margin:0;width:1200px;height:630px;display:flex;align-items:center;gap:56px;padding:0 90px;box-sizing:border-box;
    font-family:"Noto Sans CJK JP","Noto Sans JP",sans-serif;color:#1d3557;background:#fffdf4;
    background-image:linear-gradient(#d8e8f5 2px,transparent 2px),linear-gradient(90deg,#d8e8f5 2px,transparent 2px);background-size:40px 40px}
  svg{width:300px;height:300px;flex:none}
  h1{font-size:92px;margin:0;line-height:1.15;text-shadow:6px 6px 0 #ffd23f}
  p{font-size:42px;margin:24px 0 0;font-weight:bold}
  small{display:block;font-size:34px;color:#ff5a5f;letter-spacing:.2em}
</style>
${svg}<div><small>ためにならない</small><h1>どうでもいい<br>研究所</h1><p>中身はどうでもいい。出典はガチ。</p></div>`);
await page.screenshot({ path: join(ICONS, "og.png") });
await browser.close();
console.log("docs/icons/icon-192.png, icon-512.png, og.png を作りました");
