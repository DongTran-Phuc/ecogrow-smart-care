/* =========================================================
 * MODULE 11: MÔ PHỎNG VẬT LÝ, CHUYỂN CHẾ ĐỘ & MÁY TRẠNG THÁI V2
 * Nhiệm vụ: Vận hành máy trạng thái tưới tự động v2 (xếp hàng tuần tự,
 * kiểm tra ngấm nước, chờ mưa, tránh nắng trưa, xử lý lỗi tắc van/khóa),
 * quy đổi độ ẩm mô phỏng ra ADC thô, reset/khôi phục dữ liệu khi chuyển
 * chế độ Thực tế ↔ Mô phỏng, tua nhanh mô phỏng và vòng lặp runTick.
 * ========================================================= */

// ---------------- Simulation & v2 State Machine ----------------
// Thêm cảnh báo mới vào trung tâm cảnh báo (tránh trùng lặp liên tiếp cùng loại/vùng).
function pushAlert(level, code, zoneId, message) {
  state.alerts.unshift({
    id: 'al_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6),
    time: nowTimeStr(),
    level,
    code,
    zoneId,
    message,
  });
  if (state.alerts.length > 30) state.alerts.pop();
  addLog('auto', message);
}

// Trả về nhãn hiển thị và lớp CSS tương ứng với pha máy trạng thái v2 của vùng tưới.
function getZonePhaseMeta(z) {
  const phase = z.phase || 'IDLE';
  const label = t(`phase.${phase}`) || phase;
  if (phase === 'FAULT_LOCKED') {
    return { label, pillClass: 'phase-fault', cardClass: 'is-fault' };
  }
  if (phase === 'FAULT_RETRY_WAIT' || phase === 'CHECK_INFILTRATION' || phase === 'WAIT_RAIN') {
    return { label, pillClass: 'phase-wait', cardClass: 'is-warn' };
  }
  if (phase === 'WATER_FULL' || phase === 'WATER_PRIME' || phase === 'WATER_REMAIN' || z.isOpen) {
    return { label, pillClass: 'phase-water', cardClass: 'is-open' };
  }
  if (z.rainDetected) {
    return { label: getLang() === 'en' ? 'Rain Detected' : 'Phát hiện mưa', pillClass: 'phase-rain', cardClass: '' };
  }
  return { label, pillClass: '', cardClass: '' };
}

// Kiểm tra có bất kỳ vùng nào đang bị khóa do lỗi (FAULT_LOCKED) hay không.
function isAnyZoneLockedV2() {
  return state.zones.some((z) => z.phase === 'FAULT_LOCKED');
}

// Kiểm tra có van nào đang ở trạng thái mở nước hay không.
function hasActiveOpenValveV2() {
  return state.zones.some((z) => z.isOpen);
}

// Đặt lại trạng thái lỗi và bộ đếm thử lại cho một vùng hoặc toàn bộ các vùng tưới.
function resetFaults(zoneId = null) {
  const isEn = getLang() === 'en';
  state.zones.forEach((z) => {
    if (zoneId === null || z.id === zoneId) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.faultCode = 'NONE';
      z.faultCount = 0;
      z.remainingTwoThirdsSec = 0;
      z.infiltrationFromPrime = false;
      z.simNoWaterFault = false;
      z.isOpen = false;
      z.remainingSec = 0;
      if (z.soilMoisture <= 2) z.soilMoisture = 38;
    }
  });
  publishMqtt('fault/reset', zoneId === null ? { all: true } : { zone: zoneId });
  pushAlert(
    'INFO',
    'FAULT_RESET',
    zoneId || 0,
    isEn
      ? `Fault lock cleared${zoneId ? ` for Valve ${zoneId}` : ' for all zones'}.`
      : `Đã xác nhận & mở khóa lỗi${zoneId ? ` cho Van ${zoneId}` : ' toàn hệ thống'}.`
  );
  saveState();
  renderAll();
  showToast(isEn ? 'Faults cleared!' : 'Đã reset lỗi hệ thống!');
}

