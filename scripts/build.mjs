#!/usr/bin/env node
// data/ の JSON を1つにまとめて site/data.json を作り、Service Worker を作りなおす。
// 検証（validate）に通らないデータがあるときは作らない。
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { loadMaterials, loadTrivia, ROOT, strip } from "./lib/load-data.mjs";
import { validateComparisons, validateMaterials, validateTrivia } from "./validate.mjs";

const trivia = loadTrivia();
const materials = loadMaterials();
const errors = [...validateTrivia(trivia), ...validateMaterials(materials)];
const comp = validateComparisons(materials);
errors.push(...comp.errors);
if (errors.length) {
  console.error(`検証エラーが ${errors.length} こあるので、ビルドしません。npm run validate で確認してください。`);
  process.exit(1);
}

const SITE = join(ROOT, "site");
const data = {
  trivia: trivia.map(strip),
  materials: materials.map(strip),
  pairCount: comp.total,
};
writeFileSync(join(SITE, "data.json"), JSON.stringify(data));

// キャッシュするファイルの一覧（sw.js 自身と、外に出さないものはのぞく）
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = walk(SITE)
  .map((p) => relative(SITE, p).split("\\").join("/"))
  .filter((f) => f !== "sw.js" && !f.startsWith(".") && f !== "CNAME")
  .sort();
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(join(SITE, f)));
const version = "dodemo-" + hash.digest("hex").slice(0, 12);
const assets = ["./", ...files];
const sw = readFileSync(join(ROOT, "scripts", "sw.template.js"), "utf8")
  .replace("__VERSION__", version)
  .replace("__ASSETS__", JSON.stringify(assets, null, 2));
writeFileSync(join(SITE, "sw.js"), sw);

console.log(`site/data.json: 雑学 ${data.trivia.length}こ・材料 ${data.materials.length}こ・組み合わせ ${data.pairCount}通り`);
console.log(`site/sw.js: ${version}（${assets.length}ファイル）`);
