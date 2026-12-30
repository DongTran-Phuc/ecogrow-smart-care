/* =========================================================
 * MODULE 04: LỊCH SỬ ĐỘ ẨM & LƯỢNG NƯỚC (31 NGÀY)
 * Nhiệm vụ: Xử lý ngày tháng theo khóa YYYY-MM-DD, lưu/đọc
 * lịch sử thực tế vào localStorage, sinh dữ liệu mẫu cho chế độ
 * mô phỏng, và tạo chuỗi độ ẩm 24h / lượng nước tưới cho biểu đồ.
 * ========================================================= */

const HISTORY_REAL_STORAGE_KEY = 'ecogrow_history_real_v1';
const HISTORY_RETENTION_DAYS = 31;
const HISTORY_MAX_RANGE_DAYS = 7;
const HOURS_24_LABELS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}h`);
const CAL_WEEKDAYS_VI = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const CAL_WEEKDAYS_EN = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// Chuyển đối tượng Date thành chuỗi khóa ngày dạng YYYY-MM-DD.
function formatDateKey(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Phân tích chuỗi ngày YYYY-MM-DD thành đối tượng Date hợp lệ (trả về null nếu sai).
function parseDateKey(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (y < 2020 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d, 12, 0, 0);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
  return dt;
}

// Cộng hoặc trừ số ngày delta từ một khóa ngày YYYY-MM-DD.
function addDaysKey(ymd, delta) {
  const dt = parseDateKey(ymd) || new Date();
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

// Tính số ngày chênh lệch giữa hai khóa ngày (b - a).
function diffDaysKey(a, b) {
  const da = parseDateKey(a);
  const db = parseDateKey(b);
  if (!da || !db) return 0;
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

// Giới hạn khoảng ngày chọn lịch sử không vượt quá 7 ngày và không vượt ngày hôm nay.
function clampRangeMax7(anchorYmd, pickedYmd, todayYmd = formatDateKey()) {
  let start = anchorYmd <= pickedYmd ? anchorYmd : pickedYmd;
  let end = anchorYmd <= pickedYmd ? pickedYmd : anchorYmd;
  let clamped = false;
  if (end > todayYmd) end = todayYmd;
  if (start > end) start = end;
  const span = diffDaysKey(start, end);
  if (span > HISTORY_MAX_RANGE_DAYS - 1) {
    clamped = true;
    if (pickedYmd >= anchorYmd) {
      end = addDaysKey(anchorYmd, HISTORY_MAX_RANGE_DAYS - 1);
      if (end > todayYmd) {
        end = todayYmd;
        start = addDaysKey(end, -(HISTORY_MAX_RANGE_DAYS - 1));
      } else {
        start = anchorYmd;
      }
    } else {
      start = addDaysKey(anchorYmd, -(HISTORY_MAX_RANGE_DAYS - 1));
      end = anchorYmd;
    }
  }
  return { startDate: start, endDate: end, clamped };
}

// Định dạng khóa ngày ngắn gọn (DD/MM) để hiển thị trên trục biểu đồ.
function formatShortDateLabel(ymd) {
  const dt = parseDateKey(ymd);
  if (!dt) return ymd;
  const dayNames = getLang() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  return getLang() === 'en' ? `${dayNames[dt.getDay()]} ${mm}/${dd}` : `${dayNames[dt.getDay()]} ${dd}/${mm}`;
}

// Định dạng khóa ngày sang chuẩn DD/MM/YYYY.
function formatDmyDate(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ''));
  if (!m) return String(ymd || '');
  return getLang() === 'en' ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

// Chuyển tổng thời gian tưới (giây) sang chuỗi dễ đọc (giây/phút/giờ).
function formatWaterDuration(totalSec) {
  const sec = Math.max(0, Math.round(Number(totalSec) || 0));
  const minsDec = Math.round((sec / 60) * 10) / 10;
  const wholeMin = Math.floor(sec / 60);
  const remSec = sec % 60;
  return getLang() === 'en'
    ? `${minsDec} min (${wholeMin}m ${remSec}s)`
    : `${minsDec} phút (${wholeMin}p ${remSec}s)`;
}

// Tạo bản ghi lịch sử trống cho một ngày (24 ô độ ẩm theo vùng và thời lượng tưới).
function createEmptyDayRecord(ymd) {
  return {
    date: ymd,
    waterSec: 0,
    waterByZone: {},
    hourlyMoisture: {},
    hasWaterRecord: false,
    hasMoistureRecord: false,
  };
}

// Xóa các bản ghi lịch sử cũ hơn thời gian lưu trữ cho phép (31 ngày).
function pruneHistoryMap(mapObj, todayYmd = formatDateKey()) {
  if (!mapObj || typeof mapObj !== 'object') return;
  Object.keys(mapObj).forEach((k) => {
    const age = diffDaysKey(k, todayYmd);
    if (!parseDateKey(k) || age < 0 || age >= HISTORY_RETENTION_DAYS) {
      delete mapObj[k];
    }
  });
}

// Đọc lịch sử đo thực tế từ localStorage và loại bỏ dữ liệu quá hạn.
function loadRealHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_REAL_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    pruneHistoryMap(parsed);
    return parsed;
  } catch {
    return {};
  }
}

// Cắt tỉa dữ liệu cũ và lưu lịch sử thực tế xuống localStorage.
function saveRealHistory() {
  try {
    pruneHistoryMap(realHistoryByDate);
    localStorage.setItem(HISTORY_REAL_STORAGE_KEY, JSON.stringify(realHistoryByDate));
  } catch {
    // ignore storage quota errors
  }
}

// Sinh dữ liệu lịch sử mẫu trong 31 ngày cho chế độ mô phỏng nếu chưa có hoặc sang ngày mới.
function seedSimHistoryIfNeeded() {
  const todayYmd = formatDateKey();
  const nowHour = new Date().getHours();
  if (simHistorySeedDate === todayYmd && Object.keys(simHistoryByDate).length > 0) return;
  simHistorySeedDate = todayYmd;
  simHistoryByDate = {};
  const gapOffsets = new Set([4, 11, 19]);
  const baseCurves = [
    [46, 45, 44, 43, 42, 42, 64, 61, 58, 55, 51, 47, 44, 42, 40, 41, 43, 56, 54, 52, 50, 49, 48, 47],
    [55, 54, 53, 52, 51, 51, 71, 69, 66, 63, 59, 55, 52, 50, 49, 50, 52, 65, 62, 60, 58, 57, 56, 55],
    [60, 59, 59, 58, 57, 57, 68, 66, 64, 62, 60, 58, 57, 56, 55, 56, 57, 64, 63, 62, 61, 60, 60, 59],
  ];
  for (let offset = HISTORY_RETENTION_DAYS - 2; offset >= 0; offset -= 1) {
    const ymd = addDaysKey(todayYmd, -offset);
    if (gapOffsets.has(offset)) continue;
    const rec = createEmptyDayRecord(ymd);
    const seed = (offset * 17 + Number(ymd.slice(8, 10))) % 7;
    const isRainyDay = seed === 2;
    const totalSec = isRainyDay ? 0 : (offset === 0 ? 480 : 600 + seed * 150);
    rec.waterSec = totalSec;
    rec.hasWaterRecord = true;
    rec.hasMoistureRecord = true;
    const zoneList = state.zones.length > 0 ? state.zones : DEFAULT_STATE.zones;
    zoneList.forEach((z, idx) => {
      rec.waterByZone[z.id] = Math.round(totalSec / Math.max(1, zoneList.length));
      const base = baseCurves[idx % baseCurves.length];
      const maxH = offset === 0 ? nowHour : 23;
      const arr = new Array(24).fill(null);
      for (let h = 0; h <= maxH; h += 1) {
        const wave = ((seed + idx * 3 + h) % 5) - 2;
        const rainBoost = isRainyDay && h >= 10 ? 8 : 0;
        arr[h] = Math.max(15, Math.min(92, Math.round(base[h] + wave + rainBoost)));
      }
      rec.hourlyMoisture[z.id] = arr;
    });
    simHistoryByDate[ymd] = rec;
  }
}

let realHistoryByDate = loadRealHistory();
let simHistoryByDate = {};
let simHistorySeedDate = '';
let liveWaterInflightSec = 0;
let lastWaterTickMs = Date.now();
let lastChartRefreshMs = 0;
const _initToday = formatDateKey();
const _initNowDate = new Date();
let historyViewState = {
  startDate: addDaysKey(_initToday, -(HISTORY_MAX_RANGE_DAYS - 1)),
  endDate: _initToday,
  selectedDay: _initToday,
  calYear: _initNowDate.getFullYear(),
  calMonth: _initNowDate.getMonth(),
  pendingStart: null,
  popoverOpen: false,
};

// Trả về bảng lịch sử đang hoạt động (mô phỏng hoặc thực tế tùy state.simMode).
function getActiveHistoryMap() {
  if (state.simMode) {
    seedSimHistoryIfNeeded();
    return simHistoryByDate;
  }
  return realHistoryByDate;
}

// Kiểm tra một ngày có ít nhất một giá trị độ ẩm hợp lệ hay không.
function hasDayMoistureData(rec) {
  if (!rec || !rec.hourlyMoisture || typeof rec.hourlyMoisture !== 'object') return false;
  return Object.values(rec.hourlyMoisture).some(
    (arr) => Array.isArray(arr) && arr.some((v) => typeof v === 'number' && !Number.isNaN(v))
  );
}

// Kiểm tra một ngày có dữ liệu độ ẩm hoặc thời lượng tưới nào không.
function hasDayAnyData(ymd, mapObj = getActiveHistoryMap()) {
  const rec = mapObj[ymd];
  if (!rec) return false;
  return Boolean(rec.hasWaterRecord || rec.hasMoistureRecord || rec.waterSec > 0 || hasDayMoistureData(rec));
}

// Lấy mảng các khóa ngày liên tiếp nằm trong khoảng lọc lịch sử hiện tại.
function getSelectedDateKeys() {
  const keys = [];
  let cur = historyViewState.startDate;
  const end = historyViewState.endDate;
  for (let i = 0; i < HISTORY_MAX_RANGE_DAYS; i += 1) {
    if (cur > end) break;
    keys.push(cur);
    cur = addDaysKey(cur, 1);
  }
  return keys;
}

// Lấy mảng 24 giá trị độ ẩm theo giờ của một vùng trong một bản ghi ngày.
function getZoneMoistureDayArray(rec, zoneId) {
  const empty = new Array(24).fill(null);
  if (!rec || !rec.hourlyMoisture || !Array.isArray(rec.hourlyMoisture[zoneId])) return empty;
  return Array.from({ length: 24 }, (_, h) => {
    const v = rec.hourlyMoisture[zoneId][h];
    return typeof v === 'number' && !Number.isNaN(v) ? v : null;
  });
}

// Tạo chuỗi 24 giờ gần nhất (rolling 24h) cho biểu đồ độ ẩm theo từng vùng.
function getRolling24hSeries() {
  const mapObj = getActiveHistoryMap();
  const now = new Date();
  const todayYmd = formatDateKey(now);
  const yestYmd = addDaysKey(todayYmd, -1);
  const curH = now.getHours();
  const labels = [];
  const slots = [];
  for (let offset = 23; offset >= 0; offset -= 1) {
    const totalH = curH - offset;
    if (totalH < 0) {
      const h = 24 + totalH;
      labels.push(`${String(h).padStart(2, '0')}h`);
      slots.push({ ymd: yestYmd, h });
    } else {
      labels.push(`${String(totalH).padStart(2, '0')}h`);
      slots.push({ ymd: todayYmd, h: totalH });
    }
  }
  const byZoneId = {};
  state.zones.forEach((z) => {
    byZoneId[z.id] = slots.map(({ ymd, h }) => {
      const rec = mapObj[ymd];
      if (!rec || !rec.hourlyMoisture || !Array.isArray(rec.hourlyMoisture[z.id])) return null;
      const v = rec.hourlyMoisture[z.id][h];
      return typeof v === 'number' && !Number.isNaN(v) ? v : null;
    });
  });
  return { labels, byZoneId };
}

// Ghi nhận độ ẩm trung bình theo giờ hiện tại vào lịch sử thực tế và lưu lại.
function recordRealHourlyMoisture() {
  const now = new Date();
  const ymd = formatDateKey(now);
  const h = now.getHours();
  if (!realHistoryByDate[ymd]) {
    realHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  }
  const rec = realHistoryByDate[ymd];
  let updated = false;
  state.zones.forEach((z) => {
    if (z.hasSensor === false || typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture)) return;
    if (!Array.isArray(rec.hourlyMoisture[z.id])) {
      rec.hourlyMoisture[z.id] = new Array(24).fill(null);
    }
    rec.hourlyMoisture[z.id][h] = Math.round(z.soilMoisture);
    rec.hasMoistureRecord = true;
    updated = true;
  });
  if (updated) saveRealHistory();
}

// Cộng dồn số giây tưới mô phỏng của một vùng vào bản ghi ngày hiện tại.
function recordSimWateringSec(zoneId, dtSec) {
  if (!state.simMode || !(dtSec > 0)) return;
  seedSimHistoryIfNeeded();
  const ymd = formatDateKey();
  if (!simHistoryByDate[ymd]) simHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  const rec = simHistoryByDate[ymd];
  rec.waterSec = (rec.waterSec || 0) + dtSec;
  rec.waterByZone[zoneId] = (rec.waterByZone[zoneId] || 0) + dtSec;
  rec.hasWaterRecord = true;
}

// Ghi nhận độ ẩm mô phỏng hiện tại vào ô giờ tương ứng trong lịch sử mô phỏng.
function recordSimHourlyMoisture() {
  if (!state.simMode) return;
  seedSimHistoryIfNeeded();
  const now = new Date();
  const ymd = formatDateKey(now);
  const h = now.getHours();
  if (!simHistoryByDate[ymd]) simHistoryByDate[ymd] = createEmptyDayRecord(ymd);
  const rec = simHistoryByDate[ymd];
  state.zones.forEach((z) => {
    if (z.hasSensor === false || typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture)) return;
    if (!Array.isArray(rec.hourlyMoisture[z.id])) {
      rec.hourlyMoisture[z.id] = new Array(24).fill(null);
    }
    rec.hourlyMoisture[z.id][h] = Math.round(z.soilMoisture);
    rec.hasMoistureRecord = true;
  });
}
