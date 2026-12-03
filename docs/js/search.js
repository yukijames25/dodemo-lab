// 雑学をさがす：data.json の雑学を、ことばでさがす（ひらがな・カタカナ・ふりがなでも見つかる）
import { GENRES, esc, rarityTag, ruby, triviaPath } from "./shared.js";

const $ = (id) => document.getElementById(id);
const MAX = 100; // 出す数の上限

/** くらべやすい形にそろえる：全角半角・大文字小文字・カタカナ→ひらがな・すきま */
export function norm(s) {
  return String(s)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s​]+/g, "");
}

/** 雑学1こを、さがす用の文字列にする（漢字の文と、ふりがなの読み、ジャンル名、出典元） */
export function indexText(t) {
  const kanji = t.text.replace(/\{([^|}]+)\|([^}]+)\}/g, "$1");
  const kana = t.text.replace(/\{([^|}]+)\|([^}]+)\}/g, "$2");
  return norm(`${kanji} ${kana} ${GENRES[t.genre]?.label ?? ""} ${t.source.publisher}`);
}

/** 空白で区切ったことばを、ぜんぶふくむ雑学をさがす */
export function search(index, query) {
  const words = String(query).split(/[\s　]+/).map(norm).filter(Boolean);
  if (!words.length) return [];
  return index.filter((x) => words.every((w) => x.key.includes(w))).map((x) => x.t);
}

async function main() {
  const form = $("search-form"), input = $("q"), status = $("search-status"), list = $("search-results");
  let index = [];
  try {
    const data = await (await fetch("../data.json")).json();
    index = data.trivia.map((t) => ({ t, key: indexText(t) }));
  } catch {
    status.textContent = "データが読めなかった…もう一度ひらいてみて。";
    return;
  }
  const run = () => {
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    if (!q) { status.textContent = "ことばを入れると、ここに出るぞ。"; list.innerHTML = ""; return; }
    const hits = search(index, q);
    status.textContent = hits.length
      ? `「${q}」の雑学が ${hits.length}こ 見つかった${hits.length > MAX ? `（はじめの${MAX}こを出すぞ）` : ""}。`
      : `「${q}」の雑学は見つからなかった…。べつのことばでためしてみて。`;
    list.innerHTML = hits.slice(0, MAX).map((t) => `<li><a href="../${triviaPath(t.id)}">${rarityTag(t.rarity)} ${ruby(t.text)}</a>
      <span class="meta">${esc(GENRES[t.genre]?.label.replace(/​/g, "") ?? "")}・${esc(t.source.publisher)}</span></li>`).join("");
  };
  let timer = 0;
  input.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(run, 200); });
  form.addEventListener("submit", (e) => { e.preventDefault(); run(); });
  input.value = new URL(location.href).searchParams.get("q") ?? "";
  run();
}

if (typeof document !== "undefined") main();
