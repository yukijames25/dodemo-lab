// どうでもいい研究所 — 画面のうごき
// 演出はブラウザの Web Animations API だけで作る（ライブラリなし）。点滅は使わない。
import { randomComparison } from "./compare.js";
import { GENRES as BASE_GENRES, RARITIES, RARITY_KEYS, conclusion, drawRarity, esc, newsAnchor, newsDate, newsLine, plain, postToXUrl, rarityTag, reportNo, ruby, triviaPath } from "./shared.js";

const GENRES = { ...BASE_GENRES, compare: { label: "比べっこ", icon: "img/compare.webp" } };
const KIND_LABEL = { length: "長さ", mass: "重さ", speed: "速さ", area: "広さ", energy: "エネルギー" };
const COMPARE_SHARE = 0.4; // N（どうでもいい）が出たときに、比べっこを出す割合
// 博士のセリフ。1行に入らないときに変な所で切れないよう、改行の位置を決めておく（\n）
const SAYINGS = [
  "うむ！\n実にどうでもいい！", "けほっ…\nまた失敗…\u200Bいや、成功だ！", "これは学会で\n発表せねば。（しない）",
  "テストには\n出ないぞ。", "ふむ。\u200B明日だれかに\n話したまえ。", "すすけたが、\n出典はたしかだ。",
  "見たまえ！\nこの\u200B役に立たなさ！",
];
// レア度が高いときの博士のセリフ（N と R はふだんのセリフ）
const RARE_SAYINGS = {
  R: ["ほう！\nこれはウケるぞ。", "だれかに\n話したくなるな。"],
  SR: ["む、これは\n勉強になるぞ…", "しくみが\nわかってしまった…"],
  SSR: ["なんと…\n役に立つ…\u200Bだと…!?", "ばかな…\u200B\nこの研究所で\n役に立つ報告が…!?"],
};
const ZUKAN_KEY = "dodemo-zukan"; // 見たことのある雑学の id（ずかん）
// 博士の顔（いらすとや）
const FACES = { idle: "img/hakase-smile.webp", hmm: "img/hakase-hmm.webp", fail: "img/hakase-fail.webp", laugh: "img/hakase-laugh.webp", cry: "img/hakase-cry.webp" };
const REEL_H = 64; // .reel-item の高さ（CSS と同じ）