// Tạo gói dữ liệu cấu hình an toàn v2 và tọa độ thành phố để gửi xuống ESP32.
function buildSystemConfigPayload() {
  const city = CITIES[resolveCityKey(state.city)] || CITIES.hanoi;
  return {
    infiltrationDelayMin: state.v2Config.infiltrationDelayMin,
    minMoistureDelta: state.v2Config.minMoistureDelta,
    waitRainMin: state.v2Config.waitRainMin,
    rainProbThreshold: state.rules.rainThreshold,
    faultRetryMin: state.v2Config.faultRetryMin,
    maxValveOnMin: state.v2Config.maxValveOnMin,
    emergencyDryPct: state.v2Config.emergencyDryPct,
    sequentialQueue: state.v2Config.sequentialQueue,
    middayGuard: Boolean(state.rules.middayGuard),
    skipRain: Boolean(state.rules.skipRain),
    hotBoost: Boolean(state.rules.hotBoost),
    coolReduce: Boolean(state.rules.coolReduce),
    lat: city.lat,
    lon: city.lon,
  };
}

// Lưu và phát cấu hình an toàn v2 (ngấm nước, chờ mưa, tránh nắng trưa...) xuống ESP32.
function syncV2ConfigToEsp() {
  const isEn = getLang() === 'en';
  const payload = buildSystemConfigPayload();
  publishMqtt('system/config', payload);
  syncAppConfigToCloud();
  addLog(
    'mqtt',
    `Đồng bộ tham số an toàn xuống ESP32 (Ngấm ${payload.infiltrationDelayMin}p, Δ≥${payload.minMoistureDelta}%, Chờ mưa ${payload.waitRainMin}p).`,
    `Synced safety config to ESP32 (Infiltration ${payload.infiltrationDelayMin}m, Δ≥${payload.minMoistureDelta}%, RainWait ${payload.waitRainMin}m).`
  );
  showToast(isEn ? 'Saved & synced safety parameters!' : 'Đã lưu & đồng bộ tham số an toàn!');
}

// Kiểm tra xem hiện có đang trong khung giờ nắng trưa gay gắt (11h–14h, >33°C) cần hoãn tưới không.
function isMiddayHeatBlocked() {
  const hour = new Date().getHours();
  return Boolean(state.rules.middayGuard && hour >= 11 && hour <= 14 && state.weather.temp > 33);
}

// Đưa một vùng tưới vào chu trình/hàng đợi tưới tự động v2 nếu đủ điều kiện an toàn.
function requestZoneCycleV2(z, durationMin = null, source = 'Tự động v2', options = {}) {
  if (!z || isEmergencyStopActive() || isAnyZoneLockedV2()) return false;
  if (z.phase !== 'IDLE') return false;
  if (!options.bypassTimeGuard && isMiddayHeatBlocked()) {
    addLog('auto', `Hoãn tưới Van ${z.id} (${z.name}): đang khung giờ trưa nắng gắt 11h–14h (${state.weather.temp}°C > 33°C) để tránh cháy lá.`);
    return false;
  }
  if (z.rainDetected) {
    addLog('auto', `Bỏ qua Van ${z.id} (${z.name}): phát hiện mưa từ cảm biến ẩm.`);
    return false;
  }
  if (!options.fixedSchedule && z.soilMoisture >= z.maxMoisture) {
    addLog('auto', `Bỏ qua Van ${z.id} (${z.name}): đất đã đủ ẩm (${Math.round(z.soilMoisture)}% ≥ ${z.maxMoisture}%).`);
    return false;
  }
  const baseMin = durationMin || z.selectedDuration || 10;
  const cappedMin = Math.min(baseMin, state.v2Config.maxValveOnMin);
  z.selectedDuration = cappedMin;
  z.fixedScheduleRun = Boolean(options.fixedSchedule);
  z.phase = 'QUEUED';
  z.phaseRemainingSec = 0;
  addLog('auto', `Đưa Van ${z.id} (${z.name}) vào hàng đợi tưới [${source}].`);
  return true;
}

