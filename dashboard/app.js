/* =========================================================
   EcoGrow ESP32 — Smart Irrigation Controller App
   ========================================================= */

const STORAGE_KEY = 'ecogrow_esp32_state_v1';

const CITIES = {
  hanoi: { name: 'Hà Nội', lat: 21.0285, lon: 105.8542 },
  hcm: { name: 'TP. Hồ Chí Minh', lat: 10.8231, lon: 106.6297 },
  danang: { name: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
  dalat: { name: 'Đà Lạt', lat: 11.9404, lon: 108.4583 },
  cantho: { name: 'Cần Thơ', lat: 10.0452, lon: 105.7469 },
  haiphong: { name: 'Hải Phòng', lat: 20.8449, lon: 106.6881 },
};

const VIEW_TITLES = {
  overview: 'Tổng quan hệ thống',
  valves: 'Điều khiển van nước & Ngưỡng ẩm',
  schedules: 'Lịch tưới tự động',
  weather: 'Thời tiết & Tự chỉnh thông minh',
  analytics: 'Biểu đồ & Nhật ký hoạt động',
  mqtt: 'Kết nối ESP32 & MQTT',
};

const DEFAULT_STATE = {
  theme: 'light',
  mode: 'auto', // 'auto' | 'schedule' | 'manual'
  simMode: true,
  city: 'hanoi',
  esp: {
    online: true,
    rssi: -58,
    uptimeSec: 18420,
  },
  sensors: {
    airTemp: 28.4,
    airHum: 68,
    lightLux: 14200,
    isRaining: false,
    tankLevel: 84,
    flowRate: 0,
    dailyLiters: 42.5,
  },
  zones: [
    {
      id: 1,
      name: 'Bãi cỏ sân trước',
      plantType: 'Cỏ nhung Nhật',
      gpioPin: 'GPIO 26 (Relay 1)',
      soilMoisture: 48,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      selectedDuration: 10,
      remainingSec: 0,
      flowLpm: 6.5,
    },
    {
      id: 2,
      name: 'Vườn rau sạch',
      plantType: 'Rau ăn lá & Cà chua',
      gpioPin: 'GPIO 27 (Relay 2)',
      soilMoisture: 55,
      minMoisture: 50,
      maxMoisture: 78,
      isOpen: false,
      selectedDuration: 15,
      remainingSec: 0,
      flowLpm: 5.2,
    },
    {
      id: 3,
      name: 'Cây cảnh & Giàn hoa',
      plantType: 'Hoa giấy, Lan & Bonsai',
      gpioPin: 'GPIO 14 (Relay 3)',
      soilMoisture: 60,
      minMoisture: 42,
      maxMoisture: 70,
      isOpen: false,
      selectedDuration: 5,
      remainingSec: 0,
      flowLpm: 3.8,
    },
  ],
  schedules: [
    {
      id: 's1',
      zoneId: 1,
      time: '06:00',
      duration: 12,
      days: ['T2', 'T4', 'T6', 'CN'],
      smartSkip: true,
      enabled: true,
    },
    {
      id: 's2',
      zoneId: 2,
      time: '17:30',
      duration: 15,
      days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
      smartSkip: true,
      enabled: true,
    },
  ],
  rules: {
    skipRain: true,
    rainThreshold: 60,
    hotBoost: true,
    coolReduce: true,
    middayGuard: true,
  },
  weather: {
    temp: 29,
    rainProb: 20,
    code: 1,
    windSpeed: 11,
    summary: 'Trời nắng nhẹ, ít mây',
    lastSync: null,
    forecast: [],
  },
  mqttConfig: {
    brokerUrl: 'wss://broker.hivemq.com:8884/mqtt',
    topicPrefix: 'ecogrow/esp32',
    clientId: 'ecogrow_web_' + Math.random().toString(16).slice(2, 8),
    username: '',
    password: '',
  },
  logs: [
    { time: '06:00:02', type: 'auto', text: 'Chạy lịch sáng: Mở Van 1 (Bãi cỏ sân trước) 12 phút.' },
    { time: '06:12:00', type: 'valve', text: 'Tự động đóng Van 1 khi hoàn tất chu kỳ.' },
    { time: '14:20:15', type: 'mqtt', text: 'Đồng bộ cảm biến ESP32 thành công (RSSI -58 dBm).' },
  ],
};

let state = loadState();
let mqttClient = null;
let mqttConnected = false;
let charts = {};
let lastScheduleTriggerKey = '';

// ---------------- Persistence ----------------
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      esp: { ...DEFAULT_STATE.esp, ...(parsed.esp || {}) },
      sensors: { ...DEFAULT_STATE.sensors, ...(parsed.sensors || {}) },
      rules: { ...DEFAULT_STATE.rules, ...(parsed.rules || {}) },
      weather: { ...DEFAULT_STATE.weather, ...(parsed.weather || {}) },
      mqttConfig: { ...DEFAULT_STATE.mqttConfig, ...(parsed.mqttConfig || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

// ---------------- Helpers ----------------
function nowTimeStr() {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

function formatUptime(sec) {
  const h = String(Math.floor(sec / 3600)).padStart(2, '0');
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatCountdown(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function addLog(type, text) {
  state.logs.unshift({ time: nowTimeStr(), type, text });
  if (state.logs.length > 80) state.logs.pop();
  saveState();
  renderLogs();
}

function showToast(msg) {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 3400);
}

function logMqttConsole(dir, topic, payload) {
  const box = document.getElementById('mqttConsole');
  if (!box) return;
  const line = document.createElement('div');
  line.textContent = `[${nowTimeStr()}] ${dir} ${topic} → ${payload}`;
  box.prepend(line);
  while (box.children.length > 40) {
    box.lastChild.remove();
  }
}

// ---------------- Theme ----------------
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const icon = document.getElementById('themeIcon');
  const label = document.getElementById('themeLabel');
  if (theme === 'dark') {
    icon.setAttribute('data-lucide', 'sun');
    label.textContent = 'Chế độ sáng';
  } else {
    icon.setAttribute('data-lucide', 'moon');
    label.textContent = 'Chế độ tối';
  }
  lucide.createIcons();
  saveState();
  rebuildCharts();
}

// ---------------- Navigation ----------------
function switchView(viewId) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewId);
  });

  document.getElementById('pageTitle').textContent = VIEW_TITLES[viewId] || 'EcoGrow';
  document.getElementById('sidebar').classList.remove('open');

  if (viewId === 'analytics' || viewId === 'overview') {
    setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 60);
  }
}

