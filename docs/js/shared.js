// 画面（app.js）とビルド（scripts/build.mjs）の両方で使う部品

// icon はサイトのルートから見た絵のパス（いらすとや。docs/img/CREDITS.txt）
export const GENRES = {
  animal: { label: "どうぶつ", icon: "img/animal.webp" },
  food: { label: "たべもの", icon: "img/food.webp" },
  body: { label: "からだ", icon: "img/body.webp" },
  space: { label: "うちゅう", icon: "img/space.webp" },
  ride: { label: "のりもの・\u200Bたてもの", icon: "img/ride.webp" },
  word: { label: "ことば・もの", icon: "img/word.webp" },
};

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** {漢字|よみ} を <ruby> にする（中身はエスケープする） */
export const ruby = (s) => esc(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "<ruby>$1<rt>$2</rt></ruby>");

/** {漢字|よみ} から漢字だけを残す */
export const plain = (s) => String(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "$1").replace(/\u200B/g, "");

/** 文節の切れ目の印（ゼロ幅スペース）。CSS の word-break: keep-all と組み合わせて使う */
export const BR = "\u200B";

/** 研究報告の番号（同じ雑学にはいつも同じ番号） */
export function reportNo(key) {
  let h = 2166136261;
  for (const ch of key) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return String((h >>> 0) % 10000).padStart(4, "0");
}

/** 報告書の「考察」。どの雑学にも同じ考察がつく（番号と同じしくみで選ぶ） */
const CONCLUSIONS = [
  "明日には​わすれている。",
  "テストには​出ない。",
  "生活は​1ミリも​変わらない。",
  "でも、​だれかに​言いたくなる。",
  "とくに​役に立たない。",
  "夕ごはんの​ときに​話すとよい。",
  "それが​どうした。",
  "ちょっと​得した​気がする。​気のせいである。",
];
export function conclusion(key) {
  return CONCLUSIONS[Number(reportNo(key + "考察")) % CONCLUSIONS.length];
}

/** 手書き雑学1つぶんの静的ページの場所（サイトのルートからの相対パス） */
export const triviaPath = (id) => `r/${id}.html`;
export const genrePath = (genre) => `g/${genre}.html`;
