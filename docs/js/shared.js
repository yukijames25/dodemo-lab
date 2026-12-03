// 画面（app.js）とビルド（scripts/build.mjs）の両方で使う部品

// icon はサイトのルートから見た絵のパス（いらすとや。docs/img/CREDITS.txt）
export const GENRES = {
  animal: { label: "どうぶつ", icon: "img/animal.webp" },
  food: { label: "たべもの", icon: "img/food.webp" },
  body: { label: "からだ", icon: "img/body.webp" },
  space: { label: "うちゅう", icon: "img/space.webp" },
  ride: { label: "のりもの・\u200Bたてもの", icon: "img/ride.webp" },
  word: { label: "ことば・\u200Bもの", icon: "img/word.webp" },
  japan: { label: "にっぽん", icon: "img/japan.webp" },
  gourmet: { label: "にっぽんの\u200Bグルメ", icon: "img/gourmet.webp" },
  world: { label: "せかいの\u200Bグルメ", icon: "img/world.webp" },
  landmark: { label: "せかいの\u200Bたてもの", icon: "img/landmark.webp" },
  sea: { label: "うみの\u200Bいきもの", icon: "img/sea.webp" },
  nature: { label: "むし・\u200Bしょくぶつ", icon: "img/nature.webp" },
  money: { label: "おかね", icon: "img/money.webp" },
  history: { label: "れきし", icon: "img/history.webp" },
  sports: { label: "スポーツ", icon: "img/sports.webp" },
  dino: { label: "きょうりゅう・\u200Bかせき", icon: "img/dino.webp" },
  weather: { label: "てんき", icon: "img/weather.webp" },
  earth: { label: "ちきゅう・\u200Bいし", icon: "img/earth.webp" },
  energy: { label: "でんき・\u200Bエネルギー", icon: "img/energy.webp" },
  sky: { label: "ひこうき", icon: "img/sky.webp" },
  tech: { label: "ロボット・\u200Bコンピュータ", icon: "img/tech.webp" },
  art: { label: "おんがく・\u200Bびじゅつ", icon: "img/art.webp" },
  school: { label: "がっこう", icon: "img/school.webp" },
  post: { label: "ゆうびん・\u200Bでんわ", icon: "img/post.webp" },
};

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** {漢字|よみ} をふりがなつきの HTML にする（中身はエスケープする）。<ruby> タグはブラウザで描き方がちがうので使わない */
export const ruby = (s) =>
  esc(s).replace(
    /([「『（〔［【]*)\{([^|}]+)\|([^}]+)\}([、。，．」』）〕］】！？!?…〜]*)/g,
    (_, pre, base, yomi, post) => {
      const r = `<span class="rb">${base}<span class="rt" aria-hidden="true">${yomi}</span></span>`;
      // ふりがなのかたまりと、となりの「。」「」」などは同じ行にする（行の頭に「。」が来ないように）
      return pre || post ? `<span class="nb">${pre}${r}${post}</span>` : r;
    },
  );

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
  "晩ごはんの​ときに​話すとよい。",
  "それが​どうした。",
  "ちょっと​得した​気がする。​気のせいである。",
];
// SR・SSR は「役に立つ」側なので、「役に立たない」系の考察を出さない
const CONCLUSIONS_BY_RARITY = {
  SR: [
    "テストに​出るかもしれない。",
    "ちょっと​かしこくなった​気がする。",
    "しくみが​わかると、​世界が​ちょっと​おもしろい。",
    "{授業|じゅぎょう}で​思い出したら​勝ち。",
  ],
  SSR: [
    "めずらしく​役に立つ。​研究所としては​{想定外|そうていがい}である。",
    "これは​本当に​使える。​どうでもよくない。",
    "おぼえておくと、​いつか​助かる。",
    "家の人にも​教えてあげよう。",
  ],
};
export function conclusion(key, rarity = "N") {
  const list = CONCLUSIONS_BY_RARITY[rarity] ?? CONCLUSIONS;
  return list[Number(reportNo(key + "考察")) % list.length];
}

/** 手書き雑学1つぶんの静的ページの場所（サイトのルートからの相対パス） */
// ---- レア度（ガチャ）：役に立つほどレア。rate は出る確率（%）
export const RARITIES = {
  N: { name: "どうでもいい", rate: 60 },
  R: { name: "ウケる", rate: 25 },
  SR: { name: "ためになる", rate: 12 },
  SSR: { name: "役に立つ", rate: 3 },
};
export const RARITY_KEYS = Object.keys(RARITIES);
/** 0以上1未満の数 u から、確率どおりにレア度を1つ決める */
export function drawRarity(u) {
  let acc = 0;
  for (const k of RARITY_KEYS) {
    acc += RARITIES[k].rate / 100;
    if (u < acc) return k;
  }
  return "N";
}
/** カードの角につけるレア度の札 */
export const rarityTag = (k) =>
  `<span class="rarity-tag rarity-${k.toLowerCase()}"><b>${k}</b><span>${RARITIES[k].name}</span></span>`;

export const triviaPath = (id) => `r/${id}.html`;
export const genrePath = (genre) => `g/${genre}.html`;

/**
 * X の公式の投稿画面へのリンク（https://x.com/intent/post）。API キーもログインの仕組みもいらない。
 * 本文・その雑学のページのリンク・ハッシュタグが入った状態で投稿画面がひらく。
 */
export function postToXUrl(text, url) {
  // スペースは + ではなく %20 にする（+ のまま表示されることがあるため）
  const e = encodeURIComponent;
  return `https://x.com/intent/post?text=${e(plain(text))}${url ? `&url=${e(url)}` : ""}&hashtags=${e("どうでもいい研究所")}`;
}

/** X のロゴ（ボタン用の小さな SVG） */
export const X_LOGO = '<svg class="x-logo" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';

// ---- 「新発見」のお知らせ（data/news.json）
/** "2026-12-03" → "2026年12月3日" */
export function newsDate(d) {
  const [y, m, day] = d.split("-").map(Number);
  return `${y}年${m}月${day}日`;
}
/** お知らせ1件の見出し（HTML）。例：「どうぶつ」のジャンルで、新しいどうでもいい雑学が 30こ 発見されたぞ！ */
export function newsLine(n) {
  const label = esc(GENRES[n.genre]?.label.replace(/​/g, "") ?? n.genre);
  const topic = n.topic ? `（${esc(n.topic)}）` : "";
  return `<b>${label}</b>のジャンルで、新しい「どうでもいい雑学」が<b>${n.ids.length}こ</b>発見されたぞ！${topic}`;
}
/** 一覧ページの中で、お知らせ1件を指すための id */
export const newsAnchor = (n) => `news-${n.date}-${n.genre}`;
