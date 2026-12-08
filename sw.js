// 奪え！マンゴー！ オフライン用 Service Worker
// index.html などを更新したら VERSION の数字を上げてください（古いキャッシュが入れ替わります）
const VERSION = 'v4';
const CACHE = `ubae-mango-${VERSION}`;
const FONT_CACHE = 'ubae-mango-fonts';

// 必ず保存するもの
const CORE = [
    './',
    './index.html',
    './manifest.webmanifest',
];
// あれば保存するもの（無くてもインストールは失敗させない）
const OPTIONAL = [
    './apple-touch-icon.png?v=3',
    './favicon-32.png?v=3',
    './marmot-icon.svg?v=3',
    './icon-192.png?v=3',
    './icon-512.png?v=3',
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll(CORE);
        await Promise.all(OPTIONAL.map(url => cache.add(url).catch(() => {})));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys
            .filter(key => key !== CACHE && key !== FONT_CACHE)
            .map(key => caches.delete(key)));
        await self.clients.claim();
    })());
});

self.addEventListener('fetch', event => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);

    // ページ本体：ネット優先（更新をすぐ反映）、つながらなければ保存版
    if (req.mode === 'navigate') {
        event.respondWith((async () => {
            try {
                const res = await fetch(req);
                const cache = await caches.open(CACHE);
                cache.put('./index.html', res.clone());
                return res;
            } catch {
                return (await caches.match('./index.html')) ||
                       (await caches.match('./')) ||
                       Response.error();
            }
        })());
        return;
    }

    // Google Fonts（DotGothic16）：一度読み込んだら保存して以後はそれを使う
    if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
        event.respondWith(cacheFirst(req, FONT_CACHE));
        return;
    }

    // 同じサイト内のアイコンなど：保存版を優先
    if (url.origin === self.location.origin) {
        event.respondWith(cacheFirst(req, CACHE));
    }
});

async function cacheFirst(req, cacheName) {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') {
            const cache = await caches.open(cacheName);
            cache.put(req, res.clone());
        }
        return res;
    } catch {
        return Response.error();
    }
}
