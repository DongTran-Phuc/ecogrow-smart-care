/* =========================================================
 * MODULE 03: TRẠNG THÁI TOÀN CỤC & LƯU TRỮ LOCALSTORAGE
 * Nhiệm vụ: Khai báo cấu trúc trạng thái mặc định DEFAULT_STATE,
 * các biến trạng thái runtime/UI toàn cục và các hàm đọc/ghi/
 * chuẩn hóa trạng thái localStorage (loadState, saveState, enforceMinGap).
 * Lưu ý khởi tạo: `state` được khai báo `null` ở đây và nạp bằng
 * `state = loadState()` tại đầu file `15-events-init.js` sau khi
 * toàn bộ 15 module đã được trình duyệt tải xong.
 * ========================================================= */

const SESSION_CRED_KEY = 'ecogrow_mqtt_session_v1';

const DEFAULT_STATE = {
  theme: 'light',
  lang: 'vi',
  sidebarCollapsed: false,
  mode: 'auto', // 'auto' | 'schedule' | 'manual'
  simMode: false,
  loggedIn: false,
  rememberMe: false,
  emergencyStopUntil: 0,
  city: 'hanoi',
  esp: {
    online: true,
    rssi: -58,
    uptimeSec: 18420,
  },
  sensors: {
    airHum: 68,
  },
  zones: [
    {
      id: 1,
      name: 'Bãi cỏ sân trước',
      plantType: 'Cỏ nhung Nhật',
      plantPresetId: 'zoysia_grass',
      plantCategory: 'Thảm cỏ sân vườn',
      plantCareTip: 'Ưa nắng, giữ ẩm vừa bề mặt, tưới sáng sớm tránh nấm rễ.',
      gpioPin: 'GPIO 26 (Relay 1)',
      relayGpio: 26,
      hasSensor: true,
      sensorGpio: 34,
      soilMoisture: 48,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:00',
      selectedDuration: 10,
      remainingSec: 0,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 48,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
    {
      id: 2,
      name: 'Vườn rau sạch',
      plantType: 'Rau ăn quả (Cà chua, Dưa leo, Ớt, Dâu tây)',
      plantPresetId: 'fruiting_veg',
      plantCategory: 'Rau ăn quả',
      plantCareTip: 'Cần ẩm ổn định để đậu quả, tránh tưới quá đẫm gây nứt quả hoặc thối rễ.',
      gpioPin: 'GPIO 27 (Relay 2)',
      relayGpio: 27,
      hasSensor: true,
      sensorGpio: 35,
      soilMoisture: 55,
      minMoisture: 50,
      maxMoisture: 76,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:15',
      selectedDuration: 10,
      remainingSec: 0,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 55,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
    {
      id: 3,
      name: 'Cây cảnh & Giàn hoa',
      plantType: 'Cây Bonsai (Sanh, Si, Tùng La Hán, Lộc vừng)',
      plantPresetId: 'bonsai',
      plantCategory: 'Cây cảnh & Bonsai',
      plantCareTip: 'Chậu cạn ít đất, cần duy trì ẩm ổn định theo từng chậu.',
      gpioPin: 'GPIO 14 (Relay 3)',
      relayGpio: 14,
      hasSensor: true,
      sensorGpio: 32,
      soilMoisture: 60,
      minMoisture: 42,
      maxMoisture: 70,
      isOpen: false,
      smartMode: true,
      defaultTime: '06:30',
      selectedDuration: 7,
      remainingSec: 0,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 60,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    },
  ],
  schedules: [],
  v2Config: {
    infiltrationDelayMin: 12,
    minMoistureDelta: 4,
    waitRainMin: 60,
    faultRetryMin: 30,
    maxValveOnMin: 30,
    emergencyDryPct: 25,
    sequentialQueue: true,
  },
  alerts: [],
  rules: {
    skipRain: true,
    rainThreshold: 70,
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
    forecast: [],
  },
  mqttConfig: {
    brokerUrl: 'wss://m8f5efb6.ala.asia-southeast1.emqxsl.com:8084/mqtt',
    topicPrefix: 'ecogrow/esp32',
    username: '',
    password: '',
  },
  logs: [
    { time: '06:00:02', type: 'auto', text: 'Chạy lịch sáng: Mở Van 1 (Bãi cỏ sân trước) 12 phút.' },
    { time: '06:12:00', type: 'valve', text: 'Tự động đóng Van 1 khi hoàn tất chu kỳ.' },
    { time: '14:20:15', type: 'mqtt', text: 'Đồng bộ cảm biến ESP32 thành công (RSSI -58 dBm).' },
  ],
};

let state = null;
let mqttClient = null;
let mqttConnected = false;
const ESP_INITIAL_PROBE_MS = 8000;
const ESP_HEARTBEAT_TIMEOUT_MS = 15000;
const VALVE_CMD_ACK_TIMEOUT_MS = 6000;
let mqttConnectedAtMs = 0;
let lastEspHeartbeatMs = 0;
let espLwtOffline = false;
let espOfflineAlerted = false;
let espOfflineReason = 'PROBE_TIMEOUT';
let offlineBannerCollapsed = false;
const pendingValveCmds = new Map();
const WEB_SESSION_ID = 'web_' + Math.random().toString(16).slice(2, 10);
let charts = {};

let lastScheduleTriggerKey = '';
let activeValveModalId = null;
let activeValveModalTab = 'care';
let editingScheduleId = null;
let scheduleSortBy = 'time';
let deferredInstallPrompt = null;
let confirmModalState = null;
let slideConfirmCtrl = null;
let undoCtrl = null;
let themeTransitionToken = 0;
let isThemeTransitioning = false;
const plantUiDrafts = {};
const schedAutoDraft = {
  zoneId: 1,
  presetId: 'zoysia_grass',
  customName: '',
  archetypeKey: 'balanced_garden',
  recognition: null,
  loading: false,
};

// ---------------- Persistence ----------------
// Đọc thông tin phiên MQTT tạm thời từ sessionStorage (tự xóa khi đóng tab/trình duyệt).
function readSessionMqttCreds() {
  try {
    const raw = sessionStorage.getItem(SESSION_CRED_KEY);
    if (!raw) return null;
    const sess = JSON.parse(raw);
    if (sess && typeof sess.username === 'string' && typeof sess.password === 'string' && sess.username && sess.password) {
      return {
        username: sess.username,
        password: sess.password,
        loggedIn: Boolean(sess.loggedIn),
      };
    }
  } catch {
    // ignore sessionStorage errors
  }
  return null;
}

// Tải trạng thái hệ thống từ localStorage, hợp nhất với DEFAULT_STATE và kiểm tra hợp lệ từng vùng tưới.
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = structuredClone(DEFAULT_STATE);
      fresh.zones = [];
      fresh.schedules = [];
      fresh.alerts = [];
      fresh.esp.online = false;
      fresh.esp.rssi = null;
      fresh.esp.uptimeSec = 0;
      const sess = readSessionMqttCreds();
      if (sess) {
        fresh.mqttConfig.username = sess.username;
        fresh.mqttConfig.password = sess.password;
        fresh.loggedIn = sess.loggedIn;
      }
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const hasSavedZones = Array.isArray(parsed.zones);
    const sourceZones = hasSavedZones ? parsed.zones : DEFAULT_STATE.zones;
    const mergedZones = sourceZones.map((savedZone, idx) => {
      const defZone = DEFAULT_STATE.zones.find((d) => d.id === savedZone.id) || DEFAULT_STATE.zones[idx] || DEFAULT_STATE.zones[0];
      const hasSensor = typeof savedZone.hasSensor === 'boolean' ? savedZone.hasSensor : true;
      const relayGpio = Number(savedZone.relayGpio || defZone.relayGpio || ESP32_RELAY_GPIOS[idx % ESP32_RELAY_GPIOS.length]);
      const sensorGpio = hasSensor
        ? Number(savedZone.sensorGpio || defZone.sensorGpio || ESP32_SENSOR_ADC1_GPIOS[idx % ESP32_SENSOR_ADC1_GPIOS.length])
        : null;
      return {
        ...structuredClone(defZone),
        ...savedZone,
        relayGpio,
        hasSensor,
        sensorGpio,
        gpioPin: savedZone.gpioPin || `GPIO ${relayGpio}`,
        smartMode: hasSensor ? (typeof savedZone.smartMode === 'boolean' ? savedZone.smartMode : true) : false,
      };
    });
    const zoneIdSet = new Set(mergedZones.map((z) => z.id));
    const loaded = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      simMode: typeof parsed.simMode === 'boolean' ? parsed.simMode : false,
      loggedIn: Boolean(parsed.loggedIn),
      rememberMe: Boolean(parsed.rememberMe),
      emergencyStopUntil: Number(parsed.emergencyStopUntil) || 0,
      zones: mergedZones,
      schedules: Array.isArray(parsed.schedules) ? parsed.schedules.filter((s) => zoneIdSet.has(s.zoneId)) : [],
      esp: { ...DEFAULT_STATE.esp, ...(parsed.esp || {}) },
      sensors: { ...DEFAULT_STATE.sensors, ...(parsed.sensors || {}) },
      rules: { ...DEFAULT_STATE.rules, ...(parsed.rules || {}) },
      v2Config: { ...DEFAULT_STATE.v2Config, ...(parsed.v2Config || {}) },
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      weather: { ...DEFAULT_STATE.weather, ...(parsed.weather || {}) },
      mqttConfig: { ...DEFAULT_STATE.mqttConfig, ...(parsed.mqttConfig || {}) },
    };
    loaded.city = resolveCityKey(loaded.city);
    if (!loaded.rememberMe) {
      const sess = readSessionMqttCreds();
      if (sess) {
        loaded.mqttConfig.username = sess.username;
        loaded.mqttConfig.password = sess.password;
        loaded.loggedIn = sess.loggedIn;
      } else {
        loaded.mqttConfig.username = '';
        loaded.mqttConfig.password = '';
        loaded.loggedIn = false;
      }
    }
    if (!parsed.rainThresholdMigrated70 && loaded.rules.rainThreshold === 60) {
      loaded.rules.rainThreshold = 70;
      loaded.rainThresholdMigrated70 = true;
    }
    if (!loaded.mqttConfig.brokerUrl || loaded.mqttConfig.brokerUrl.includes('hivemq.com')) {
      loaded.mqttConfig.brokerUrl = DEFAULT_STATE.mqttConfig.brokerUrl;
    }
    if (!loaded.simMode) {
      loaded.esp.online = false;
      loaded.esp.rssi = null;
      loaded.esp.uptimeSec = 0;
      loaded.alerts = [];
      loaded.schedules = loaded.schedules.filter((s) => !s.fromSim);
      if (!loaded.loggedIn) {
        loaded.zones = [];
        loaded.schedules = [];
      }
      loaded.zones.forEach((z) => {
        z.soilMoisture = null;
        z.soilRaw = null;
        z.isOpen = false;
        z.remainingSec = 0;
        z.phase = 'IDLE';
        z.phaseRemainingSec = 0;
        z.faultCode = 'NONE';
        z.faultCount = 0;
        z.rainDetected = false;
        z.simNoWaterFault = false;
      });
    } else if (!parsed.simSchedulesSeeded && loaded.zones.length > 0 && loaded.schedules.length === 0) {
      loaded.zones.forEach((z) => {
        loaded.schedules.push(...buildDefaultSchedulesForZone(z, true));
      });
      loaded.simSchedulesSeeded = true;
    }
    loaded.zones.forEach((z) => {
      const gapFixed = enforceMinGap(z.minMoisture, z.maxMoisture);
      z.minMoisture = gapFixed.minMoisture;
      z.maxMoisture = gapFixed.maxMoisture;
      const dry = Number(z.soilDryRaw);
      const wet = Number(z.soilWetRaw);
      const validCal =
        Number.isFinite(dry) &&
        Number.isFinite(wet) &&
        dry >= 100 &&
        dry <= 4000 &&
        wet >= 100 &&
        wet <= 4000 &&
        dry >= wet + MIN_SOIL_CAL_SPAN;
      z.soilDryRaw = validCal ? Math.round(dry) : DEFAULT_SOIL_DRY_RAW;
      z.soilWetRaw = validCal ? Math.round(wet) : DEFAULT_SOIL_WET_RAW;
      if (z.soilRaw === undefined) z.soilRaw = null;
    });
    return loaded;
  } catch {
    const fallback = structuredClone(DEFAULT_STATE);
    fallback.zones = [];
    fallback.schedules = [];
    fallback.alerts = [];
    fallback.esp.online = false;
    fallback.esp.rssi = null;
    fallback.esp.uptimeSec = 0;
    return fallback;
  }
}