const $ = (id) => document.getElementById(id);
// 演出の強さ：ページのボタンで選んだもの（"full" / "calm"）→ なければスマホの「動きをへらす」設定
const MOTION_KEY = "dodemo-motion";
let motionMemory = null; // 保存できないブラウザでも、今回は切りかえられるように
function motionChoice() {
  if (motionMemory) return motionMemory;
  try { return localStorage.getItem(MOTION_KEY); } catch { return null; }
}
const systemCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const reduceMotion = () => {
  const m = motionChoice();
  return m === "calm" || (m !== "full" && systemCalm());
};
function applyMotionUI() {
  const calm = reduceMotion();
  document.documentElement.classList.toggle("motion-calm", calm);
  $("motion-label").textContent = calm ? "ひかえめ" : "おおげさ";
  $("motion-toggle").setAttribute("aria-pressed", String(!calm));
}
function toggleMotion() {
  motionMemory = reduceMotion() ? "full" : "calm";
  try { localStorage.setItem(MOTION_KEY, motionMemory); } catch { /* 保存できなくても今回は切りかわる */ }
  applyMotionUI();
  say(reduceMotion() ? "うむ、\nひかえめにしよう。" : "よし！\nおおげさにいくぞ！");
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (min, max) => min + Math.random() * (max - min);
/** アニメーションを動かして、終わるまで待つ */
// 1つの演出が失敗しても（古いブラウザなど）、ほかの演出や結果の表示は止まらないようにする
const play = (el, frames, opts) => {
  try {
    const a = el.animate(frames, { fill: "both", ...opts });
    return a.finished ? a.finished.catch(() => {}) : new Promise((r) => setTimeout(r, opts?.duration ?? 0));
  } catch {
    return Promise.resolve();
  }
};

// ゆっくり → ぴたっ と止まる（少し行きすぎて戻る）
const EASE_BACK = "cubic-bezier(.34,1.56,.64,1)";
const EASE_OUT = "cubic-bezier(.22,1,.36,1)";

let data = null;
const decks = {}; // レア度ごとの山札
let busy = false;
let current = null;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ガチャ：さきにレア度を決めてから、そのレア度の山札から1まいひく
function nextResult() {
  let rarity = drawRarity(Math.random());
  if (rarity === "N" && data.materials.length && Math.random() < COMPARE_SHARE) {
    const c = randomComparison(data.materials);
    if (c) return { type: "compare", genre: "compare", key: c.ids.join("×"), rarity: "N", ...c };
  }
  if (!data.trivia.some((t) => t.rarity === rarity)) rarity = "N";
  if (!decks[rarity]?.length) decks[rarity] = shuffle(data.trivia.filter((t) => t.rarity === rarity));
  const t = decks[rarity].pop();
  return { type: "trivia", genre: t.genre, key: t.id, rarity, text: t.text, sources: [t.source] };
}

// ---- ずかん（どのレア度を何こ見たか。保存できないブラウザでは、今回のあいだだけ数える）
let zukanMemory = new Set();
function loadZukan() {
  try { return new Set(JSON.parse(localStorage.getItem(ZUKAN_KEY) ?? "[]")); } catch { return zukanMemory; }
}
function addZukan(id) {
  const seen = loadZukan();
  seen.add(id);
  zukanMemory = seen;
  try { localStorage.setItem(ZUKAN_KEY, JSON.stringify([...seen])); } catch { /* 保存できなくても動く */ }
}
function renderZukan() {
  if (!data) return;
  const seen = loadZukan();
  const rows = RARITY_KEYS.map((k) => {
    const all = data.trivia.filter((t) => t.rarity === k);
    const got = all.filter((t) => seen.has(t.id)).length;
    return `<li class="z-${k.toLowerCase()}"><b>${k}</b><span class="z-name">${RARITIES[k].name}</span><span class="z-count">${got}<small>／${all.length}</small></span><span class="z-rate">${RARITIES[k].rate}%</span></li>`;
  });
  $("zukan-list").innerHTML = rows.join("");
}

// ---- スロット
const iconHtml = (src) => `<img src="${esc(src)}" alt="" width="44" height="44">`;
function fillReel(el, items) {
  el.innerHTML = items.map((x) => `<div class="reel-item"><span>${x}</span></div>`).join("");
}
function randomIcons(n) {
  const icons = Object.values(GENRES).map((g) => iconHtml(g.icon));
  return Array.from({ length: n }, () => pick(icons));
}
function finalReelItems(r) {
  if (r.type === "compare") {
    const [a, b] = r.details;
    return [ruby(a.name), iconHtml(GENRES.compare.icon), ruby(b.name)];
  }
  const g = GENRES[r.genre];
  return [iconHtml(g.icon), esc(g.label), iconHtml(g.icon)];
}

/** リールを回して、i 番目を順番に止める */
async function spinReels(finals) {
  const spins = [0, 1, 2].map((i) => {
    const strip = $(`reel${i}`);
    const seq = randomIcons(8);
    fillReel(strip, [...seq, ...seq]); // 2回くり返すと、すき間なく回る
    strip.parentElement.classList.add("spinning");
    return strip.animate(
      [{ transform: "translateY(0)" }, { transform: `translateY(-${REEL_H * 8}px)` }],
      { duration: 420, iterations: Infinity, easing: "linear" },
    );
  });
  for (let i = 0; i < 3; i++) {
    await wait(i === 0 ? 650 : 320);
    spins[i].cancel();
    const strip = $(`reel${i}`);
    strip.parentElement.classList.remove("spinning");
    fillReel(strip, [finals[i]]);
    play(strip, [{ transform: `translateY(-${REEL_H * 0.6}px)` }, { transform: "translateY(0)" }], { duration: 380, easing: EASE_BACK });
  }
}

// ---- 報告書カード
function renderCard(r) {
  const card = $("card");
  card.classList.remove("empty", "rare-r", "rare-sr", "rare-ssr");
  if (r.rarity !== "N") card.classList.add(`rare-${r.rarity.toLowerCase()}`);
  $("card-rarity").innerHTML = rarityTag(r.rarity);
  $("card-no").textContent = `研究報告 No.${reportNo(r.key)}`;
  const g = GENRES[r.genre];
  const label = r.type === "compare" ? `比べっこ・${KIND_LABEL[r.kind]}` : g.label;
  $("card-genre").innerHTML = `<img src="${esc(g.icon)}" alt="" width="20" height="20">${esc(label)}`;
  if (r.type === "compare") {
    $("card-body").innerHTML = `
      <p class="lead phrase">${ruby(r.lead)}</p>
      <p class="punch-wrap phrase"><span class="punch">${ruby(r.punch)}</span></p>
      <ul class="detail phrase">
        ${r.details.map((d) => `<li>${ruby(d.name)}の\u200B${ruby(d.dim)}：\u200B<span class="v">${esc(d.value)}</span>${
          d.note ? `<span class="note">（${ruby(d.note)}）</span>` : ""}</li>`).join("")}
        <li class="note">※ わり算して、\u200Bまるめた数です${r.approx ? "\u200B（数に幅があるので、\u200Bざっくりまるめ）" : ""}。</li>
      </ul>
      <p class="kousatsu phrase"><b>考察</b>${ruby(conclusion(r.key, r.rarity))}</p>`;
  } else {
    $("card-body").innerHTML = `<p class="fact phrase">${ruby(r.text)}</p>
      <p class="kousatsu phrase"><b>考察</b>${ruby(conclusion(r.key, r.rarity))}</p>`;
  }
  const body = r.type === "compare" ? `${r.lead}${r.punch}` : r.text;
  $("post-x").href = postToXUrl(`【研究報告 No.${reportNo(r.key)}】${body}`, shareUrl(r));
  const seen = new Set();
  $("refs").innerHTML = r.sources
    .filter((s) => !seen.has(s.url + s.title) && seen.add(s.url + s.title))
    .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>
      <span class="meta">（${esc(s.publisher)}・${esc(s.checked)} 確認）</span></li>`)
    .join("");
}

/** 共有するときのリンク：手書き雑学は、その雑学だけのページ（X のカードにその雑学が出る） */
function shareUrl(r) {
  const home = new URL("./", location.href).href;
  return r.type === "trivia" ? new URL(triviaPath(r.key), home).href : home;
}

function shareText(r) {
  const body = r.type === "compare" ? `${plain(r.lead)}${plain(r.punch)}` : plain(r.text);
  return `【研究報告 No.${reportNo(r.key)}】${body}\n出典：${r.sources.map((s) => s.publisher).join("・")}\n#どうでもいい研究所`;
}

// ---- 演出のパーツ
function say(text) {
  const el = $("hakase-say");
  el.innerHTML = esc(text).replace(/\n/g, "<br>");
  if (!reduceMotion()) play(el, [{ transform: "scale(.92)", opacity: 0.4 }, { transform: "scale(1)", opacity: 1 }], { duration: 260, easing: EASE_BACK });
}

function shakeFlask(flask) {
  flask.classList.add("boil");
  return play(flask, [
    { transform: "rotate(0) scale(1)" },
    { transform: "rotate(-7deg) scale(1.02, .98)" }, { transform: "rotate(7deg) scale(.98, 1.03)" },
    { transform: "rotate(-9deg) scale(1.04, .96)" }, { transform: "rotate(9deg) scale(.97, 1.05)" },
    { transform: "rotate(-11deg) scale(1.06, .94)" }, { transform: "rotate(11deg) scale(.95, 1.08)" },
    { transform: "rotate(0) scale(1.18, .82)" },
  ], { duration: 900, easing: "ease-in" });
}

/**
 * ボンッ！ フラスコから煙が一気にふき出して、画面いっぱいにもくもく → ゆっくり晴れる。
 * 煙のかたまりは毎回ランダムに作る（同じ形にならない）。光らせない。
 */
function explode() {
  const smoke = $("smoke");
  smoke.replaceChildren();
  smoke.classList.add("on");
  const vw = window.innerWidth, vh = window.innerHeight;
  const big = Math.max(vw, vh);
  const fr = $("flask").getBoundingClientRect();
  // フラスコが画面の外なら、画面のまん中から
  const ox = fr.bottom > 0 && fr.top < vh ? fr.left + fr.width / 2 : vw / 2;
  const oy = fr.bottom > 0 && fr.top < vh ? fr.top + fr.height * 0.3 : vh / 2;
  const TOTAL = 2700;

  const cloud = (size) => {
    const el = document.createElement("span");
    el.className = "cloud";
    el.style.width = el.style.height = `${size}px`;
    el.style.marginLeft = el.style.marginTop = `${-size / 2}px`;
    el.style.animationDuration = `${rand(0.28, 0.5)}s`; // ぶよぶよの速さもバラバラに
    smoke.append(el);
    return el;
  };
  const at = (x, y, s, r = 0) => `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`;

  // 1) フラスコから四方八方へふき出す煙
  const N = 16;
  for (let i = 0; i < N; i++) {
    const size = rand(0.22, 0.42) * big;
    const el = cloud(size);
    const ang = (i / N) * Math.PI * 2 + rand(-0.25, 0.25);
    const dist = rand(0.18, 0.42) * big;
    const dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist * 0.8;
    const r = rand(-40, 40);
    play(el, [
      { transform: at(ox, oy, 0.05, r), opacity: 0 },
      { transform: at(ox + dx * 0.55, oy + dy * 0.55 - 20, 0.85, r / 2), opacity: 1, offset: 0.09 },
      { transform: at(ox + dx, oy + dy - 30, 1.15, 0), opacity: 1, offset: 0.3 },
      { transform: at(ox + dx * 1.08, oy + dy - 50, 1.05, -r / 4), opacity: 1, offset: 0.5 },
      { transform: at(ox + dx * 1.15, oy + dy - 70, 1.2, r / 4), opacity: 1, offset: 0.6 },
      // 晴れるとき：その場で消さずに、画面の外へころがっていく（重なった線がすけないように）
      { transform: at(ox + dx * 3.2, oy + dy * 2.4 - 0.5 * vh, 1.5, r), opacity: 1, offset: 0.92 },
      { transform: at(ox + dx * 3.6, oy + dy * 2.8 - 0.6 * vh, 1.6, r), opacity: 0 },
    ], { duration: TOTAL, delay: i * 18, easing: "cubic-bezier(.2,.8,.3,1)" });
  }

  // 2) すき間をうめる「2波目」：画面のあちこちで、もこもこふくらむ
  const cols = 3, rows = 4;
  for (let i = 0; i < cols * rows; i++) {
    const size = rand(0.32, 0.5) * big;
    const el = cloud(size);
    const x = ((i % cols) + 0.5) / cols * vw + rand(-0.08, 0.08) * vw;
    const y = (Math.floor(i / cols) + 0.5) / rows * vh + rand(-0.06, 0.06) * vh;
    const r = rand(-30, 30);
    play(el, [
      { transform: at(x, y + 40, 0.1, r), opacity: 0 },
      { transform: at(x, y, 1, r / 2), opacity: 1, offset: 0.22 },
      { transform: at(x + rand(-12, 12), y - 16, 1.12, 0), opacity: 1, offset: 0.45 },
      { transform: at(x + rand(-12, 12), y - 24, 1.02, -r / 3), opacity: 1, offset: 0.56 },
      { transform: at(x + (x < vw / 2 ? -1 : 1) * vw * 1.1, y - 0.55 * vh, 1.4, r), opacity: 1, offset: 0.9 },
      { transform: at(x + (x < vw / 2 ? -1 : 1) * vw * 1.3, y - 0.65 * vh, 1.5, r), opacity: 0 },
    ], { duration: TOTAL - 200, delay: 140 + rand(0, 160), easing: "cubic-bezier(.25,.8,.3,1)" });
  }

  // 3) まん中の爆発の絵と「ボンッ！」
  const boom = document.createElement("img");
  boom.className = "boom"; boom.src = "img/boom.webp"; boom.alt = "";
  const bs = Math.min(vw, vh) * 0.9;
  boom.style.width = boom.style.height = `${bs}px`;
  boom.style.marginLeft = boom.style.marginTop = `${-bs / 2}px`;
  smoke.append(boom);
  play(boom, [
    { transform: at(ox, oy, 0.1, -30), opacity: 0 },
    { transform: at(vw / 2, vh / 2, 1.1, 8), opacity: 1, offset: 0.25 },
    { transform: at(vw / 2, vh / 2, 0.95, -4), opacity: 1, offset: 0.45 },
    { transform: at(vw / 2, vh / 2 - 30, 1.3, 10), opacity: 0 },
  ], { duration: 1100, easing: "cubic-bezier(.2,.9,.3,1)" });

  const bon = document.createElement("span");
  bon.className = "bon"; bon.textContent = "ボンッ！";
  smoke.append(bon);
  play(bon, [
    { transform: "translate(-50%, -50%) scale(.2) rotate(-14deg)", opacity: 0 },
    { transform: "translate(-50%, -50%) scale(1.45, .7) rotate(-10deg)", opacity: 1, offset: 0.12 },
    { transform: "translate(-50%, -50%) scale(.85, 1.25) rotate(-6deg)", opacity: 1, offset: 0.22 },
    { transform: "translate(-50%, -50%) scale(1.1, .95) rotate(-8deg)", opacity: 1, offset: 0.32 },
    { transform: "translate(-50%, -50%) scale(1) rotate(-8deg)", opacity: 1, offset: 0.42 },
    { transform: "translate(-50%, -58%) scale(1.04) rotate(-8deg)", opacity: 1, offset: 0.7 },
    { transform: "translate(-50%, -90%) scale(1.1) rotate(-8deg)", opacity: 0 },
  ], { duration: 1700, easing: "ease-out" });

  // 4) 画面がドカンとゆれる（光らせない）
  const shake = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const a = 14 * (1 - k / 8);
    return { transform: `translate(${rand(-a, a)}px, ${rand(-a, a)}px) rotate(${rand(-a, a) / 10}deg)` };
  });
  play($("page"), [...shake, { transform: "none" }], { duration: 520, easing: "linear" })
    .then(() => $("page").getAnimations().forEach((a) => a.cancel()));

  setTimeout(() => { smoke.classList.remove("on"); smoke.replaceChildren(); }, TOTAL + 400);
}

