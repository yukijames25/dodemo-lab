#!/usr/bin/env node
// 検証スクリプト：1つでもダメなデータがあれば失敗（exit 1）する。
// - 出典（URL・出典名・確認日・原文）がない雑学
// - 「〜らしい」などの伝聞表現、子どもに見せられない言葉
// - 比べっこの全組み合わせで、丸めた数字が誤解を招かないか
import { loadMaterials, loadNews, loadRarity, loadTrivia } from "./lib/load-data.mjs";
import { RARITY_KEYS } from "../docs/js/shared.js";
import { allPairs, describe, RATIO_MAX, RATIO_MIN } from "../docs/js/compare.js";

export const GENRES = ["animal", "food", "body", "space", "ride", "word", "japan", "gourmet", "world", "landmark", "sea", "nature", "money", "history", "sports", "dino", "weather", "earth", "energy", "sky", "tech", "art", "school", "post"];
export const KINDS = ["length", "mass", "speed", "area", "energy"];
const UNITS = { length: "m", mass: "kg", speed: "km/h", area: "m2", energy: "kcal/100g" };

// 伝聞・あいまいな表現（「出典はガチ」なので使わない）
export const HEARSAY = ["らしい", "といわれ", "と言われ", "言われて", "いわれて", "諸説", "かもしれない", "説がある", "そうです", "そうだ。", "とか。", "だとか"];
// 子ども向けとして入れない言葉（下品・怖い・差別的）。文脈によらず機械的に止める
export const NG_WORDS = [
  "うんこ", "うんち", "おしっこ", "おなら", "ゲロ", "吐", "糞", "尿",
  "死", "殺", "血まみれ", "遺体", "死体", "自殺", "戦争", "爆弾", "事故", "災害",
  "デブ", "キモ",
];

/** ふりがなの記法 {漢字|よみ} を外して、読める文字だけにする */
export const plain = (s) => s.replace(/\{([^|}]+)\|([^}]+)\}/g, "$1");

function checkRuby(s) {
  const opens = (s.match(/\{/g) ?? []).length;
  const ok = (s.match(/\{[^{}|]+\|[^{}|]+\}/g) ?? []).length;
  return opens === ok && (s.match(/\}/g) ?? []).length === opens;
}

function checkSource(src, minQuote) {
  const errs = [];
  if (!src || typeof src !== "object") return ["source がありません"];
  if (!/^https:\/\/[^\s]+\.[^\s]+\/\S*/.test(src.url ?? "")) errs.push("source.url が https のページURLではありません");
  else if (/^https:\/\/[^/]+\/?$/.test(src.url)) errs.push("source.url がトップページです（具体的なページにしてください）");
  if (/wikipedia\.org/.test(src.url ?? "") || /wikipedia\.org|wikidata\.org/.test(src.dataUrl ?? "")) errs.push("ウィキペディア/ウィキデータは出典にできません");
  if (/wikidata\.org/.test(src.url ?? "")) errs.push("ウィキデータは探す道具です。一次出典を書いてください");
  if (!src.title?.trim()) errs.push("source.title がありません");
  if (!src.publisher?.trim()) errs.push("source.publisher がありません");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(src.checked ?? "")) errs.push("source.checked（確認日 YYYY-MM-DD）がありません");
  if (!src.quote || src.quote.trim().length < minQuote) errs.push(`source.quote（原文の抜き出し ${minQuote}文字以上）がありません`);
  return errs;
}

export function validateTrivia(items) {
  const errors = [];
  const ids = new Set();
  for (const t of items) {
    const where = `${t.__file ?? ""} ${t.id ?? "(idなし)"}`;
    const e = (m) => errors.push(`${where}: ${m}`);
    if (!t.id || ids.has(t.id)) e("id がないか、重なっています");
    ids.add(t.id);
    if (!GENRES.includes(t.genre)) e(`genre「${t.genre}」は使えません`);
    else if (!t.id?.startsWith(t.genre + "-")) e("id はジャンル名で始めてください");
    if (typeof t.text !== "string" || !t.text.trim()) { e("text がありません"); continue; }
    if (!checkRuby(t.text)) e("ふりがなの記法 {漢字|よみ} がこわれています");
    const p = plain(t.text);
    if (p.length > 90) e(`text が長すぎます（${p.length}字）`);
    for (const w of HEARSAY) if (p.includes(w)) e(`伝聞・あいまいな表現「${w}」があります`);
    for (const w of NG_WORDS) if (p.includes(w)) e(`子ども向けにしない言葉「${w}」があります`);
    // 「ばか」「バカ」「アホ」「ブス」は、ふつうの言葉の一部（〜したばかり・アバカ・アホウドリ・ペロブスカイト）のときは止めない
    if (/ばか(?!り)|(?<![アァ])バカ|アホ(?!ウドリ)|(?<!ペロ)ブス/.test(p)) e("子ども向けにしない言葉（ばか・アホ・ブスなど）があります");
    for (const m of checkSource(t.source, 8)) e(m);
  }
  return errors;
}

