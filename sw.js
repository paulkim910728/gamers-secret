// Gamer's secret Service Worker (v0.9.1 beta)
// 앱 셸은 네트워크 우선(오프라인 시 캐시), 아이콘·폰트·CDN은 캐시 우선/백그라운드 갱신.
// Supabase API·인증·Gemini API는 절대 캐시하지 않음.
const CACHE = 'gamers-secret-v0.9.1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];
const STATIC_HOSTS = new Set([
  'fonts.googleapis.com',
  'fonts.gstatic.com',
  'cdn.jsdelivr.net',
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gamers-secret-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch { return; }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // API·인증·AI 요청은 캐시하지 않음
  if (url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.googleapis.com') && !STATIC_HOSTS.has(url.hostname)) {
    return;
  }

  const sameOrigin = url.origin === self.location.origin;

  // 페이지 네비게이션 및 index.html: 네트워크 우선, 실패 시 캐시
  if (req.mode === 'navigate' || (sameOrigin && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')))) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html') || caches.match('./')))
    );
    return;
  }

  // 동일 출처 정적 파일 및 허용된 외부 정적 자산(폰트, supabase-js CDN): Stale-While-Revalidate
  if (sameOrigin || STATIC_HOSTS.has(url.hostname)) {
    event.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const net = fetch(req)
            .then((res) => {
              if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => {});
              return res;
            })
            .catch(() => cached);
          return cached || net;
        })
      )
    );
  }
});