/**
 * 「動きをへらす」設定のときのボンッ！：煙は動かさず、その場でふわっと出て、ふわっと消えるだけ。
 * 画面ゆれ・ふくらみ・回転はしない（光らせもしない）。
 */
function softExplode() {
  const smoke = $("smoke");
  smoke.replaceChildren();
  smoke.classList.add("on", "soft");
  const vw = window.innerWidth, vh = window.innerHeight, big = Math.max(vw, vh);
  const spots = [[0.2, 0.25], [0.75, 0.2], [0.5, 0.45], [0.15, 0.65], [0.8, 0.62], [0.45, 0.85], [0.5, 0.1]];
  for (const [fx, fy] of spots) {
    const size = big * 0.42;
    const el = document.createElement("span");
    el.className = "cloud";
    el.style.width = el.style.height = `${size}px`;
    el.style.left = `${fx * vw - size / 2}px`;
    el.style.top = `${fy * vh - size / 2}px`;
    smoke.append(el);
    play(el, [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1600, easing: "ease-in-out" });
  }
  const bon = document.createElement("span");
  bon.className = "bon"; bon.textContent = "ボンッ！";
  bon.style.transform = "translate(-50%, -50%) rotate(-8deg)";
  smoke.append(bon);
  play(bon, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], { duration: 1600, easing: "ease-in-out" });
  setTimeout(() => { smoke.classList.remove("on", "soft"); smoke.replaceChildren(); }, 1700);
}

