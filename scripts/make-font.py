#!/usr/bin/env python3
"""サイトで使う文字だけを入れたフォント（woff2）を作る。開発する人だけが使う道具。

フォント: M PLUS Rounded 1c（SIL Open Font License 1.1）
日本語フォントは1つ3MB以上あるので、サイトに出てくる文字だけに絞って小さくする。
雑学をふやしたら、このスクリプトを動かしなおす（npm run build が文字の足りなさを教えてくれる）。

使い方:  pip install fonttools brotli
         python3 scripts/make-font.py
"""
import json
import pathlib
import re
import urllib.request

from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "fonts"
OUT = ROOT / "docs" / "fonts"
BASE = "https://raw.githubusercontent.com/google/fonts/main/ofl/mplusrounded1c/"
WEIGHTS = {"500": "MPLUSRounded1c-Medium.ttf", "800": "MPLUSRounded1c-ExtraBold.ttf", "900": "MPLUSRounded1c-Black.ttf"}
# いちばん太い 900 はロゴと「ボンッ！」だけに使うので、その文字だけ入れる
DISPLAY_TEXT = "ためにならないどうでもいい研究所けんきゅうじょボンッ！DD-0123456789"


def collect_chars() -> str:
    chars = set()
    # データ（雑学・材料）の文字
    for f in sorted((ROOT / "data").rglob("*.json")):
        def walk(x):
            if isinstance(x, str):
                chars.update(x)
            elif isinstance(x, dict):
                for k, v in x.items():
                    if k not in ("url", "dataUrl"):
                        walk(v)
            elif isinstance(x, list):
                for v in x:
                    walk(v)
        walk(json.loads(f.read_text("utf-8")))
    # 画面とページの組み立てに出てくる文字
    for f in [*(ROOT / "docs").glob("*.html"), *(ROOT / "docs" / "js").glob("*.js"), ROOT / "scripts" / "lib" / "pages.mjs"]:
        chars.update(f.read_text("utf-8"))
    # いつでも使う文字：ASCII・ひらがな・カタカナ・よく使う記号
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update(chr(c) for c in range(0x3040, 0x30FF + 1))
    chars.update("、。・「」『』（）！？〜ー…―‐→←↑↓×÷±％＃＆＋－＝：；／＠￥〇々〆ヶ　０１２３４５６７８９")
    return "".join(sorted(c for c in chars if c >= " " and not ("\ud800" <= c <= "\udfff")))


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    text = collect_chars()
    for weight, name in WEIGHTS.items():
        src = CACHE / name
        if not src.exists():
            print(f"ダウンロード: {name}")
            urllib.request.urlretrieve(BASE + name, src)
        opts = subset.Options()
        opts.flavor = "woff2"
        opts.layout_features = ["*"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        font = subset.load_font(str(src), opts)
        cmap = font.getBestCmap()
        sub = subset.Subsetter(opts)
        sub.populate(text=DISPLAY_TEXT if weight == "900" else text)
        sub.subset(font)
        out = OUT / f"mplus-rounded-{weight}.woff2"
        missing = [c for c in (DISPLAY_TEXT if weight == "900" else text) if ord(c) > 0x20 and ord(c) not in cmap]
        if missing:
            print(f"  ※ フォントにない文字（ほかのフォントで表示されます）: {''.join(missing)}")
        subset.save_font(font, str(out), opts)
        print(f"{out.relative_to(ROOT)}: {out.stat().st_size // 1024}KB")
    # どの文字が入っているかを書いておく（build が足りない文字を調べるのに使う）
    (OUT / "charset.txt").write_text(text, "utf-8")
    print(f"文字数: {len(text)}")


if __name__ == "__main__":
    main()
