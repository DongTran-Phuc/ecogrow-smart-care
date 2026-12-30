/* =========================================================
 * MODULE 08: THỜI TIẾT OPEN-METEO, HỆ SỐ TƯỚI & RENDER THỜI TIẾT
 * Nhiệm vụ: Gọi API Open-Meteo lấy thời tiết hiện tại/dự báo 7 ngày
 * và theo giờ, tạo dữ liệu dự phòng khi mất mạng, vẽ biểu tượng SVG
 * thời tiết, đổi nền bầu trời, tính hệ số điều chỉnh tưới theo thời
 * tiết và render đầy đủ trang Thời tiết (renderWeather).
 * ========================================================= */

// ---------------- Smart Weather Multiplier Logic ----------------
// Tính hệ số điều chỉnh lượng nước tưới thông minh dựa trên nhiệt độ, mưa và độ ẩm không khí.
function computeSmartAdjustment() {
  const w = state.weather;
  const r = state.rules;
  const hour = new Date().getHours();
  const isEn = getLang() === 'en';

  if (r.skipRain && w.rainProb >= r.rainThreshold) {
    const hasDryZone = state.zones.some((z) => typeof z.soilMoisture === 'number' && z.soilMoisture < z.minMoisture);
    const waitMin = state.v2Config?.waitRainMin || 60;
    if (hasDryZone) {
      return {
        multiplier: 0.33,
        skip: false,
        badge: isEn ? `33% — 1/3 Priming (Rain ${w.rainProb}%)` : `33% — Tưới mồi 1/3 (Mưa ${w.rainProb}%)`,
        reason: isEn
          ? `Rain chance is ${w.rainProb}% (≥ ${r.rainThreshold}%) while soil is dry: priming 1/3 first, then waiting up to ${waitMin}m for real rain (Rain Headroom).`
          : `Dự báo mưa ${w.rainProb}% (≥ ${r.rainThreshold}%) nhưng có vùng đất đang khô: kích hoạt tưới mồi 1/3, rồi chờ mưa tối đa ${waitMin} phút (chừa khoảng trống đón mưa).`,
      };
    }
    return {
      multiplier: 0,
      skip: true,
      badge: isEn ? `0% — Rain Hold (${w.rainProb}%)` : `0% — Hoãn do mưa (${w.rainProb}%)`,
      reason: isEn
        ? `Rain chance ${w.rainProb}% exceeds ${r.rainThreshold}% and all zones still have adequate moisture: skipping watering.`
        : `Xác suất mưa ${w.rainProb}% vượt ngưỡng ${r.rainThreshold}% và đất các vùng đều đủ ẩm: tạm hoãn tưới để tiết kiệm nước.`,
    };
  }

  if (r.middayGuard && hour >= 11 && hour <= 14 && w.temp > 33) {
    return {
      multiplier: 0,
      skip: true,
      badge: isEn ? 'Midday Pause' : 'Tạm hoãn buổi trưa',
      reason: isEn
        ? 'Peak midday heat (11:00–14:00, >33°C): watering paused to protect foliage from heat shock.'
        : 'Đang khung giờ nắng gắt 11h–14h (>33°C): tạm hoãn tưới để tránh sốc nhiệt cho lá.',
    };
  }

  if (r.hotBoost && w.temp > 34) {
    return {
      multiplier: 1.25,
      skip: false,
      badge: isEn ? '125% — Hot Weather' : '125% — Trời nắng nóng',
      reason: isEn
        ? `High temperature (${w.temp}°C): automatically boosting watering duration by +25% to offset evaporation.`
        : `Nhiệt độ cao (${w.temp}°C): tự động tăng +25% thời lượng tưới để bù bay hơi.`,
    };
  }

  if (r.coolReduce && w.temp < 22 && state.sensors.airHum > 80) {
    return {
      multiplier: 0.7,
      skip: false,
      badge: isEn ? '70% — Cool & Humid' : '70% — Trời mát & ẩm',
      reason: isEn
        ? 'Low temperature and high air humidity: reducing watering volume by -30%.'
        : 'Nhiệt độ thấp và độ ẩm không khí cao: giảm -30% lượng nước tưới.',
    };
  }

  return {
    multiplier: 1,
    skip: false,
    badge: isEn ? '100% — Normal' : '100% — Bình thường',
    reason: isEn
      ? 'Favorable weather conditions: watering follows your configured schedules and soil thresholds.'
      : 'Điều kiện thời tiết thuận lợi: tưới đúng theo lịch và ngưỡng độ ẩm đất đã cài đặt.',
  };
}

