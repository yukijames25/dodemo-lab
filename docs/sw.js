// Service Worker：サイトの全部をキャッシュして、オフラインでも動くようにする。
// このファイルは scripts/build.mjs が作ります（直接書きかえないでください）。
const VERSION = "dodemo-1aa40c2bbbcd";
const ASSETS = [
  "./",
  "css/style.css",
  "data.json",
  "fonts/mplus-rounded-500.woff2",
  "fonts/mplus-rounded-800.woff2",
  "fonts/mplus-rounded-900.woff2",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "icons/og.png",
  "img/animal.webp",
  "img/art.webp",
  "img/body.webp",
  "img/boom.webp",
  "img/compare.webp",
  "img/dino.webp",
  "img/earth.webp",
  "img/energy.webp",
  "img/flask.webp",
  "img/food.webp",
  "img/gourmet.webp",
  "img/hakase-cry.webp",
  "img/hakase-fail.webp",
  "img/hakase-hmm.webp",
  "img/hakase-laugh.webp",
  "img/hakase-smile.webp",
  "img/history.webp",
  "img/japan.webp",
  "img/landmark.webp",
  "img/money.webp",
  "img/nature.webp",
  "img/post.webp",
  "img/ride.webp",
  "img/school.webp",
  "img/sea.webp",
  "img/sky.webp",
  "img/space.webp",
  "img/sports.webp",
  "img/tech.webp",
  "img/weather.webp",
  "img/word.webp",
  "img/world.webp",
  "index.html",
  "js/app.js",
  "js/compare.js",
  "js/search.js",
  "js/shared.js",
  "manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ページ・JS・CSS・データは「ネットを先に見る」：つながっていれば、いつも新しい版を出す
// （前は保存した古い版を先に出していたので、公開した変更がスマホに1回目は出なかった）。
// つながらないときだけ、保存した版を出す。絵やフォントはほとんど変わらないので保存した版を先に出す。
const FRESH = /\.(html|js|css|json|webmanifest)$|\/$/;

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return; // 出典リンクなど外のページはそのまま
  if (event.request.mode === "navigate" || FRESH.test(url.pathname)) {
    event.respondWith(
      // cache: "no-cache"：ブラウザの HTTP キャッシュ（GitHub Pages は10分）を使わず、毎回サーバーに新しい版があるか確かめる
      fetch(event.request, { cache: "no-cache" })
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request, { ignoreSearch: true })),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)),
  );
});
