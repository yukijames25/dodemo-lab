#!/usr/bin/env node
// data/ の JSON を1つにまとめて docs/data.json を作り、Service Worker を作りなおす。
// 検証（validate）に通らないデータがあるときは作らない。
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { loadMaterials, loadNews, loadRarity, loadTrivia, ROOT, strip } from "./lib/load-data.mjs";
import { genrePage, newsPage, searchPage, sitemap, sourcesPage, triviaPage } from "./lib/pages.mjs";
import { addPhraseBreaks } from "./lib/phrase.mjs";
import { GENRES, genrePath, triviaPath } from "../docs/js/shared.js";
import { validateComparisons, validateMaterials, validateNews, validateRarity, validateTrivia } from "./validate.mjs";

const rarity = loadRarity();
const trivia = loadTrivia().map((t) => ({ ...t, rarity: rarity[t.id] }));
const materials = loadMaterials();
// お知らせは新しい順（同じ日なら、あとに書いたものが上）
const news = loadNews().map((n, i) => ({ ...n, i })).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i).map(({ i, ...n }) => n);
const errors = [...validateTrivia(trivia), ...validateRarity(trivia, rarity), ...validateNews(news, trivia), ...validateMaterials(materials)];
const comp = validateComparisons(materials);
errors.push(...comp.errors);
if (errors.length) {
  console.error(`検証エラーが ${errors.length} こあるので、ビルドしません。npm run validate で確認してください。`);
  process.exit(1);
}

const SITE = join(ROOT, "docs");

// 画面に出す文は、文節の切れ目でだけ改行するように印をつける（data/ の元ファイルはそのまま）
const shownTrivia = trivia.map((t) => ({ ...t, text: addPhraseBreaks(t.text) }));
const shownMaterials = materials.map((m) => ({
  ...m, name: addPhraseBreaks(m.name), dim: addPhraseBreaks(m.dim), note: addPhraseBreaks(m.note ?? ""),
}));

// ---- フォントに入っていない文字がないか（雑学をふやしたら python3 scripts/make-font.py）
const charset = new Set(readFileSync(join(SITE, "fonts", "charset.txt"), "utf8"));
const shown = [...trivia.map((t) => t.text), ...materials.flatMap((m) => [m.name, m.dim, m.note ?? ""])].join("");
const missing = [...new Set([...shown.replace(/[{}|]/g, "")])].filter((c) => !charset.has(c));
if (missing.length) {
  console.error(`フォントに入っていない文字があります: ${missing.join("")}\n→ python3 scripts/make-font.py を動かしてから、もう一度 build してください。`);
  process.exit(1);
}

// ---- 検索エンジン向けの静的ページ（手書き雑学1こずつ＋ジャンル一覧）
// 公開URL（package.json の homepage。SITE_URL で上書きできる）があるときは、絶対URLが必要な
// canonical・sitemap.xml・robots.txt も作る。SITE_URL="" にすると作らない。
const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
const rawUrl = process.env.SITE_URL ?? pkg.homepage ?? "";
const siteUrl = rawUrl ? rawUrl.replace(/\/?$/, "/") : null;
for (const dir of ["r", "g", "w"]) {
  rmSync(join(SITE, dir), { recursive: true, force: true }); // 前回のビルドで作ったページを作りなおす
  mkdirSync(join(SITE, dir), { recursive: true });
}
const pagePaths = [];
for (const genre of Object.keys(GENRES)) {
  const items = shownTrivia.filter((t) => t.genre === genre);
  if (items.length === 0) continue;
  items.forEach((t, i) => {
    writeFileSync(join(SITE, triviaPath(t.id)), triviaPage(t, { prev: items[i - 1], next: items[i + 1], siteUrl }));
    pagePaths.push(triviaPath(t.id));
  });
  writeFileSync(join(SITE, genrePath(genre)), genrePage(genre, items, { siteUrl }));
  pagePaths.push(genrePath(genre));
}
// さがすページと出典元いちらん（雑学wiki）
writeFileSync(join(SITE, "w", "search.html"), searchPage({ siteUrl, total: shownTrivia.length }));
writeFileSync(join(SITE, "w", "sources.html"), sourcesPage(shownTrivia, { siteUrl }));
writeFileSync(join(SITE, "w", "news.html"), newsPage(news, shownTrivia, { siteUrl }));
pagePaths.push("w/search.html", "w/sources.html", "w/news.html");
for (const f of ["sitemap.xml", "robots.txt"]) rmSync(join(SITE, f), { force: true });
if (siteUrl) {
  const lastmod = trivia.map((t) => t.source.checked).sort().pop();
  writeFileSync(join(SITE, "sitemap.xml"), sitemap(["", ...pagePaths.sort()], siteUrl, lastmod));
  writeFileSync(join(SITE, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${new URL("sitemap.xml", siteUrl).href}\n`);
}

const data = {
  trivia: shownTrivia.map(strip),
  materials: shownMaterials.map(strip),
  pairCount: comp.total,
  news,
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
  .filter((f) => !["sw.js", "CNAME", "sitemap.xml", "robots.txt"].includes(f) && !f.startsWith(".") && !f.endsWith(".txt"))
  // 雑学1こずつのページ（r/）とジャンル一覧（g/）は数百あるので、最初にまとめては保存しない。
  // ひらいたときに Service Worker が保存する（オフラインでも、一度見たページは見られる）
  .filter((f) => !f.startsWith("r/") && !f.startsWith("g/") && !f.startsWith("w/"))
  .sort();
const hash = createHash("sha256");
for (const f of files) hash.update(f).update(readFileSync(join(SITE, f)));
const version = "dodemo-" + hash.digest("hex").slice(0, 12);
const assets = ["./", ...files];
const sw = readFileSync(join(ROOT, "scripts", "sw.template.js"), "utf8")
  .replace("__VERSION__", version)
  .replace("__ASSETS__", JSON.stringify(assets, null, 2));
writeFileSync(join(SITE, "sw.js"), sw);

console.log(`docs/data.json: 雑学 ${data.trivia.length}こ・材料 ${data.materials.length}こ・組み合わせ ${data.pairCount}通り`);
console.log(`docs/sw.js: ${version}（${assets.length}ファイル）`);
console.log(`静的ページ: ${pagePaths.length}ページ${siteUrl ? `、sitemap.xml（${siteUrl}）` : "（SITE_URL がないので sitemap.xml は作りません）"}`);