// Chuyển một vùng từ hàng đợi sang pha bắt đầu tưới thực sự (có kiểm tra mưa/ngấm).
function startZoneWateringFromQueueV2(z) {
  const w = state.weather;
  const useSmart = !z.fixedScheduleRun;
  const doPrime =
    useSmart &&
    state.rules.skipRain &&
    w.rainProb >= state.rules.rainThreshold &&
    z.soilMoisture < z.minMoisture;

  const adj = computeSmartAdjustment();
  const mult = useSmart ? (adj.skip ? 1 : adj.multiplier || 1) : 1;
  const maxSec = state.v2Config.maxValveOnMin * 60;
  const totalSec = Math.min(maxSec, Math.max(120, Math.round(z.selectedDuration * 60 * mult)));

  z.moistureBefore = z.soilMoisture;
  z.isOpen = true;
  if (doPrime) {
    const primeSec = Math.max(120, Math.round(totalSec / 3));
    z.remainingTwoThirdsSec = Math.max(0, totalSec - primeSec);
    z.remainingSec = primeSec;
    z.phase = 'WATER_PRIME';
    z.phaseRemainingSec = primeSec;
    addLog(
      'valve',
      `Van ${z.id} (${z.name}): Tưới mồi 1/3 (${Math.round(primeSec / 60)}p) vì dự báo mưa ${w.rainProb}% + đất khô ${Math.round(z.soilMoisture)}%.`
    );
  } else {
    z.remainingTwoThirdsSec = 0;
    z.remainingSec = totalSec;
    z.phase = 'WATER_FULL';
    z.phaseRemainingSec = totalSec;
    addLog('valve', `Mở Van ${z.id} (${z.name}) — ${Math.round(totalSec / 60)} phút.`);
  }
}