/** 博士の顔をかえる（ぴょこっと跳ねる） */
function face(name, jump = false) {
  const img = $("hakase-img");
  img.src = FACES[name];
  $("hakase").dataset.face = name;
  if (jump && !reduceMotion()) {
    // 絵そのものはふだん小さくゆれているので、外側の箱をはねさせる（Safari でも重ならないように）
    play($("hakase"), [
      { transform: "translateY(0) scale(1)" }, { transform: "translateY(-16px) scale(.94, 1.08)", offset: 0.3 },
      { transform: "translateY(0) scale(1.08, .92)", offset: 0.6 }, { transform: "translateY(0) scale(1)" },
    ], { duration: 520, easing: "ease-out" }).then(() => $("hakase").getAnimations?.().forEach((a) => a.cancel()));
  }
}

/** 報告書が上から落ちてきて、ハンコがドン */
async function dropCard(card) {
  card.classList.add("reveal");
  await play(card, [
    { opacity: 0, transform: "translateY(-40px) rotate(-4deg) scale(.96)" },
    { opacity: 1, transform: "translateY(6px) rotate(1deg) scale(1)", offset: 0.65 },
    { opacity: 1, transform: "translateY(0) rotate(0) scale(1)" },
  ], { duration: 560, easing: EASE_OUT });
  card.getAnimations().forEach((a) => a.cancel());
  const stamp = $("stamp");
  await play(stamp, [
    { opacity: 0, transform: "rotate(-14deg) scale(2.2)" },
    { opacity: 1, transform: "rotate(-14deg) scale(.92)", offset: 0.7 },
    { opacity: 1, transform: "rotate(-14deg) scale(1)" },
  ], { duration: 360, easing: "cubic-bezier(.5,0,.75,0)" });
  stamp.getAnimations().forEach((a) => a.cancel());
  play(card, [{ transform: "translateY(0)" }, { transform: "translateY(3px)" }, { transform: "translateY(0)" }], { duration: 160 })
    .then(() => card.getAnimations().forEach((a) => a.cancel()));
}

