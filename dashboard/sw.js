/* =========================================================
 * MODULE SERVICE WORKER (PWA): CACHE & CHẾ ĐỘ OFFLINE
 * Nhiệm vụ: Lưu sẵn toàn bộ 39 tệp cốt lõi (HTML, 10 CSS,
 * 15 JS, manifest, icon, weather-sky và 8 ảnh WebP) để hỗ trợ
 * cài App điện thoại và mở giao diện khi mất mạng.
 * ========================================================= */

// Tên phiên bản cache (tăng số mỗi lần cập nhật để trình duyệt tự làm mới tệp).
const CACHE_NAME = 'ecogrow-v44';
// Danh sách toàn bộ tệp cốt lõi cùng origin được tải trước khi cài Service Worker.
const CORE_ASSETS = [
  './',
  './index.html',
  './css/01-tokens-base.css',
  './css/02-layout-topbar.css',
  './css/03-components.css',
  './css/04-views-valves-schedules.css',
  './css/05-views-analytics-settings.css',
  './css/06-overlays-modals.css',
  './css/07-mobile-nav.css',
  './css/08-theme-glass-banners.css',
  './css/09-weather-oppo.css',
  './css/10-responsive-mobile.css',
  './js/01-config-plants.js',
  './js/02-i18n.js',
  './js/03-state-persistence.js',
  './js/04-history.js',
  './js/05-helpers.js',
  './js/06-plant-engine.js',
  './js/07-ui-shell.js',
  './js/08-weather.js',
  './js/09-valve-control.js',
  './js/10-mqtt.js',
  './js/11-simulation.js',
  './js/12-render-overview.js',
  './js/13-render-valves-schedules.js',
  './js/14-charts.js',
  './js/15-events-init.js',
  './manifest.json',
  './icon.svg',
  './weather-sky/weather-sky.css',
  './weather-sky/weather-sky.js',
  './weather-sky/assets/layer_back.webp',
  './weather-sky/assets/layer_hero.webp',
  './weather-sky/assets/layer_wisp.webp',
  './weather-sky/assets/partly_back.webp',
  './weather-sky/assets/partly_hero.webp',
  './weather-sky/assets/partly_wisp.webp',
  './weather-sky/assets/sunny_corona.webp',
  './weather-sky/assets/sunny_rays.webp',
];

// Sự kiện install: mở cache mới, tải trước CORE_ASSETS và kích hoạt Service Worker ngay.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

// Sự kiện activate: xóa toàn bộ cache phiên bản cũ và tiếp quản các tab đang mở.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Sự kiện fetch: chiến lược Network-First with Cache Fallback cho các request GET cùng origin.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