// Lưu toàn bộ đối tượng state hiện tại xuống localStorage (chỉ lưu mật khẩu lâu dài khi bật Ghi nhớ đăng nhập; ngược lại lưu trong sessionStorage).
function saveState() {
  try {
    if (state.rememberMe) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      try {
        sessionStorage.removeItem(SESSION_CRED_KEY);
      } catch {
        // ignore sessionStorage errors
      }
    } else {
      const persisted = {
        ...state,
        loggedIn: false,
        mqttConfig: {
          ...state.mqttConfig,
          username: '',
          password: '',
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted));
      try {
        if (state.loggedIn && state.mqttConfig?.username && state.mqttConfig?.password) {
          sessionStorage.setItem(
            SESSION_CRED_KEY,
            JSON.stringify({
              username: state.mqttConfig.username,
              password: state.mqttConfig.password,
              loggedIn: true,
            })
          );
        } else {
          sessionStorage.removeItem(SESSION_CRED_KEY);
        }
      } catch {
        // ignore sessionStorage errors
      }
    }
  } catch {
    // ignore storage quota errors
  }
}

// Giới hạn ngưỡng ẩm tối thiểu/tối đa và bảo đảm khoảng chênh tối thiểu MIN_MOISTURE_GAP_PCT.
function enforceMinGap(rawMin, rawMax) {
  let minM = Math.round(Number(rawMin));
  let maxM = Math.round(Number(rawMax));
  if (Number.isNaN(minM)) minM = 40;
  if (Number.isNaN(maxM)) maxM = 70;
  minM = Math.max(15, Math.min(65, minM));
  maxM = Math.max(45, Math.min(90, maxM));
  if (maxM - minM < MIN_MOISTURE_GAP_PCT) {
    maxM = Math.min(90, minM + MIN_MOISTURE_GAP_PCT);
    if (maxM - minM < MIN_MOISTURE_GAP_PCT) {
      minM = Math.max(15, maxM - MIN_MOISTURE_GAP_PCT);
    }
  }
  return { minMoisture: minM, maxMoisture: maxM };
}