// Cập nhật mô phỏng độ ẩm, lưu lượng và chuyển pha máy trạng thái v2 của một vùng sau dt giây.
function advanceZoneV2BySeconds(z, dtSec) {
  if (!z) return;
  const cfg = state.v2Config;

  if (z.isOpen) {
    z.remainingSec = Math.max(0, z.remainingSec - dtSec);
    z.phaseRemainingSec = z.remainingSec;

    if (state.simMode) {
      recordSimWateringSec(z.id, dtSec);
      if (!z.simNoWaterFault) {
        if (z.hasSensor !== false && typeof z.soilMoisture === 'number') {
          const gain = Math.min(25, dtSec * 0.14);
          z.soilMoisture = Math.min(95, Math.round((z.soilMoisture + gain) * 10) / 10);
        }
      }
    }

    const hitMax =
      state.mode !== 'manual' &&
      z.hasSensor !== false &&
      z.smartMode &&
      typeof z.soilMoisture === 'number' &&
      z.soilMoisture >= z.maxMoisture;
    if (z.remainingSec <= 0 || hitMax) {
      const prevPhase = z.phase;
      z.isOpen = false;
      z.remainingSec = 0;

      if (prevPhase === 'WATER_REMAIN' || z.hasSensor === false) {
        z.phase = 'IDLE';
        z.phaseRemainingSec = 0;
        z.remainingTwoThirdsSec = 0;
        z.faultCount = 0;
        z.faultCode = 'NONE';
        addLog(
          'valve',
          z.hasSensor === false
            ? `Van ${z.id} hoàn tất chu kỳ theo lịch.`
            : `Van ${z.id} hoàn tất xả nốt 2/3 chu kỳ.`
        );
      } else {
        z.infiltrationFromPrime = prevPhase === 'WATER_PRIME';
        z.phase = 'CHECK_INFILTRATION';
        z.phaseRemainingSec = cfg.infiltrationDelayMin * 60;
        addLog('auto', `Van ${z.id} đóng van — Bắt đầu chờ ngấm ${cfg.infiltrationDelayMin}p để kiểm tra ΔMoisture.`);
      }
    }
    return;
  }

  if (z.phase === 'CHECK_INFILTRATION') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.phaseRemainingSec <= 0) {
      const delta = z.soilMoisture - (z.moistureBefore || 0);
      if (delta < cfg.minMoistureDelta) {
        z.faultCount = (z.faultCount || 0) + 1;
        if (z.faultCount === 1) {
          z.faultCode = 'NO_MOISTURE_RISE_WARN';
          z.phase = 'FAULT_RETRY_WAIT';
          z.phaseRemainingSec = cfg.faultRetryMin * 60;
          z.remainingTwoThirdsSec = 0;
          pushAlert(
            'WARN',
            'NO_MOISTURE_RISE_WARN',
            z.id,
            `Cảnh báo Van ${z.id}: sau ${cfg.infiltrationDelayMin}p độ ẩm chỉ tăng ${delta.toFixed(1)}% (< ${cfg.minMoistureDelta}%). Sẽ tự thử lại sau ${cfg.faultRetryMin}p.`
          );
        } else {
          z.faultCode = 'NO_MOISTURE_RISE_LOCKED';
          z.phase = 'FAULT_LOCKED';
          z.phaseRemainingSec = 0;
          z.remainingTwoThirdsSec = 0;
          state.zones.forEach((other) => {
            other.isOpen = false;
            other.remainingSec = 0;
            if (other.phase === 'QUEUED') other.phase = 'IDLE';
          });
          pushAlert(
            'LOCKED',
            'NO_MOISTURE_RISE_LOCKED',
            z.id,
            `KHÓA LỖI Van ${z.id}: thử lại lần 2 vẫn không tăng ẩm! Hệ thống đã ngắt toàn bộ van, vui lòng kiểm tra nguồn nước/van/ống/cảm biến.`
          );
        }
      } else {
        z.faultCount = 0;
        z.faultCode = 'NONE';
        if (z.infiltrationFromPrime) {
          if (z.soilMoisture >= z.maxMoisture) {
            z.phase = 'IDLE';
            z.phaseRemainingSec = 0;
            z.remainingTwoThirdsSec = 0;
            addLog('auto', `Van ${z.id}: đất đã đạt ngưỡng ẩm (${Math.round(z.soilMoisture)}%), hủy 2/3 còn lại.`);
          } else {
            z.phase = 'WAIT_RAIN';
            z.phaseRemainingSec = cfg.waitRainMin * 60;
            addLog('auto', `Van ${z.id}: ΔMoisture đạt +${delta.toFixed(1)}% — Chờ mưa tối đa ${cfg.waitRainMin}p (Rain Headroom).`);
          }
        } else {
          z.phase = 'IDLE';
          z.phaseRemainingSec = 0;
        }
      }
    }
  } else if (z.phase === 'WAIT_RAIN') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.soilMoisture >= z.maxMoisture) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Van ${z.id}: Mưa thật đã tới (${Math.round(z.soilMoisture)}%) — Hủy 2/3 còn lại.`);
    } else if (state.weather.rainProb < state.rules.rainThreshold) {
      const remSec = z.remainingTwoThirdsSec || Math.max(120, Math.round((z.selectedDuration * 60 * 2) / 3));
      z.remainingTwoThirdsSec = 0;
      if (cfg.sequentialQueue && hasActiveOpenValveV2()) {
        z.phase = 'QUEUED';
        z.phaseRemainingSec = remSec;
      } else {
        z.isOpen = true;
        z.remainingSec = remSec;
        z.phase = 'WATER_REMAIN';
        z.phaseRemainingSec = remSec;
        addLog('valve', `Van ${z.id}: % mưa hạ còn ${state.weather.rainProb}% — Xả sớm 2/3 còn lại (${Math.round(remSec / 60)}p).`);
      }
    } else if (z.phaseRemainingSec <= 0) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Van ${z.id}: Hết ${cfg.waitRainMin}p mà dự báo mưa vẫn cao (${state.weather.rainProb}%) — Dừng ở 1/3 để chừa khoảng trống đón mưa (Rain Headroom).`);
    }
  } else if (z.phase === 'FAULT_RETRY_WAIT') {
    z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - dtSec);
    if (z.phaseRemainingSec <= 0) {
      z.phase = 'QUEUED';
      z.phaseRemainingSec = 0;
      addLog('auto', `Van ${z.id}: Hết ${cfg.faultRetryMin}p chờ — Tự động chạy thử lại lần 2.`);
    }
  }
}

