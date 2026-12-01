import test from "node:test";
import assert from "node:assert/strict";
import { addPhraseBreaks, ZWSP } from "../../scripts/lib/phrase.mjs";
import { plain } from "../../docs/js/shared.js";

test("文節の切れ目に印が入り、ふりがなの中には入らない", () => {
  const src = "{気象庁|きしょうちょう}の{週間天気予報|しゅうかんてんきよほう}では、「{週末|しゅうまつ}」という{言葉|ことば}を使わない。";
  const out = addPhraseBreaks(src);
  assert.ok(out.includes(ZWSP));
  for (const m of out.matchAll(/\{[^}]*\}/g)) assert.ok(!m[0].includes(ZWSP), m[0]);
  assert.equal(out.replaceAll(ZWSP, ""), src); // 印をとれば元どおり
  assert.equal(plain(out), plain(src)); // シェアする文には印が残らない
});

test("短い言葉や空の文はそのまま", () => {
  assert.equal(addPhraseBreaks(""), "");
  assert.equal(addPhraseBreaks("ゾウ"), "ゾウ");
});
