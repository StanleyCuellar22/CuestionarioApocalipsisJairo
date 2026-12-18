// Club Jabnia: funciona sin conexión. Generado por tools/build_quizzes.py — no editar a mano.
const VERSION = 'd7c283e3a1';
const CORE = 'jabnia-core-' + VERSION;
const AUDIO = 'jabnia-audio';            // los audios descargados sobreviven a las actualizaciones
const PRECACHE = [
 "Apocalipsis/Apocalipsis%201-2.html",
 "Apocalipsis/Apocalipsis%2011-12.html",
 "Apocalipsis/Apocalipsis%2013-14.html",
 "Apocalipsis/Apocalipsis%2015-16.html",
 "Apocalipsis/Apocalipsis%2017-18.html",
 "Apocalipsis/Apocalipsis%2019-20.html",
 "Apocalipsis/Apocalipsis%2021-22.html",
 "Apocalipsis/Apocalipsis%203-4.html",
 "Apocalipsis/Apocalipsis%205-6.html",
 "Apocalipsis/Apocalipsis%207-8.html",
 "Apocalipsis/Apocalipsis%209-10.html",
 "Audiolibro.html",
 "Conflicto/Conflicto%2024-25.html",
 "Escribir.html",
 "index.html",
 "assets/quiz.css?v=c0fba269",
 "assets/quiz.js?v=c0fba269",
 "assets/escribir.js?v=0060a06c",
 "Audio/audio.js?v=5db1a454",
 "manifest.webmanifest",
 "assets/icon-192.png",
 "assets/icon-512.png",
 "assets/icon-maskable-512.png",
 "assets/apple-touch-icon.png",
 "Documentos/Apocalipsis%20RV1995%20completo.pdf",
 "Documentos/El%20conflicto%20de%20los%20siglos%20caps%2024-43.pdf"
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CORE).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('jabnia-core-') && k !== CORE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (/\.mp3$/i.test(url.pathname)) { e.respondWith(audio(req)); return; }
  e.respondWith(core(req, url));
});

async function core(req, url) {
  const cache = await caches.open(CORE);
  let hit = await cache.match(req);
  if (!hit && url.pathname.endsWith('/')) hit = await cache.match(new URL('index.html', url).href);
  if (!hit) hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try {
    return await fetch(req);
  } catch (err) {
    if (req.mode === 'navigate') return (await cache.match(new URL('index.html', self.registration.scope).href)) || Response.error();
    throw err;
  }
}

// Los navegadores piden el audio por partes (Range); se las damos desde lo guardado.
async function audio(req) {
  const cache = await caches.open(AUDIO);
  const hit = await cache.match(req.url, { ignoreSearch: true });
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const blob = await hit.blob();
  const size = blob.size;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start, end;
  if (m[1] === '' && m[2]) { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]) || 0; end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  if (start >= size) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': 'audio/mpeg',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}
