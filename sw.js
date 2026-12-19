// ATA Oil & Gas Field Calculator — Service Worker
// v17: Urals показывается только по прямой котировке, без расчётных подмен,
//     пропуск POST и /api/, пропуск всех внешних доменов
const CACHE_NAME = 'ata-calc-v24';

// База вычисляется от расположения самого sw.js:
// на Vercel   -> '/'
// на GitVerse Pages -> '/assistant/'
const BASE = new URL('./', self.location).pathname;

// Файлы для кэширования офлайн (пути относительно BASE)
const FILES_TO_CACHE = [
  '',                // корень ( '/' или '/calculator/' )
  'index.html',
  'monitoring.html',
  'balance.html',
  'kompanovka.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png',
  'slides/manifest.json',
  'ata-dashboard-v2.js',
  'ata-control-v1.js',
  'ata-suite-v1.js?rev=20261219-consolidated',
  'ata-report-v1.js',
  'ata-data-v1.js',
  'ata-batch-v1.js?help=20261219',
  'ata-doc/ata-doc-v2.js?help=20261219',
  'ata-doc/pdf-lib-v1.js',
  'ata-doc/pdf-v1.mjs',
  'ata-doc/pdf-worker-v1.mjs',
  'slides/slide1.jpg'
  // Остальные слайды НЕ предзагружаем: слайдер находит и грузит их сам,
  // а обработчик fetch кэширует каждый показанный слайд автоматически.
  // Добавление slideN.jpg не требует правок этого файла.
].map(f => BASE + f);

// ── УСТАНОВКА ──────────────────────────────────
self.addEventListener('install', event => {
  console.log('[SW] Installing v10, base =', BASE);
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        FILES_TO_CACHE.map(url =>
          cache.add(new Request(url,{cache:'reload'})).catch(async err => {
            const previous=await caches.match(url);
            if(previous)await cache.put(url,previous);
            else console.warn('[SW] Failed to cache:',url,err);
          })
        )
      )
    )
  );
  self.skipWaiting();
});

// ── АКТИВАЦИЯ ──────────────────────────────────
self.addEventListener('activate', event => {
  console.log('[SW] Activating v10...');
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(
        names.filter(n => /^ata-calc-v\d+$/.test(n) && n !== CACHE_NAME).map(n => {
          console.log('[SW] Deleting old cache:', n);
          return caches.delete(n);
        })
      )
    )
  );
  self.clients.claim();
});

// ── ПЕРЕХВАТ ЗАПРОСОВ ──────────────────────────
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);

  // 1) Не GET (POST к ИИ и т.п.) — не трогаем, идёт напрямую в сеть
  if (req.method !== 'GET') return;

  // 2) Чужие домены (погода, курсы, Метрика, QR, CDN...) — не трогаем.
  //    Браузер обработает их сам, ничего не кэшируем и не подменяем.
  if (url.origin !== self.location.origin) return;

  // 3) Свой бэкенд /api/ — только сеть, никогда не кэшируем
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/oil-ticker-data.json')) return;

  // Keep OCR assets that were used online available across app upgrades.
  if(url.pathname.startsWith(BASE+'ata-doc/ocr/')){
    event.respondWith(caches.open('ata-ocr-v1').then(async cache=>{
      const hit=await cache.match(req);if(hit)return hit;
      const response=await fetch(req);
      if(response.status===200)try{await cache.put(req,response.clone());}catch(e){}
      return response;
    }));
    return;
  }
  // 4) HTML — Network First: свежая версия при наличии сети, кэш офлайн
  const isHTML = req.destination === 'document' ||
                 url.pathname.endsWith('.html') ||
                 url.pathname === BASE;

  if (isHTML) {
    event.respondWith(
      fetch(req)
        .then(netRes => {
          if (netRes && netRes.status === 200) {
            const clone = netRes.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, clone));
          }
          return netRes;
        })
        .catch(() => {
          console.log('[SW] Offline — serving from cache:', url.pathname);
          return caches.match(req).then(r => r || caches.match(BASE + 'index.html'));
        })
    );
    return;
  }

  // 5) Остальная статика (картинки, иконки, manifest) — Cache First
  //    с фоновым обновлением (stale-while-revalidate)
  event.respondWith(
    caches.match(req).then(cached => {
      const netFetch = fetch(req).then(netRes => {
        if (netRes && netRes.status === 200) {
          const clone = netRes.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, clone));
        }
        return netRes;
      }).catch(() => cached); // офлайн: что есть в кэше, то и отдаём

      return cached || netFetch;
    })
  );
});
