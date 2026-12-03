import { test } from "node:test";
import assert from "node:assert/strict";
import { drawRarity, RARITIES } from "../../docs/js/shared.js";
import { indexText, norm, search } from "../../docs/js/search.js";

const item = (id, text, genre = "dino", publisher = "国立科学博物館") => ({ id, text, genre, source: { publisher } });

test("さがす：カタカナ・ひらがな・ふりがなの読みでも見つかる", () => {
  const index = [
    item("dino-1", "{恐竜|きょうりゅう}の{卵|たまご}は小さい。"),
    item("dino-2", "ティラノサウルスの歯は60本。", "sky"),
  ].map((t) => ({ t, key: indexText(t) }));
  assert.deepEqual(search(index, "きょうりゅう").map((t) => t.id), ["dino-1"]);
  assert.deepEqual(search(index, "恐竜").map((t) => t.id), ["dino-1"]);
  assert.deepEqual(search(index, "てぃらの").map((t) => t.id), ["dino-2"]);
  assert.deepEqual(search(index, "科学博物館 歯").map((t) => t.id), ["dino-2"]);
  assert.deepEqual(search(index, "   "), []);
  assert.equal(norm("ＡＢＣ　カナ"), "abcかな");
});

test("レア度の確率は合計100%で、u の位置どおりに決まる", () => {
  assert.equal(Object.values(RARITIES).reduce((a, r) => a + r.rate, 0), 100);
  assert.equal(drawRarity(0), "N");
  assert.equal(drawRarity(0.599), "N");
  assert.equal(drawRarity(0.6), "R");
  assert.equal(drawRarity(0.86), "SR");
  assert.equal(drawRarity(0.975), "SSR");
  assert.equal(drawRarity(0.99999), "SSR");
});

test("考察：SR・SSR には「役に立たない」系の一言を出さない", async () => {
  const { conclusion } = await import("../../docs/js/shared.js");
  const useless = /役に立たない|1ミリも|テストには​出ない|わすれている|それが​どうした|気のせい/;
  for (let i = 0; i < 300; i++) {
    for (const r of ["SR", "SSR"]) assert.doesNotMatch(conclusion(`x-${i}`, r), useless);
  }
  assert.equal(conclusion("x-1"), conclusion("x-1", "N"));
});
