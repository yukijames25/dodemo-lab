// どうでもいい研究所 — 画面のうごき
// 演出はブラウザの Web Animations API だけで作る（ライブラリなし）。点滅は使わない。
import { randomComparison } from "./compare.js";
import { GENRES as BASE_GENRES, conclusion, esc, plain, reportNo, ruby, triviaPath } from "./shared.js";

const GENRES = { ...BASE_GENRES, compare: { label: "比べっこ", icon: "img/compare.webp" } };
const KIND_LABEL = { length: "長さ", mass: "重さ", speed: "速さ", area: "広さ", energy: "エネルギー" };
const COMPARE_SHARE = 0.4; // 比べっこを出す割合
// 博士のセリフ。1行に入らないときに変な所で切れないよう、改行の位置を決めておく（\n）
const SAYINGS = [
  "うむ！\n実にどうでもいい！", "けほっ…\nまた失敗…いや、成功だ！", "これは学会で\n発表せねば。（しない）",
  "テストには\n出ないぞ。", "ふむ。明日だれかに\n話したまえ。", "すすけたが、\n出典はたしかだ。",
  "見たまえ！\nこの役に立たなさ！",
];
// 博士の顔（いらすとや）
const FACES = { idle: "img/hakase-smile.webp", hmm: "img/hakase-hmm.webp", fail: "img/hakase-fail.webp", laugh: "img/hakase-laugh.webp", cry: "img/hakase-cry.webp" };
const REEL_H = 64; // .reel-item の高さ（CSS と同じ）

const $ = (id) => document.getElementById(id);
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (min, max) => min + Math.random() * (max - min);
/** アニメーションを動かして、終わるまで待つ */
const play = (el, frames, opts) => el.animate(frames, { fill: "both", ...opts }).finished.catch(() => {});

// ゆっくり → ぴたっ と止まる（少し行きすぎて戻る）
const EASE_BACK = "cubic-bezier(.34,1.56,.64,1)";
const EASE_OUT = "cubic-bezier(.22,1,.36,1)";

let data = null;
let deck = [];
let busy = false;
let current = null;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function nextResult() {
  if (data.materials.length && Math.random() < COMPARE_SHARE) {
    const c = randomComparison(data.materials);
    if (c) return { type: "compare", genre: "compare", key: c.ids.join("×"), ...c };
  }
  if (deck.length === 0) deck = shuffle([...data.trivia]);
  const t = deck.pop();
  return { type: "trivia", genre: t.genre, key: t.id, text: t.text, sources: [t.source] };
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
  $("card").classList.remove("empty");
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
      <p class="kousatsu phrase"><b>考察</b>${ruby(conclusion(r.key))}</p>`;
  } else {
    $("card-body").innerHTML = `<p class="fact phrase">${ruby(r.text)}</p>
      <p class="kousatsu phrase"><b>考察</b>${ruby(conclusion(r.key))}</p>`;
  }
  const seen = new Set();
  $("refs").innerHTML = r.sources
    .filter((s) => !seen.has(s.url + s.title) && seen.add(s.url + s.title))
    .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>
      <span class="meta">（${esc(s.publisher)}・${esc(s.checked)} 確認）</span></li>`)
    .join("");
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