// ---- レバー
async function pull() {
  if (busy || !data) return;
  busy = true;
  const lever = $("lever"), card = $("card"), flask = $("flask");
  lever.disabled = true;
  lever.classList.add("pulled");
  face("idle");
  card.classList.remove("reveal");
  const r = nextResult();
  current = r;
  const finals = finalReelItems(r);

  if (reduceMotion()) {
    // 動きをへらす設定：リールは回さず、煙は動かさずにふわっと出して消すだけ
    finals.forEach((f, i) => fillReel($(`reel${i}`), [f]));
    softExplode();
    face("fail");
    say("げほっ！\nげほっ！");
    await wait(500); // 煙がいちばん濃いあいだに中身を入れかえる
    renderCard(r);
    card.classList.add("reveal");
    await wait(500);
    await play(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    card.getAnimations().forEach((a) => a.cancel());
    face("laugh");
    say(sayingFor(r));
  } else {
    say("けんきゅう中…");
    await spinReels(finals);
    face("hmm");
    say("む？\nフラスコのようすが…");
    await shakeFlask(flask);
    flask.getAnimations().forEach((a) => a.cancel());
    flask.classList.remove("boil");
    explode();
    face("fail", true);
    say("げほっ！\nげほっ！");
    await wait(550); // 煙がいちばん濃いあいだに中身を入れかえる
    play(card, [{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
    renderCard(r);
    await wait(1000); // 煙が晴れはじめたら、報告書が落ちてくる
    await dropCard(card);
    face(r.rarity === "SSR" ? "hmm" : "laugh");
    say(sayingFor(r));
  }
  if (r.type === "trivia") addZukan(r.key);
  renderZukan();
  $("card-actions").hidden = false;
  lever.classList.remove("pulled");
  lever.disabled = false;
  busy = false;
  if (card.getBoundingClientRect().top > window.innerHeight * 0.6) {
    skipStop();
    card.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  }
}

// ---- 新発見のお知らせ：最新3件（お知らせがないときは、欄ごと出さない）
function renderNews() {
  const news = data.news ?? [];
  if (!news.length) return;
  $("news-list").innerHTML = news.slice(0, 3).map((n) =>
    `<li><a href="w/news.html#${newsAnchor(n)}"><time datetime="${n.date}">${newsDate(n.date)}</time><span class="phrase">${newsLine(n)}</span></a></li>`).join("");
  $("news").hidden = false;
}

function sayingFor(r) {
  return RARE_SAYINGS[r.rarity] ? pick(RARE_SAYINGS[r.rarity]) : pick(SAYINGS);
}

async function share() {
  if (!current) return;
  const text = shareText(current);
  const url = shareUrl(current);
  try {
    if (navigator.share) { await navigator.share({ text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    say("コピーしたぞ。\nだれかに見せたまえ。");
  } catch { /* キャンセルされたときは何もしない */ }
}

// 研究マシンが止まる位置：画面のまんなか（マシンが画面より高いときは上が少し見えるところ）。
// 大きい画面で、さいしょからまんなかより上にあるときは、その位置で止める（下にずれないように）
function placeMachine() {
  const m = document.querySelector(".machine");
  const hold = m.parentElement.getBoundingClientRect().top + window.scrollY;
  const center = Math.round((window.innerHeight - m.offsetHeight) / 2);
  const top = Math.max(8, Math.min(center, Math.round(hold)));
  document.documentElement.style.setProperty("--machine-top", `${top}px`);
  stopY = Math.max(0, Math.round(hold - top)); // ここまでスクロールすると、マシンが止まる位置に来る
}

/** 研究マシンが画面のまんなかに来るスクロール位置（いまのレイアウトで計算する。上に足りないときはマイナス） */
function machineCenterY() {
  const m = document.querySelector(".machine");
  const holdTop = m.parentElement.getBoundingClientRect().top + window.scrollY;
  return Math.round(holdTop + m.offsetHeight / 2 - window.innerHeight / 2);
}

// 大きい画面（PC）では、いちばん上までもどってもマシンがまんなかより上にある。
// そのときは、ページの上にすきまを足して、まんなかまで下げられるようにする（見た目が動かないように、すきまの分だけスクロールもずらす）
let roomAbove = 0;
function centerMachine() {
  const need = -machineCenterY();
  if (need > 0) {
    const m = document.querySelector(".machine");
    const before = m.getBoundingClientRect().top;
    roomAbove += need;
    document.querySelector(".page").style.paddingTop = `${roomAbove}px`;
    window.scrollTo({ top: window.scrollY + m.getBoundingClientRect().top - before, behavior: "instant" });
  }
  placeMachine();
  window.scrollTo({ top: Math.max(0, machineCenterY()), behavior: reduceMotion() ? "auto" : "smooth" });
}

// ---- 研究マシンのところで、スクロールを一回とめる
// 下にスクロールしてマシンが止まる位置をこえたら、その位置にもどして、しばらく（指やホイールが落ち着くまで）
// スクロールを受けつけない。もう一回スクロールすれば、その先へ進める。上へもどると、また止まるようになる。
let stopY = 0, lastY = 0, armed = true, lockedUntil = 0, lastInput = 0;
// 止まる時間：最低 0.8 秒。指やホイールの勢いが落ち着くまで待つが、1.3 秒でかならず放す
const LOCK_MIN = 800, LOCK_QUIET = 200, LOCK_MAX = 1300;
const blockInput = (e) => { lastInput = performance.now(); e.preventDefault(); };
function stopScroll() {
  const html = document.documentElement;
  const start = performance.now();
  armed = false;
  lastInput = start;
  html.classList.add("scroll-stop"); // overflow:hidden で、スマホの慣性スクロールも止める
  // 入力を止める見はりは、止まっているあいだだけつける（ふだんからつけると、スマホのスクロールが重くなる）
  for (const ev of ["wheel", "touchmove"]) window.addEventListener(ev, blockInput, { passive: false });
  window.scrollTo(0, stopY);
  const release = () => {
    const now = performance.now();
    if (now - lastInput < LOCK_QUIET && now - start < LOCK_MAX) { setTimeout(release, 50); return; }
    html.classList.remove("scroll-stop");
    for (const ev of ["wheel", "touchmove"]) window.removeEventListener(ev, blockInput);
  };
  setTimeout(release, LOCK_MIN);
}
function onScroll() {
  const y = window.scrollY;
  if (y < stopY - 40) armed = true; // 上へもどったら、また止まるように
  if (armed && !reduceMotion() && performance.now() > lockedUntil && lastY < stopY && y >= stopY) stopScroll();
  lastY = y;
}
/** ボタンでスクロールするとき（報告書へ移動など）は止めない */
function skipStop(ms = 1500) { armed = false; lockedUntil = performance.now() + ms; }

async function init() {
  $("motion-toggle").addEventListener("click", toggleMotion);
  applyMotionUI();
  document.body.append($("smoke")); // ゆれる .page の外に出す（画面いっぱいに出すため）
  $("lever").addEventListener("click", pull);
  placeMachine();
  window.addEventListener("resize", placeMachine);
  // 文字や絵が読みこまれると高さが変わるので、読みこみ後にも計算しなおす（PC で止まる位置が 0 になるのを防ぐ）
  window.addEventListener("load", placeMachine);
  document.fonts?.ready.then(placeMachine);
  lastY = window.scrollY;
  if (lastY > stopY) armed = false; // とちゅうから開いたときは止めない
  window.addEventListener("scroll", onScroll, { passive: true });
  // もういっかい：研究マシンが画面のまんなかに来る位置へもどってから、レバーをひく
  $("again").addEventListener("click", () => {
    skipStop();
    centerMachine();
    pull();
  });
  $("share").addEventListener("click", share);
  for (let i = 0; i < 3; i++) fillReel($(`reel${i}`), randomIcons(1));
  try {
    const res = await fetch("data.json", { cache: "no-cache" });
    data = await res.json();
    $("count-trivia").textContent = data.trivia.length.toLocaleString("ja-JP");
    $("count-pairs").textContent = data.pairCount.toLocaleString("ja-JP");
    renderZukan();
    renderNews();
  } catch {
    face("cry");
    say("データが読めなかった…\nもう一度ひらいてみて。");
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();