// Điều phối các vùng đang chờ trong hàng đợi theo chế độ tưới tuần tự hoặc song song.
function dispatchQueuedZonesV2() {
  if (isEmergencyStopActive() || isAnyZoneLockedV2()) return;
  state.zones.forEach((z) => {
    if (z.phase !== 'QUEUED') return;

    const isWetEnough =
      z.hasSensor !== false &&
      !z.fixedScheduleRun &&
      typeof z.soilMoisture === 'number' &&
      z.soilMoisture >= z.maxMoisture;
    const isMiddayBlocked =
      !z.fixedScheduleRun &&
      isMiddayHeatBlocked() &&
      (z.hasSensor === false || z.soilMoisture > state.v2Config.emergencyDryPct);

    if (z.rainDetected || isWetEnough || isMiddayBlocked) {
      z.phase = 'IDLE';
      z.phaseRemainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      addLog('auto', `Hủy lệnh chờ Van ${z.id} (${z.name}): điều kiện hiện tại không cần/không an toàn để tưới.`);
      return;
    }

    if (state.v2Config.sequentialQueue && hasActiveOpenValveV2()) return;

    if (z.phaseRemainingSec > 0 && z.remainingTwoThirdsSec === 0) {
      z.isOpen = true;
      z.remainingSec = z.phaseRemainingSec;
      z.phase = 'WATER_REMAIN';
      addLog('valve', `Van ${z.id}: Tiếp tục tưới phần còn lại (${Math.ceil(z.phaseRemainingSec / 60)}p) từ hàng đợi.`);
    } else {
      startZoneWateringFromQueueV2(z);
    }
  });
}

// Tua nhanh thời gian mô phỏng để kiểm thử nhanh chu kỳ tưới, ngấm nước và phát hiện lỗi.
function fastForwardSim(minutes) {
  if (!state.simMode) return;
  const totalSec = minutes * 60;
  const stepSec = 15;
  for (let s = 0; s < totalSec; s += stepSec) {
    state.esp.uptimeSec += stepSec;
    if (state.emergencyStopUntil > 0) {
      state.emergencyStopUntil -= stepSec * 1000;
      if (Date.now() >= state.emergencyStopUntil) {
        clearEmergencyStop(true);
      }
      continue;
    }
    state.zones.forEach((z) => advanceZoneV2BySeconds(z, stepSec));
    dispatchQueuedZonesV2();
  }
  recordSimHourlyMoisture();
  saveState();
  updateChartsData();
  renderHistoryToolbarAndPills();
  renderAll();
  showToast(getLang() === 'en' ? `Fast-forwarded +${minutes} min` : `Đã tua nhanh giả lập +${minutes} phút`);
}

