#!/usr/bin/env node
// 比べっこ材料の取りこみスクリプト（サイトを作るときに1回だけ動かす）
// 一次データ（NASA・国土地理院・文部科学省）を取りに行き、data/materials/*.json に保存する。
// 使い方: node scripts/import-materials.mjs [nasa|mountains|prefectures|foods ...]
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fetchRaw, fetchText } from "./lib/source-text.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = process.env.CHECKED_DATE ?? new Date().toISOString().slice(0, 10);

function save(name, items) {
  const path = join(ROOT, "data", "materials", `${name}.json`);
  writeFileSync(path, JSON.stringify(items, null, 2) + "\n");
  console.log(`${name}: ${items.length}こ → ${path}`);
}

function decodeJa(body) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(body); }
  catch { return new TextDecoder("shift_jis").decode(body); }
}

const num = (s) => Number(String(s).replace(/[,\s]/g, ""));

// ---------------------------------------------------------------- NASA
const NASA_URL = "https://nssdc.gsfc.nasa.gov/planetary/factsheet/";
const BODIES = [
  ["mercury", "{水星|すいせい}"], ["venus", "{金星|きんせい}"], ["earth", "{地球|ちきゅう}"],
  ["moon", "{月|つき}"], ["mars", "{火星|かせい}"], ["jupiter", "{木星|もくせい}"],
  ["saturn", "{土星|どせい}"], ["uranus", "{天王星|てんのうせい}"], ["neptune", "{海王星|かいおうせい}"],
  ["pluto", "{冥王星|めいおうせい}"],
];
const NASA_ROWS = [
  // [表の行の見出し, kind, dim, 単位をそろえる関数]
  ["Diameter (km)", "length", "{直径|ちょっけい}", (v) => v * 1000],
  ["Mass (1024kg)", "mass", "重さ", (v) => v * 1e24],
  ["Orbital Velocity (km/s)", "speed", "{公転|こうてん}の速さ", (v) => v * 3600],
];

function importNasa() {
  const html = fetchRaw(NASA_URL).body.toString("utf8");
  const rows = new Map();
  for (const r of html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const cells = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
      .map((c) => c[1].replace(/<[^>]+>/g, "").replace(/&nbsp;/g, "").trim());
    rows.set(cells[0], cells.slice(1));
  }
  const header = rows.get("");
  const order = header.map((h) => h.toLowerCase());
  const items = [];
  for (const [label, kind, dim, conv] of NASA_ROWS) {
    const cells = rows.get(label);
    if (!cells) throw new Error(`NASA の表に「${label}」の行がありません`);
    for (const [id, name] of BODIES) {
      const raw = cells[order.indexOf(id)];
      if (raw == null) throw new Error(`NASA の表に ${id} がありません`);
      // 「*」つきの値は注意書きつき（月の公転の速さは地球のまわり）なので使わない
      if (raw.includes("*")) continue;
      const note = [];
      if (id === "pluto") note.push("冥王星は今は「準惑星」");
      items.push({
        id: `nasa-${id}-${kind}`,
        name,
        kind,
        dim,
        value: conv(num(raw)),
        unit: { length: "m", mass: "kg", speed: "km/h" }[kind],
        group: "planet",
        counter: "こ",
        approx: false,
        note: note.join("。"),
        source: {
          url: NASA_URL,
          title: `Planetary Fact Sheet - Metric（${label.replace("1024kg", "10^24 kg")}）`,
          publisher: "NASA",
          checked: TODAY,
          quote: raw,
        },
      });
    }
  }
  return items;
}

