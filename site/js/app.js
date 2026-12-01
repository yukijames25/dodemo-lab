// どうでもいい研究所 — 画面のうごき
import { randomComparison } from "./compare.js";

const GENRES = {
  animal: { label: "どうぶつ", icon: "🐘" },
  food: { label: "たべもの", icon: "🍙" },
  body: { label: "からだ", icon: "💪" },
  space: { label: "うちゅう", icon: "🪐" },
  ride: { label: "のりもの・たてもの", icon: "🚄" },
  word: { label: "ことば・もの", icon: "📏" },
  compare: { label: "比べっこ", icon: "⚖️" },
};
const KIND_LABEL = { length: "長さ", mass: "重さ", speed: "速さ", area: "広さ", energy: "エネルギー" };
const COMPARE_SHARE = 0.4; // 比べっこを出す割合
const SAYINGS = [
  "うむ、じつにどうでもいい！", "けほっ…また失敗…いや、成功だ！", "これは学会で発表せねば（しない）。",
  "テストには出ないぞ。", "ふむ、明日だれかに話したまえ。", "すすけたが、出典はたしかだ。",
];

const $ = (id) => document.getElementById(id);
const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let data = null;
let deck = [];
let busy = false;
let current = null;

// ---- 文字の安全な組み立て（{漢字|よみ} をふりがなにする）
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const ruby = (s) =>
  esc(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "<ruby>$1<rt>$2</rt></ruby>");
const plain = (s) => String(s).replace(/\{([^|}]+)\|([^}]+)\}/g, "$1");

// ---- 研究報告の番号（同じ雑学にはいつも同じ番号）
function reportNo(key) {
  let h = 2166136261;
  for (const ch of key) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return String((h >>> 0) % 10000).padStart(4, "0");
}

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
function fillReel(el, items) {
  el.innerHTML = items.map((x) => `<div class="reel-item${x.icon ? " icon" : ""}">${x.html}</div>`).join("");
}
function randomIcons(n) {
  const icons = Object.values(GENRES).map((g) => g.icon);
  return Array.from({ length: n }, () => ({ icon: true, html: icons[Math.floor(Math.random() * icons.length)] }));
}
function startReels() {
  for (let i = 0; i < 3; i++) {
    const strip = $(`reel${i}`);
    const seq = randomIcons(6);
    fillReel(strip, [...seq, ...seq]); // 2回くり返すと、すき間なく回る
    strip.parentElement.classList.add("spinning");
  }
}
function finalReelItems(r) {
  if (r.type === "compare") {
    const [a, b] = r.details;
    return [{ html: ruby(a.name) }, { icon: true, html: GENRES.compare.icon }, { html: ruby(b.name) }];
  }
  const g = GENRES[r.genre];
  return [{ icon: true, html: g.icon }, { html: esc(g.label) }, { icon: true, html: g.icon }];
}
function stopReel(i, item) {
  const strip = $(`reel${i}`);
  strip.parentElement.classList.remove("spinning");
  fillReel(strip, [item]);
}

// ---- 報告書カード
function renderCard(r) {
  $("card").classList.remove("empty");
  $("card-no").textContent = `研究報告 No.${reportNo(r.key)}`;
  $("card-genre").textContent =
    r.type === "compare" ? `比べっこ・${KIND_LABEL[r.kind]}` : GENRES[r.genre].label;
  if (r.type === "compare") {
    $("card-body").innerHTML = `
      <p class="lead">${ruby(r.lead)}</p>
      <p><span class="punch">${ruby(r.punch)}</span></p>
      <ul class="detail">
        ${r.details.map((d) => `<li>${ruby(d.name)}の${ruby(d.dim)}：<span class="v">${esc(d.value)}</span>${
          d.note ? `<span class="note">（${ruby(d.note)}）</span>` : ""}</li>`).join("")}
        <li class="note">※ わり算して、まるめた数です（${r.approx ? "数に幅があるので、ざっくりまるめ" : "上から2けた"}）。</li>
      </ul>`;
  } else {
    $("card-body").innerHTML = `<p class="fact">${ruby(r.text)}</p>`;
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

// ---- レバー
async function pull() {
  if (busy || !data) return;
  busy = true;
  const lever = $("lever"), card = $("card"), flask = $("flask"), smoke = $("smoke"), hakase = $("hakase");
  lever.disabled = true;
  lever.classList.add("pulled");
  hakase.classList.remove("sooty");
  const r = nextResult();
  current = r;
  const finals = finalReelItems(r);

  if (reduceMotion()) {
    finals.forEach((f, i) => stopReel(i, f));
    renderCard(r);
    card.hidden = false;
    card.classList.remove("reveal"); void card.offsetWidth; card.classList.add("reveal");
    $("hakase-say").textContent = SAYINGS[Math.floor(Math.random() * SAYINGS.length)];
  } else {
    $("hakase-say").textContent = "けんきゅう中…";
    startReels();
    await wait(700); stopReel(0, finals[0]);
    await wait(300); stopReel(1, finals[1]);
    await wait(300); stopReel(2, finals[2]);
    flask.classList.add("shake");
    $("hakase-say").textContent = "む？ フラスコのようすが…";
    await wait(900);
    flask.classList.remove("shake");
    smoke.classList.remove("on"); void smoke.offsetWidth; smoke.classList.add("on");
    hakase.classList.add("sooty");
    $("hakase-say").textContent = "げほっ！";
    await wait(350); // 煙がいちばん濃いあいだに中身を入れかえる
    renderCard(r);
    card.hidden = false;
    card.classList.remove("reveal");
    await wait(450);
    card.classList.add("reveal");
    $("hakase-say").textContent = SAYINGS[Math.floor(Math.random() * SAYINGS.length)];
    setTimeout(() => smoke.classList.remove("on"), 1200);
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
  const url = location.href.split("#")[0];
  try {
    if (navigator.share) { await navigator.share({ text, url }); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    $("hakase-say").textContent = "コピーしたぞ。だれかに見せたまえ。";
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
    $("hakase-say").textContent = "データが読めなかった…もう一度ひらいてみて。";
  }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}

init();
