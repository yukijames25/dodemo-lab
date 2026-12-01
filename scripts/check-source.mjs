#!/usr/bin/env node
// 使い方: node scripts/check-source.mjs <URL> "<原文の抜き出し>"
// 出典ページに、その文が本当に書いてあるかを確かめる。
// 見つからないときは、ページの中で似た部分を探すヒントとして --grep <語> も使える。
import { fetchText, normalize } from "./lib/source-text.mjs";

const args = process.argv.slice(2);
const grepIdx = args.indexOf("--grep");
const grep = grepIdx >= 0 ? args.splice(grepIdx, 2)[1] : null;
const [url, quote] = args;
if (!url) {
  console.error('使い方: node scripts/check-source.mjs <URL> "<原文>"  [--grep 語]');
  process.exit(2);
}
let text;
try {
  text = fetchText(url, { noCache: process.env.NO_CACHE === "1" });
} catch (e) {
  console.error("取得できません:", e.message);
  process.exit(1);
}
if (grep) {
  const flat = text.replace(/\s+/g, " ");
  let i = flat.indexOf(grep), n = 0;
  while (i >= 0 && n < 10) {
    console.log("…" + flat.slice(Math.max(0, i - 80), i + 120) + "…\n");
    i = flat.indexOf(grep, i + 1); n++;
  }
  if (n === 0) console.log("（その語は見つかりませんでした）");
}
if (quote) {
  const ok = normalize(text).includes(normalize(quote));
  console.log(ok ? "OK: 原文が見つかりました" : "NG: 原文が見つかりません");
  process.exit(ok ? 0 : 1);
}
