/* =========================================================
 * MODULE ĐỒ HỌA BẦU TRỜI THỜI TIẾT (WEATHER-SKY.JS)
 * Nhiệm vụ: Dựng 48 cảnh bầu trời động (8 nhóm mã thời tiết
 * WMO × 6 khung giờ thực tế theo sunrise/sunset) bằng tổ hợp
 * ảnh WebP nhẹ (177.3 KB) + CSS gradients + Canvas 2D (không
 * dùng WebGL). Tự tạm dừng hoạt ảnh khi ẩn tab và tôn trọng
 * tùy chọn prefers-reduced-motion của hệ điều hành.
 * Xuất API công khai tại `window.EcoGrowWeatherSky`.
 * ========================================================= */

(function () {
  'use strict';

  // Bảng 8 nhóm trạng thái thời tiết chuẩn hóa từ mã WMO của Open-Meteo.
  const WEATHER_META = {
    clear:        { label: 'Trời quang', wmo: 'WMO 0' },
    partly:       { label: 'Ít mây',     wmo: 'WMO 1–2' },
    overcast:     { label: 'Nhiều mây',  wmo: 'WMO 3' },
    fog:          { label: 'Sương mù',   wmo: 'WMO 45, 48' },
    'light-rain': { label: 'Mưa nhỏ',    wmo: 'WMO 51–63, 80–81' },
    'heavy-rain': { label: 'Mưa to',     wmo: 'WMO 65–67, 82' },
    storm:        { label: 'Mưa dông',   wmo: 'WMO 95–99' },
    snow:         { label: 'Tuyết',      wmo: 'WMO 71–77, 85–86' },
  };

  // Nhãn tiếng Việt của 6 khung giờ bầu trời trong ngày.
  const TIME_LABELS = {
    morning: 'Sáng',
    noon: 'Trưa',
    afternoon: 'Chiều',
    sunset: 'Chiều tà',
    evening: 'Tối',
    midnight: 'Đêm muộn',
  };

  // Tham số tọa độ mặt trời/trăng, độ sáng tia nắng, mật độ sao và độ mờ lớp mây WebP theo khung giờ.
  const TIME_CFG = {
    morning: {
      isNight: false, sx: 0.78, sy: 0.28, coronaOp: 0.82, rayOp: 0.44,
      bColor: 'rgba(255, 250, 232, 0.14)', bCyan: 'rgba(195, 235, 255, 0.13)',
      starBase: 0, moonOp: 0, moonHaloOp: 0, mx: 0.76, my: 0.22,
      pBackOp: 0.54, pHeroOp: 0.90, pWispOp: 0.46, oHeroOp: 0.90, oWispOp: 0.28,
    },
    noon: {
      isNight: false, sx: 0.76, sy: 0.16, coronaOp: 0.96, rayOp: 0.62,
      bColor: 'rgba(255, 245, 210, 0.18)', bCyan: 'rgba(180, 226, 255, 0.14)',
      starBase: 0, moonOp: 0, moonHaloOp: 0, mx: 0.76, my: 0.22,
      pBackOp: 0.58, pHeroOp: 0.94, pWispOp: 0.50, oHeroOp: 0.92, oWispOp: 0.30,
    },
    afternoon: {
      isNight: false, sx: 0.79, sy: 0.27, coronaOp: 0.92, rayOp: 0.56,
      bColor: 'rgba(255, 232, 182, 0.18)', bCyan: 'rgba(210, 228, 255, 0.14)',
      starBase: 0, moonOp: 0, moonHaloOp: 0, mx: 0.76, my: 0.22,
      pBackOp: 0.62, pHeroOp: 0.92, pWispOp: 0.52, oHeroOp: 0.94, oWispOp: 0.34,
    },
    sunset: {
      isNight: false, sx: 0.78, sy: 0.54, coronaOp: 0.98, rayOp: 0.66,
      bColor: 'rgba(255, 198, 128, 0.24)', bCyan: 'rgba(255, 152, 118, 0.16)',
      starBase: 0, moonOp: 0, moonHaloOp: 0, mx: 0.76, my: 0.22,
      pBackOp: 0.68, pHeroOp: 0.94, pWispOp: 0.58, oHeroOp: 0.96, oWispOp: 0.42,
    },
    evening: {
      isNight: true, sx: 0.76, sy: 0.20, coronaOp: 0, rayOp: 0,
      bColor: 'rgba(0,0,0,0)', bCyan: 'rgba(0,0,0,0)',
      starBase: 0.62, moonOp: 0.92, moonHaloOp: 0.78, mx: 0.77, my: 0.24,
      pBackOp: 0.52, pHeroOp: 0.80, pWispOp: 0.44, oHeroOp: 0.95, oWispOp: 0.38,
    },
    midnight: {
      isNight: true, sx: 0.76, sy: 0.20, coronaOp: 0, rayOp: 0,
      bColor: 'rgba(0,0,0,0)', bCyan: 'rgba(0,0,0,0)',
      starBase: 0.96, moonOp: 1.00, moonHaloOp: 1.00, mx: 0.74, my: 0.18,
      pBackOp: 0.48, pHeroOp: 0.78, pWispOp: 0.40, oHeroOp: 0.98, oWispOp: 0.48,
    },
  };

  // Hàm băm số giả ngẫu nhiên ổn định dùng để sinh vị trí sao và hạt ánh sáng.
  function hash(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  // Sinh số thực ngẫu nhiên trong khoảng [min, max).
  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // Quy đổi mã thời tiết WMO từ Open-Meteo sang 1 trong 8 trạng thái chuẩn.
  function wmoToWeather(code) {
    const c = Number(code);
    if (!Number.isFinite(c) || c === 0) return 'clear';
    if (c === 1 || c === 2) return 'partly';
    if (c === 3) return 'overcast';
    if (c === 45 || c === 48) return 'fog';
    if ((c >= 51 && c <= 57) || c === 61 || c === 63 || c === 80 || c === 81) return 'light-rain';
    if (c === 65 || c === 66 || c === 67 || c === 82) return 'heavy-rain';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c === 95 || c === 96 || c === 99) return 'storm';
    return 'overcast';
  }

  // Chuyển chuỗi thời gian ISO (HH:MM) thành tổng số phút tính từ 00:00.
  function parseMinutesFromIso(iso) {
    if (typeof iso !== 'string') return null;
    const m = iso.match(/T(\d{2}):(\d{2})/);
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
    return hh * 60 + mm;
  }

  // Xác định khung giờ trong ngày (Sáng/Trưa/Chiều/Chiều tà/Tối/Đêm muộn) theo giờ sunrise/sunset thực tế.
  function resolveTimePeriod(opts) {
    const cfg = opts || {};
    let nowMin = parseMinutesFromIso(cfg.nowIso);
    if (nowMin === null) {
      const now = new Date();
      nowMin = now.getHours() * 60 + now.getMinutes();
    }
    const riseMin = parseMinutesFromIso(cfg.sunriseIso);
    const setMin = parseMinutesFromIso(cfg.sunsetIso);

    if (riseMin !== null && setMin !== null && setMin > riseMin + 120) {
      if (nowMin >= setMin - 55 && nowMin <= setMin + 25) return 'sunset';
      if (nowMin > setMin + 25 && nowMin < 22 * 60) return 'evening';
      if (nowMin >= 22 * 60 || nowMin < riseMin - 20) return 'midnight';
      if (nowMin < Math.min(10 * 60 + 30, riseMin + 240)) return 'morning';
      if (nowMin < 14 * 60 + 30) return 'noon';
      return 'afternoon';
    }

    const hour = nowMin / 60;
    if (cfg.isDay === false) {
      return (hour >= 22 || hour < 5) ? 'midnight' : 'evening';
    }
    if (hour < 10) return 'morning';
    if (hour < 14) return 'noon';
    if (hour < 17) return 'afternoon';
    return 'sunset';
  }

  // Kiểm tra cài đặt hệ thống giảm chuyển động và quản lý danh sách các khung thời tiết đang gắn.
  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const instances = new Map();
  let rafId = null;
  let lastTs = performance.now();

  // Theo dõi thay đổi kích thước khung để tự căn lại canvas và lớp mây WebP.
  const resizeObserver = (typeof ResizeObserver === 'function')
    ? new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const inst = instances.get(entries[i].target);
          if (inst) {
            syncInstanceLayout(inst);
            applyInstanceFrame(inst);
            drawPrecipitation(inst);
          }
        }
      })
    : null;

  // Khởi tạo các lớp DOM nền bầu trời (hoàng hôn, sao, trăng, tia nắng, hào quang, mây WebP, sương mù, sét và <canvas>).
  function buildMarkup(root) {
    root.innerHTML = [
      '<div class="ws-sunset-glow"></div>',
      '<div class="ws-stars"></div>',
      '<div class="ws-shooting-star"></div>',
      '<div class="ws-moon-halo"></div>',
      '<div class="ws-moon"></div>',
      '<div class="ws-sun-layer ws-sun-rays" data-role="raysA"></div>',
      '<div class="ws-sun-layer ws-sun-rays" data-role="raysB"></div>',
      '<div class="ws-sun-layer ws-sun-corona" data-role="corona"></div>',
      '<div class="ws-bokeh" data-role="b1"></div>',
      '<div class="ws-bokeh" data-role="b2"></div>',
      '<div class="ws-bokeh" data-role="b3"></div>',
      '<div class="ws-motes"></div>',
      '<div class="ws-cloud-stack ws-partly-stack">',
      '  <div class="ws-cloud-layer ws-partly-back"></div>',
      '  <div class="ws-cloud-layer ws-partly-hero"></div>',
      '  <div class="ws-cloud-layer ws-partly-wisp"></div>',
      '</div>',
      '<div class="ws-cloud-stack ws-overcast-stack">',
      '  <div class="ws-cloud-layer ws-overcast-back"></div>',
      '  <div class="ws-cloud-layer ws-overcast-hero"></div>',
      '  <div class="ws-cloud-layer ws-overcast-wisp"></div>',
      '</div>',
      '<div class="ws-fog-band ws-fog-high"></div>',
      '<div class="ws-fog-band ws-fog-mid"></div>',
      '<div class="ws-fog-band ws-fog-low"></div>',
      '<div class="ws-lightning"></div>',
      '<canvas class="ws-canvas"></canvas>',
      '<div class="ws-rain-mist"></div>',
      '<div class="ws-horizon"></div>',
      '<div class="ws-scrim"></div>',
    ].join('');
  }

  // Tạo tập hợp ngôi sao trời đêm kèm vị trí, kích thước và pha nhấp nháy.
  function createStars(starsWrap) {
    const colors = [
      'rgba(255, 255, 255, 0.96)',
      'rgba(218, 234, 255, 0.94)',
      'rgba(255, 244, 214, 0.90)',
      'rgba(198, 224, 255, 0.92)',
    ];
    const stars = [];
    for (let i = 0; i < 65; i++) {
      const el = document.createElement('div');
      el.className = 'ws-star';
      const size = 1.2 + Math.pow(hash(i * 3 + 1), 2.2) * 1.6;
      const x = 0.03 + hash(i * 5 + 2) * 0.94;
      const y = 0.03 + Math.pow(hash(i * 7 + 3), 1.15) * 0.84;
      el.style.width = `${size.toFixed(2)}px`;
      el.style.height = `${size.toFixed(2)}px`;
      el.style.left = `${(x * 100).toFixed(2)}%`;
      el.style.top = `${(y * 100).toFixed(2)}%`;
      el.style.background = colors[i % colors.length];
      if (size > 2.0) {
        el.style.boxShadow = `0 0 ${(size * 2.2).toFixed(1)}px rgba(215, 234, 255, 0.72)`;
      }
      starsWrap.appendChild(el);
      stars.push({
        el, x, y,
        base: 0.42 + hash(i * 11 + 4) * 0.58,
        phase: hash(i * 13 + 5) * Math.PI * 2,
        freq: 0.65 + hash(i * 17 + 6) * 1.65,
      });
    }
    return stars;
  }

  // Tạo các hạt ánh sáng lơ lửng trang trí cho nền trời nắng ban ngày.
  function createMotes(motesWrap) {
    const motes = [];
    for (let i = 0; i < 14; i++) {
      const el = document.createElement('div');
      el.className = 'ws-mote';
      const size = 5 + ((i * 7) % 12);
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      motesWrap.appendChild(el);
      motes.push({
        el,
        bx: 0.08 + ((i * 0.173) % 0.86),
        by: 0.06 + ((i * 0.237) % 0.82),
        phase: i * 1.13,
        ampX: 12 + (i % 5) * 6,
        ampY: 8 + (i % 4) * 5,
        spd: 0.22 + (i % 5) * 0.06,
      });
    }
    return motes;
  }

  // Khởi tạo mảng giọt mưa (drops), vòng bắn (splashes), bông tuyết (flakes) và bộ đếm chớp sét theo kích thước khung.
  function initPrecipitation(inst) {
    inst.drops = [];
    inst.splashes = [];
    inst.flakes = [];
    inst.bolt = null;
    inst.flashStrength = 0;
    inst.nextBoltAt = inst.simTime + rand(1.1, 2.2);

    const w = inst.dims.w;
    const h = inst.dims.h;
    if (w <= 0 || h <= 0) return;

    if (inst.weather === 'light-rain' || inst.weather === 'heavy-rain' || inst.weather === 'storm') {
      const isStorm = inst.weather === 'storm';
      const isHeavy = inst.weather === 'heavy-rain' || isStorm;
      const density = Math.max(0.55, Math.min(1.15, (w * h) / (800 * 440)));
      const baseCount = isStorm ? 250 : (isHeavy ? 200 : 75);
      const count = Math.round(baseCount * density);
      for (let i = 0; i < count; i++) {
        const depth = isHeavy ? (i % 3) : (i % 2);
        const scale = isHeavy ? (0.65 + depth * 0.34) : (0.72 + depth * 0.28);
        inst.drops.push({
          x: Math.random() * (w + 220) - 90,
          y: Math.random() * h,
          len: isStorm ? rand(22, 34) * scale : (isHeavy ? rand(18, 28) * scale : rand(10, 17) * scale),
          vy: isStorm ? rand(720, 960) * scale : (isHeavy ? rand(600, 820) * scale : rand(310, 440) * scale),
          vx: isStorm ? -rand(210, 290) * scale : (isHeavy ? -rand(140, 195) * scale : -rand(38, 62) * scale),
          lw: isStorm ? (0.95 + depth * 0.45) : (isHeavy ? (0.85 + depth * 0.4) : (0.75 + depth * 0.25)),
          alpha: isStorm ? (0.28 + depth * 0.14) : (isHeavy ? (0.24 + depth * 0.14) : (0.20 + depth * 0.14)),
        });
      }
    } else if (inst.weather === 'snow') {
      const density = Math.max(0.55, Math.min(1.15, (w * h) / (800 * 440)));
      const count = Math.round(130 * density);
      for (let i = 0; i < count; i++) {
        const depth = i % 3;
        const r = depth === 0 ? rand(1.1, 2.0) : (depth === 1 ? rand(2.2, 3.6) : rand(3.8, 5.6));
        const vy = depth === 0 ? rand(18, 30) : (depth === 1 ? rand(30, 48) : rand(46, 70));
        inst.flakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r, vy,
          swayAmp: rand(12, 34) * (0.6 + depth * 0.28),
          swayFreq: rand(0.55, 1.35),
          phase: Math.random() * Math.PI * 2,
          alpha: depth === 0 ? rand(0.32, 0.56) : (depth === 1 ? rand(0.54, 0.78) : rand(0.68, 0.90)),
        });
      }
    }
  }

  // Sinh đường gấp khúc và các nhánh phụ ngẫu nhiên của tia sét (chỉ dùng cho trạng thái storm).
  function buildBolt(inst) {
    const w = inst.dims.w;
    const h = inst.dims.h;
    const startX = w * rand(0.22, 0.78);
    const targetY = h * rand(0.58, 0.86);
    const segments = 10;
    const main = [{ x: startX, y: 0 }];
    let cx = startX;
    for (let i = 1; i <= segments; i++) {
      cx += rand(-24, 24);
      const cy = targetY * (i / segments) + rand(-6, 6);
      main.push({ x: cx, y: cy });
    }
    const branches = [];
    for (let i = 2; i < segments - 2; i++) {
      if (Math.random() < 0.42) {
        const pts = [{ x: main[i].x, y: main[i].y }];
        let bx = main[i].x;
        let by = main[i].y;
        const dir = Math.random() < 0.5 ? -1 : 1;
        const steps = Math.floor(rand(3, 5));
        for (let j = 1; j <= steps; j++) {
          bx += dir * rand(12, 26) + rand(-8, 8);
          by += rand(14, 28);
          pts.push({ x: bx, y: by });
        }
        branches.push(pts);
      }
    }
    inst.bolt = { main, branches, life: 0.26, maxLife: 0.26 };
    inst.flashStrength = 0.84;
  }

  // Đồng bộ kích thước <canvas> theo devicePixelRatio và căn chỉnh tọa độ các lớp mây WebP khi đổi kích thước.
  function syncInstanceLayout(inst) {
    const rect = inst.el.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w < 20 || h < 20) {
      inst.dims.w = 0;
      inst.dims.h = 0;
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sizeChanged = Math.abs(w - inst.dims.w) > 2 || Math.abs(h - inst.dims.h) > 2 || dpr !== inst.dims.dpr;
    inst.dims = { w, h, dpr };

    if (sizeChanged) {
      inst.canvas.width = Math.round(w * dpr);
      inst.canvas.height = Math.round(h * dpr);
      inst.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const cfg = TIME_CFG[inst.time] || TIME_CFG.noon;
    const cx = w * cfg.sx;
    const cy = h * cfg.sy;
    const coronaSize = Math.round(Math.max(h * 1.28, w * 0.42));
    const raySize = Math.round(Math.max(w, h) * 1.55);

    inst.corona.style.width = `${coronaSize}px`;
    inst.corona.style.height = `${coronaSize}px`;
    inst.corona.style.left = `${cx - coronaSize / 2}px`;
    inst.corona.style.top = `${cy - coronaSize / 2}px`;

    [inst.raysA, inst.raysB].forEach((rEl) => {
      rEl.style.width = `${raySize}px`;
      rEl.style.height = `${raySize}px`;
      rEl.style.left = `${cx - raySize / 2}px`;
      rEl.style.top = `${cy - raySize / 2}px`;
    });

    const vx = w * 0.5 - cx;
    const vy = h * 0.5 - cy;
    const specs = [
      { k: 0.42, s: Math.round(Math.min(44, h * 0.16)), col: cfg.bColor, ring: false },
      { k: 0.86, s: Math.round(Math.min(26, h * 0.10)), col: cfg.bCyan,  ring: true },
      { k: 1.38, s: Math.round(Math.min(72, h * 0.24)), col: cfg.bColor, ring: true },
    ];
    specs.forEach((sp, idx) => {
      const bEl = inst.bokeh[idx];
      const px = cx + vx * sp.k;
      const py = cy + vy * sp.k;
      bEl.style.width = `${sp.s}px`;
      bEl.style.height = `${sp.s}px`;
      bEl.style.left = `${px - sp.s / 2}px`;
      bEl.style.top = `${py - sp.s / 2}px`;
      bEl.style.background = sp.ring
        ? `radial-gradient(circle, transparent 52%, ${sp.col} 78%, transparent 100%)`
        : `radial-gradient(circle, ${sp.col} 0%, transparent 72%)`;
    });

    const mx = w * cfg.mx;
    const my = h * cfg.my;
    const moonSize = Math.round(Math.min(Math.max(h * 0.145, 34), 76));
    const haloSize = Math.round(moonSize * 5.8);

    inst.moon.style.width = `${moonSize}px`;
    inst.moon.style.height = `${moonSize}px`;
    inst.moon.style.left = `${mx - moonSize / 2}px`;
    inst.moon.style.top = `${my - moonSize / 2}px`;

    inst.moonHalo.style.width = `${haloSize}px`;
    inst.moonHalo.style.height = `${haloSize}px`;
    inst.moonHalo.style.left = `${mx - haloSize / 2}px`;
    inst.moonHalo.style.top = `${my - haloSize / 2}px`;

    const cloudH = Math.max(h, 220);
    inst.geom.pBackW = Math.round(cloudH * 2.22);
    inst.geom.pHeroW = Math.round(cloudH * 2.12);
    inst.geom.pWispW = Math.round(cloudH * 2.28);
    inst.geom.oBackW = Math.round(cloudH * 2.17);
    inst.geom.oHeroW = Math.round(cloudH * 2.10);
    inst.geom.oWispW = Math.round(cloudH * 2.24);

    const setSpan = (el, unitW) => {
      const span = Math.ceil((w + unitW) / unitW) * unitW + unitW;
      el.style.width = `${span}px`;
      el.style.backgroundSize = `${unitW}px 100%`;
    };
    setSpan(inst.pBack, inst.geom.pBackW);
    setSpan(inst.pHero, inst.geom.pHeroW);
    setSpan(inst.pWisp, inst.geom.pWispW);
    setSpan(inst.oBack, inst.geom.oBackW);
    setSpan(inst.oHero, inst.geom.oHeroW);
    setSpan(inst.oWisp, inst.geom.oWispW);

    const fogW = Math.round(w * 2.0);
    inst.fogHigh.style.width = `${fogW}px`;
    inst.fogMid.style.width = `${fogW}px`;
    inst.fogLow.style.width = `${fogW}px`;

    if (sizeChanged || (inst.drops.length === 0 && inst.flakes.length === 0)) {
      initPrecipitation(inst);
    }
  }

  // Cập nhật vị trí rơi của mưa/tuyết, hiệu ứng giọt bắn và chu kỳ phát tia sét sau khoảng thời gian dt.
  function updatePrecipitation(inst, dt) {
    const w = inst.dims.w;
    const h = inst.dims.h;
    if (w <= 0 || h <= 0) return;

    if (inst.weather === 'light-rain' || inst.weather === 'heavy-rain' || inst.weather === 'storm') {
      const isStorm = inst.weather === 'storm';
      const isHeavy = inst.weather === 'heavy-rain' || isStorm;
      for (let i = 0; i < inst.drops.length; i++) {
        const d = inst.drops[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (d.y > h + 24 || d.x < -140) {
          if (isHeavy && d.y > h && inst.splashes.length < (isStorm ? 34 : 24) && Math.random() < (isStorm ? 0.28 : 0.20)) {
            inst.splashes.push({
              x: Math.max(0, Math.min(w, d.x)),
              y: h - rand(2, 14),
              r: 1.5,
              maxR: rand(8, 16),
              alpha: isStorm ? 0.36 : 0.28,
            });
          }
          d.x = Math.random() * (w + 260) - 20;
          d.y = -rand(10, 60);
        }
      }
      for (let i = inst.splashes.length - 1; i >= 0; i--) {
        const sp = inst.splashes[i];
        sp.r += 28 * dt;
        sp.alpha -= 0.72 * dt;
        if (sp.alpha <= 0 || sp.r >= sp.maxR) inst.splashes.splice(i, 1);
      }

      if (isStorm) {
        if (inst.simTime >= inst.nextBoltAt) {
          buildBolt(inst);
          inst.nextBoltAt = inst.simTime + rand(2.6, 5.4);
        }
        if (inst.bolt) {
          inst.bolt.life -= dt;
          if (inst.bolt.life <= 0) inst.bolt = null;
        }
        inst.flashStrength = Math.max(0, inst.flashStrength - dt * 2.8);
      } else {
        inst.bolt = null;
        inst.flashStrength = 0;
      }
    } else if (inst.weather === 'snow') {
      const t = inst.simTime;
      for (let i = 0; i < inst.flakes.length; i++) {
        const f = inst.flakes[i];
        f.y += f.vy * dt;
        f.x += (Math.sin(t * f.swayFreq + f.phase) * f.swayAmp * 0.55 - 8) * dt;
        if (f.y > h + f.r + 6) {
          f.y = -f.r - rand(4, 18);
          f.x = Math.random() * w;
        }
        if (f.x < -f.r - 12) f.x = w + f.r + 6;
        if (f.x > w + f.r + 12) f.x = -f.r - 6;
      }
    }
  }

  // Vẽ nét tia sét phát sáng nhiều lớp lên Canvas 2D.
  function drawBoltPath(ctx, pts, width, alpha) {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = `rgba(180, 214, 255, ${(alpha * 0.42).toFixed(3)})`;
    ctx.lineWidth = width * 4.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = `rgba(240, 248, 255, ${alpha.toFixed(3)})`;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // Xóa canvas và vẽ lại toàn bộ giọt mưa, vòng bắn, bông tuyết và tia sét cho từng khung hình.
  function drawPrecipitation(inst) {
    const w = inst.dims.w;
    const h = inst.dims.h;
    if (w <= 0 || h <= 0) return;
    const ctx = inst.ctx;
    ctx.clearRect(0, 0, w, h);

    if (inst.weather === 'light-rain' || inst.weather === 'heavy-rain' || inst.weather === 'storm') {
      const rgb = (inst.time === 'sunset' || inst.time === 'evening' || inst.time === 'midnight')
        ? '204, 222, 246'
        : '216, 232, 250';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (inst.bolt && inst.weather === 'storm') {
        const alpha = Math.max(0, inst.bolt.life / inst.bolt.maxLife);
        drawBoltPath(ctx, inst.bolt.main, 2.2, alpha);
        for (let i = 0; i < inst.bolt.branches.length; i++) {
          drawBoltPath(ctx, inst.bolt.branches[i], 1.15, alpha * 0.78);
        }
      }

      for (let i = 0; i < inst.drops.length; i++) {
        const d = inst.drops[i];
        const dx = (d.vx / d.vy) * d.len;
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${rgb}, ${d.alpha.toFixed(3)})`;
        ctx.lineWidth = d.lw;
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + dx, d.y + d.len);
        ctx.stroke();
      }
      for (let i = 0; i < inst.splashes.length; i++) {
        const sp = inst.splashes[i];
        ctx.beginPath();
        ctx.strokeStyle = `rgba(${rgb}, ${Math.max(0, sp.alpha).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (inst.weather === 'snow') {
      const tint = inst.time === 'sunset' ? '240, 247, 255' : '242, 248, 255';
      for (let i = 0; i < inst.flakes.length; i++) {
        const f = inst.flakes[i];
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(${tint}, ${f.alpha.toFixed(3)})`);
        g.addColorStop(0.55, `rgba(${tint}, ${(f.alpha * 0.62).toFixed(3)})`);
        g.addColorStop(1, `rgba(${tint}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Cập nhật vị trí mây WebP, mặt trời/trăng, hào quang, tia nắng và sao băng bằng CSS transform tối ưu GPU.
  function applyInstanceFrame(inst) {
    if (inst.dims.w <= 0 || inst.dims.h <= 0) return;
    const t = inst.simTime;
    const cfg = TIME_CFG[inst.time] || TIME_CFG.noon;
    const showMoon = (inst.weather === 'clear' || inst.weather === 'partly') && cfg.isNight;

    if (inst.weather === 'clear' && !cfg.isNight) {
      const pulse = 0.96 + 0.045 * Math.sin(t * 0.52);
      inst.corona.style.transform = `scale(${pulse.toFixed(4)})`;
      inst.corona.style.opacity = (cfg.coronaOp * (0.94 + 0.06 * Math.sin(t * 0.45))).toFixed(3);

      inst.raysA.style.transform = `rotate(${((t * 4.0) % 360).toFixed(2)}deg)`;
      inst.raysA.style.opacity = (cfg.rayOp * (0.56 + 0.14 * Math.sin(t * 0.34))).toFixed(3);
      inst.raysB.style.transform = `rotate(${(-(t * 2.67) % 360).toFixed(2)}deg) scale(1.12)`;
      inst.raysB.style.opacity = (cfg.rayOp * (0.50 + 0.16 * Math.cos(t * 0.28 + 1.0))).toFixed(3);

      inst.bokeh.forEach((bEl, idx) => {
        const drift = Math.sin(t * (0.38 + idx * 0.11) + idx * 1.4) * 5;
        bEl.style.transform = `translate3d(${drift.toFixed(2)}px, ${(-drift * 0.5).toFixed(2)}px, 0)`;
        bEl.style.opacity = (0.72 + 0.28 * Math.sin(t * 0.5 + idx * 1.9)).toFixed(3);
      });

      for (let i = 0; i < inst.motes.length; i++) {
        const m = inst.motes[i];
        const x = m.bx * inst.dims.w + Math.sin(t * m.spd + m.phase) * m.ampX;
        const y = m.by * inst.dims.h + Math.cos(t * m.spd * 0.8 + m.phase) * m.ampY;
        const op = 0.08 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.65 + m.phase * 1.7));
        m.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        m.el.style.opacity = op.toFixed(3);
      }
    }

    if (showMoon) {
      const mp = 0.96 + 0.05 * Math.sin(t * 0.42);
      inst.moonHalo.style.transform = `scale(${mp.toFixed(4)})`;
      inst.moonHalo.style.opacity = (cfg.moonHaloOp * (0.9 + 0.1 * Math.sin(t * 0.36))).toFixed(3);
      inst.moon.style.opacity = cfg.moonOp.toFixed(2);

      for (let i = 0; i < inst.stars.length; i++) {
        const s = inst.stars[i];
        const dist = Math.hypot(s.x - cfg.mx, s.y - cfg.my);
        const moonDim = dist < 0.12 ? 0.35 : (dist < 0.20 ? 0.72 : 1.0);
        const horizonFade = s.y > 0.68 ? Math.max(0.25, 1 - (s.y - 0.68) * 2.2) : 1.0;
        const twinkle = 0.48 + 0.52 * Math.sin(t * s.freq + s.phase);
        s.el.style.opacity = (cfg.starBase * s.base * twinkle * moonDim * horizonFade).toFixed(3);
      }

      if (inst.weather === 'clear' && inst.time === 'midnight') {
        const cycle = t % 9.5;
        if (cycle > 1.2 && cycle < 2.25) {
          const p = (cycle - 1.2) / 1.05;
          const startX = inst.dims.w * 0.16;
          const startY = inst.dims.h * 0.10;
          const fade = Math.sin(p * Math.PI);
          inst.shootingStar.style.opacity = (fade * 0.85).toFixed(3);
          inst.shootingStar.style.transform = `translate3d(${(startX + p * inst.dims.w * 0.42).toFixed(1)}px, ${(startY + p * inst.dims.h * 0.24).toFixed(1)}px, 0) rotate(21deg) scaleX(${(0.55 + fade * 0.65).toFixed(2)})`;
        } else {
          inst.shootingStar.style.opacity = '0';
        }
      } else {
        inst.shootingStar.style.opacity = '0';
      }
    } else {
      inst.moon.style.opacity = '0';
      inst.moonHalo.style.opacity = '0';
      inst.shootingStar.style.opacity = '0';
    }

    if (inst.weather === 'partly') {
      const backX = -inst.geom.pBackW + ((t / 56) % 1) * inst.geom.pBackW;
      const heroX = -inst.geom.pHeroW + (((t / 38) + 0.16) % 1) * inst.geom.pHeroW;
      const wispX = -inst.geom.pWispW + (((t / 26) + 0.58) % 1) * inst.geom.pWispW;
      inst.pBack.style.transform = `translate3d(${backX.toFixed(2)}px, 0, 0)`;
      inst.pBack.style.opacity = cfg.pBackOp.toFixed(3);
      inst.pHero.style.transform = `translate3d(${heroX.toFixed(2)}px, ${(Math.sin(t * 0.22) * 2.5).toFixed(2)}px, 0)`;
      inst.pHero.style.opacity = cfg.pHeroOp.toFixed(3);
      inst.pWisp.style.transform = `translate3d(${wispX.toFixed(2)}px, ${(Math.cos(t * 0.29) * 3.5).toFixed(2)}px, 0)`;
      inst.pWisp.style.opacity = (cfg.pWispOp + Math.sin(t * 0.19) * 0.04).toFixed(3);
    }

    if (
      inst.weather === 'overcast' ||
      inst.weather === 'fog' ||
      inst.weather === 'light-rain' ||
      inst.weather === 'heavy-rain' ||
      inst.weather === 'storm' ||
      inst.weather === 'snow'
    ) {
      let pB = 48, pH = 34, pW = 24, bOp = 1, hOp = cfg.oHeroOp, wOp = cfg.oWispOp;
      if (inst.weather === 'fog') {
        pB = 76; pH = 58; pW = 48; bOp = 0.52; hOp = 0.46; wOp = 0;
      } else if (inst.weather === 'light-rain') {
        pB = 40; pH = 28; pW = 20; hOp = 0.94; wOp = 0.38;
      } else if (inst.weather === 'heavy-rain') {
        pB = 28; pH = 19; pW = 13; hOp = 0.98; wOp = 0.48;
      } else if (inst.weather === 'storm') {
        pB = 20; pH = 14; pW = 10; hOp = 0.98; wOp = 0.56;
      } else if (inst.weather === 'snow') {
        pB = 62; pH = 46; pW = 32; hOp = 0.90; wOp = 0.34;
      }
      const backX = -inst.geom.oBackW + ((t / pB) % 1) * inst.geom.oBackW;
      const heroX = -inst.geom.oHeroW + (((t / pH) + 0.12) % 1) * inst.geom.oHeroW;
      const wispX = -inst.geom.oWispW + (((t / pW) + 0.55) % 1) * inst.geom.oWispW;
      inst.oBack.style.transform = `translate3d(${backX.toFixed(2)}px, 0, 0)`;
      inst.oBack.style.opacity = bOp.toFixed(2);
      inst.oHero.style.transform = `translate3d(${heroX.toFixed(2)}px, ${(Math.sin(t * 0.24) * 2.5).toFixed(2)}px, 0)`;
      inst.oHero.style.opacity = hOp.toFixed(3);
      inst.oWisp.style.transform = `translate3d(${wispX.toFixed(2)}px, ${(Math.cos(t * 0.31) * 3.5).toFixed(2)}px, 0)`;
      inst.oWisp.style.opacity = wOp === 0 ? '0' : (wOp + Math.sin(t * 0.22) * 0.04).toFixed(3);
    }

    if (inst.weather === 'fog') {
      const maxShift = inst.dims.w * 0.45;
      inst.fogHigh.style.transform = `translate3d(${(-maxShift * (0.5 + 0.5 * Math.sin(t * 0.085))).toFixed(1)}px, ${(Math.sin(t * 0.22) * 5).toFixed(1)}px, 0)`;
      inst.fogHigh.style.opacity = (0.76 + 0.18 * Math.sin(t * 0.19)).toFixed(3);
      inst.fogMid.style.transform = `translate3d(${(-maxShift * (0.5 + 0.5 * Math.sin(t * 0.115 + 1.8))).toFixed(1)}px, ${(Math.cos(t * 0.19) * 6).toFixed(1)}px, 0)`;
      inst.fogMid.style.opacity = (0.82 + 0.16 * Math.cos(t * 0.16 + 0.8)).toFixed(3);
      inst.fogLow.style.transform = `translate3d(${(-maxShift * (0.5 + 0.5 * Math.sin(t * 0.145 + 3.6))).toFixed(1)}px, ${(Math.sin(t * 0.17 + 1.2) * 5).toFixed(1)}px, 0)`;
      inst.fogLow.style.opacity = (0.88 + 0.12 * Math.sin(t * 0.14 + 2.1)).toFixed(3);
    }

    inst.lightning.style.opacity = inst.weather === 'storm' ? inst.flashStrength.toFixed(3) : '0';
  }

  // Quản lý vòng lặp requestAnimationFrame chung cho mọi khung thời tiết; tự tạm dừng khi tab ẩn hoặc khung không hiển thị.
  function ensureLoop() {
    if (rafId !== null) return;
    lastTs = performance.now();
    const tick = (now) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastTs = now;
        return;
      }
      const baseDt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      instances.forEach((inst) => {
        if (inst.paused) return;
        if (inst.el.offsetWidth === 0 || inst.el.offsetHeight === 0) return;
        if (inst.dims.w === 0 || inst.dims.h === 0) {
          syncInstanceLayout(inst);
        }
        const dt = baseDt * inst.speed;
        inst.simTime += dt;
        applyInstanceFrame(inst);
        updatePrecipitation(inst, dt);
        drawPrecipitation(inst);
      });
    };
    rafId = requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    instances.forEach((inst) => {
      syncInstanceLayout(inst);
      applyInstanceFrame(inst);
      drawPrecipitation(inst);
    });
  });

  document.addEventListener('visibilitychange', () => {
    lastTs = performance.now();
  });

  // Gắn cấu trúc DOM nền bầu trời và canvas vào một phần tử chứa lần đầu tiên.
  function mount(el) {
    if (!el) return null;
    if (instances.has(el)) return instances.get(el);

    el.classList.add('ws-host');
    const root = document.createElement('div');
    root.className = 'ws-backdrop w-clear t-noon';
    root.setAttribute('aria-hidden', 'true');
    buildMarkup(root);
    el.insertBefore(root, el.firstChild);

    const canvas = root.querySelector('.ws-canvas');
    const inst = {
      el,
      root,
      canvas,
      ctx: canvas.getContext('2d'),
      raysA: root.querySelector('[data-role="raysA"]'),
      raysB: root.querySelector('[data-role="raysB"]'),
      corona: root.querySelector('[data-role="corona"]'),
      moon: root.querySelector('.ws-moon'),
      moonHalo: root.querySelector('.ws-moon-halo'),
      stars: createStars(root.querySelector('.ws-stars')),
      shootingStar: root.querySelector('.ws-shooting-star'),
      bokeh: [
        root.querySelector('[data-role="b1"]'),
        root.querySelector('[data-role="b2"]'),
        root.querySelector('[data-role="b3"]'),
      ],
      motes: createMotes(root.querySelector('.ws-motes')),
      pBack: root.querySelector('.ws-partly-back'),
      pHero: root.querySelector('.ws-partly-hero'),
      pWisp: root.querySelector('.ws-partly-wisp'),
      oBack: root.querySelector('.ws-overcast-back'),
      oHero: root.querySelector('.ws-overcast-hero'),
      oWisp: root.querySelector('.ws-overcast-wisp'),
      fogHigh: root.querySelector('.ws-fog-high'),
      fogMid: root.querySelector('.ws-fog-mid'),
      fogLow: root.querySelector('.ws-fog-low'),
      lightning: root.querySelector('.ws-lightning'),
      weather: 'clear',
      time: 'noon',
      speed: 1.0,
      simTime: 0,
      paused: reducedMotion,
      dims: { w: 0, h: 0, dpr: 1 },
      geom: { pBackW: 800, pHeroW: 780, pWispW: 830, oBackW: 800, oHeroW: 780, oWispW: 830 },
      drops: [],
      splashes: [],
      flakes: [],
      bolt: null,
      nextBoltAt: 1.6,
      flashStrength: 0,
    };

    instances.set(el, inst);
    if (resizeObserver) resizeObserver.observe(el);
    syncInstanceLayout(inst);
    applyInstanceFrame(inst);
    drawPrecipitation(inst);
    ensureLoop();
    return inst;
  }

  // Cập nhật cảnh bầu trời theo mã thời tiết và khung giờ mới (chỉ tạo lại hạt mưa/tuyết khi loại thời tiết thay đổi).
  function update(el, opts) {
    const inst = mount(el);
    if (!inst) return null;
    const cfg = opts || {};

    const nextWeather = (cfg.weather && WEATHER_META[cfg.weather])
      ? cfg.weather
      : wmoToWeather(cfg.code);
    const nextTime = (cfg.time && TIME_CFG[cfg.time])
      ? cfg.time
      : resolveTimePeriod(cfg);

    const weatherChanged = inst.weather !== nextWeather;
    const timeChanged = inst.time !== nextTime;

    inst.weather = nextWeather;
    inst.time = nextTime;
    if (typeof cfg.speed === 'number' && Number.isFinite(cfg.speed)) {
      inst.speed = Math.max(0.1, Math.min(4.0, cfg.speed));
    }
    if (typeof cfg.paused === 'boolean') {
      inst.paused = cfg.paused;
    }

    inst.root.className = `ws-backdrop w-${inst.weather} t-${inst.time}`;
    if (weatherChanged || inst.dims.w === 0) {
      syncInstanceLayout(inst);
      initPrecipitation(inst);
    } else if (timeChanged) {
      syncInstanceLayout(inst);
    }
    applyInstanceFrame(inst);
    drawPrecipitation(inst);
    return { weather: inst.weather, time: inst.time };
  }

  window.EcoGrowWeatherSky = {
    WEATHER_META,
    TIME_LABELS,
    wmoToWeather,
    resolveTimePeriod,
    mount,
    update,
  };
})();
