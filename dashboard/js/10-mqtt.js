/* =========================================================
 * MODULE 10: KẾT NỐI, ĐỒNG BỘ MQTT & ĐĂNG NHẬP PHIÊN ESP32
 * Nhiệm vụ: Kết nối broker MQTT qua WebSocket, gửi lệnh điều khiển
 * và cấu hình cloud, đóng gói & phát lịch tưới xuống ESP32, theo dõi
 * trạng thái online/offline/LWT, ghi log console MQTT, xử lý phản hồi
 * dữ liệu cảm biến/ACK và quản lý màn hình đăng nhập/đăng xuất MQTT.
 * ========================================================= */

// ---------------- MQTT Integration ----------------
// Đóng gói JSON và gửi thông điệp lên một subtopic MQTT (hoặc log mô phỏng nếu offline/sim).
function publishMqtt(subtopic, payloadObj, opts = {}) {
  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const topic = `${prefix}/${subtopic}`;
  const payload = JSON.stringify(payloadObj);

  if (mqttClient && mqttConnected) {
    mqttClient.publish(topic, payload, { qos: 0, retain: Boolean(opts.retain) });
    logMqttConsole('PUB', topic, payload);
  } else if (!state.simMode) {
    logMqttConsole('OFFLINE-DROP', topic, payload);
  } else {
    logMqttConsole('SIM-PUB', topic, payload);
  }
}

// Đồng bộ cấu hình vùng tưới, lịch và quy tắc lên topic retained trên MQTT cloud.
function syncAppConfigToCloud() {
  if (state.simMode || !mqttClient || !mqttConnected) return;
  const payload = {
    senderId: WEB_SESSION_ID,
    updatedAt: Date.now(),
    mode: state.mode,
    city: state.city,
    rules: state.rules,
    v2Config: state.v2Config,
    zones: state.zones.map((z) => ({
      id: z.id,
      name: z.name,
      plantType: z.plantType,
      plantPresetId: z.plantPresetId,
      plantCategory: z.plantCategory,
      plantCareTip: z.plantCareTip,
      relayGpio: z.relayGpio,
      hasSensor: z.hasSensor !== false,
      sensorGpio: z.hasSensor !== false ? z.sensorGpio : null,
      minMoisture: z.minMoisture,
      maxMoisture: z.maxMoisture,
      soilDryRaw: z.soilDryRaw,
      soilWetRaw: z.soilWetRaw,
      smartMode: z.hasSensor !== false ? Boolean(z.smartMode) : false,
      defaultTime: z.defaultTime,
      selectedDuration: z.selectedDuration,
    })),
    schedules: state.schedules.filter((s) => !s.fromSim),
  };
  publishMqtt('app/config', payload, { retain: true });
}

// Đồng bộ riêng sơ đồ chân GPIO phần cứng xuống ESP32 (chỉ gọi khi thêm/xóa van hoặc đổi chân/cảm biến).
function publishHardwareConfigToEsp() {
  if (state.simMode || !mqttClient || !mqttConnected) return;
  publishMqtt('hardware/config', {
    zones: state.zones.map((z) => ({
      id: z.id,
      r: Number(z.relayGpio) || 0,
      s: z.hasSensor !== false ? (Number(z.sensorGpio) || 0) : 0,
    })),
  }, { retain: true });
}

// Xác định trạng thái kết nối ESP32 hiện tại (sim/disconnected/checking/online/offline).
function getEspLinkStatus(nowMs = Date.now()) {
  if (state.simMode) return 'sim';
  if (!mqttConnected) return 'disconnected';
  if (state.esp.online) return 'online';
  if (espLwtOffline) return 'offline';
  if (mqttConnectedAtMs > 0 && nowMs - mqttConnectedAtMs < ESP_INITIAL_PROBE_MS) {
    return 'checking';
  }
  return 'offline';
}