// Vòng lặp chính chạy mỗi giây: cập nhật đồng hồ, heartbeat ESP32, lịch tưới, mô phỏng và biểu đồ.
function runTick() {
  const nowMs = Date.now();
  const dtSec = Math.max(0.2, Math.min(10, (nowMs - lastWaterTickMs) / 1000));
  lastWaterTickMs = nowMs;
  state.esp.uptimeSec += 1;

  if (state.emergencyStopUntil > 0 && nowMs >= state.emergencyStopUntil) {
    clearEmergencyStop(true);
  }

  const emergencyActive = isEmergencyStopActive();

  if (state.simMode) {
    if (emergencyActive) {
      if (!document.hidden && !isThemeTransitioning) {
        updateLiveTelemetryDom();
        renderFaultBanner();
      }
      return;
    }
    state.zones.forEach((z) => {
      advanceZoneV2BySeconds(z, dtSec);
      if (z.hasSensor !== false && typeof z.soilMoisture === 'number' && !z.isOpen && z.phase === 'IDLE' && Math.random() < 0.06) {
        z.soilMoisture = Math.max(15, Math.round((z.soilMoisture - 0.1) * 10) / 10);
      }
      if (z.rainDetected && typeof z.soilMoisture === 'number' && z.soilMoisture < z.minMoisture) {
        z.rainDetected = false;
      }
    });

    if (state.mode !== 'manual' && !isAnyZoneLockedV2()) {
      // Outside schedules: emergency dry rescue (<= 25%) bypasses midday guard to save roots immediately
      state.zones.forEach((z) => {
        if (z.phase === 'IDLE' && !z.isOpen && !z.rainDetected) {
          if (hasValidSoilReading(z) && z.soilMoisture <= state.v2Config.emergencyDryPct) {
            requestZoneCycleV2(z, z.selectedDuration, 'Khô khẩn cấp', {
              bypassTimeGuard: true,
              fixedSchedule: !z.smartMode,
            });
          }
        }
      });

      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dayMap = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
      const today = dayMap[now.getDay()];
      const key = `${today}_${hhmm}`;
      if (key !== lastScheduleTriggerKey) {
        lastScheduleTriggerKey = key;
        state.schedules.forEach((s) => {
          if (s.enabled && s.time === hhmm && s.days.includes(today)) {
            const z = state.zones.find((item) => item.id === s.zoneId);
            if (!z) return;
            requestZoneCycleV2(
              z,
              s.duration,
              z.smartMode ? 'Lịch Thông minh' : 'Lịch cố định',
              { fixedSchedule: !z.smartMode }
            );
          }
        });
      }
    }

    dispatchQueuedZonesV2();
    if (nowMs - lastChartRefreshMs >= 5000) {
      lastChartRefreshMs = nowMs;
      recordSimHourlyMoisture();
      updateChartsData();
    }
  } else {
    // Check live ESP32 heartbeat & initial probe timeout (never auto-switch to simulation)
    if (mqttConnected && state.esp.online && lastEspHeartbeatMs > 0 && nowMs - lastEspHeartbeatMs >= ESP_HEARTBEAT_TIMEOUT_MS) {
      markEspOffline('TIMEOUT');
    } else if (
      mqttConnected &&
      !state.esp.online &&
      !espLwtOffline &&
      !espOfflineAlerted &&
      mqttConnectedAtMs > 0 &&
      nowMs - mqttConnectedAtMs >= ESP_INITIAL_PROBE_MS
    ) {
      markEspOffline('PROBE_TIMEOUT');
    }

    // Expire unacknowledged valve commands and revert UI toggle back to actual ESP32 state
    let cmdTimedOut = false;
    pendingValveCmds.forEach((pending, zId) => {
      if (nowMs - pending.sentAt >= VALVE_CMD_ACK_TIMEOUT_MS) {
        pendingValveCmds.delete(zId);
        cmdTimedOut = true;
      }
    });
    if (cmdTimedOut) {
      showToast(t('valve.ackTimeoutToast'), 'error');
      renderAll();
    }

    // Connected to real ESP32: track smooth inflight seconds without rounding drift (authoritative total comes from /history/d/<DD>)
    let anyOpen = false;
    if (!emergencyActive) {
      state.zones.forEach((z) => {
        if (z.isOpen) {
          if (z.remainingSec > 0) z.remainingSec = Math.max(0, z.remainingSec - Math.round(dtSec));
          if (mqttConnected && state.esp.online) {
            liveWaterInflightSec += dtSec;
            anyOpen = true;
          }
        } else if (
          z.phaseRemainingSec > 0 &&
          (z.phase === 'CHECK_INFILTRATION' || z.phase === 'WAIT_RAIN' || z.phase === 'FAULT_RETRY_WAIT')
        ) {
          z.phaseRemainingSec = Math.max(0, z.phaseRemainingSec - Math.round(dtSec));
        }
      });
    }
    if (anyOpen && nowMs - lastChartRefreshMs >= 5000) {
      lastChartRefreshMs = nowMs;
      updateChartsData();
    }
    if (!document.hidden && !isThemeTransitioning) {
      renderEspConnectionUi(nowMs);
    }
  }

  if (!document.hidden && !isThemeTransitioning) {
    updateLiveTelemetryDom();
    renderFaultBanner();
  }
}

