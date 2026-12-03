// 検索エンジン向けの静的ページを作る。
// JS で雑学を出すトップページは、検索エンジンからは中身が見えないので、
// 手書き雑学を1こずつ HTML に書き出し、ジャンルごとの一覧からリンクする。
import { conclusion, esc, GENRES, genrePath, newsAnchor, newsDate, newsLine, plain, postToXUrl, rarityTag, reportNo, ruby, triviaPath, X_LOGO } from "../../docs/js/shared.js";

const SITE_NAME = "どうでもいい研究所";

function layout({ title, description, path, siteUrl, body, ogType = "article" }) {
  const canonical = siteUrl ? new URL(path, siteUrl).href : null;
  const ogImage = siteUrl ? new URL("icons/og.png", siteUrl).href : "../icons/og.png";
  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#18b5a4">
${canonical ? `<link rel="canonical" href="${esc(canonical)}">\n` : ""}<meta property="og:type" content="${ogType}">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(ogImage)}">
${canonical ? `<meta property="og:url" content="${esc(canonical)}">\n` : ""}<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="../manifest.webmanifest">
<link rel="icon" href="../icons/icon.svg" type="image/svg+xml">
<link rel="preload" href="../fonts/mplus-rounded-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../css/style.css">
<script>
/* 演出の強さを、ページを描く前に決める：ページのボタンで選んだもの → なければスマホの「動きをへらす」設定 */
(function () {
  var m = null;
  try { m = localStorage.getItem("dodemo-motion"); } catch (e) {}
  var sys = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (m === "calm" || (m !== "full" && sys)) document.documentElement.classList.add("motion-calm");
})();
</script>
</head>
<body class="static-page">
<div class="page">
<header class="site-head small-head">
  <p class="logo"><a href="../"><span class="logo-main phrase">どうでもいい<wbr><span class="rb">研究所<span class="rt" aria-hidden="true">けんきゅうじょ</span></span></span></a></p>
</header>
<main>
${body}
</main>
<footer class="site-foot">
  <p class="phrase">ぜんぶの雑学に<wbr><span class="rb">出典<span class="rt" aria-hidden="true">しゅってん</span></span>があります。</p>
  <p class="credit phrase">イラスト：<a href="https://www.irasutoya.com/">いらすとや</a>／<wbr>文字：M PLUS Rounded 1c</p>
  <p class="ai-note phrase">雑学の「事実」は、<wbr>AIが作ったものでは<wbr>ありません。<wbr>ぜんぶ国や研究機関などの<wbr>資料にある事実で、<wbr>出典ページの原文を<wbr>1こずつ機械で<wbr>照らし合わせて<wbr>確かめています。<wbr>サイトの中で<wbr>AIは動いていません。</p>