// Cập nhật huy hiệu trạng thái kết nối ESP32 và banner cảnh báo ngoại tuyến trên giao diện.
function renderEspConnectionUi(nowMs = Date.now()) {
  const status = getEspLinkStatus(nowMs);
  const pill = document.getElementById('espStatusPill');
  const pillText = document.getElementById('espStatusPillText');
  const banner = document.getElementById('globalOfflineBanner');
  const bannerTitle = document.getElementById('globalOfflineTitle');
  const bannerDesc = document.getElementById('globalOfflineDesc');
  const reconnectLabel = document.getElementById('globalReconnectEspLabel');
  const connStateEl = document.getElementById('mqttConnState');

  if (reconnectLabel) {
    reconnectLabel.textContent = t('esp.reconnectBtn');
  }

  const secSinceBeat = lastEspHeartbeatMs > 0 ? Math.max(0, Math.floor((nowMs - lastEspHeartbeatMs) / 1000)) : 0;
  const secSinceConn = mqttConnectedAtMs > 0 ? Math.max(0, Math.floor((nowMs - mqttConnectedAtMs) / 1000)) : 0;

  if (pill && pillText) {
    pill.classList.remove('is-online', 'is-checking', 'is-offline', 'is-sim');
    if (status === 'sim') {
      pill.classList.add('is-sim');
      pillText.textContent = t('esp.simBadge');
      pill.title = t('mqtt.simState');
    } else if (status === 'online') {
      pill.classList.add('is-online');
      pillText.textContent = t('esp.online');
      const rssiPart = typeof state.esp.rssi === 'number' ? `RSSI ${state.esp.rssi} dBm • ` : '';
      pill.title = `${rssiPart}${secSinceBeat}s`;
    } else if (status === 'checking') {
      pill.classList.add('is-checking');
      pillText.textContent = t('esp.checking');
      pill.title = t('mqtt.waitingEsp');
    } else if (status === 'disconnected') {
      pill.classList.add('is-offline');
      pillText.textContent = t('esp.brokerDisconnected');
      pill.title = t('mqtt.disconnectedState');
    } else {
      pill.classList.add('is-offline');
      pillText.textContent = t('esp.offline');
      pill.title = t('esp.offlineBannerTitle');
    }
  }

  if (banner && bannerTitle && bannerDesc) {
    const showBanner = !state.simMode && (status === 'offline' || status === 'disconnected');
    banner.hidden = !showBanner;
    banner.classList.toggle('is-collapsed', offlineBannerCollapsed);
    const toggleBtn = document.getElementById('globalOfflineToggleBtn');
    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', String(!offlineBannerCollapsed));
    }
    if (showBanner) {
      bannerTitle.textContent = t('esp.offlineBannerTitle');
      if (status === 'disconnected') {
        bannerDesc.textContent = t('esp.offlineBannerDescBroker');
      } else if (espLwtOffline || espOfflineReason === 'LWT') {
        bannerDesc.textContent = t('esp.offlineBannerDescLwt');
      } else if (lastEspHeartbeatMs > 0) {
        bannerDesc.textContent = t('esp.offlineBannerDescTimeout').replace('{sec}', String(secSinceBeat));
      } else {
        bannerDesc.textContent = t('esp.offlineBannerDescProbe').replace('{sec}', String(secSinceConn));
      }
    }
  }

  if (connStateEl) {
    if (status === 'sim') connStateEl.textContent = t('mqtt.simState');
    else if (status === 'online') connStateEl.textContent = `${t('esp.online')} (${secSinceBeat}s)`;
    else if (status === 'checking') connStateEl.textContent = t('mqtt.waitingEsp');
    else if (status === 'disconnected') connStateEl.textContent = t('mqtt.disconnectedState');
    else connStateEl.textContent = t('esp.offline');
  }
}

// Đánh dấu ESP32 vừa trực tuyến khi nhận được heartbeat/telemetry hợp lệ.
function markEspOnline(nowMs = Date.now()) {
  lastEspHeartbeatMs = nowMs;
  espLwtOffline = false;
  if (!state.esp.online) {
    state.esp.online = true;
    if (espOfflineAlerted) {
      pushAlert('INFO', 'NETWORK_RESTORED', 0, getLang() === 'en' ? 'ESP32 reconnected and sending live packets.' : 'ESP32 đã kết nối lại và đang gửi dữ liệu trực tiếp.');
      showToast(t('esp.backOnlineToast'), 'success');
    }
    espOfflineAlerted = false;
    renderEspConnectionUi(nowMs);
  }
}

