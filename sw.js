// 심방노트 오프라인 캐시. 파일을 고치면 CACHE 이름의 숫자를 올린다.
var CACHE = 'simbang-note-v7';
var FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'fill.js', 'watching.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
// 네트워크 우선(브라우저 저장본도 건너뛰고 서버에 확인), 안 되면 캐시 (오프라인에서도 열림)
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var sameOrigin = new URL(e.request.url).origin === self.location.origin;
  e.respondWith(
    fetch(e.request, sameOrigin ? { cache: 'no-cache' } : undefined).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      return res;
    }).catch(function () { return caches.match(e.request); })
  );
});
