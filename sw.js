/* Свободен — offline shell. Bump CACHE when shipped files change. */
var CACHE = "svoboden-v8";
/* Audio lives in its own cache so it is not re-downloaded on every release. Rename when the MP3 files change. */
var AUDIO_CACHE = "svoboden-audio-1";
var CLIPS = [
  "./audio/breath-in.mp3", "./audio/breath-hold.mp3", "./audio/breath-out.mp3",
  "./audio/sos-phrase1.mp3", "./audio/sos-phrase2.mp3", "./audio/sos-phrase3.mp3", "./audio/sos-phrase4.mp3", "./audio/sos-phrase5.mp3",
  "./audio/sos-phrase6.mp3", "./audio/sos-phrase7.mp3", "./audio/sos-phrase8.mp3", "./audio/sos-phrase9.mp3"
];

var ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./css/practices.css",
  "./js/content.js",
  "./js/logic.js",
  "./js/storage.js",
  "./js/audio-manifest.js",
  "./js/practices-data.js",
  "./js/practices.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/favicon.svg",
  "./fonts/nunito.woff2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS.map(function (url) { return new Request(url, { cache: "reload" }); }));
    }).then(function () {
      return caches.open(AUDIO_CACHE).then(function (ac) {
        return Promise.all(CLIPS.map(function (u) { return ac.match(u).then(function (hit) { return hit || ac.add(u); }).catch(function () {}); }));
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (key) { return key !== CACHE && key !== AUDIO_CACHE; }).map(function (key) {
          return caches.delete(key);
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  if (/\/audio\/[^/]+\.mp3$/.test(url.pathname)) {
    event.respondWith(audioResponse(req));
    return;
  }

  event.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (cached) {
        var network = fetch(req).then(function (res) {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        }).catch(function () { return null; });

        if (cached) return cached;
        return network.then(function (res) {
          if (res) return res;
          if (req.mode === "navigate") {
            return cache.match("./index.html");
          }
          return new Response("Нет сети и нет копии в кэше.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        });
      });
    })
  );
});

/* MP3 from the cache, with Range support (Safari/iOS needs 206 answers for <audio>). */
function audioResponse(req) {
  var key = new Request(req.url);
  return caches.open(AUDIO_CACHE).then(function (cache) {
    return cache.match(key).then(function (hit) {
      if (hit) return hit;
      return fetch(key).then(function (net) {
        if (net && net.status === 200) { cache.put(key, net.clone()); }
        return net;
      });
    });
  }).then(function (res) {
    var range = req.headers.get("range");
    if (!res || res.status !== 200 || !range) return res;
    return res.arrayBuffer().then(function (buf) {
      var m = /bytes=(\d*)-(\d*)/.exec(range);
      var size = buf.byteLength;
      var start = m && m[1] ? parseInt(m[1], 10) : 0;
      var end = m && m[2] ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
      if (m && !m[1] && m[2]) { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
      if (start > end || start >= size) {
        return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
      }
      return new Response(buf.slice(start, end + 1), {
        status: 206,
        headers: {
          "Content-Type": "audio/mpeg",
          "Content-Range": "bytes " + start + "-" + end + "/" + size,
          "Content-Length": String(end - start + 1),
          "Accept-Ranges": "bytes"
        }
      });
    });
  }).catch(function () {
    return new Response("Нет сети и аудио ещё не сохранено.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  });
}
