# データの決まり

## 手書き雑学 `data/trivia/<genre>.json`

ジャンル: `animal`(どうぶつ) / `food`(たべもの) / `body`(からだ) / `space`(うちゅう) / `ride`(のりもの・たてもの) / `word`(ことば・もの) / `japan`(にっぽん：日本一・都道府県・川や島など) / `gourmet`(にっぽんのグルメ：47都道府県の郷土料理・ご当地の食べもの) / `world`(せかいのグルメ：世界の料理・食べものの原産地など) / `landmark`(せかいのたてもの) / `sea`(うみのいきもの) / `nature`(むし・しょくぶつ) / `money`(おかね) / `history`(れきし：くらし・道具・食べもの。戦争や死の話は入れない) / `sports`(スポーツ)

ファイルは配列。1件はこの形です。

```json
{
  "id": "space-001",
  "genre": "space",
  "text": "{金星|きんせい}の1日は、1年よりも長い。",
  "source": {
    "url": "https://nssdc.gsfc.nasa.gov/planetary/factsheet/venusfact.html",
    "title": "Venus Fact Sheet",
    "publisher": "NASA",
    "checked": "2026-12-01",
    "quote": "出典ページからそのまま抜き出した原文（8文字以上）"
  }
}
```

- `text`：子ども向けの本文。60字くらいまで。小学校3年までの漢字はそのまま、それ以外は `{漢字|よみ}` でふりがなをつける。
- `source.quote`：出典ページの原文をそのまま抜き出したもの。`npm run check-sources` がページを取りに行き、この文が本当にあるかを確かめる。本文の数字は quote の中の数字と合っていること。
- `source.checked`：出典を開いて確かめた日（YYYY-MM-DD）。
- 使ってはいけない表現：「らしい」「といわれ」「言われて」「諸説」「かもしれない」「そうです（伝聞）」「説がある」。
- 入れてはいけない内容：下品なもの、怖すぎるもの（死・けが・病気をこわがらせる話）、差別的なもの。

## 比べっこ材料 `data/materials/<name>.json`

```json
{
  "id": "skytree",
  "name": "{東京|とうきょう}スカイツリー",
  "kind": "length",
  "dim": "高さ",
  "value": 634,
  "unit": "m",
  "group": "building",
  "counter": "本",
  "approx": false,
  "note": "",
  "source": { "url": "...", "title": "...", "publisher": "...", "checked": "2026-12-01", "quote": "634" }
}
```

- `kind`：`length`(m) / `mass`(kg) / `speed`(km/h) / `area`(m2) / `energy`(kcal/100g)。`value` はこの単位にそろえる。
- `approx: true`：幅のある数字（動物の大きさなど）。比べっこの丸めが粗くなる。`note` に「代表値」であることを書く。
- `group`：ランダムに選ぶときのかたまり。グループごとに同じくらい出るようにする。
- `source.dataUrl`（任意）：CSV など、原文を確かめるデータファイルの URL。`url` は人が開くページにする。
- `counter`：「〜頭分」「〜本分」の助数詞。