// ---------------- Smart Weather Multiplier Logic ----------------
function computeSmartAdjustment() {
  const w = state.weather;
  const r = state.rules;
  const hour = new Date().getHours();

  if (state.sensors.isRaining && r.skipRain) {
    return {
      multiplier: 0,
      skip: true,
      badge: '0% — Đang mưa',
      reason: 'Cảm biến mưa đang kích hoạt: hệ thống tạm hoãn toàn bộ lịch tưới để tránh ngập úng.',
    };
  }

  if (r.skipRain && w.rainProb >= r.rainThreshold) {
    return {
      multiplier: 0,
      skip: true,
      badge: `0% — Dự báo mưa (${w.rainProb}%)`,
      reason: `Xác suất mưa ${w.rainProb}% vượt ngưỡng ${r.rainThreshold}%: tự động bỏ qua tưới để tiết kiệm nước.`,
    };
  }

  if (r.middayGuard && hour >= 11 && hour <= 14 && w.temp > 33) {
    return {
      multiplier: 0,
      skip: true,
      badge: 'Tạm hoãn buổi trưa',
      reason: 'Đang khung giờ nắng gắt 11h–14h (>33°C): tạm hoãn tưới để tránh sốc nhiệt cho lá.',
    };
  }

  if (r.hotBoost && w.temp > 34) {
    return {
      multiplier: 1.25,
      skip: false,
      badge: '125% — Trời nắng nóng',
      reason: `Nhiệt độ cao (${w.temp}°C): tự động tăng +25% thời lượng tưới để bù bay hơi.`,
    };
  }

  if (r.coolReduce && w.temp < 22 && state.sensors.airHum > 80) {
    return {
      multiplier: 0.7,
      skip: false,
      badge: '70% — Trời mát & ẩm',
      reason: 'Nhiệt độ thấp và độ ẩm không khí cao: giảm -30% lượng nước tưới.',
    };
  }

  return {
    multiplier: 1,
    skip: false,
    badge: '100% — Bình thường',
    reason: 'Điều kiện thời tiết thuận lợi: tưới đúng theo lịch và ngưỡng độ ẩm đất đã cài đặt.',
  };
}

// ---------------- Weather Fetch (Open-Meteo) ----------------
function weatherCodeToVi(code) {
  if (code === 0) return { text: 'Trời quang đãng', icon: 'sun' };
  if (code <= 3) return { text: 'Có mây rải rác', icon: 'cloud-sun' };
  if (code <= 48) return { text: 'Có sương mù nhẹ', icon: 'cloud' };
  if (code <= 67) return { text: 'Có mưa rào', icon: 'cloud-rain' };
  if (code <= 82) return { text: 'Mưa lớn / Mưa rào', icon: 'cloud-rain' };
  return { text: 'Mưa dông', icon: 'cloud-lightning' };
}

function buildFallbackForecast() {
  const days = [];
  const now = new Date();
  for (let i = 0; i < 5; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    days.push({
      date: d.toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: 29 + (i % 3),
      tMin: 22 + (i % 2),
      rainProb: [15, 25, 65, 30, 10][i],
      code: [1, 2, 61, 2, 0][i],
    });
  }
  return days;
}

