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

test("ふりがなのとなりの「。」や「」」は、ふりがなと同じ行になる", async () => {
  const { ruby } = await import("../../docs/js/shared.js");
  const R = (b, y) => `<span class="rb">${b}<span class="rt" aria-hidden="true">${y}</span></span>`;
  assert.equal(ruby("{屋久島|やくしま}。1年"), `<span class="nb">${R("屋久島", "やくしま")}。</span>1年`);
  assert.equal(ruby("「{週末|しゅうまつ}」という"), `<span class="nb">「${R("週末", "しゅうまつ")}」</span>という`);
  assert.equal(ruby("{金星|きんせい}の"), `${R("金星", "きんせい")}の`);
  assert.equal(ruby("<b>&"), "&lt;b&gt;&amp;"); // エスケープはそのまま
});
