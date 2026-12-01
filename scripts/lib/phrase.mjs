// 日本語の文を「文節」の切れ目でだけ改行させるための前処理（ビルド時に1回だけ動く）。
// Google の BudouX で文節を見つけて、その切れ目にゼロ幅スペース（U+200B）を入れる。
// 画面では CSS の word-break: keep-all と組み合わせて、
// 「気象庁の / 週間天気予報では、」のように意味のまとまりで行が分かれる。
// {漢字|よみ} のふりがなの中には切れ目を入れない。
import { loadDefaultJapaneseParser } from "budoux";

const parser = loadDefaultJapaneseParser();
export const ZWSP = "​";

/** {漢字|よみ} の記法を保ったまま、文節の切れ目に ZWSP を入れる */
export function addPhraseBreaks(markup) {
  if (!markup) return markup;
  // 1) 記法を「ふつうの文字」と「ふりがなのかたまり」に分ける
  const units = []; // { text: 画面に出る文字, raw: 元の記法 }
  const re = /\{([^|}]+)\|([^}]+)\}/g;
  let last = 0;
  for (const m of markup.matchAll(re)) {
    for (const ch of markup.slice(last, m.index)) units.push({ text: ch, raw: ch });
    units.push({ text: m[1], raw: m[0] });
    last = m.index + m[0].length;
  }
  for (const ch of markup.slice(last)) units.push({ text: ch, raw: ch });

  // 2) 画面に出る文字だけで文節に分け、切れ目の位置（何文字目か）を集める
  const plainText = units.map((u) => u.text).join("");
  const cuts = new Set();
  let pos = 0;
  for (const chunk of parser.parse(plainText)) {
    pos += chunk.length;
    if (pos < plainText.length) cuts.add(pos);
  }

  // 3) かたまりの「あいだ」にある切れ目にだけ ZWSP を入れる
  let out = "";
  pos = 0;
  units.forEach((u, i) => {
    out += u.raw;
    pos += u.text.length;
    if (cuts.has(pos) && i < units.length - 1) out += ZWSP;
  });
  return out;
}