async function fetchWeather() {
  const city = CITIES[state.city] || CITIES.hanoi;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FBangkok&forecast_days=5`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const cur = data.current;
    const daily = data.daily;
    const info = weatherCodeToVi(cur.weather_code);

    state.weather.temp = Math.round(cur.temperature_2m * 10) / 10;
    state.weather.windSpeed = Math.round(cur.wind_speed_10m);
    state.weather.code = cur.weather_code;
    state.weather.summary = info.text;
    state.weather.rainProb = daily.precipitation_probability_max?.[0] ?? 15;
    state.weather.lastSync = nowTimeStr();
    state.weather.forecast = (daily.time || []).map((t, idx) => ({
      date: new Date(t).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' }),
      tMax: Math.round(daily.temperature_2m_max[idx]),
      tMin: Math.round(daily.temperature_2m_min[idx]),
      rainProb: daily.precipitation_probability_max[idx] ?? 0,
      code: daily.weather_code[idx],
    }));

    if (state.simMode) {
      state.sensors.airTemp = state.weather.temp;
      state.sensors.airHum = cur.relative_humidity_2m ?? state.sensors.airHum;
    }

    saveState();
    renderWeather();
    renderOverview();
  } catch {
    if (!state.weather.forecast || state.weather.forecast.length === 0) {
      state.weather.forecast = buildFallbackForecast();
    }
    state.weather.lastSync = nowTimeStr() + ' (ngoại tuyến)';
    renderWeather();
    renderOverview();
  }
}

// ---------------- Valve Control ----------------
function toggleValve(zoneId, forceOpen = null, customDuration = null, source = 'Thủ công') {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone) return;

  const targetOpen = forceOpen !== null ? forceOpen : !zone.isOpen;
  if (targetOpen && state.sensors.tankLevel < 8) {
    showToast('Cảnh báo: Mực nước bồn quá thấp (<8%), không thể mở van!');
    addLog('valve', `Từ chối mở ${zone.name} do bồn nước sắp cạn.`);
    return;
  }

  zone.isOpen = targetOpen;
  if (targetOpen) {
    const baseMin = customDuration ?? zone.selectedDuration;
    const adj = computeSmartAdjustment();
    const mult = source === 'Thủ công' ? 1 : adj.multiplier || 1;
    zone.remainingSec = Math.max(60, Math.round(baseMin * 60 * mult));
    addLog('valve', `Mở Van ${zone.id} (${zone.name}) — ${Math.round(zone.remainingSec / 60)} phút [${source}].`);
    showToast(`Đã mở ${zone.name}`);
  } else {
    zone.remainingSec = 0;
    addLog('valve', `Đóng Van ${zone.id} (${zone.name}) [${source}].`);
  }

  publishValveCommand(zone.id, zone.isOpen, Math.ceil(zone.remainingSec / 60));
  recalcFlow();
  saveState();
  renderAll();
}

function emergencyStopAll() {
  let stopped = 0;
  state.zones.forEach((z) => {
    if (z.isOpen) {
      z.isOpen = false;
      z.remainingSec = 0;
      stopped++;
      publishValveCommand(z.id, false, 0);
    }
  });
  recalcFlow();
  saveState();
  renderAll();
  addLog('valve', `DỪNG KHẨN CẤP toàn bộ van (${stopped} van đã đóng).`);
  showToast(stopped > 0 ? `Đã đóng khẩn cấp ${stopped} van!` : 'Tất cả van hiện đang đóng.');
}

function recalcFlow() {
  const totalFlow = state.zones.reduce((sum, z) => sum + (z.isOpen ? z.flowLpm : 0), 0);
  state.sensors.flowRate = Math.round(totalFlow * 10) / 10;
}

// ---------------- MQTT Integration ----------------
function publishMqtt(subtopic, payloadObj) {
  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topic = `${prefix}/${subtopic}`;
  const payload = JSON.stringify(payloadObj);

  if (mqttClient && mqttConnected) {
    mqttClient.publish(topic, payload, { qos: 0 });
    logMqttConsole('PUB', topic, payload);
  } else if (!state.simMode) {
    logMqttConsole('QUEUE', topic, payload);
  } else {
    logMqttConsole('SIM-PUB', topic, payload);
  }
}

function publishValveCommand(zoneId, open, durationMin) {
  publishMqtt(`valve/${zoneId}/set`, { state: open ? 'ON' : 'OFF', durationMin });
}

function connectMqtt() {
  if (typeof mqtt === 'undefined') {
    showToast('Không tải được thư viện MQTT.js');
    return;
  }

  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }

  const cfg = state.mqttConfig;
  const statusEl = document.getElementById('mqttConnState');
  statusEl.textContent = 'Đang kết nối...';

  const opts = {
    clientId: cfg.clientId || 'ecogrow_web_' + Math.random().toString(16).slice(2, 8),
    clean: true,
    reconnectPeriod: 4000,
    connectTimeout: 8000,
  };
  if (cfg.username) opts.username = cfg.username;
  if (cfg.password) opts.password = cfg.password;

  try {
    mqttClient = mqtt.connect(cfg.brokerUrl, opts);
  } catch (err) {
    statusEl.textContent = 'Lỗi URL Broker: ' + err.message;
    return;
  }

  const prefix = cfg.topicPrefix.replace(/\/+$/, '');

  mqttClient.on('connect', () => {
    mqttConnected = true;
    state.simMode = false;
    document.getElementById('simModeToggle').checked = false;
    document.getElementById('mqttDisconnectBtn').disabled = false;
    statusEl.textContent = 'Đã kết nối Broker (' + cfg.brokerUrl + ')';
    mqttClient.subscribe(`${prefix}/sensors`);
    mqttClient.subscribe(`${prefix}/status`);
    addLog('mqtt', `Kết nối MQTT thành công tới ${cfg.brokerUrl}`);
    showToast('Đã kết nối MQTT Broker!');
    renderSidebarStatus();
  });

  mqttClient.on('message', (topic, message) => {
    const text = message.toString();
    logMqttConsole('SUB', topic, text);
    try {
      const data = JSON.parse(text);
      if (topic.endsWith('/sensors')) {
        if (typeof data.airTemp === 'number') state.sensors.airTemp = data.airTemp;
        if (typeof data.airHum === 'number') state.sensors.airHum = data.airHum;
        if (typeof data.lightLux === 'number') state.sensors.lightLux = data.lightLux;
        if (typeof data.isRaining === 'boolean') state.sensors.isRaining = data.isRaining;
        if (typeof data.tankLevel === 'number') state.sensors.tankLevel = data.tankLevel;
        if (typeof data.flowRate === 'number') state.sensors.flowRate = data.flowRate;
        if (Array.isArray(data.soil)) {
          data.soil.forEach((val, idx) => {
            if (state.zones[idx] && typeof val === 'number') {
              state.zones[idx].soilMoisture = val;
            }
          });
        }
        renderAll();
      } else if (topic.endsWith('/status')) {
        state.esp.online = data.online !== false;
        if (typeof data.rssi === 'number') state.esp.rssi = data.rssi;
        if (typeof data.uptime === 'number') state.esp.uptimeSec = data.uptime;
        renderSidebarStatus();
      }
    } catch {
      // ignore non-JSON payloads
    }
  });

  mqttClient.on('error', (err) => {
    statusEl.textContent = 'Lỗi kết nối: ' + err.message;
  });

  mqttClient.on('close', () => {
    mqttConnected = false;
    document.getElementById('mqttDisconnectBtn').disabled = true;
    if (!state.simMode) {
      statusEl.textContent = 'Đã ngắt kết nối';
    }
    renderSidebarStatus();
  });
}

function disconnectMqtt() {
  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }
  mqttConnected = false;
  document.getElementById('mqttDisconnectBtn').disabled = true;
  document.getElementById('mqttConnState').textContent = state.simMode
    ? 'Đang chạy chế độ Mô phỏng'
    : 'Đã ngắt kết nối';
  renderSidebarStatus();
}

// ---------------- Simulation & Auto Tick ----------------
function runTick() {
  state.esp.uptimeSec += 1;

  // Valve countdown & soil absorption
  state.zones.forEach((z) => {
    if (z.isOpen) {
      if (z.remainingSec > 0) z.remainingSec -= 1;

      if (state.simMode) {
        z.soilMoisture = Math.min(95, Math.round((z.soilMoisture + 0.18) * 10) / 10);
        const literTick = z.flowLpm / 60;
        state.sensors.dailyLiters = Math.round((state.sensors.dailyLiters + literTick) * 100) / 100;
        state.sensors.tankLevel = Math.max(0, Math.round((state.sensors.tankLevel - literTick / 5) * 10) / 10);
      }

      if (z.remainingSec <= 0) {
        toggleValve(z.id, false, null, 'Hết giờ');
      } else if (state.mode === 'auto' && z.soilMoisture >= z.maxMoisture) {
        toggleValve(z.id, false, null, 'Đạt độ ẩm tối đa');
      }
    } else if (state.simMode) {
      // Natural slow evaporation
      if (Math.random() < 0.08) {
        z.soilMoisture = Math.max(15, Math.round((z.soilMoisture - 0.1) * 10) / 10);
      }
    }
  });

  // Auto mode soil threshold trigger
  if (state.mode === 'auto') {
    const adj = computeSmartAdjustment();
    if (adj.skip) {
      state.zones.forEach((z) => {
        if (z.isOpen) toggleValve(z.id, false, null, 'Tạm hoãn do thời tiết');
      });
    } else {
      state.zones.forEach((z) => {
        if (!z.isOpen && z.soilMoisture < z.minMoisture && state.sensors.tankLevel >= 12) {
          toggleValve(z.id, true, z.selectedDuration, 'Tự động bù ẩm');
        }
      });
    }
  }

  // Schedule trigger check (once per minute)
  if (state.mode === 'auto' || state.mode === 'schedule') {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const dayMap = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    const today = dayMap[now.getDay()];
    const key = `${today}_${hhmm}`;
    if (key !== lastScheduleTriggerKey) {
      lastScheduleTriggerKey = key;
      const adj = computeSmartAdjustment();
      state.schedules.forEach((s) => {
        if (s.enabled && s.time === hhmm && s.days.includes(today)) {
          if (s.smartSkip && adj.skip) {
            addLog('auto', `Bỏ qua lịch ${s.time} (Van ${s.zoneId}): ${adj.badge}`);
          } else {
            const z = state.zones.find((item) => item.id === s.zoneId);
            if (z && !z.isOpen) toggleValve(z.id, true, s.duration, 'Theo lịch');
          }
        }
      });
    }
  }

  recalcFlow();
  updateLiveTelemetryDom();
}

// ---------------- Rendering ----------------
function updateLiveTelemetryDom() {
  const avgSoil = Math.round(state.zones.reduce((s, z) => s + z.soilMoisture, 0) / state.zones.length);
  const openCount = state.zones.filter((z) => z.isOpen).length;

  document.getElementById('kpiSoilAvg').textContent = `${avgSoil}%`;
  const soilStatus = document.getElementById('kpiSoilStatus');
  if (avgSoil < 35) {
    soilStatus.textContent = 'Đất khô — Cần tưới';
    soilStatus.className = 'badge badge-amber';
  } else if (avgSoil > 75) {
    soilStatus.textContent = 'Độ ẩm cao';
    soilStatus.className = 'badge badge-cyan';
  } else {
    soilStatus.textContent = 'Lý tưởng';
    soilStatus.className = 'badge badge-green';
  }

  document.getElementById('kpiAirTemp').textContent = state.sensors.airTemp.toFixed(1);
  document.getElementById('kpiAirHum').textContent = `${Math.round(state.sensors.airHum)}%`;
  document.getElementById('kpiLight').textContent = `${(state.sensors.lightLux / 1000).toFixed(1)}k lux`;
  document.getElementById('kpiFlow').textContent = state.sensors.flowRate.toFixed(1);
  document.getElementById('kpiDailyWater').textContent = `${state.sensors.dailyLiters.toFixed(1)} L`;
  document.getElementById('kpiActiveValvesText').textContent = `${openCount} van đang mở`;
  document.getElementById('kpiTankLevel').textContent = Math.round(state.sensors.tankLevel);

  const rainBadge = document.getElementById('kpiRainBadge');
  if (state.sensors.isRaining) {
    rainBadge.textContent = 'Đang có mưa';
    rainBadge.className = 'badge badge-cyan';
  } else {
    rainBadge.textContent = 'Không mưa';
    rainBadge.className = 'badge badge-green';
  }

  const badge = document.getElementById('activeValvesBadge');
  badge.textContent = openCount;
  badge.classList.toggle('visible', openCount > 0);

  document.getElementById('sidebarUptime').textContent = formatUptime(state.esp.uptimeSec);
  document.getElementById('currentDateTime').textContent = new Date().toLocaleString('vi-VN', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Update countdowns on open valves without full DOM rebuild
  state.zones.forEach((z) => {
    const timerEl = document.getElementById(`valveTimer-${z.id}`);
    if (timerEl) {
      timerEl.textContent = z.isOpen ? `Còn ${formatCountdown(z.remainingSec)}` : 'Đang đóng';
    }
    const moistEl = document.getElementById(`valveMoist-${z.id}`);
    if (moistEl) moistEl.textContent = `${Math.round(z.soilMoisture)}%`;
    const barEl = document.getElementById(`valveBar-${z.id}`);
    if (barEl) barEl.style.width = `${Math.min(100, Math.round(z.soilMoisture))}%`;
  });
}

function renderSidebarStatus() {
  const dot = document.getElementById('sidebarStatusDot');
  const txt = document.getElementById('sidebarStatusText');
  const rssi = document.getElementById('sidebarRssi');

  if (state.simMode) {
    dot.className = 'status-dot online';
    txt.textContent = 'Mô phỏng ESP32';
  } else if (mqttConnected) {
    dot.className = 'status-dot online';
    txt.textContent = 'ESP32 MQTT Live';
  } else {
    dot.className = 'status-dot offline';
    txt.textContent = 'Chưa kết nối MQTT';
  }
  rssi.textContent = `${state.esp.rssi} dBm`;
}

function renderOverview() {
  const city = CITIES[state.city] || CITIES.hanoi;
  const adj = computeSmartAdjustment();
  const wIconInfo = weatherCodeToVi(state.weather.code);

  document.getElementById('bannerCityBadge').textContent = city.name;
  document.getElementById('bannerMultiplierBadge').textContent = `Hệ số tưới: ${adj.badge}`;
  document.getElementById('bannerWeatherSummary').textContent = `${state.weather.temp}°C — ${state.weather.summary} (Mưa ${state.weather.rainProb}%)`;
  document.getElementById('bannerDecisionText').textContent = adj.reason;

  const iconEl = document.getElementById('bannerWeatherIcon');
  iconEl.innerHTML = `<i data-lucide="${wIconInfo.icon}"></i>`;

  // Quick valves
  const qvContainer = document.getElementById('quickValvesList');
  qvContainer.innerHTML = state.zones
    .map(
      (z) => `
      <div class="quick-valve-row ${z.isOpen ? 'is-open' : ''}">
        <div class="qv-left">
          <span class="qv-dot"></span>
          <div>
            <div class="qv-name">${z.name}</div>
            <div class="qv-meta">Độ ẩm đất: <strong>${Math.round(z.soilMoisture)}%</strong> • Ngưỡng ${z.minMoisture}%–${z.maxMoisture}%</div>
          </div>
        </div>
        <div class="qv-right">
          <span class="badge ${z.isOpen ? 'badge-green' : 'badge-outline'}">${z.isOpen ? formatCountdown(z.remainingSec) : 'Đóng'}</span>
          <label class="switch">
            <input type="checkbox" ${z.isOpen ? 'checked' : ''} data-quick-valve="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>
      </div>`
    )
    .join('');

  qvContainer.querySelectorAll('[data-quick-valve]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.quickValve), e.target.checked, null, 'Thủ công');
    });
  });

  // Overview schedules
  const osList = document.getElementById('overviewSchedulesList');
  const activeScheds = state.schedules.filter((s) => s.enabled).slice(0, 4);
  osList.innerHTML =
    activeScheds.length === 0
      ? '<p class="muted">Chưa có lịch tưới nào được bật.</p>'
      : activeScheds
          .map((s) => {
            const z = state.zones.find((item) => item.id === s.zoneId);
            return `
            <div class="mini-item">
              <div>
                <strong>${s.time}</strong> — ${z ? z.name : 'Van ' + s.zoneId}
                <div class="muted">${s.days.join(', ')} • ${s.duration} phút</div>
              </div>
              <span class="badge badge-green">Đang bật</span>
            </div>`;
          })
          .join('');

  // Overview logs
  const olList = document.getElementById('overviewLogsList');
  olList.innerHTML = state.logs
    .slice(0, 4)
    .map(
      (l) => `
      <div class="mini-item">
        <span>${l.text}</span>
        <span class="muted">${l.time}</span>
      </div>`
    )
    .join('');

  lucide.createIcons();
}

function renderValves() {
  const modeMap = { auto: 'Tự động thông minh', schedule: 'Theo lịch hẹn', manual: 'Thủ công' };
  document.getElementById('globalModeLabel').textContent = modeMap[state.mode];

  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });

  const grid = document.getElementById('valvesGrid');
  grid.innerHTML = state.zones
    .map(
      (z) => `
      <div class="card green-frame valve-card ${z.isOpen ? 'is-open' : ''}">
        <div class="valve-top">
          <div>
            <h3 class="card-title">${z.name}</h3>
            <p class="card-sub">${z.plantType}</p>
            <span class="valve-pin">${z.gpioPin}</span>
          </div>
          <label class="switch">
            <input type="checkbox" ${z.isOpen ? 'checked' : ''} data-valve-toggle="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="moisture-meter">
          <div class="moisture-row">
            <span>Độ ẩm đất hiện tại</span>
            <span class="moisture-val" id="valveMoist-${z.id}">${Math.round(z.soilMoisture)}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" id="valveBar-${z.id}" style="width:${Math.round(z.soilMoisture)}%"></div>
          </div>
        </div>

        <div class="valve-timer-pill">
          <span>Trạng thái van (${z.flowLpm} L/phút)</span>
          <span id="valveTimer-${z.id}">${z.isOpen ? 'Còn ' + formatCountdown(z.remainingSec) : 'Đang đóng'}</span>
        </div>

        <div>
          <div class="muted" style="margin-bottom:0.4rem">Thời lượng mở nhanh:</div>
          <div class="duration-chips">
            ${[5, 10, 15, 30]
              .map(
                (min) =>
                  `<button class="chip-btn ${z.selectedDuration === min ? 'active' : ''}" data-dur-zone="${z.id}" data-dur-min="${min}">${min} phút</button>`
              )
              .join('')}
          </div>
        </div>

        <div class="threshold-box">
          <div class="threshold-row">
            <label><span>Tự tưới khi ẩm dưới:</span> <strong>${z.minMoisture}%</strong></label>
            <input type="range" min="15" max="65" value="${z.minMoisture}" data-min-zone="${z.id}" />
          </div>
          <div class="threshold-row">
            <label><span>Tự ngắt khi đạt ẩm:</span> <strong>${z.maxMoisture}%</strong></label>
            <input type="range" min="50" max="90" value="${z.maxMoisture}" data-max-zone="${z.id}" />
          </div>
        </div>
      </div>`
    )
    .join('');

  grid.querySelectorAll('[data-valve-toggle]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.valveToggle), e.target.checked, null, 'Thủ công');
    });
  });

  grid.querySelectorAll('[data-dur-zone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = state.zones.find((item) => item.id === Number(btn.dataset.durZone));
      if (!z) return;
      z.selectedDuration = Number(btn.dataset.durMin);
      saveState();
      renderValves();
    });
  });

  grid.querySelectorAll('[data-min-zone]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const z = state.zones.find((item) => item.id === Number(e.target.dataset.minZone));
      if (!z) return;
      z.minMoisture = Number(e.target.value);
      if (z.minMoisture >= z.maxMoisture) z.maxMoisture = Math.min(95, z.minMoisture + 10);
      saveState();
      renderValves();
    });
  });

  grid.querySelectorAll('[data-max-zone]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const z = state.zones.find((item) => item.id === Number(e.target.dataset.maxZone));
      if (!z) return;
      z.maxMoisture = Number(e.target.value);
      if (z.maxMoisture <= z.minMoisture) z.minMoisture = Math.max(15, z.maxMoisture - 10);
      saveState();
      renderValves();
    });
  });
}

function renderSchedules() {
  const select = document.getElementById('schedZone');
  if (select.options.length === 0) {
    select.innerHTML = state.zones.map((z) => `<option value="${z.id}">Van ${z.id}: ${z.name}</option>`).join('');
  }

  document.getElementById('scheduleCountBadge').textContent = `${state.schedules.length} lịch`;

  const list = document.getElementById('scheduleList');
  if (state.schedules.length === 0) {
    list.innerHTML = '<p class="muted">Chưa có lịch tưới nào. Hãy thêm lịch mới ở khung bên trái.</p>';
    return;
  }

  list.innerHTML = state.schedules
    .map((s) => {
      const z = state.zones.find((item) => item.id === s.zoneId);
      return `
      <div class="schedule-item">
        <div style="display:flex;align-items:center;gap:1rem">
          <div class="schedule-time">${s.time}</div>
          <div class="schedule-meta">
            <strong>${z ? z.name : 'Van ' + s.zoneId}</strong>
            <span class="muted">${s.days.join(', ')} • ${s.duration} phút ${s.smartSkip ? '• Tránh mưa' : ''}</span>
          </div>
        </div>
        <div class="schedule-actions">
          <label class="switch">
            <input type="checkbox" ${s.enabled ? 'checked' : ''} data-toggle-sched="${s.id}" />
            <span class="slider"></span>
          </label>
          <button class="icon-btn" data-del-sched="${s.id}" aria-label="Xóa lịch">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>`;
    })
    .join('');

  list.querySelectorAll('[data-toggle-sched]').forEach((el) => {
    el.addEventListener('change', (e) => {
      const item = state.schedules.find((s) => s.id === e.target.dataset.toggleSched);
      if (item) {
        item.enabled = e.target.checked;
        saveState();
        publishMqtt('schedule/set', state.schedules);
        renderOverview();
      }
    });
  });

  list.querySelectorAll('[data-del-sched]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.schedules = state.schedules.filter((s) => s.id !== btn.dataset.delSched);
      saveState();
      publishMqtt('schedule/set', state.schedules);
      renderSchedules();
      renderOverview();
      showToast('Đã xóa lịch tưới.');
    });
  });

  lucide.createIcons();
}

function renderWeather() {
  document.getElementById('citySelect').value = state.city;
  document.getElementById('weatherLastSync').textContent = state.weather.lastSync
    ? `Cập nhật lúc ${state.weather.lastSync}`
    : 'Đang dùng dữ liệu mặc định';

  const info = weatherCodeToVi(state.weather.code);
  document.getElementById('weatherNowBox').innerHTML = `
    <div style="display:flex;align-items:center;gap:1rem">
      <div class="smart-weather-icon"><i data-lucide="${info.icon}"></i></div>
      <div>
        <div class="weather-now-temp">${state.weather.temp}°C</div>
        <div>${state.weather.summary}</div>
      </div>
    </div>
    <div style="text-align:right;font-size:0.86rem">
      <div>Khả năng mưa: <strong>${state.weather.rainProb}%</strong></div>
      <div>Gió: <strong>${state.weather.windSpeed} km/h</strong></div>
    </div>
  `;

  const forecast = state.weather.forecast && state.weather.forecast.length ? state.weather.forecast : buildFallbackForecast();
  document.getElementById('forecastGrid').innerHTML = forecast
    .map((d) => {
      const fInfo = weatherCodeToVi(d.code);
      return `
      <div class="forecast-day">
        <strong>${d.date}</strong>
        <i data-lucide="${fInfo.icon}"></i>
        <span>${d.tMin}° / <strong>${d.tMax}°</strong></span>
        <span class="badge badge-cyan">${d.rainProb}% mưa</span>
      </div>`;
    })
    .join('');

  // Sync rule controls
  document.getElementById('ruleSkipRain').checked = state.rules.skipRain;
  document.getElementById('rainThreshSlider').value = state.rules.rainThreshold;
  document.getElementById('rainThreshVal').textContent = state.rules.rainThreshold;
  document.getElementById('ruleHotBoost').checked = state.rules.hotBoost;
  document.getElementById('ruleCoolReduce').checked = state.rules.coolReduce;
  document.getElementById('ruleMiddayGuard').checked = state.rules.middayGuard;

  const adj = computeSmartAdjustment();
  document.getElementById('computedDecisionBox').innerHTML = `
    <strong>Quyết định tự chỉnh hiện tại: ${adj.badge}</strong>
    <p style="margin:0.25rem 0 0">${adj.reason}</p>
  `;

  lucide.createIcons();
}

function renderLogs() {
  const filter = document.getElementById('logFilter').value;
  const rows = state.logs.filter((l) => filter === 'all' || l.type === filter);
  const badgeMap = {
    valve: '<span class="badge badge-green">Van nước</span>',
    auto: '<span class="badge badge-amber">Tự động</span>',
    mqtt: '<span class="badge badge-cyan">MQTT</span>',
  };

  document.getElementById('fullLogsBody').innerHTML =
    rows.length === 0
      ? '<tr><td colspan="3" class="muted">Không có nhật ký phù hợp.</td></tr>'
      : rows
          .map(
            (l) => `
          <tr>
            <td><code>${l.time}</code></td>
            <td>${badgeMap[l.type] || l.type}</td>
            <td>${l.text}</td>
          </tr>`
          )
          .join('');
}

function renderMqttView() {
  document.getElementById('simModeToggle').checked = state.simMode;
  document.getElementById('mqttBrokerUrl').value = state.mqttConfig.brokerUrl;
  document.getElementById('mqttTopicPrefix').value = state.mqttConfig.topicPrefix;
  document.getElementById('mqttClientId').value = state.mqttConfig.clientId;
  document.getElementById('mqttUsername').value = state.mqttConfig.username;
  document.getElementById('mqttPassword').value = state.mqttConfig.password;

  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topics = [
    { role: 'ESP32 → Web (Cảm biến)', topic: `${prefix}/sensors` },
    { role: 'ESP32 → Web (Trạng thái)', topic: `${prefix}/status` },
    { role: 'Web → ESP32 (Đóng/Mở van 1..3)', topic: `${prefix}/valve/{id}/set` },
    { role: 'Web → ESP32 (Đồng bộ lịch)', topic: `${prefix}/schedule/set` },
  ];
  document.getElementById('topicList').innerHTML = topics
    .map(
      (t) => `
      <div class="topic-row">
        <span>${t.role}</span>
        <code>${t.topic}</code>
      </div>`
    )
    .join('');
}

function renderAll() {
  renderSidebarStatus();
  updateLiveTelemetryDom();
  renderOverview();
  renderValves();
  renderSchedules();
  renderWeather();
  renderLogs();
  renderMqttView();
}

// ---------------- Charts ----------------
function rebuildCharts() {
  if (typeof Chart === 'undefined') return;
  const styles = getComputedStyle(document.documentElement);
  const gridColor = styles.getPropertyValue('--chart-grid').trim();
  const textColor = styles.getPropertyValue('--chart-text').trim();
  const green = styles.getPropertyValue('--accent').trim();
  const amber = styles.getPropertyValue('--amber').trim();
  const cyan = styles.getPropertyValue('--cyan').trim();

  Object.values(charts).forEach((c) => c && c.destroy());
  charts = {};

  const hours = ['00h', '03h', '06h', '09h', '12h', '15h', '18h', '21h'];

  const ctx1 = document.getElementById('overviewChart');
  if (ctx1) {
    charts.overview = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          {
            label: 'Độ ẩm đất TB (%)',
            data: [52, 50, 66, 61, 53, 47, 58, 55],
            borderColor: green,
            backgroundColor: 'rgba(34, 197, 94, 0.14)',
            fill: true,
            tension: 0.35,
          },
          {
            label: 'Nhiệt độ (°C)',
            data: [23, 22, 24, 28, 32, 31, 27, 25],
            borderColor: amber,
            tension: 0.35,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor } },
        },
      },
    });
  }

  const ctx2 = document.getElementById('waterUsageChart');
  if (ctx2) {
    charts.usage = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
        datasets: [
          {
            label: 'Nước đã tưới (Lít)',
            data: [46, 42, 0, 48, 52, 38, 42.5],
            backgroundColor: green,
            borderRadius: 8,
          },
          {
            label: 'Tiết kiệm nhờ cảm biến mưa (Lít)',
            data: [0, 8, 48, 0, 5, 12, 6],
            backgroundColor: cyan,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor } },
        },
      },
    });
  }

  const ctx3 = document.getElementById('zonesMoistureChart');
  if (ctx3) {
    charts.zones = new Chart(ctx3, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [
          { label: 'Bãi cỏ sân trước', data: [46, 44, 62, 57, 49, 43, 52, 48], borderColor: green, tension: 0.35 },
          { label: 'Vườn rau sạch', data: [54, 52, 68, 64, 56, 51, 61, 55], borderColor: cyan, tension: 0.35 },
          { label: 'Cây cảnh & Giàn hoa', data: [58, 57, 65, 62, 59, 56, 62, 60], borderColor: amber, tension: 0.35 },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: textColor } } },
        scales: {
          x: { ticks: { color: textColor }, grid: { color: gridColor } },
          y: { ticks: { color: textColor }, grid: { color: gridColor }, min: 20, max: 90 },
        },
      },
    });
  }
}

// ---------------- Event Bindings ----------------
function initEvents() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  document.getElementById('themeToggleBtn').addEventListener('click', () => {
    applyTheme(state.theme === 'light' ? 'dark' : 'light');
  });

  document.getElementById('emergencyStopBtn').addEventListener('click', emergencyStopAll);

  // Operating mode
  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.mode;
      publishMqtt('mode/set', { mode: state.mode });
      addLog('auto', `Chuyển chế độ vận hành sang: ${btn.textContent.trim()}.`);
      saveState();
      renderValves();
    });
  });

  // Schedule form
  document.querySelectorAll('#schedDays .day-pill').forEach((pill) => {
    pill.addEventListener('click', () => pill.classList.toggle('active'));
  });

  document.getElementById('scheduleForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const zoneId = Number(document.getElementById('schedZone').value);
    const time = document.getElementById('schedTime').value;
    const duration = Number(document.getElementById('schedDuration').value);
    const smartSkip = document.getElementById('schedSmartSkip').checked;
    const days = Array.from(document.querySelectorAll('#schedDays .day-pill.active')).map((p) => p.dataset.day);

    if (days.length === 0) {
      showToast('Vui lòng chọn ít nhất 1 ngày trong tuần.');
      return;
    }

    state.schedules.push({
      id: 's_' + Date.now(),
      zoneId,
      time,
      duration,
      days,
      smartSkip,
      enabled: true,
    });
    saveState();
    publishMqtt('schedule/set', state.schedules);
    addLog('auto', `Đã thêm lịch mới: Van ${zoneId} lúc ${time} (${duration} phút).`);
    renderSchedules();
    renderOverview();
    showToast('Đã lưu lịch tưới mới!');
  });

  // Weather controls
  document.getElementById('citySelect').addEventListener('change', (e) => {
    state.city = e.target.value;
    saveState();
    fetchWeather();
  });

  document.getElementById('refreshWeatherBtn').addEventListener('click', () => {
    fetchWeather();
    showToast('Đang cập nhật dữ liệu thời tiết...');
  });

  document.getElementById('rainThreshSlider').addEventListener('input', (e) => {
    state.rules.rainThreshold = Number(e.target.value);
    saveState();
    renderWeather();
    renderOverview();
  });

  ['ruleSkipRain', 'ruleHotBoost', 'ruleCoolReduce', 'ruleMiddayGuard'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      state.rules.skipRain = document.getElementById('ruleSkipRain').checked;
      state.rules.hotBoost = document.getElementById('ruleHotBoost').checked;
      state.rules.coolReduce = document.getElementById('ruleCoolReduce').checked;
      state.rules.middayGuard = document.getElementById('ruleMiddayGuard').checked;
      saveState();
      renderWeather();
      renderOverview();
    });
  });

  // Logs
  document.getElementById('logFilter').addEventListener('change', renderLogs);
  document.getElementById('clearLogsBtn').addEventListener('click', () => {
    state.logs = [];
    saveState();
    renderLogs();
    renderOverview();
  });

  // Simulation & MQTT controls
  document.getElementById('simModeToggle').addEventListener('change', (e) => {
    state.simMode = e.target.checked;
    if (state.simMode && mqttClient) disconnectMqtt();
    saveState();
    renderSidebarStatus();
    document.getElementById('mqttConnState').textContent = state.simMode
      ? 'Đang chạy chế độ Mô phỏng'
      : 'Chờ kết nối MQTT Broker';
  });

  document.getElementById('simRainBtn').addEventListener('click', () => {
    state.sensors.isRaining = !state.sensors.isRaining;
    if (state.sensors.isRaining) {
      addLog('auto', 'Cảm biến phát hiện TRỜI MƯA — kích hoạt bảo vệ chống ngập.');
      showToast('Đã bật mô phỏng Trời mưa!');
    } else {
      addLog('auto', 'Cảm biến báo TẠNH MƯA.');
      showToast('Đã tắt mô phỏng Trời mưa.');
    }
    saveState();
    renderAll();
  });

  document.getElementById('simDryBtn').addEventListener('click', () => {
    state.zones[0].soilMoisture = 22;
    state.sensors.isRaining = false;
    addLog('auto', 'Giả lập đất khô 22% tại Bãi cỏ sân trước.');
    showToast('Độ ẩm Van 1 đã giảm xuống 22%!');
    saveState();
    renderAll();
  });

  document.getElementById('simTankLowBtn').addEventListener('click', () => {
    state.sensors.tankLevel = state.sensors.tankLevel < 20 ? 84 : 12;
    addLog('auto', `Mực nước bồn thay đổi thành ${state.sensors.tankLevel}%.`);
    showToast(`Mực nước bồn: ${state.sensors.tankLevel}%`);
    saveState();
    renderAll();
  });

  document.getElementById('mqttForm').addEventListener('submit', (e) => {
    e.preventDefault();
    state.mqttConfig = {
      brokerUrl: document.getElementById('mqttBrokerUrl').value.trim(),
      topicPrefix: document.getElementById('mqttTopicPrefix').value.trim() || 'ecogrow/esp32',
      clientId: document.getElementById('mqttClientId').value.trim(),
      username: document.getElementById('mqttUsername').value.trim(),
      password: document.getElementById('mqttPassword').value,
    };
    saveState();
    renderMqttView();
    connectMqtt();
  });

  document.getElementById('mqttDisconnectBtn').addEventListener('click', disconnectMqtt);
}

// ---------------- Init ----------------
document.addEventListener('DOMContentLoaded', () => {
  applyTheme(state.theme);
  initEvents();
  renderAll();
  fetchWeather();
  setInterval(runTick, 1000);
});