// Đánh dấu ESP32 mất kết nối (LWT hoặc quá hạn heartbeat) và đẩy cảnh báo ngoại tuyến.
function markEspOffline(reason = 'TIMEOUT') {
  const wasOnline = state.esp.online;
  state.esp.online = false;
  espOfflineReason = reason;
  liveWaterInflightSec = 0;
  pendingValveCmds.clear();
  state.zones.forEach((z) => {
    z.isOpen = false;
    z.remainingSec = 0;
    z.phaseRemainingSec = 0;
  });
  if (wasOnline || !espOfflineAlerted) {
    espOfflineAlerted = true;
    offlineBannerCollapsed = false;
    const isEn = getLang() === 'en';
    const msg =
      reason === 'LWT'
        ? (isEn ? 'ESP32 disconnected unexpectedly (LWT).' : 'ESP32 ngắt kết nối đột ngột (LWT).')
        : reason === 'BROKER_CLOSED'
        ? (isEn ? 'MQTT Broker connection lost.' : 'Mất kết nối tới MQTT Broker.')
        : reason === 'PROBE_TIMEOUT'
        ? (isEn ? 'No live packet received from ESP32 after connecting to Broker.' : 'Đã nối Broker nhưng không nhận được gói tin sống nào từ ESP32.')
        : (isEn ? 'No heartbeat from ESP32 for over 15 seconds.' : 'Quá 15 giây không nhận được gói tin từ ESP32.');
    pushAlert('WARN', 'ESP32_OFFLINE', 0, msg);
    showToast(t('esp.wentOfflineToast'), 'error');
  }
  renderAll();
}

// Gửi lệnh điều khiển bật/tắt/cấu hình cho một van cụ thể qua MQTT.
function publishValveCommand(zoneId, open, durationMin) {
  publishMqtt(`valve/${zoneId}/set`, { state: open ? 'ON' : 'OFF', durationMin });
}