// ---------------- Weather Fetch (Open-Meteo) ----------------
const WEATHER_SKY_CLASSES = ['sky-clear', 'sky-partly', 'sky-cloudy', 'sky-rain', 'sky-storm', 'sky-night'];

// Chuyển mã thời tiết WMO sang mô tả đầy đủ bằng tiếng Việt hoặc tiếng Anh.
function weatherCodeToVi(code) {
  if (code === 0) return { text: t('weather.clear'), icon: 'sun' };
  if (code <= 2) return { text: t('weather.partlyCloudy'), icon: 'cloud-sun' };
  if (code === 3) return { text: t('weather.overcast'), icon: 'cloud' };
  if (code <= 48) return { text: t('weather.fog'), icon: 'cloud' };
  if (code <= 57) return { text: t('weather.drizzle'), icon: 'cloud-drizzle' };
  if (code === 61 || code === 66) return { text: t('weather.lightRain'), icon: 'cloud-rain' };
  if (code === 63) return { text: t('weather.moderateRain'), icon: 'cloud-rain' };
  if (code === 65 || code === 67) return { text: t('weather.heavyRain'), icon: 'cloud-rain' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { text: t('weather.snow'), icon: 'cloud-snow' };
  if (code === 80) return { text: t('weather.showers'), icon: 'cloud-rain' };
  if (code === 81) return { text: t('weather.moderateShowers'), icon: 'cloud-rain' };
  if (code === 82) return { text: t('weather.violentShowers'), icon: 'cloud-rain' };
  return { text: t('weather.thunder'), icon: 'cloud-lightning' };
}

// Chuyển mã thời tiết WMO sang nhãn trạng thái ngắn gọn.
function weatherCodeShort(code) {
  if (code === 0) return t('weather.shortClear');
  if (code <= 2) return t('weather.shortCloudy');
  if (code === 3) return t('weather.shortOvercast');
  if (code <= 48) return t('weather.shortFog');
  if (code <= 57) return t('weather.shortDrizzle');
  if (code === 61 || code === 66) return t('weather.shortRain');
  if (code === 63) return t('weather.shortModerateRain');
  if (code === 65 || code === 67) return t('weather.shortHeavyRain');
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return t('weather.shortSnow');
  if (code === 80) return t('weather.shortShowerLight');
  if (code === 81) return t('weather.shortShowerMod');
  if (code === 82) return t('weather.shortShowerHeavy');
  return t('weather.shortStorm');
}

// Xác định lớp CSS hiệu ứng bầu trời động tương ứng với mã thời tiết và ngày/đêm.
function getWeatherSkyClass(code, isDay = true) {
  if (isDay === false) return 'sky-night';
  if (code === 0) return 'sky-clear';
  if (code <= 2) return 'sky-partly';
  if (code === 3 || code <= 48 || (code >= 71 && code <= 77) || code === 85 || code === 86) return 'sky-cloudy';
  if (code <= 82) return 'sky-rain';
  return 'sky-storm';
}

// Áp dụng lớp CSS hiệu ứng bầu trời thời tiết lên khung hiển thị hero thời tiết.
function applyWeatherSkyClass(el, skyClass) {
  if (!el) return;
  WEATHER_SKY_CLASSES.forEach((cls) => el.classList.remove(cls));
  el.classList.add(WEATHER_SKY_CLASSES.includes(skyClass) ? skyClass : 'sky-cloudy');
  if (window.EcoGrowWeatherSky && typeof window.EcoGrowWeatherSky.update === 'function') {
    window.EcoGrowWeatherSky.update(el, {
      code: state.weather.code,
      isDay: state.weather.isDay !== false,
      nowIso: state.weather.currentTime || null,
      sunriseIso: state.weather.sunrise || null,
      sunsetIso: state.weather.sunset || null,
    });
  }
}

// Sinh mã SVG biểu tượng thời tiết sắc nét tương ứng với mã WMO.
function renderWeatherGlyphSvg(code, isNight = false, size = 26) {
  const s = Number(size) || 26;
  const c = Number(code) || 0;
  const cloudPath = '<path d="M18.2 19.6H7.4c-2.6 0-4.7-1.95-4.7-4.4 0-2.18 1.66-4.02 3.84-4.34C7.35 7.9 10.02 5.9 13.15 5.9c3.72 0 6.77 2.86 6.98 6.46 1.8.42 3.17 1.98 3.17 3.84 0 1.9-1.66 3.4-5.1 3.4Z" fill="#f8fafc"/>';
  if (c === 0) {
    if (isNight) {
      return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><path d="M18.8 17.6A7.6 7.6 0 0 1 10.4 7.3a7.9 7.9 0 1 0 9.8 10.9c-.46-.2-.93-.4-1.4-.6Z" fill="#fde68a"/><circle cx="20.8" cy="8.2" r="1.2" fill="#fef3c7"/><circle cx="22.8" cy="12" r="0.9" fill="#fef3c7"/></svg>`;
    }
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="5.6" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="2" stroke-linecap="round"><path d="M14 3.4v2.4M14 22.2v2.4M3.4 14h2.4M22.2 14h2.4M6.5 6.5l1.7 1.7M19.8 19.8l1.7 1.7M6.5 21.5l1.7-1.7M19.8 8.2l1.7-1.7"/></g></svg>`;
  }
  if (c <= 2) {
    if (isNight) {
      return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><path d="M21 11.4a4.8 4.8 0 0 1-5-5.6 5.2 5.2 0 1 0 6.2 6.2c-.4-.2-.8-.4-1.2-.6Z" fill="#fde68a"/><g transform="translate(1.5,3)">${cloudPath}</g></svg>`;
    }
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><circle cx="18.6" cy="10.2" r="4.8" fill="#fbbf24"/><g stroke="#fbbf24" stroke-width="1.6" stroke-linecap="round"><path d="M18.6 3.1v1.7M24.2 10.2h1.6M22.8 6l1.1-1.1M22.8 14.4l1.1 1.1"/></g><g transform="translate(1,3)">${cloudPath}</g></svg>`;
  }
  if (c <= 48) {
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,2.2)">${cloudPath}</g></svg>`;
  }
  if (c <= 82) {
    const heavy = c >= 63;
    const drops = heavy
      ? '<path d="M9.6 21.8l-1.1 2.8M14 21.8l-1.1 2.8M18.4 21.8l-1.1 2.8" stroke="#60a5fa" stroke-width="2" stroke-linecap="round"/>'
      : '<path d="M11.2 21.8l-1 2.6M16.8 21.8l-1 2.6" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/>';
    return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,0.4)">${cloudPath}</g>${drops}</svg>`;
  }
  return `<svg class="weather-glyph" width="${s}" height="${s}" viewBox="0 0 28 28" aria-hidden="true"><g transform="translate(1,0.4)">${cloudPath}</g><path d="M15.2 18.6l-2.6 4.4h2.2l-1 3.4 3.8-4.8h-2.3l1.2-3z" fill="#fbbf24"/></svg>`;
}

// Tạo chuỗi đường dẫn SVG cong mượt (cubic Bézier) cho biểu đồ nhiệt độ theo giờ.
function buildSmoothCurvePath(pts) {
  if (!Array.isArray(pts) || pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

// Tạo dự báo thời tiết 7 ngày dự phòng khi không thể kết nối Open-Meteo.
function buildFallbackForecast() {
  const days = [];
  const now = new Date();
  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';
  const highs = [21, 19, 16, 17, 19, 22, 24];
  const lows = [16, 16, 13, 11, 13, 15, 17];
  const rains = [10, 25, 65, 30, 15, 10, 5];
  const codes = [3, 3, 2, 2, 1, 0, 0];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const isoDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({
      isoDate,
      date: d.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: highs[i],
      tMin: lows[i],
      rainProb: rains[i],
      code: codes[i],
    });
  }
  return days;
}

// Tạo dự báo nhiệt độ/mưa 24 giờ dự phòng khi mất kết nối API thời tiết.
function buildFallbackHourly() {
  const list = [];
  const now = new Date();
  const baseTemp = Math.round(Number(state.weather?.temp) || 19);
  const deltas = [0, 0, 2, 2, 3, 2, 1, 0, -1, -2, -2, -3];
  const codes = [3, 3, 2, 2, 0, 0, 1, 2, 3, 3, 2, 1];
  const rains = [10, 10, 15, 10, 5, 5, 15, 25, 35, 20, 10, 5];
  for (let i = 0; i < 12; i++) {
    const dt = new Date(now.getTime() + i * 3600000);
    const hh = dt.getHours();
    const isDay = hh >= 6 && hh < 18;
    const isoTime = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}T${String(hh).padStart(2, '0')}:00`;
    list.push({
      isoTime,
      hourLabel: `${String(hh).padStart(2, '0')}:00`,
      temp: baseTemp + deltas[i],
      rainProb: rains[i],
      code: i === 0 && typeof state.weather?.code === 'number' ? state.weather.code : codes[i],
      isDay,
    });
  }
  return list;
}

// Lấy dữ liệu dự báo ngày đang có, tự dùng bản dự phòng nếu mảng rỗng.
function getEffectiveDailyForecast() {
  if (Array.isArray(state.weather.forecast) && state.weather.forecast.length >= 5) {
    return state.weather.forecast;
  }
  return buildFallbackForecast();
}

// Lấy dữ liệu thời tiết theo giờ đang có, tự dùng bản dự phòng nếu mảng rỗng.
function getEffectiveHourlyWeather() {
  if (Array.isArray(state.weather.hourly) && state.weather.hourly.length >= 6) {
    return state.weather.hourly;
  }
  return buildFallbackHourly();
}

// Định dạng thông tin hiển thị ngắn gọn (thứ, ngày, nhãn hôm nay) cho dòng dự báo 7 ngày.
function formatOppoDayMeta(d, idx) {
  const isEn = getLang() === 'en';
  if (idx === 0) {
    const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date();
    const shortDate = isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`;
    return { title: t('weather.today'), shortDate };
  }
  if (idx === 1) {
    const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date(Date.now() + 86400000);
    const shortDate = isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`;
    return { title: t('weather.tomorrow'), shortDate };
  }
  const dt = d.isoDate ? new Date(`${d.isoDate}T00:00:00`) : new Date(Date.now() + idx * 86400000);
  const viDays = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const enDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    title: isEn ? enDays[dt.getDay()] : viDays[dt.getDay()],
    shortDate: isEn
      ? dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      : `${dt.getDate()} thg ${dt.getMonth() + 1}`,
  };
}

let weatherFetchSeq = 0;
const WEATHER_AUTO_REFRESH_MS = 15 * 60 * 1000;
let lastWeatherFetchAt = 0;

// Làm mới dữ liệu thời tiết nếu đã quá chu kỳ cache hoặc khi được yêu cầu bắt buộc.
function maybeRefreshWeather(force = false) {
  if (force || state.weather.isOffline || !lastWeatherFetchAt || Date.now() - lastWeatherFetchAt >= WEATHER_AUTO_REFRESH_MS) {
    fetchWeather();
  }
}

// Gọi API Open-Meteo cập nhật thời tiết hiện tại, dự báo theo giờ/ngày và tính lại hệ số tưới.
async function fetchWeather() {
  const cityKey = resolveCityKey(state.city);
  const city = CITIES[cityKey];
  const reqSeq = ++weatherFetchSeq;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,precipitation_probability,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Asia%2FBangkok&forecast_days=7`;
  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (reqSeq !== weatherFetchSeq) return;
    const cur = data.current;
    const daily = data.daily;
    const hourly = data.hourly;
    const info = weatherCodeToVi(cur.weather_code);

    state.weather.temp = Math.round(cur.temperature_2m * 10) / 10;
    state.weather.windSpeed = Math.round(cur.wind_speed_10m);
    state.weather.code = cur.weather_code;
    state.weather.isDay = cur.is_day !== 0;
    state.weather.currentTime = cur.time || null;
    state.weather.sunrise = daily.sunrise?.[0] || null;
    state.weather.sunset = daily.sunset?.[0] || null;
    state.weather.summary = info.text;
    state.weather.rainProb = daily.precipitation_probability_max?.[0] ?? 15;
    state.weather.isOffline = false;
    lastWeatherFetchAt = Date.now();
    state.weather.forecast = (daily.time || []).map((iso, idx) => ({
      isoDate: iso,
      date: new Date(iso).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: Math.round(daily.temperature_2m_max[idx]),
      tMin: Math.round(daily.temperature_2m_min[idx]),
      rainProb: daily.precipitation_probability_max[idx] ?? 0,
      code: daily.weather_code[idx],
    }));

    if (hourly && Array.isArray(hourly.time) && hourly.time.length > 0) {
      const vnNow = new Date(Date.now() + 7 * 3600000);
      const fallbackKey = `${vnNow.getUTCFullYear()}-${String(vnNow.getUTCMonth() + 1).padStart(2, '0')}-${String(vnNow.getUTCDate()).padStart(2, '0')}T${String(vnNow.getUTCHours()).padStart(2, '0')}:00`;
      const targetKey = typeof cur.time === 'string' && cur.time.length >= 13 ? `${cur.time.slice(0, 13)}:00` : fallbackKey;
      let startIdx = hourly.time.findIndex((tStr) => tStr >= targetKey);
      if (startIdx < 0) startIdx = 0;
      state.weather.hourly = hourly.time.slice(startIdx, startIdx + 12).map((iso, off) => {
        const idx = startIdx + off;
        return {
          isoTime: iso,
          hourLabel: iso.slice(11, 16),
          temp: off === 0 ? Math.round(cur.temperature_2m) : Math.round(hourly.temperature_2m?.[idx] ?? cur.temperature_2m),
          rainProb: Math.round(hourly.precipitation_probability?.[idx] ?? 0),
          code: off === 0 ? cur.weather_code : (hourly.weather_code?.[idx] ?? cur.weather_code),
          isDay: (off === 0 ? cur.is_day : (hourly.is_day?.[idx] ?? cur.is_day)) !== 0,
        };
      });
    } else {
      state.weather.hourly = buildFallbackHourly();
    }

    state.sensors.airTemp = state.weather.temp;
    state.sensors.airHum = cur.relative_humidity_2m ?? state.sensors.airHum;

    saveState();
    renderWeather();
    renderOverview();
  } catch {
    if (reqSeq !== weatherFetchSeq) return;
    if (!state.weather.forecast || state.weather.forecast.length < 5) {
      state.weather.forecast = buildFallbackForecast();
    }
    if (!state.weather.hourly || state.weather.hourly.length < 6) {
      state.weather.hourly = buildFallbackHourly();
    }
    state.weather.isOffline = true;
    renderWeather();
    renderOverview();
  }
}

// ---------------- Rendering Thời tiết ----------------
// Render đầy đủ trang Thời tiết (nhiệt độ hiện tại, biểu đồ cong 24h, dự báo 7 ngày và hệ số tưới).
function renderWeather() {
  const citySel = document.getElementById('citySelect');
  if (citySel) {
    if (citySel.options.length < Object.keys(CITIES).length) {
      renderCitySelectOptions();
    }
    citySel.value = resolveCityKey(state.city);
    const cityLbl = document.getElementById('citySelectLabel');
    if (cityLbl) cityLbl.textContent = getCityName(state.city);
  }
  const isNightNow = state.weather.isDay === false;
  const info = weatherCodeToVi(state.weather.code);
  const skyClass = getWeatherSkyClass(state.weather.code, !isNightNow);
  applyWeatherSkyClass(document.getElementById('weatherStage'), skyClass);

  const forecast = getEffectiveDailyForecast();
  const today = forecast[0];
  const heroTemp = Math.round(Number(state.weather.temp) || 0);
  const heroRange = today ? `${today.tMin}° / ${today.tMax}°` : '';

  const heroBox = document.getElementById('weatherHeroBox');
  if (heroBox) {
    heroBox.innerHTML = `
      <div class="oppo-hero-temp">${heroTemp}°</div>
      <div class="oppo-hero-sub">
        <span>${escapeHtml(info.text)}</span>
        ${heroRange ? `<span class="oppo-hero-range">${heroRange}</span>` : ''}
      </div>
    `;
  }

  const hourly = getEffectiveHourlyWeather();
  const hourlyEl = document.getElementById('weatherHourlyStrip');
  if (hourlyEl) {
    hourlyEl.innerHTML = hourly
      .map(
        (h, idx) => `
      <div class="oppo-hour-item${idx === 0 ? ' is-now' : ''}">
        <span class="oppo-hour-time">${idx === 0 ? t('weather.now') : escapeHtml(h.hourLabel)}</span>
        <span class="oppo-hour-glyph">${renderWeatherGlyphSvg(h.code, h.isDay === false, 26)}</span>
        <strong class="oppo-hour-temp">${h.temp}°</strong>
        ${(Number(h.rainProb) || 0) >= 20 ? `<span class="oppo-hour-rain">${Math.round(h.rainProb)}%</span>` : ''}
      </div>`
      )
      .join('');
  }

  const forecastGrid = document.getElementById('forecastGrid');
  if (forecastGrid) {
    const n = forecast.length;
    const allMax = Math.max(...forecast.map((d) => d.tMax));
    const allMin = Math.min(...forecast.map((d) => d.tMin));
    const span = Math.max(4, allMax - allMin);

    const svgW = n * 100;
      const svgH = 84;
      const padTop = 14;
      const padBot = 14;
      const usableH = svgH - padTop - padBot;
      const yFor = (val) => padTop + ((allMax - val) / span) * usableH;

      const highPts = forecast.map((d, i) => ({ x: (i + 0.5) * 100, y: yFor(d.tMax) }));
      const lowPts = forecast.map((d, i) => ({ x: (i + 0.5) * 100, y: yFor(d.tMin) }));
      const highPath = buildSmoothCurvePath(highPts);
      const lowPath = buildSmoothCurvePath(lowPts);
      const lowRevPath = buildSmoothCurvePath([...lowPts].reverse());
      const areaPath =
        highPath && lowRevPath
          ? `${highPath} L ${lowPts[lowPts.length - 1].x.toFixed(1)} ${lowPts[lowPts.length - 1].y.toFixed(1)} ${lowRevPath.replace(/^M\s+[^\s]+\s+[^\s]+/, '')} Z`
          : '';

      const dotsHtml = [
        ...highPts.map(
          (p) => `<span class="oppo-curve-dot is-high" style="left:${((p.x / svgW) * 100).toFixed(2)}%;top:${((p.y / svgH) * 100).toFixed(2)}%"></span>`
        ),
        ...lowPts.map(
          (p) => `<span class="oppo-curve-dot is-low" style="left:${((p.x / svgW) * 100).toFixed(2)}%;top:${((p.y / svgH) * 100).toFixed(2)}%"></span>`
        ),
      ].join('');

      forecastGrid.innerHTML = `
        <div class="oppo-daily-scroll">
          <div class="oppo-daily-inner" style="--day-count:${n}">
            <div class="oppo-daily-top">
              ${forecast
                .map((d, idx) => {
                  const meta = formatOppoDayMeta(d, idx);
                  return `
                  <div class="oppo-day-col${idx === 0 ? ' is-today' : ''}">
                    <strong class="oppo-day-name">${escapeHtml(meta.title)}</strong>
                    <span class="oppo-day-date">${escapeHtml(meta.shortDate)}</span>
                    <span class="oppo-day-cond">${escapeHtml(weatherCodeShort(d.code))}</span>
                    <span class="oppo-day-glyph">${renderWeatherGlyphSvg(d.code, false, 26)}</span>
                    <strong class="oppo-day-high">${d.tMax}°</strong>
                  </div>`;
                })
                .join('')}
            </div>
            <div class="oppo-curve-wrap">
              <svg class="oppo-curve-svg" viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" aria-hidden="true">
                ${areaPath ? `<path class="oppo-curve-area" d="${areaPath}" />` : ''}
                ${highPath ? `<path class="oppo-curve-line is-high" d="${highPath}" />` : ''}
                ${lowPath ? `<path class="oppo-curve-line is-low" d="${lowPath}" />` : ''}
              </svg>
              ${dotsHtml}
            </div>
            <div class="oppo-daily-bottom">
              ${forecast
                .map(
                  (d) => `
                <div class="oppo-day-col-bot">
                  <strong class="oppo-day-low">${d.tMin}°</strong>
                  <span class="oppo-day-rain"><i data-lucide="droplet"></i>${d.rainProb}%</span>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      `;
  }

  const rainLbl = t('weather.rainShort');
  const windLbl = t('weather.wind');
  const humLbl = t('weather.airHum');
  const nowBox = document.getElementById('weatherNowBox');
  if (nowBox) {
    nowBox.innerHTML = `
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="cloud-rain"></i><span>${escapeHtml(rainLbl)}</span></span>
        <strong>${state.weather.rainProb}%</strong>
      </div>
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="wind"></i><span>${escapeHtml(windLbl)}</span></span>
        <strong>${state.weather.windSpeed} km/h</strong>
      </div>
      <div class="oppo-metric-pill">
        <span class="oppo-metric-label"><i data-lucide="droplets"></i><span>${escapeHtml(humLbl)}</span></span>
        <strong>${Math.round(state.sensors.airHum)}%</strong>
      </div>
    `;
  }

  const adj = computeSmartAdjustment();
  const weatherDecision = document.getElementById('weatherDecisionBox');
  if (weatherDecision) {
    weatherDecision.innerHTML = `
      <strong>${t('weather.impactTitle')} ${adj.badge}</strong>
      <p style="margin:0.25rem 0 0;color:var(--text-secondary);font-size:0.86rem">${adj.reason}</p>
    `;
  }

  lucide.createIcons();
}
