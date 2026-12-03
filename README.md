# 🧪 どうでもいい研究所

**中身はどうでもいい。出典はガチ。**

レバーをひくと、子ども向けの「へぇ〜、でもどうでもいい！」雑学が 1 つ出てくる静的サイトです。
フラスコがぷるぷるふるえて **ボンッ！** と煙が出たあと、「研究報告書」のカードがあらわれます。

![スマホで見た画面](design/screenshot.png)

## とくちょう

- **ぜんぶの雑学に出典 URL つき**：カードの「参考文献」から、もとのページを開けます。
- **出典は機械でも確かめる**：どの雑学も出典ページの原文を `quote` として持っていて、`npm run check-sources` が「本当にそのページに書いてあるか」を全部チェックします。
- **比べっこ雑学**：NASA・国土地理院・文部科学省のデータから「木星の直径は、地球 約11こ分！」のような雑学を、7,600 通り以上自動で作ります。極端な比は出さず、数字はまるめて「約」をつけます。
- **生成 AI なし・サーバーなし**：素の HTML/CSS/JS だけ。PWA なので一度ひらけばオフラインでも動きます。
- **15 ジャンル**：どうぶつ／たべもの／からだ／うちゅう／のりもの・たてもの／ことば・もの／にっぽん（47都道府県の日本一やひみつ）／にっぽんのグルメ（47都道府県の郷土料理）／せかいのグルメ／せかいのたてもの／うみのいきもの／むし・しょくぶつ／おかね／れきし／スポーツ
- **X にポスト**：出た雑学を、そのページのリンクと #どうでもいい研究所 つきで、ワンタップで X の投稿画面へ
- **やさしい**：小学生向けにふりがなつき。`prefers-reduced-motion` のときは煙なしの控えめな表示。点滅はなし。

## 収録しているもの

| | 数 | おもな出典 |
|---|---|---|
| 手書き雑学 | 709 こ（15 ジャンル） | NASA、国立天文台、JAXA、気象庁、国土地理院、農林水産省（うちの郷土料理）、文部科学省、国土交通省、47都道府県の公式サイト、JICA、FAO、JAMSTEC、日本銀行、造幣局、国立国会図書館、東京大学大気海洋研究所、NOAA、各競技団体 ほか |
| 比べっこの材料 | 296 こ（7,600 通り以上の組み合わせ） | NASA Planetary Fact Sheet、国土地理院（山の標高・都道府県の面積）、文部科学省 食品成分データベース ほか |

最新の数は `npm run validate` で表示されます。

## 出典の決まり

1. 公的機関・研究機関の一次データ、公式サイト
2. 査読つき論文（要旨で確かめられるもの）
3. ウィキペディアは使いません。ウィキデータは「探す道具」としてだけ使い、必ず一次出典を書きます。

「〜らしい」「〜といわれている」のような伝聞の書き方は、検証スクリプトが止めます。くわしくは [design/DATA.md](design/DATA.md)。

## 動かしかた

Node.js 20 以上が必要です（依存パッケージはありません）。

```bash
npm run build     # data/ を検証して docs/data.json と sw.js を作る
npm run serve     # http://localhost:8080 で見る
```

```bash
npm run validate        # 出典なし・伝聞・NG ことば・比べっこの数字をチェック
npm test                # 単体テスト
npm run e2e             # 画面のテスト（Playwright が必要）
npm run check-sources   # 出典ページを全部開いて原文を確かめる（ネットが必要）
npm run import          # 比べっこの材料を一次データから取りこみなおす（ネットが必要）
python3 scripts/make-font.py   # 雑学をふやしたら、フォントに文字を足す（fonttools が必要）
```

公開先は GitHub Pages です（main ブランチの `docs/` フォルダ）。

🔗 **https://yukijames25.github.io/dodemo-lab/**

検索エンジン向けに、手書き雑学は 1 こずつ静的ページ（`docs/r/`）と、ジャンルごとの一覧（`docs/g/`）にも書き出しています。`sitemap.xml` などに使う公開 URL は `package.json` の `homepage` です（`SITE_URL=... npm run build` で上書きできます）。

## 雑学をふやしたい人へ

1. `data/trivia/<ジャンル>.json` に 1 件たします（形は [design/DATA.md](design/DATA.md)）。
2. `node scripts/check-source.mjs "<URL>" "<原文>"` で、原文がページにあるか確かめます。
3. `npm run validate && npm run build` が通れば OK。

## しくみ

計画と設計は [design/PLAN.md](design/PLAN.md) にあります。

```
data/trivia/     手書き雑学（ジャンルごと）
data/materials/  比べっこの材料
scripts/         取りこみ・検証・出典チェック・ビルド
docs/            公開するサイト
tests/           単体テストと E2E テスト
```

## ライセンス

コードは MIT ライセンスです。

- **イラスト**：[いらすとや](https://www.irasutoya.com/)（`docs/img/`）。いらすとやの[利用規約](https://www.irasutoya.com/p/terms.html)にしたがって使っています。**この画像は MIT ライセンスの対象外**で、素材として取り出して再配布することはできません。一覧は [docs/img/CREDITS.txt](docs/img/CREDITS.txt)。
- **文字**：[M PLUS Rounded 1c](https://fonts.google.com/specimen/M+PLUS+Rounded+1c)（SIL OFL 1.1、使う文字だけに絞って同梱）。
- **改行**：日本語の文節の切れ目は [BudouX](https://github.com/google/budoux)（Apache-2.0）でビルド時に見つけています。雑学の事実と数字は各出典のもので、出典元の利用条件にしたがって出典を表示しています。