// Khởi tạo kết nối MQTT WebSocket, đăng ký các topic và xử lý dữ liệu phản hồi từ ESP32.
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
  state.simMode = false;
  resetLiveTelemetryForRealMode();
  document.getElementById('simModeToggle').checked = false;
  saveState();
  rebuildCharts();
  renderAll();
  statusEl.textContent = 'Đang kết nối Broker...';

  const opts = {
    clientId: `ecogrow_${WEB_SESSION_ID}_${Math.random().toString(16).slice(2, 6)}`,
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
    mqttConnectedAtMs = Date.now();
    lastEspHeartbeatMs = 0;
    espLwtOffline = false;
    espOfflineAlerted = false;
    espOfflineReason = 'PROBE_TIMEOUT';
    pendingValveCmds.clear();
    state.simMode = false;
    state.loggedIn = true;
    state.esp.online = false;
    document.getElementById('simModeToggle').checked = false;
    statusEl.textContent = t('mqtt.waitingEsp');
    mqttClient.subscribe(`${prefix}/sensors`);
    mqttClient.subscribe(`${prefix}/status`);
    mqttClient.subscribe(`${prefix}/state`);
    mqttClient.subscribe(`${prefix}/alert`);
    mqttClient.subscribe(`${prefix}/app/config`);
    mqttClient.subscribe(`${prefix}/history/d/+`);
    saveState();
    hideAuthOverlay();
    renderEspConnectionUi();
    addLog('mqtt', `Đã kết nối MQTT Broker (${cfg.brokerUrl}), đang chờ gói tin từ ESP32.`);
    showToast('Đã nối MQTT Broker — Đang chờ tín hiệu ESP32');
  });

  mqttClient.on('message', (topic, message) => {
    const text = message.toString();
    logMqttConsole('SUB', topic, text);
    try {
      const data = JSON.parse(text);
      if (topic.endsWith('/sensors')) {
        markEspOnline();
        if (typeof data.airHum === 'number') state.sensors.airHum = data.airHum;
        if (Array.isArray(data.soil)) {
          let hasNumeric = false;
          data.soil.forEach((val, idx) => {
            const z = state.zones.find((item) => item.id === idx + 1);
            if (!z) return;
            if (z.hasSensor === false || val === null) {
              z.soilMoisture = null;
            } else if (typeof val === 'number' && !Number.isNaN(val)) {
              z.soilMoisture = val;
              hasNumeric = true;
            }
          });
          if (hasNumeric && !state.simMode) {
            recordRealHourlyMoisture();
            updateChartsData();
            renderHistoryToolbarAndPills();
            if (historyViewState.popoverOpen) renderHistoryCalendar();
          }
        }
        if (Array.isArray(data.soilRaw)) {
          data.soilRaw.forEach((rv, idx) => {
            const z = state.zones.find((item) => item.id === idx + 1);
            if (!z) return;
            z.soilRaw = z.hasSensor === false || rv === null || typeof rv !== 'number' || Number.isNaN(rv)
              ? null
              : Math.round(rv);
          });
        }
        if (activeValveModalId !== null) {
          const mz = state.zones.find((item) => item.id === activeValveModalId);
          const rawEl = document.getElementById('modalCalRawVal');
          if (mz && rawEl) {
            rawEl.textContent = mz.soilRaw != null ? String(mz.soilRaw) : '--';
          }
        }
        renderAll();
      } else if (topic.includes('/history/d/')) {
        if (!data || typeof data.d !== 'string' || !parseDateKey(data.d)) return;
        const todayYmd = formatDateKey();
        const age = diffDaysKey(data.d, todayYmd);
        if (age < -1 || age >= HISTORY_RETENTION_DAYS) return;
        const rec = createEmptyDayRecord(data.d);
        rec.waterSec = Math.max(0, Math.round(Number(data.w) || 0));
        rec.hasWaterRecord = true;
        if (Array.isArray(data.wz)) {
          data.wz.forEach((secVal, idx) => {
            const zid = idx + 1;
            rec.waterByZone[zid] = Math.max(0, Math.round(Number(secVal) || 0));
          });
        }
        if (Array.isArray(data.m)) {
          data.m.forEach((arr, idx) => {
            const zid = idx + 1;
            if (!Array.isArray(arr)) return;
            rec.hourlyMoisture[zid] = Array.from({ length: 24 }, (_, h) => {
              const v = arr[h];
              return typeof v === 'number' && !Number.isNaN(v) ? v : null;
            });
          });
          rec.hasMoistureRecord = hasDayMoistureData(rec);
        }
        realHistoryByDate[data.d] = rec;
        if (data.d === todayYmd) {
          liveWaterInflightSec = 0;
        }
        saveRealHistory();
        if (!state.simMode) {
          updateChartsData();
          renderHistoryToolbarAndPills();
          if (historyViewState.popoverOpen) renderHistoryCalendar();
        }
      } else if (topic.endsWith('/state')) {
        markEspOnline();
        if (typeof data.mode === 'string' && (data.mode === 'auto' || data.mode === 'schedule' || data.mode === 'manual')) {
          state.mode = data.mode;
        }
        if (typeof data.emergencyStop === 'boolean') {
          if (data.emergencyStop) {
            const remSec = typeof data.emergencyRemainingSec === 'number' && data.emergencyRemainingSec > 0
              ? data.emergencyRemainingSec
              : 0;
            state.emergencyStopUntil = remSec > 0 ? Date.now() + remSec * 1000 : Date.now() + 1000;
          } else {
            state.emergencyStopUntil = 0;
          }
        }
        if (Array.isArray(data.zones)) {
          data.zones.forEach((rz) => {
            const z = state.zones.find((item) => item.id === rz.id);
            if (!z) return;
            const openState = Boolean(rz.open);
            z.isOpen = openState;
            if (!openState) {
              z.remainingSec = 0;
            } else if (typeof rz.remainingSec === 'number' && Number.isFinite(rz.remainingSec)) {
              z.remainingSec = Math.max(0, Math.round(rz.remainingSec));
            } else if (!(z.remainingSec > 0)) {
              z.remainingSec = Math.max(60, (Number(z.selectedDuration) || 10) * 60);
            }
            if (typeof rz.phaseRemainingSec === 'number' && Number.isFinite(rz.phaseRemainingSec)) {
              z.phaseRemainingSec = Math.max(0, Math.round(rz.phaseRemainingSec));
            } else if (openState) {
              z.phaseRemainingSec = z.remainingSec;
            } else {
              z.phaseRemainingSec = 0;
            }
            if (typeof rz.phase === 'string') z.phase = rz.phase;
            if (typeof rz.fault === 'string') z.faultCode = rz.fault;
            if (typeof rz.faultCount === 'number') z.faultCount = rz.faultCount;
            if (typeof rz.rainDetected === 'boolean') z.rainDetected = rz.rainDetected;
            if (typeof rz.smart === 'boolean' && z.hasSensor !== false) z.smartMode = rz.smart;
            if (typeof rz.dryRaw === 'number' && Number.isFinite(rz.dryRaw)) z.soilDryRaw = Math.round(rz.dryRaw);
            if (typeof rz.wetRaw === 'number' && Number.isFinite(rz.wetRaw)) z.soilWetRaw = Math.round(rz.wetRaw);

            const pending = pendingValveCmds.get(z.id);
            if (pending && openState === pending.targetOpen) {
              pendingValveCmds.delete(z.id);
              if (openState) {
                addLog('valve', `ESP32 xác nhận mở Van ${z.id} (${z.name}) — ${Math.max(1, Math.round(z.remainingSec / 60))} phút [${pending.source || 'Thủ công'}].`);
                showToast(getLang() === 'en' ? `Opened ${z.name}` : `Đã mở ${z.name}`, 'success');
              } else {
                addLog('valve', `ESP32 xác nhận đóng Van ${z.id} (${z.name}) [${pending.source || 'Thủ công'}].`);
                showToast(getLang() === 'en' ? `Closed ${z.name}` : `Đã đóng ${z.name}`);
              }
            }
          });
        }
        if (activeValveModalId !== null) {
          const mz = state.zones.find((item) => item.id === activeValveModalId);
          if (mz) {
            const dryEl = document.getElementById('modalCalDryVal');
            const wetEl = document.getElementById('modalCalWetVal');
            const badgeEl = document.getElementById('modalCalBadge');
            if (dryEl) dryEl.textContent = String(mz.soilDryRaw);
            if (wetEl) wetEl.textContent = String(mz.soilWetRaw);
            if (badgeEl) {
              const isCal = mz.soilDryRaw !== DEFAULT_SOIL_DRY_RAW || mz.soilWetRaw !== DEFAULT_SOIL_WET_RAW;
              badgeEl.textContent = isCal ? t('valveModal.calBadgeCalibrated') : t('valveModal.calBadgeDefault');
              badgeEl.className = isCal ? 'badge badge-green' : 'badge';
            }
          }
        }
        saveState();
        renderAll();
      } else if (topic.endsWith('/alert')) {
        const zNum = Number.isFinite(Number(data.zone)) ? Number(data.zone) : 0;
        const code = String(data.code || 'ESP32_ALERT');
        const isEn = getLang() === 'en';
        const zonePrefixVi = zNum > 0 ? `Van ${zNum}` : 'Toàn hệ thống';
        const zonePrefixEn = zNum > 0 ? `Valve ${zNum}` : 'System';
        const alertTextMap = {
          CAL_DRY_SAVED: isEn ? `${zonePrefixEn}: Saved dry (0%) calibration point to ESP32 NVS.` : `${zonePrefixVi}: Đã lưu mốc khô (0%) vào NVS ESP32.`,
          CAL_WET_SAVED: isEn ? `${zonePrefixEn}: Saved wet (100%) calibration point to ESP32 NVS.` : `${zonePrefixVi}: Đã lưu mốc ướt (100%) vào NVS ESP32.`,
          CAL_SAVED: isEn ? `${zonePrefixEn}: Saved 2-point soil calibration to ESP32 NVS.` : `${zonePrefixVi}: Đã lưu hiệu chuẩn 2 điểm vào NVS ESP32.`,
          CAL_RESET_DEFAULT: isEn ? `${zonePrefixEn}: Reset soil calibration to default (3200 / 1200).` : `${zonePrefixVi}: Đã đặt lại hiệu chuẩn mặc định (3200 / 1200).`,
          CAL_INVALID_RANGE: isEn ? `${zonePrefixEn}: Invalid calibration reading (must be 100–4000 and Dry ≥ Wet + 300).` : `${zonePrefixVi}: Giá trị hiệu chuẩn không hợp lệ (cần trong 100–4000 và Khô ≥ Ướt + 300).`,
          INVALID_THRESHOLD_GAP: isEn ? `${zonePrefixEn}: ESP32 rejected thresholds (min/max gap must be ≥ 10%).` : `${zonePrefixVi}: ESP32 từ chối ngưỡng ẩm (khoảng chênh phải ≥ 10%).`,
          INVALID_SYS_CONFIG: isEn ? 'ESP32 rejected system safety configuration (value out of range).' : 'ESP32 từ chối cấu hình an toàn hệ thống (giá trị vượt giới hạn).',
          NETWORK_OFFLINE: isEn ? 'ESP32 lost Wi-Fi connection (running offline).' : 'ESP32 mất kết nối Wi-Fi (đang chạy ngoại tuyến).',
          NETWORK_RESTORED: isEn ? 'ESP32 network connection restored.' : 'ESP32 đã khôi phục kết nối mạng.',
          EMERGENCY_STOP: isEn ? 'ESP32 activated Emergency Stop for all valves.' : 'ESP32 đã kích hoạt Dừng khẩn cấp toàn bộ van.',
          EMERGENCY_STOP_CLEARED: isEn ? 'ESP32 cleared Emergency Stop manually.' : 'ESP32 đã tắt Dừng khẩn cấp thủ công.',
          EMERGENCY_STOP_EXPIRED: isEn ? 'ESP32 Emergency Stop expired — resuming checks.' : 'ESP32 đã hết thời gian Dừng khẩn cấp — tự động kiểm tra lại.',
          FAULT_RESET: isEn ? `${zonePrefixEn}: Fault lock cleared on ESP32.` : `${zonePrefixVi}: Đã xóa khóa lỗi trên ESP32.`,
          ADC_LOW: isEn ? `${zonePrefixEn}: Sensor ADC too low (shorted/disconnected wire).` : `${zonePrefixVi}: Lỗi cảm biến ADC quá thấp (nghi chập/đứt dây).`,
          ADC_HIGH: isEn ? `${zonePrefixEn}: Sensor ADC too high (open/floating wire).` : `${zonePrefixVi}: Lỗi cảm biến ADC quá cao (nghi hở mạch/tuột dây).`,
          NO_MOISTURE_RISE_WARN: isEn ? `${zonePrefixEn}: Soil moisture did not rise after watering (retry scheduled).` : `${zonePrefixVi}: Độ ẩm không tăng sau khi tưới (sẽ tự thử lại).`,
          NO_MOISTURE_RISE_LOCKED: isEn ? `${zonePrefixEn}: Fault locked — moisture failed to rise twice!` : `${zonePrefixVi}: KHÓA LỖI — 2 lần tưới liên tiếp không tăng ẩm!`,
        };
        const msg = alertTextMap[code] || (zNum > 0
          ? (isEn ? `ESP32 [${code}] at Valve ${zNum}` : `ESP32 [${code}] tại Van ${zNum}`)
          : `ESP32 [${code}] (${zonePrefixVi})`);
        pushAlert(data.level || 'WARN', code, zNum, msg);
        if (alertTextMap[code]) showToast(msg);
        renderAll();
      } else if (topic.endsWith('/app/config')) {
        if (state.simMode || data.senderId === WEB_SESSION_ID) return;
        if (Array.isArray(data.zones)) {
          const prevById = new Map(state.zones.map((item) => [item.id, item]));
          state.zones = data.zones.map((cz, idx) => {
            const prev = prevById.get(cz.id);
            const hasSensor = typeof cz.hasSensor === 'boolean' ? cz.hasSensor : true;
            const relayGpio = Number(cz.relayGpio || ESP32_RELAY_GPIOS[idx % ESP32_RELAY_GPIOS.length]);
            const sensorGpio = hasSensor
              ? Number(cz.sensorGpio || ESP32_SENSOR_ADC1_GPIOS[idx % ESP32_SENSOR_ADC1_GPIOS.length])
              : null;
            const gapFixed = enforceMinGap(cz.minMoisture, cz.maxMoisture);
            const dryVal = Number(cz.soilDryRaw);
            const wetVal = Number(cz.soilWetRaw);
            const validCal =
              Number.isFinite(dryVal) &&
              Number.isFinite(wetVal) &&
              dryVal >= 100 &&
              dryVal <= 4000 &&
              wetVal >= 100 &&
              wetVal <= 4000 &&
              dryVal >= wetVal + MIN_SOIL_CAL_SPAN;
            return {
              ...structuredClone(DEFAULT_STATE.zones[0]),
              ...cz,
              minMoisture: gapFixed.minMoisture,
              maxMoisture: gapFixed.maxMoisture,
              soilDryRaw: validCal ? Math.round(dryVal) : (prev ? prev.soilDryRaw : DEFAULT_SOIL_DRY_RAW),
              soilWetRaw: validCal ? Math.round(wetVal) : (prev ? prev.soilWetRaw : DEFAULT_SOIL_WET_RAW),
              relayGpio,
              hasSensor,
              sensorGpio,
              gpioPin: `GPIO ${relayGpio}`,
              smartMode: hasSensor ? Boolean(cz.smartMode) : false,
              soilMoisture: hasSensor && prev ? prev.soilMoisture : null,
              soilRaw: hasSensor && prev ? prev.soilRaw : null,
              isOpen: prev ? prev.isOpen : false,
              remainingSec: prev ? prev.remainingSec : 0,
              phase: prev ? prev.phase : 'IDLE',
              phaseRemainingSec: prev ? prev.phaseRemainingSec : 0,
              faultCode: prev ? prev.faultCode : 'NONE',
              faultCount: prev ? prev.faultCount : 0,
              rainDetected: prev ? prev.rainDetected : false,
              simNoWaterFault: false,
            };
          });
        }
        if (Array.isArray(data.schedules)) {
          const zSet = new Set(state.zones.map((item) => item.id));
          state.schedules = data.schedules.filter((s) => zSet.has(s.zoneId));
        }
        if (data.rules && typeof data.rules === 'object') {
          state.rules = { ...state.rules, ...data.rules };
        }
        if (data.v2Config && typeof data.v2Config === 'object') {
          state.v2Config = { ...state.v2Config, ...data.v2Config };
        }
        if (typeof data.mode === 'string') state.mode = data.mode;
        if (typeof data.city === 'string') {
          const nextCity = resolveCityKey(data.city);
          const cityChanged = nextCity !== state.city;
          state.city = nextCity;
          if (cityChanged) fetchWeather();
        }
        saveState();
        rebuildCharts();
        renderAll();
        showToast(
          getLang() === 'en'
            ? `Synced configuration (${state.zones.length} valves) from EMQX!`
            : `Đã đồng bộ cấu hình (${state.zones.length} van) từ EMQX!`
        );
      } else if (topic.endsWith('/status')) {
        if (typeof data.rssi === 'number') state.esp.rssi = data.rssi;
        if (typeof data.uptime === 'number') state.esp.uptimeSec = data.uptime;
        if (data.online === false) {
          espLwtOffline = true;
          markEspOffline('LWT');
        }
      }
    } catch {
      // ignore non-JSON payloads
    }
  });

  mqttClient.on('error', (err) => {
    statusEl.textContent = 'Lỗi kết nối: ' + err.message;
    const overlay = document.getElementById('authLoginOverlay');
    if (overlay && !overlay.hidden) {
      const msg = getLang() === 'en'
        ? `Login failed: ${err.message}`
        : `Đăng nhập thất bại (kiểm tra tài khoản/mật khẩu hoặc mạng): ${err.message}`;
      disconnectMqtt();
      showAuthOverlay(msg);
    }
  });

  mqttClient.on('close', () => {
    const wasConnected = mqttConnected;
    mqttConnected = false;
    mqttConnectedAtMs = 0;
    lastEspHeartbeatMs = 0;
    pendingValveCmds.clear();
    liveWaterInflightSec = 0;
    if (!state.simMode) {
      if (state.esp.online || wasConnected) {
        markEspOffline('BROKER_CLOSED');
      } else {
        state.esp.online = false;
        state.zones.forEach((z) => {
          z.isOpen = false;
          z.remainingSec = 0;
        });
        renderEspConnectionUi();
      }
    }
    const overlay = document.getElementById('authLoginOverlay');
    const submitBtn = document.getElementById('loginSubmitBtn');
    if (overlay && !overlay.hidden && !wasConnected && submitBtn?.disabled) {
      const msg = getLang() === 'en'
        ? 'Could not connect to MQTT Broker. Please verify username and password.'
        : 'Không thể kết nối EMQX. Vui lòng kiểm tra lại tài khoản và mật khẩu.';
      disconnectMqtt();
      showAuthOverlay(msg);
    }
  });
}

