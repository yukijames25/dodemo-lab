#!/usr/bin/env node
// すべての出典ページを開いて、原文（quote）が本当に書いてあるかを確かめる（ネットが必要）。
// 使い方: node scripts/check-sources.mjs [--fresh]   (--fresh でキャッシュを使わず取り直す)
import { loadMaterials, loadTrivia } from "./lib/load-data.mjs";
import { quoteFound } from "./lib/source-text.mjs";

const noCache = process.argv.includes("--fresh");
const all = [...loadTrivia(), ...loadMaterials()];
const failed = [];
let i = 0;
for (const x of all) {
  i++;
  const url = x.source.dataUrl ?? x.source.url;
  try {
    if (!quoteFound(url, x.source.quote, { noCache })) failed.push(`${x.id}: 原文が見つかりません（${url}）`);
  } catch (e) {
    failed.push(`${x.id}: 取得できません（${e.message.split("\n")[0]}）`);
  }
  if (i % 50 === 0) console.log(`  ${i}/${all.length}…`);
}
console.log(`出典チェック: ${all.length - failed.length}/${all.length} OK`);
if (failed.length) {
  for (const f of failed) console.error("  - " + f);
  process.exit(1);
}