export function validateMaterials(items) {
  const errors = [];
  const ids = new Set();
  for (const m of items) {
    const where = `${m.__file ?? ""} ${m.id ?? "(idなし)"}`;
    const e = (s) => errors.push(`${where}: ${s}`);
    if (!m.id || ids.has(m.id)) e("id がないか、重なっています");
    ids.add(m.id);
    if (!KINDS.includes(m.kind)) e(`kind「${m.kind}」は使えません`);
    else if (m.unit !== UNITS[m.kind]) e(`unit は ${UNITS[m.kind]} にそろえてください`);
    if (!(typeof m.value === "number" && Number.isFinite(m.value) && m.value > 0)) e("value が正の数ではありません");
    for (const f of ["name", "dim", "counter", "group"]) if (!m[f]?.trim?.()) e(`${f} がありません`);
    for (const f of ["name", "dim"]) if (m[f] && !checkRuby(m[f])) e(`${f} のふりがな記法がこわれています`);
    if (typeof m.approx !== "boolean") e("approx（幅のある数字か）を true/false で書いてください");
    if (m.approx && !m.note?.includes("代表値")) e("幅のある数字は note に「代表値」であることと出典の書き方を書いてください");
    for (const w of NG_WORDS) if (plain(`${m.name}${m.note ?? ""}`).includes(w)) e(`子ども向けにしない言葉「${w}」があります`);
    for (const s of checkSource(m.source, 1)) e(s);
    if (m.source?.quote && !/\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|hundred|thousand|million)\b/i.test(m.source.quote)) e("quote に数字が入っていません");
  }
  return errors;
}

/** どの雑学にもレア度がついているか（ない id・知らない id・まちがった値は失敗） */
export function validateRarity(trivia, rarity) {
  const errors = [];
  const ids = new Set(trivia.map((t) => t.id));
  for (const t of trivia) {
    if (!(t.id in rarity)) errors.push(`${t.__file ?? ""} ${t.id}: レア度（data/rarity/）がありません`);
    else if (!RARITY_KEYS.includes(rarity[t.id])) errors.push(`${t.id}: レア度「${rarity[t.id]}」は使えません`);
  }
  for (const id of Object.keys(rarity)) if (!ids.has(id)) errors.push(`rarity ${id}: そんな雑学はありません`);
  return errors;
}

/** お知らせ（data/news.json）：日付・ジャンル・雑学の id が正しいか */
export function validateNews(news, trivia) {
  const errors = [];
  if (!Array.isArray(news)) return ["news.json が配列ではありません"];
  const byId = new Map(trivia.map((t) => [t.id, t]));
  news.forEach((n, i) => {
    const at = `news[${i}]`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date ?? "") || Number.isNaN(Date.parse(n.date))) errors.push(`${at}: date「${n.date}」は YYYY-MM-DD で書いてください`);
    if (!GENRES.includes(n.genre)) errors.push(`${at}: genre「${n.genre}」はありません`);
    if (n.topic !== undefined && (typeof n.topic !== "string" || !n.topic.trim() || n.topic.length > 20)) errors.push(`${at}: topic は20字までの文字です`);
    if (!Array.isArray(n.ids) || n.ids.length === 0) { errors.push(`${at}: ids がありません`); return; }
    for (const id of n.ids) {
      const t = byId.get(id);
      if (!t) errors.push(`${at}: 雑学 ${id} がありません`);
      else if (t.genre !== n.genre) errors.push(`${at}: ${id} は ${n.genre} の雑学ではありません`);
    }
    if (new Set(n.ids).size !== n.ids.length) errors.push(`${at}: ids に同じものがあります`);
  });
  return errors;
}

/** 比べっこの全組み合わせを作って、数字が誤解を招かないかを調べる */
export function validateComparisons(materials) {
  const errors = [];
  const pairs = allPairs(materials);
  const perKind = {};
  for (const [a, b] of pairs) {
    const d = describe(a, b);
    perKind[a.kind] = (perKind[a.kind] ?? 0) + 1;
    const rel = Math.abs(d.rounded - d.ratio) / d.ratio;
    const limit = d.approx ? 0.4 : 0.17;
    if (d.ratio < RATIO_MIN || d.ratio > RATIO_MAX) errors.push(`${a.id}×${b.id}: 比が範囲外`);
    if (rel > limit) errors.push(`${a.id}×${b.id}: 丸めで ${Math.round(rel * 100)}% ずれます（${d.ratio} → ${d.rounded}）`);
    const text = d.lead + d.punch + d.details.map((x) => x.value).join("");
    if (/undefined|NaN|Infinity|null/.test(text)) errors.push(`${a.id}×${b.id}: 文がこわれています「${plain(text)}」`);
  }
  return { errors, total: pairs.length, perKind };
}

// ---- コマンドとして動かしたとき
if (import.meta.url === `file://${process.argv[1]}`) {
  const trivia = loadTrivia();
  const materials = loadMaterials();
  const tErr = validateTrivia(trivia);
  const rarity = loadRarity();
  const rErr = validateRarity(trivia, rarity);
  const mErr = validateMaterials(materials);
  const nErr = validateNews(loadNews(), trivia);
  const c = validateComparisons(materials.filter((m) => !mErr.some((e) => e.includes(` ${m.id}:`))));
  const errors = [...tErr, ...rErr, ...nErr, ...mErr, ...c.errors];

  const byGenre = Object.fromEntries(GENRES.map((g) => [g, trivia.filter((t) => t.genre === g).length]));
  const byKind = Object.fromEntries(KINDS.map((k) => [k, materials.filter((m) => m.kind === k).length]));
  console.log(`手書き雑学: ${trivia.length}こ`, byGenre);
  console.log("レア度:", Object.fromEntries(RARITY_KEYS.map((k) => [k, trivia.filter((t) => rarity[t.id] === k).length])));
  console.log(`比べっこ材料: ${materials.length}こ`, byKind);
  console.log(`比べっこの組み合わせ: ${c.total}通り`, c.perKind);
  const noSource = [...trivia, ...materials].filter((x) => !x.source?.url).length;
  console.log(`出典のないデータ: ${noSource}こ`);
  if (errors.length) {
    console.error(`\n✗ ${errors.length}この問題があります`);
    for (const e of errors.slice(0, 200)) console.error("  - " + e);
    process.exit(1);
  }
  console.log("\n✓ 検証OK");
}
