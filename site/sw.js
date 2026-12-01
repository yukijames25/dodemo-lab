// Service Worker：サイトの全部をキャッシュして、オフラインでも動くようにする。
// このファイルは scripts/build.mjs が作ります（直接書きかえないでください）。
const VERSION = "dodemo-a3ae6f93033a";
const ASSETS = [
  "./",
  "css/style.css",
  "data.json",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "icons/og.png",
  "index.html",
  "js/app.js",
  "js/compare.js",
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

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin) return; // 出典リンクなど外のページはそのまま
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)),
  );
});
