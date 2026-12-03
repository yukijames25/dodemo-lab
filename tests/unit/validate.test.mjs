import test from "node:test";
import assert from "node:assert/strict";
import { validateMaterials, validateNews, validateTrivia, plain } from "../../scripts/validate.mjs";
import { loadMaterials, loadTrivia } from "../../scripts/lib/load-data.mjs";

const source = { url: "https://www.example.go.jp/page.html", title: "ページ", publisher: "どこか", checked: "2026-12-01", quote: "原文をそのまま抜き出す" };
const good = { id: "space-999", genre: "space", text: "{金星|きんせい}の1日は、1年より長い。", source };

test("正しい雑学は通る", () => {
  assert.deepEqual(validateTrivia([good]), []);
});

test("出典がない雑学は失敗する", () => {
  const { source: _, ...noSource } = good;
  assert.ok(validateTrivia([noSource]).length > 0);
  assert.ok(validateTrivia([{ ...good, source: { ...source, url: "" } }]).length > 0);
  assert.ok(validateTrivia([{ ...good, source: { ...source, checked: "" } }]).length > 0);
  assert.ok(validateTrivia([{ ...good, source: { ...source, quote: "" } }]).length > 0);
});

test("「〜らしい」などの伝聞は失敗する", () => {
  for (const t of ["金星は暑いらしい。", "金星は暑いといわれている。", "諸説ある。"]) {
    assert.ok(validateTrivia([{ ...good, text: t }]).length > 0, t);
  }
});

test("子ども向けでない言葉は失敗する。「〜したばかり」は大丈夫", () => {
  assert.ok(validateTrivia([{ ...good, text: "ばかな話。" }]).length > 0);
  assert.deepEqual(validateTrivia([{ ...good, text: "生まれたばかりの星。" }]), []);
  assert.deepEqual(validateTrivia([{ ...good, text: "アホウドリは海の鳥。" }]), []);
  assert.deepEqual(validateTrivia([{ ...good, text: "お札の紙にはアバカも使う。" }]), []);
  assert.ok(validateTrivia([{ ...good, text: "アホなはなし。" }]).length > 0);
  assert.ok(validateTrivia([{ ...good, text: "バカなはなし。" }]).length > 0);
  assert.deepEqual(validateTrivia([{ ...good, text: "ペロブスカイト太陽電池。" }]), []);
  assert.ok(validateTrivia([{ ...good, text: "ブスなはなし。" }]).length > 0);
});

test("ウィキペディアやトップページは出典にできない", () => {
  assert.ok(validateTrivia([{ ...good, source: { ...source, url: "https://ja.wikipedia.org/wiki/金星" } }]).length > 0);
  assert.ok(validateTrivia([{ ...good, source: { ...source, url: "https://www.nasa.gov/" } }]).length > 0);
});

test("ふりがなの記法がこわれていたら失敗する", () => {
  assert.ok(validateTrivia([{ ...good, text: "{金星|きんせい の話" }]).length > 0);
  assert.equal(plain("{金星|きんせい}だ"), "金星だ");
});

test("幅のある材料は note に代表値と書く", () => {
  const mat = { id: "x", name: "キリン", kind: "length", dim: "高さ", value: 5, unit: "m", group: "animal", counter: "頭", approx: true, note: "", source: { ...source, quote: "5m" } };
  assert.ok(validateMaterials([mat]).length > 0);
  assert.deepEqual(validateMaterials([{ ...mat, note: "出典の「4.5〜5.5m」のまんなかの代表値" }]), []);
});

test("リポジトリのデータが全部通る（手書き150こ以上）", () => {
  const trivia = loadTrivia();
  assert.deepEqual(validateTrivia(trivia), []);
  assert.deepEqual(validateMaterials(loadMaterials()), []);
  assert.ok(trivia.length >= 150, `手書き雑学が ${trivia.length} こしかありません`);
});

test("お知らせ（news.json）：正しいものは通り、まちがいは止まる", () => {
  const news = (x) => validateNews([{ date: "2026-12-03", genre: "space", topic: "金星", ids: ["space-999"], ...x }], [good]);
  assert.deepEqual(news({}), []);
  assert.equal(news({ date: "12/3" }).length, 1, "日付の形");
  assert.equal(news({ genre: "unko" }).length >= 1, true, "ないジャンル");
  assert.equal(news({ ids: ["space-000"] }).length, 1, "ない雑学");
  assert.equal(news({ genre: "animal" }).length, 1, "ジャンルちがいの雑学");
  assert.equal(news({ ids: [] }).length, 1, "空の ids");
  assert.equal(news({ ids: ["space-999", "space-999"] }).length, 1, "同じ id が2回");
  assert.equal(news({ topic: "あ".repeat(21) }).length, 1, "長すぎる topic");
});
