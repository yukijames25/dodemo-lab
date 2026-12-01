import test from "node:test";
import assert from "node:assert/strict";
import { describe, formatJa, formatValue, pairRatio, randomComparison, roundRatio, RATIO_MAX } from "../../site/js/compare.js";

const src = { url: "https://example.org/x", title: "t", publisher: "p", checked: "2026-12-01", quote: "1" };
const m = (id, kind, value, extra = {}) => ({ id, name: id, kind, dim: "高さ", value, unit: "m", group: id, counter: "こ", approx: false, note: "", source: src, ...extra });

test("丸め：10未満は0.5きざみ、10以上は上から2けた", () => {
  assert.equal(roundRatio(1.6), 1.5);
  assert.equal(roundRatio(7.3), 7.5);
  assert.equal(roundRatio(123.4), 120);
  assert.equal(roundRatio(9876), 9900);
});

test("丸め：幅のある数字が入るときは粗くする", () => {
  assert.equal(roundRatio(2.3, true), 2);
  assert.equal(roundRatio(1.6, true), 2);
  assert.equal(roundRatio(123.4, true), 100);
});

test("比が1.5未満・10000より大きい組み合わせは出さない", () => {
  assert.equal(pairRatio(m("a", "length", 14), m("b", "length", 10)), null);
  assert.equal(pairRatio(m("a", "length", RATIO_MAX * 10 + 1), m("b", "length", 10)), null);
  assert.ok(pairRatio(m("a", "length", 20), m("b", "length", 10)));
});

test("種類がちがうもの・自分自身・小さいほうから大きいほうは比べない", () => {
  assert.equal(pairRatio(m("a", "length", 20), m("b", "mass", 10)), null);
  const a = m("a", "length", 20);
  assert.equal(pairRatio(a, a), null);
  assert.equal(pairRatio(m("a", "length", 10), m("b", "length", 20)), null);
});

test("日本語の大きな数", () => {
  assert.equal(formatJa(12000, 2), "1万2000");
  assert.equal(formatJa(120000, 2), "12万");
  assert.equal(formatJa(634), "634");
  assert.equal(formatJa(3.5), "3.5");
  assert.equal(formatJa(5.97e21, 3), "59垓7000京");
  assert.equal(formatJa(1.9e24, 2), "1万9000垓");
});

test("単位の書き方", () => {
  assert.equal(formatValue(m("a", "length", 634)), "634m");
  assert.equal(formatValue(m("a", "length", 12756000)), "1万2800km");
  assert.equal(formatValue(m("a", "speed", 320, { unit: "km/h" })), "時速320km");
  assert.equal(formatValue(m("a", "area", 46755, { unit: "m2" })), "4万6800m²");
});

test("文の形：長さは「〜分」、速さは「〜倍」", () => {
  const d = describe(m("tower", "length", 634), m("giraffe", "length", 5, { counter: "頭" }));
  assert.match(d.punch, /約130頭分！$/);
  const s = describe(m("a", "speed", 300, { unit: "km/h" }), m("b", "speed", 100, { unit: "km/h" }));
  assert.match(s.punch, /約3倍！$/);
  assert.equal(d.sources.length, 2);
});

test("ランダムに作っても、いつも比べられる組み合わせになる", () => {
  const list = [m("a", "length", 1), m("b", "length", 3), m("c", "length", 50), m("d", "mass", 2), m("e", "mass", 9)];
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 300; i++) {
    const c = randomComparison(list, rand);
    assert.ok(c);
    assert.ok(c.ratio >= 1.5 && c.ratio <= RATIO_MAX);
  }
});