/** ボンッ！ 雲がもくもく広がって、ゆっくり晴れる */
function explode() {
  const smoke = $("smoke");
  smoke.classList.add("on");
  const puffs = [...smoke.querySelectorAll(".puff")];
  const spots = [[-4, 2], [26, -6], [52, 4], [0, 28], [24, 22], [50, 30], [14, 46]];
  puffs.forEach((p, i) => {
    const [x, y] = spots[i % spots.length];
    p.style.left = `${x}%`; p.style.top = `${y}%`;
    const tilt = rand(-20, 20);
    play(p, [
      { opacity: 0, transform: `scale(.2) rotate(${tilt}deg)` },
      { opacity: 1, transform: `scale(1.15) rotate(${tilt / 2}deg)`, offset: 0.18 },
      { opacity: 1, transform: `scale(1.3) translate(${rand(-6, 6)}px, -6px) rotate(0deg)`, offset: 0.55 },
      { opacity: 0, transform: `scale(1.6) translate(${rand(-20, 20)}px, -34px) rotate(${-tilt / 2}deg)` },
    ], { duration: 1900, delay: i * 40, easing: EASE_OUT });
  });
  play(smoke.querySelector(".boom"), [
    { opacity: 0, transform: "scale(.2) rotate(-20deg)" },
    { opacity: 1, transform: "scale(1.15) rotate(6deg)", offset: 0.3 },
    { opacity: 0, transform: "scale(1.4) rotate(12deg)" },
  ], { duration: 620, easing: EASE_OUT });
  play(smoke.querySelector(".bon"), [
    { opacity: 0, transform: "scale(.3, .3) rotate(-8deg)" },
    { opacity: 1, transform: "scale(1.25, .8) rotate(-8deg)", offset: 0.18 },
    { opacity: 1, transform: "scale(.92, 1.1) rotate(-8deg)", offset: 0.32 },
    { opacity: 1, transform: "scale(1, 1) rotate(-8deg)", offset: 0.45 },
    { opacity: 1, transform: "translateY(-6px) rotate(-8deg)", offset: 0.75 },
    { opacity: 0, transform: "translateY(-24px) rotate(-8deg)" },
  ], { duration: 1300, easing: "ease-out" });
  // 画面がちょっとだけゆれる（光らせない）
  play($("page"), [
    { transform: "translate(0,0)" }, { transform: "translate(-5px,3px)" }, { transform: "translate(5px,-3px)" },
    { transform: "translate(-3px,2px)" }, { transform: "translate(2px,-1px)" }, { transform: "translate(0,0)" },
  ], { duration: 380, easing: "linear" }).then(() => $("page").getAnimations().forEach((a) => a.cancel()));
  setTimeout(() => smoke.classList.remove("on"), 2100);
}

/** 博士の顔をかえる（ぴょこっと跳ねる） */
function face(name, jump = false) {
  const img = $("hakase-img");
  img.src = FACES[name];
  $("hakase").dataset.face = name;
  if (jump && !reduceMotion()) {
    play(img, [
      { transform: "translateY(0) scale(1)" }, { transform: "translateY(-16px) scale(.94, 1.08)", offset: 0.3 },
      { transform: "translateY(0) scale(1.08, .92)", offset: 0.6 }, { transform: "translateY(0) scale(1)" },
    ], { duration: 520, easing: "ease-out", composite: "add" });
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
    finals.forEach((f, i) => fillReel($(`reel${i}`), [f]));
    renderCard(r);
    card.classList.add("reveal");
    await play(card, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    card.getAnimations().forEach((a) => a.cancel());
    face("laugh");
    say(pick(SAYINGS));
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
    await wait(380); // 煙がいちばん濃いあいだに中身を入れかえる
    play(card, [{ opacity: 1 }, { opacity: 0 }], { duration: 120 });
    renderCard(r);
    await wait(380);
    await dropCard(card);
    face("laugh");
    say(pick(SAYINGS));
  }
  $("card-actions").hidden = false;
  lever.classList.remove("pulled");
  lever.disabled = false;
  busy = false;
  if (card.getBoundingClientRect().top > window.innerHeight * 0.6) {
    card.scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
  }
}

async function share() {
  if (!current) return;
  const text = shareText(current);
  // 手書き雑学は、その雑学だけのページを共有する（検索にも乗りやすい）
  const home = new URL("./", location.href).href;
  const url = current.type === "trivia" ? new URL(triviaPath(current.key), home).href : home;
  try {
    if (navigator.share) { await navigator.share({ text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    say("コピーしたぞ。\nだれかに見せたまえ。");
  } catch { /* キャンセルされたときは何もしない */ }
}

async function init() {
  $("lever").addEventListener("click", pull);
  $("again").addEventListener("click", () => { window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" }); pull(); });
  $("share").addEventListener("click", share);
  for (let i = 0; i < 3; i++) fillReel($(`reel${i}`), randomIcons(1));
  try {
    const res = await fetch("data.json");
    data = await res.json();
    $("count-trivia").textContent = data.trivia.length.toLocaleString("ja-JP");
    $("count-pairs").textContent = data.pairCount.toLocaleString("ja-JP");
  } catch {
    face("cry");
    say("データが読めなかった…\nもう一度ひらいてみて。");
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();
