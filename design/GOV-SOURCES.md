# 公的機関の出典候補 調査（フェーズ1）まとめ

調査日: 2026-12-01 / 候補 41件（recommend 17・maybe 18・reject 6）。この調査をもとに、新ジャンル「にっぽん」に34こを追加した（data/trivia/japan.json）。

## 分類ごとの件数
| 分類 | 件数 | recommend |
|---|---|---|
| 国の省庁・機関（national-agency） | 7 | 5 |
| 国のこどもページ（national-kids） | 7 | 2 |
| 国の統計・データ（national-data） | 6 | 2 |
| 都道府県・市（local） | 11 | 6 |
| 研究機関（research-institute） | 6 | 1 |
| 博物館・動物園（museum-zoo） | 4 | 1 |

## サンドボックスで本文まで確かめたもの（VERIFIED）
- 気象庁 はれるんランド：屋久島は1年間に4477.2ミリの雨（a1_18.html）
- 気象庁 歴代全国ランキング：最高気温1位は伊勢崎 41.8℃（2025年8月5日）
- 国土地理院 FAQ：日本の島は14,125島
- 国土交通省「日本の川」：信濃川は367kmで日本で最も長い川
- 国立天文台 FAQ：初日の出がいちばん早いのは南鳥島（午前5時27分）／正午は「午後0時」か「午前12時」
- 文化庁 ぶんかる「言葉のQ&A」：「うがった見方」を本来と違う意味で答えた人48.2％
- 農林水産省 こどもそうだん：1問1ページの静的HTML
- 農林水産省 都道府県の概要PDF：北海道の食料自給率213％（全国第1位）
- 東京ズーネット：キリンの頭頂高 オス5.3m・体重 オス1,200kg

それ以外の例はすべて検索結果の抜粋からで、未確認（UNVERIFIED）。

## すぐ使える（すでに届くホスト）
www.jma.go.jp / www.data.jma.go.jp / www.gsi.go.jp / www.maff.go.jp / www.mlit.go.jp / www.nao.ac.jp / www.bunka.go.jp / www.tokyo-zoo.net

## 許可リストへの追加が必要な recommend
www1.kaiho.mlit.go.jp（海の豆知識）/ www.mof.go.jp（貨幣一覧）/ www.pref.shizuoka.jp / www.pref.saitama.lg.jp / www.city.chiba.jp / www.pref.chiba.lg.jp / www.pref.nagano.lg.jp
（都道府県・市のサイトは、今回ためしたものがすべてサンドボックスから届かなかった）

## 気をつけること
- 利用規約：省庁は政府標準利用規約（CC BY 4.0互換、出典を書けばよい）。**JAXA**（ファンファン）は「引用等」以外は事前許可が必要、**東京ズーネット**は無断複製禁止。ここは本文を自分のことばで書き、quote は短い引用にとどめる。国立天文台は教育利用・引用なら許可不要（クレジット表示が必要）。文化庁・県・市・科博の規約は未確認。
- 取得の問題：特許庁は自動取得に HTTP 403 → reject。JAMSTEC キッズは JS で描画 → reject。国土地理院は古い TLS のため openssl-legacy.cnf が要る（check-source は対応ずみ）。
- 形式の問題：家計調査の都市ランキング（ぎょうざなど）は xlsx だけで、今の check-source では照合できない。PDF は pdftotext で照合できるが、段組みのものは列が混ざるので quote を短くする。
- 数字が変わる：気象ランキング・面積・日本一一覧は更新されるので、checked の日付を必ず書く。
- 子ども向けとして：こどもの数の減少や動物の飼育中止のような重い話題は避ける。国立天文台の回答は条件つきの説明が多いので、条件ごと quote する。