// ---------------------------------------------------------------- 国土地理院：山
const GSI_MOUNTAIN_PAGE = "https://www.gsi.go.jp/kihonjohochousa/kihonjohochousa41139.html";
// 子どもが聞いたことのありそうな山（標高の高い山は上位から自動で入る）
const FAMOUS_MOUNTAINS = [
  "富士山", "高尾山", "筑波山", "阿蘇山", "桜島", "六甲山", "比叡山", "大山", "石鎚山", "宮之浦岳",
  "羊蹄山", "岩木山", "磐梯山", "浅間山", "白山", "御嶽山", "槍ヶ岳", "立山", "剱岳", "開聞岳",
  "金時山", "伊吹山", "大雪山", "八甲田山", "蔵王山", "月山", "鳥海山", "妙高山", "那須岳", "雲仙岳",
];

function importMountains() {
  const html = fetchRaw(GSI_MOUNTAIN_PAGE).body.toString("utf8");
  const csvUrl = new URL(html.match(/href="([^"]+1003zan\d+\.csv)"/)[1], GSI_MOUNTAIN_PAGE).href;
  const text = decodeJa(fetchRaw(csvUrl).body);
  const rows = text.trim().split(/\r?\n/).slice(1).map((l) => l.split(","));
  const all = rows.map((c) => ({
    full: c[2], base: c[2].split("＜")[0].replace(/（.*?）/g, ""),
    yomi: c[3].split("＜")[0].replace(/（.*?）/g, ""), h: num(c[4]), pref: c[6], line: c.join(","),
  }));
  // 同じ名前の山が何こもあるとき（大山など）は、いちばん高いものを使う
  const byName = new Map();
  for (const m of all) if (!byName.has(m.base) || byName.get(m.base).h < m.h) byName.set(m.base, m);
  const top = [...byName.values()].sort((a, b) => b.h - a.h).slice(0, 10);
  const pick = new Map(top.map((m) => [m.base, m]));
  for (const name of FAMOUS_MOUNTAINS) {
    const m = byName.get(name);
    if (m) pick.set(name, m);
    else console.warn(`  ※ 1003山のリストに「${name}」が見つかりません（スキップ）`);
  }
  return [...pick.values()].map((m, i) => ({
    id: `gsi-mountain-${String(i + 1).padStart(3, "0")}`,
    name: `{${m.base}|${m.yomi}}`,
    kind: "length",
    dim: "高さ",
    value: m.h,
    unit: "m",
    group: "mountain",
    counter: "こ",
    approx: false,
    note: `${m.pref}。標高（海面からの高さ）`,
    source: {
      url: GSI_MOUNTAIN_PAGE,
      dataUrl: csvUrl,
      title: "日本の主な山岳標高（1003山）",
      publisher: "国土地理院",
      checked: TODAY,
      quote: `${m.full},${m.line.split(",")[3]},${m.h}`,
    },
  }));
}

// ---------------------------------------------------------------- 国土地理院：都道府県の面積
const GSI_AREA_PAGE = "https://www.gsi.go.jp/KOKUJYOHO/OLD-MENCHO-title.htm";
const PREF_YOMI = {
  北海道: "ほっかいどう", 青森県: "あおもりけん", 岩手県: "いわてけん", 宮城県: "みやぎけん", 秋田県: "あきたけん",
  山形県: "やまがたけん", 福島県: "ふくしまけん", 茨城県: "いばらきけん", 栃木県: "とちぎけん", 群馬県: "ぐんまけん",
  埼玉県: "さいたまけん", 千葉県: "ちばけん", 東京都: "とうきょうと", 神奈川県: "かながわけん", 新潟県: "にいがたけん",
  富山県: "とやまけん", 石川県: "いしかわけん", 福井県: "ふくいけん", 山梨県: "やまなしけん", 長野県: "ながのけん",
  岐阜県: "ぎふけん", 静岡県: "しずおかけん", 愛知県: "あいちけん", 三重県: "みえけん", 滋賀県: "しがけん",
  京都府: "きょうとふ", 大阪府: "おおさかふ", 兵庫県: "ひょうごけん", 奈良県: "ならけん", 和歌山県: "わかやまけん",
  鳥取県: "とっとりけん", 島根県: "しまねけん", 岡山県: "おかやまけん", 広島県: "ひろしまけん", 山口県: "やまぐちけん",
  徳島県: "とくしまけん", 香川県: "かがわけん", 愛媛県: "えひめけん", 高知県: "こうちけん", 福岡県: "ふくおかけん",
  佐賀県: "さがけん", 長崎県: "ながさきけん", 熊本県: "くまもとけん", 大分県: "おおいたけん", 宮崎県: "みやざきけん",
  鹿児島県: "かごしまけん", 沖縄県: "おきなわけん",
};