// Ngắt kết nối MQTT client hiện tại và dọn dẹp trạng thái kết nối/lệnh chờ ACK.
function disconnectMqtt() {
  if (mqttClient) {
    mqttClient.end(true);
    mqttClient = null;
  }
  mqttConnected = false;
  mqttConnectedAtMs = 0;
  lastEspHeartbeatMs = 0;
  espLwtOffline = false;
  espOfflineAlerted = false;
  pendingValveCmds.clear();
  state.esp.online = false;
  liveWaterInflightSec = 0;
  if (!state.simMode) {
    state.zones.forEach((z) => {
      z.isOpen = false;
      z.remainingSec = 0;
    });
  }
  renderEspConnectionUi();
}

// ---------------- MQTT Console & Đồng bộ lịch ----------------
// Ghi một dòng thông điệp MQTT (PUB/SUB/QUEUE/SIM-PUB) vào bộ đệm console giám sát.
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

// Chuyển mảng các ngày trong tuần (CN, T2..T7) thành bitmask 7-bit gửi xuống ESP32.
function daysArrayToMask(days) {
  if (!Array.isArray(days) || days.length === 0) return 0x7f;
  const bitMap = { CN: 0, T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6 };
  let mask = 0;
  days.forEach((d) => {
    const bit = bitMap[d];
    if (bit !== undefined) mask |= 1 << bit;
  });
  return mask || 0x7f;
}