</footer>
</div>
</body>
</html>
`;
}

function refsHtml(source) {
  return `<ol class="refs"><li><a href="${esc(source.url)}" target="_blank" rel="noopener">${esc(source.title)}</a>
      <span class="meta">（${esc(source.publisher)}・${esc(source.checked)} 確認）</span></li></ol>`;
}

/** 手書き雑学1こぶんのページ */
export function triviaPage(t, { prev, next, siteUrl }) {
  const g = GENRES[t.genre];
  const text = plain(t.text);
  const no = reportNo(t.id);
  const body = `
  <nav class="crumbs phrase" aria-label="現在地"><a href="../">研究所</a> › <a href="../${genrePath(t.genre)}">${esc(g.label)}</a> › 研究報告 No.${no}</nav>
  <article class="card page-card${t.rarity && t.rarity !== "N" ? ` rare-${t.rarity.toLowerCase()}` : ""}">
    ${t.rarity ? `<div class="card-rarity">${rarityTag(t.rarity)}</div>` : ""}
    <header class="card-head">
      <span class="card-no">研究報告 No.${no}</span>
      <span class="card-genre"><img src="../${g.icon}" alt="" width="20" height="20">${esc(g.label)}</span>
    </header>
    <div class="card-body"><h1 class="fact phrase">${ruby(t.text)}</h1>
      <p class="kousatsu phrase"><b>考察</b>${ruby(conclusion(t.id, t.rarity))}</p></div>
    <div class="stamp" id="stamp" aria-label="出典確認済"><span class="stamp-top">出典</span><span class="stamp-main">確認済</span></div>
    <footer class="card-refs">
      <h2 class="refs-title"><span class="rb">参考文献<span class="rt" aria-hidden="true">さんこうぶんけん</span></span></h2>
      ${refsHtml(t.source)}
      <blockquote class="quote" cite="${esc(t.source.url)}">出典の原文：<wbr>「${esc(t.source.quote)}」</blockquote>
      <p class="card-brand">どうでもいい研究所</p>
    </footer>
  </article>
  <p class="cta"><a class="btn-x" href="${esc(postToXUrl(`【研究報告 No.${no}】${text}`, siteUrl ? new URL(triviaPath(t.id), siteUrl).href : ""))}" target="_blank" rel="noopener">${X_LOGO}<span>このまま X にポストする</span></a></p>
  <p class="cta"><a class="lever lever-link" href="../"><span class="lever-knob" aria-hidden="true"></span><span class="lever-label">ほかの雑学も見る！</span></a></p>
  <nav class="page-nav" aria-label="となりの研究報告">
    ${prev ? `<a rel="prev" class="prev" href="../${triviaPath(prev.id)}" title="${esc(plain(prev.text))}">← まえの報告</a>` : ""}
    ${next ? `<a rel="next" class="next" href="../${triviaPath(next.id)}" title="${esc(plain(next.text))}">つぎの報告 →</a>` : ""}
  </nav>
  <p class="back phrase"><a href="../${genrePath(t.genre)}">${esc(g.label)}の<wbr>研究報告いちらんへ</a></p>`;
  return layout({
    title: `${short(text, 40)}｜${plain(g.label)}の雑学｜${SITE_NAME}`,
    description: `${text}（出典：${t.source.publisher}）どうでもいい研究所の研究報告 No.${no}。`,
    path: triviaPath(t.id),
    siteUrl,
    body,
  });
}

/** ジャンルごとの一覧ページ */
export function genrePage(genre, items, { siteUrl }) {
  const g = GENRES[genre];
  // 9ジャンルぜんぶを3×3で並べる（いま見ているジャンルは「いまここ」）。8こだと最後の行がそろわないため
  const others = Object.entries(GENRES)
    .map(([k, v]) => `<li><a href="../${genrePath(k)}"${k === genre ? ' aria-current="page"' : ""}><img src="../${v.icon}" alt="" width="40" height="40"><span class="phrase">${esc(v.label)}</span></a></li>`)
    .join(" ");
  const body = `
  <nav class="crumbs" aria-label="現在地"><a href="../">研究所</a> › ${esc(g.label)}</nav>
  <h1 class="page-title"><img src="../${g.icon}" alt="" width="48" height="48"><span class="phrase">${esc(g.label)}の<wbr>どうでもいい雑学<wbr> <small>${items.length}こ</small></span></h1>
  <p class="page-lead phrase">ぜんぶ<wbr>出典つき。<wbr>タップすると、<wbr>研究報告と<wbr>参考文献が<wbr>見られます。</p>
  <ol class="genre-list phrase">
    ${items.map((t) => `<li><a href="../${triviaPath(t.id)}">${ruby(t.text)}</a></li>`).join("\n    ")}
  </ol>
  <p class="cta"><a class="lever lever-link" href="../"><span class="lever-knob" aria-hidden="true"></span><span class="lever-label">ランダムに見る！</span></a></p>
  <nav class="genre-nav" aria-label="ジャンル"><h2>ジャンル</h2><ul>${others}</ul></nav>`;
  return layout({
    title: `${plain(g.label)}の どうでもいい雑学 ${items.length}こ｜${SITE_NAME}`,
    description: `${plain(g.label)}の「へぇ〜、でもどうでもいい！」雑学を${items.length}こ。ぜんぶ出典つき。たとえば「${plain(items[0].text)}」`,
    path: genrePath(genre),
    siteUrl,
    body,
    ogType: "website",
  });
}

/** 雑学をさがすページ（さがすのは JS。JS がないときは一覧ページへ案内する） */
export function searchPage({ siteUrl, total }) {
  const body = `
  <nav class="crumbs" aria-label="現在地"><a href="../">研究所</a> › 雑学をさがす</nav>
  <h1 class="page-title"><span class="phrase">雑学を<wbr>さがす <small>${total}こから</small></span></h1>
  <form class="search-form" id="search-form" role="search" action="search.html">
    <label for="q" class="search-label">ことばを入れてね（ひらがなでも見つかるぞ）</label>
    <div class="search-row"><input type="search" id="q" name="q" autocomplete="off" placeholder="れい：きょうりゅう、ラーメン、気象庁"><button class="btn" type="submit">さがす</button></div>
  </form>
  <p class="search-status phrase" id="search-status" aria-live="polite">ことばを入れると、<wbr>ここに出るぞ。</p>
  <ol class="genre-list search-results phrase" id="search-results"></ol>
  <noscript><p class="phrase">さがすには JavaScript が<wbr>必要です。<wbr><a href="sources.html">出典元いちらん</a>や、<wbr>トップページの<wbr>ジャンル一覧からも<wbr>見られます。</p></noscript>
  <p class="back phrase"><a href="sources.html">出典元いちらんへ</a></p>
  <script type="module" src="../js/search.js"></script>`;
  return layout({
    title: `雑学をさがす｜${SITE_NAME}`,
    description: `出典つきの「どうでもいい雑学」${total}こから、ことばでさがせます。`,
    path: "w/search.html",
    siteUrl,
    body,
    ogType: "website",
  });
}

/** 出典元いちらん：どこの資料から、いくつ雑学を作ったか */
export function sourcesPage(trivia, { siteUrl }) {
  const by = new Map();
  for (const t of trivia) {
    const k = t.source.publisher.trim();
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(t);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0], "ja"));
  const list = groups.map(([pub, items]) => `
    <li><details><summary><span class="src-name">${esc(pub)}</span><span class="src-count">${items.length}こ</span></summary>
      <ol class="genre-list phrase">${items.map((t) => `<li><a href="../${triviaPath(t.id)}">${ruby(t.text)}</a></li>`).join("")}</ol>
    </details></li>`).join("");
  const body = `
  <nav class="crumbs" aria-label="現在地"><a href="../">研究所</a> › 出典元いちらん</nav>
  <h1 class="page-title"><span class="phrase">出典元<wbr>いちらん <small>${groups.length}か所</small></span></h1>
  <p class="page-lead phrase">ぜんぶの雑学は、<wbr>国や研究機関、<wbr>博物館などの<wbr>資料にある事実です。<wbr>出典ページの原文を<wbr>1こずつ機械で<wbr>照らし合わせて<wbr>確かめています。<wbr>名前をタップすると、<wbr>その資料から作った<wbr>雑学が見られます。</p>
  <ol class="sources-list">${list}
  </ol>
  <p class="back phrase"><a href="search.html">雑学をさがす</a></p>`;
  return layout({
    title: `出典元いちらん（${groups.length}か所）｜${SITE_NAME}`,
    description: `どうでもいい研究所の雑学${trivia.length}こは、ぜんぶ${groups.length}か所の公的機関・研究機関などの資料が出典です。`,
    path: "w/sources.html",
    siteUrl,
    body,
    ogType: "website",
  });
}

/** 新発見のお知らせ：いつ、どのジャンルに、どの雑学が入ったか */
export function newsPage(news, trivia, { siteUrl }) {
  const byId = new Map(trivia.map((t) => [t.id, t]));
  const list = news.map((n) => `
    <li id="${newsAnchor(n)}" class="news-item">
      <p class="news-head phrase"><time datetime="${n.date}">${newsDate(n.date)}</time>${newsLine(n)}</p>
      <ol class="genre-list phrase">${n.ids.map((id) => byId.get(id)).map((t) => `<li><a href="../${triviaPath(t.id)}">${rarityTag(t.rarity)} ${ruby(t.text)}</a></li>`).join("")}</ol>
    </li>`).join("");
  const body = `
  <nav class="crumbs" aria-label="現在地"><a href="../">研究所</a> › 新発見のお知らせ</nav>
  <h1 class="page-title"><span class="phrase">新発見の<wbr>お知らせ</span></h1>
  <p class="page-lead phrase">研究所に<wbr>新しく入った<wbr>雑学です。<wbr>新しい順に<wbr>ならんでいます。</p>
  ${news.length ? `<ol class="news-list">${list}
  </ol>` : `<p class="phrase">まだ<wbr>お知らせは<wbr>ありません。</p>`}
  <p class="back phrase"><a href="search.html">雑学をさがす</a></p>`;
  return layout({
    title: `新発見のお知らせ｜${SITE_NAME}`,
    description: `どうでもいい研究所に新しく入った雑学のお知らせです。`,
    path: "w/news.html",
    siteUrl,
    body,
    ogType: "website",
  });
}

export function sitemap(paths, siteUrl, lastmod) {
  const urls = paths
    .map((p) => `  <url><loc>${esc(new URL(p, siteUrl).href)}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

function short(s, n = 24) {
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}