// ---------------- Chuyển đổi chế độ Thực tế ↔ Mô phỏng ----------------
// Quy đổi phần trăm độ ẩm mô phỏng thành giá trị ADC thô theo thông số hiệu chuẩn khô/ướt.
function simRawFromZone(zone) {
  const dry = Number(zone?.soilDryRaw) || DEFAULT_SOIL_DRY_RAW;
  const wet = Number(zone?.soilWetRaw) || DEFAULT_SOIL_WET_RAW;
  const pct = typeof zone?.soilMoisture === 'number' ? Math.max(0, Math.min(100, zone.soilMoisture)) : 50;
  return Math.round(dry - ((dry - wet) * pct) / 100);
}

// Đặt lại toàn bộ dữ liệu cảm biến/trạng thái van trực tiếp khi chuyển về chế độ thực tế.
function resetLiveTelemetryForRealMode(clearZones = false) {
  state.esp.online = false;
  state.esp.rssi = null;
  state.esp.uptimeSec = 0;
  lastEspHeartbeatMs = 0;
  espLwtOffline = false;
  espOfflineAlerted = false;
  espOfflineReason = 'PROBE_TIMEOUT';
  pendingValveCmds.clear();
  state.alerts = [];
  liveWaterInflightSec = 0;
  lastWaterTickMs = Date.now();
  if (clearZones) {
    realHistoryByDate = {};
    try {
      localStorage.removeItem(HISTORY_REAL_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    state.zones = [];
    state.schedules = [];
    return;
  }
  state.zones.forEach((z) => {
    z.soilMoisture = null;
    z.isOpen = false;
    z.remainingSec = 0;
    z.phase = 'IDLE';
    z.phaseRemainingSec = 0;
    z.faultCode = 'NONE';
    z.faultCount = 0;
    z.rainDetected = false;
    z.simNoWaterFault = false;
    if (z.hasSensor === false) {
      z.smartMode = false;
      ensureDefaultSchedulesForZone(z);
    }
  });
}

// Khôi phục danh sách vùng tưới và lịch mẫu mặc định khi bật chế độ mô phỏng mà dữ liệu trống.
function restoreSimDefaultsIfEmpty() {
  if (state.esp.rssi == null) {
    state.esp.rssi = DEFAULT_STATE.esp.rssi;
  }
  if (state.zones.length === 0) {
    state.zones = structuredClone(DEFAULT_STATE.zones);
  }
  state.zones.forEach((z, idx) => {
    if (z.hasSensor !== false && (typeof z.soilMoisture !== 'number' || Number.isNaN(z.soilMoisture))) {
      const def = DEFAULT_STATE.zones[idx];
      z.soilMoisture = def ? def.soilMoisture : 50;
    }
  });
}