function importPrefectures() {
  const html = fetchRaw(GSI_AREA_PAGE).body.toString("utf8");
  const csvUrl = new URL(html.match(/href="([^"]+_mencho\.csv)"/)[1], GSI_AREA_PAGE).href;
  const lines = decodeJa(fetchRaw(csvUrl).body).split(/\r?\n/);
  const header = lines.find((l) => l.startsWith("標準地域コード")).split(",");
  const asOf = header[4].replace(/\(.*$/, ""); // 例: 令和8年7月1日
  const items = [];
  for (const l of lines) {
    const c = l.split(",");
    if (!/^\d+000$/.test(c[0]) || !PREF_YOMI[c[1]]) continue;
    const km2 = num(c[4]);
    const ref = c[5] ? "。境界が決まっていない部分があるため参考値" : "";
    items.push({
      id: `gsi-pref-${c[0].padStart(5, "0")}`,
      name: `{${c[1]}|${PREF_YOMI[c[1]]}}`,
      kind: "area",
      dim: "{面積|めんせき}",
      value: km2 * 1e6,
      unit: "m2",
      group: "prefecture",
      counter: "こ",
      approx: false,
      note: `${asOf}時点${ref}`,
      source: {
        url: GSI_AREA_PAGE,
        dataUrl: csvUrl,
        title: `全国都道府県市区町村別面積調（${asOf}時点）`,
        publisher: "国土地理院",
        checked: TODAY,
        quote: `${c[0]},${c[1]},,,${c[4]}`,
      },
    });
  }
  if (items.length !== 47) throw new Error(`都道府県が ${items.length} こしかありません`);
  return items;
}

// ---------------------------------------------------------------- 文部科学省：食品成分表
// [食品番号, 子ども向けの名前]。番号は「日本食品標準成分表（八訂）増補2023年」のもの。
const FOODS = [
  ["01088", "ごはん（白いごはん）"], ["01026", "{食|しょく}パン"], ["01209", "クロワッサン"], ["01148", "ベーグル"],
  ["01037", "ナン"], ["01039", "ゆでたうどん"], ["01048", "ゆでた{中華|ちゅうか}めん"], ["01136", "ポップコーン"],
  ["01137", "コーンフレーク"], ["02017", "じゃがいも"], ["02006", "さつまいも"], ["03003", "{砂糖|さとう}（{上白糖|じょうはくとう}）"],
  ["03022", "はちみつ"], ["04046", "{納豆|なっとう}"], ["04032", "{木綿|もめん}どうふ"], ["05018", "いりごま"],
  ["05035", "ピーナッツ（いったもの）"], ["05040", "アーモンド（いったもの）"], ["05010", "くり"], ["06015", "えだまめ"],
  ["06048", "かぼちゃ"], ["06061", "キャベツ"], ["06065", "きゅうり"], ["06153", "たまねぎ"],
  ["06182", "トマト"], ["06183", "ミニトマト"], ["06191", "なす"], ["06205", "ゴーヤ（にがうり）"],
  ["06214", "にんじん"], ["06134", "だいこん"], ["06245", "ピーマン"], ["06263", "ブロッコリー"],
  ["06267", "ほうれんそう"], ["06291", "もやし"], ["06312", "レタス"], ["06032", "オクラ"],
  ["07012", "いちご"], ["07027", "みかん"], ["07054", "キウイフルーツ"], ["07077", "すいか"],
  ["07097", "パイナップル"], ["07107", "バナナ"], ["07116", "ぶどう"], ["07134", "メロン"],
  ["07148", "りんご"], ["07136", "もも"], ["07088", "なし"], ["07049", "かき"],
  ["07006", "アボカド"], ["07124", "ブルーベリー"], ["07132", "マンゴー"], ["07070", "さくらんぼ"],
  ["07155", "レモン"], ["08016", "しめじ"], ["08001", "えのきたけ"], ["08025", "エリンギ"],
  ["09004", "{焼|や}きのり"], ["10134", "さけ"], ["10311", "ほたて"], ["10381", "ちくわ"],
  ["11015", "{和牛|わぎゅう}サーロイン"], ["11123", "ぶたロース"], ["11219", "とりむね{肉|にく}"], ["11186", "ウインナーソーセージ"],
  ["11176", "ロースハム"], ["12004", "たまご"], ["13003", "{牛乳|ぎゅうにゅう}"], ["13025", "ヨーグルト（{無糖|むとう}）"],
  ["13040", "チーズ（プロセスチーズ）"], ["13043", "アイスクリーム"], ["14017", "バター"], ["14001", "オリーブオイル"],
  ["15009", "カステラ"], ["15023", "{大福|だいふく}もち"], ["15027", "どら{焼|や}き"], ["15038", "ようかん"],
  ["15041", "あめ{玉|だま}"], ["15132", "メロンパン"], ["15069", "あんパン"], ["15073", "シュークリーム"],
  ["15170", "いちごのショートケーキ"], ["15077", "ドーナツ"], ["15086", "プリン"], ["15087", "オレンジゼリー"],
  ["15097", "ビスケット"], ["15103", "ポテトチップス"], ["15105", "キャラメル"], ["15113", "マシュマロ"],
  ["15106", "ラムネ（おかし）"], ["15116", "ミルクチョコレート"], ["15118", "ガム"], ["15035", "{肉|にく}まん"],
  ["16053", "コーラ"], ["16054", "サイダー"], ["17036", "ケチャップ"], ["17042", "マヨネーズ"],
  ["16048", "ココア（{粉|こな}）"],
];
const FOOD_MIN_KCAL = 10; // とても小さい数（1〜9kcal）は丸めの影響が大きいので使わない

function importFoods() {
  const items = [];
  for (const [no, name] of FOODS) {
    const group = Number(no.slice(0, 2));
    const url = `https://fooddb.mext.go.jp/details/details.pl?ITEM_NO=${group}_${no}_7`;
    const text = fetchText(url).replace(/\s+/g, " ");
    const kcal = text.match(/エネルギー (\d+) kcal/);
    const official = text.match(/食品群名\/食品名： (\S+)/);
    if (!kcal || !official || !text.includes(`食品番号： ${no}`)) {
      throw new Error(`食品 ${no} のページが読めません: ${url}`);
    }
    const value = Number(kcal[1]);
    if (value < FOOD_MIN_KCAL) { console.warn(`  ※ ${name} は ${value}kcal なのでスキップ`); continue; }
    items.push({
      id: `mext-food-${no}`,
      name,
      kind: "energy",
      dim: "100gあたりのエネルギー",
      value,
      unit: "kcal/100g",
      group: "food",
      counter: "こ",
      approx: false,
      note: `成分表の名前は「${official[1].split("/").pop()}」`,
      source: {
        url,
        title: `食品成分データベース（食品番号 ${no}）`,
        publisher: "文部科学省",
        checked: TODAY,
        quote: `エネルギー ${value} kcal`,
      },
    });
  }
  return items;
}

const IMPORTERS = { nasa: importNasa, mountains: importMountains, prefectures: importPrefectures, foods: importFoods };
const targets = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(IMPORTERS);
for (const t of targets) {
  if (!IMPORTERS[t]) { console.error(`知らない名前: ${t}`); process.exit(2); }
  save(t, IMPORTERS[t]());
}