// Đóng gói tối đa 12 lịch tưới (chỉ lấy lịch thật khi ngoài chế độ mô phỏng) và gửi qua MQTT.
function publishSchedulesToEsp() {
  const sourceList = state.simMode
    ? state.schedules
    : state.schedules.filter((s) => !s.fromSim);
  const payload = sourceList.slice(0, 12).map((s) => {
    const parts = String(s.time || '06:00').split(':');
    const parsedH = Number.parseInt(parts[0], 10);
    const parsedM = Number.parseInt(parts[1], 10);
    const hour = Number.isFinite(parsedH) && parsedH >= 0 && parsedH < 24 ? parsedH : 6;
    const minute = Number.isFinite(parsedM) && parsedM >= 0 && parsedM < 60 ? parsedM : 0;
    const rawDur = Math.round(Number(s.duration) || 10);
    return {
      zone: Number(s.zoneId || 1),
      hour,
      minute,
      daysMask: daysArrayToMask(s.days),
      durationMin: Math.max(1, Math.min(120, rawDur)),
      enabled: s.enabled !== false,
    };
  });
  publishMqtt('schedule/set', payload);
}

// ---------------- Đăng nhập & Phiên kết nối MQTT ----------------
// Hiển thị màn hình đăng nhập/cấu hình broker MQTT trước khi vào bảng điều khiển thực tế.
function showAuthOverlay(errMsg = '') {
  const overlay = document.getElementById('authLoginOverlay');
  if (!overlay) return;
  const userEl = document.getElementById('loginUsername');
  const passEl = document.getElementById('loginPassword');
  const rememberEl = document.getElementById('loginRememberMe');
  const errEl = document.getElementById('loginErrorMsg');
  const submitBtn = document.getElementById('loginSubmitBtn');

  if (!errMsg) {
    if (userEl) userEl.value = '';
    if (passEl) passEl.value = '';
    if (rememberEl) rememberEl.checked = Boolean(state.rememberMe);
  }
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = t('auth.submit');
  }
  if (errEl) {
    errEl.hidden = !errMsg;
    errEl.textContent = errMsg || '';
  }
  document.body.classList.add('auth-locked');
  overlay.hidden = false;
  lucide.createIcons();
}

// Ẩn màn hình đăng nhập MQTT khi đã kết nối hoặc chuyển sang chế độ mô phỏng.
function hideAuthOverlay() {
  const overlay = document.getElementById('authLoginOverlay');
  if (!overlay) return;
  document.body.classList.remove('auth-locked');
  overlay.hidden = true;
  const errEl = document.getElementById('loginErrorMsg');
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
  const submitBtn = document.getElementById('loginSubmitBtn');
  if (submitBtn) {
    submitBtn.disabled = false;
    submitBtn.textContent = t('auth.submit');
  }
}

// Đăng xuất phiên MQTT hiện tại, ngắt kết nối broker và quay về màn hình đăng nhập.
function logoutAuth() {
  disconnectMqtt();
  state.loggedIn = false;
  state.rememberMe = false;
  state.simMode = false;
  state.mqttConfig.username = '';
  state.mqttConfig.password = '';
  try {
    sessionStorage.removeItem(SESSION_CRED_KEY);
  } catch {
    // ignore sessionStorage errors
  }
  resetLiveTelemetryForRealMode(true);
  saveState();
  rebuildCharts();
  renderAll();
  showAuthOverlay();
}
