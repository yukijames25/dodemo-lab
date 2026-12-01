// 画面（app.js）とビルド（scripts/build.mjs）の両方で使う部品

// icon はサイトのルートから見た絵のパス（Fluent Emoji 3D・MIT）
export const GENRES = {
  animal: { label: "どうぶつ", icon: "img/animal.webp" },
  food: { label: "たべもの", icon: "img/food.webp" },
  body: { label: "からだ", icon: "img/body.webp" },
  space: { label: "うちゅう", icon: "img/space.webp" },
  ride: { label: "のりもの・たてもの", icon: "img/ride.webp" },
  word: { label: "ことば・もの", icon: "img/word.webp" },
};

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** {漢字|よみ} を <ruby> にする（中身はエスケープする） */
export const ruby = (s) => esc(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "<ruby>$1<rt>$2</rt></ruby>");

/** {漢字|よみ} から漢字だけを残す */
export const plain = (s) => String(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "$1");

/** 研究報告の番号（同じ雑学にはいつも同じ番号） */
export function reportNo(key) {
  let h = 2166136261;
  for (const ch of key) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return String((h >>> 0) % 10000).padStart(4, "0");
}

/** 手書き雑学1つぶんの静的ページの場所（サイトのルートからの相対パス） */
export const triviaPath = (id) => `r/${id}.html`;
export const genrePath = (genre) => `g/${genre}.html`;
