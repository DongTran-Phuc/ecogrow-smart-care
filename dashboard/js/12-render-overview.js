/* =========================================================
 * MODULE 12: HIỂN THỊ TỔNG QUAN, CÀI ĐẶT, NHẬT KÝ & MQTT
 * Nhiệm vụ: Render trang Tổng quan (KPI, thẻ cảm biến, banner lỗi,
 * trung tâm cảnh báo), trang Cài đặt, Nhật ký hoạt động, bảng giám sát
 * MQTT và hàm điều phối renderAll().
 * ========================================================= */

// ---------------- Rendering ----------------
// Kiểm tra vùng có cảm biến độ ẩm và đang trả về số đọc hợp lệ (0–100%) hay không.
function hasValidSoilReading(zone) {
  return (
    zone.hasSensor !== false &&
    typeof zone.soilMoisture === 'number' &&
    !Number.isNaN(zone.soilMoisture) &&
    (state.simMode || (zone.faultCode !== 'ADC_LOW' && zone.faultCode !== 'ADC_HIGH'))
  );
}

// Định dạng phần trăm độ ẩm đất để hiển thị (trả về '--' nếu chưa có số đo).
function formatSoilPct(zone) {
  return hasValidSoilReading(zone) ? `${Math.round(zone.soilMoisture)}%` : '--';
}

// Trả về giá trị phần trăm độ rộng thanh tiến trình độ ẩm đất (0 khi mất tín hiệu).
function getSoilBarPct(zone) {
  return hasValidSoilReading(zone) ? Math.min(100, Math.max(0, Math.round(zone.soilMoisture))) : 0;
}

// Xác định trạng thái cảm biến độ ẩm của vùng (không gắn, mất tín hiệu, khô, tối ưu, ẩm).
function getZoneSensorStatus(zone) {
  const isEn = getLang() === 'en';
  if (zone.hasSensor === false) {
    return { label: isEn ? 'No sensor' : 'Không có cảm biến', badgeClass: 'badge-outline' };
  }
  if (!state.simMode && (zone.faultCode === 'ADC_LOW' || zone.faultCode === 'ADC_HIGH')) {
    return { label: isEn ? 'No sensor' : 'Chưa cắm cảm biến', badgeClass: 'badge-outline' };
  }
  if (!hasValidSoilReading(zone)) {
    return { label: isEn ? 'Waiting data' : 'Chờ dữ liệu', badgeClass: 'badge-outline' };
  }
  const m = Math.round(zone.soilMoisture);
  if (m < zone.minMoisture) {
    return { label: t('status.dry'), badgeClass: 'badge-amber' };
  }
  if (m > zone.maxMoisture) {
    return { label: t('status.high'), badgeClass: 'badge-cyan' };
  }
  return { label: t('status.ideal'), badgeClass: 'badge-green' };
}

// Hiển thị hoặc ẩn banner cảnh báo lỗi nghiêm trọng (tắc van, đứt dây, khóa hệ thống).
function renderFaultBanner() {
  const banner = document.getElementById('globalFaultBanner');
  if (!banner) return;
  const locked = state.zones.filter((z) => z.phase === 'FAULT_LOCKED');
  const warn = state.zones.filter((z) => z.phase === 'FAULT_RETRY_WAIT');
  const affected = locked.length > 0 ? locked : warn;
  if (affected.length === 0) {
    banner.hidden = true;
    return;
  }
  const isEn = getLang() === 'en';
  const names = affected.map((z) => getZoneDisplayName(z)).join(', ');
  const titleEl = document.getElementById('globalFaultTitle');
  const descEl = document.getElementById('globalFaultDesc');
  if (locked.length > 0) {
    titleEl.textContent = isEn
      ? `LOCKED FAULT (${names})`
      : `KHÓA AN TOÀN DO LỖI (${names})`;
    descEl.textContent = isEn
      ? 'Check water supply, solenoid valve, pipe, or soil sensor wiring, then click Reset Fault.'
      : 'Hệ thống đã ngắt van. Vui lòng kiểm tra nguồn nước, van, đường ống hoặc dây cảm biến rồi bấm Reset lỗi.';
  } else {
    titleEl.textContent = isEn
      ? `Warning: Moisture did not rise (${names})`
      : `Cảnh báo: Không thấy tăng ẩm sau tưới (${names})`;
    descEl.textContent = isEn
      ? `Auto-retrying in ${Math.ceil((affected[0].phaseRemainingSec || 0) / 60)} min.`
      : `Đang chờ tự thử lại lần 2 sau ${Math.ceil((affected[0].phaseRemainingSec || 0) / 60)} phút.`;
  }
  banner.hidden = false;
}

// Render danh sách các cảnh báo gần nhất trong trung tâm cảnh báo trên Tổng quan.
function renderAlertsCenter() {
  const list = document.getElementById('alertsCenterList');
  if (!list) return;
  const isEn = getLang() === 'en';
  if (!state.alerts || state.alerts.length === 0) {
    list.innerHTML = `<div class="mini-item"><span class="muted">${isEn ? 'No active alerts or faults.' : 'Không có cảnh báo hoặc lỗi thiết bị nào.'}</span></div>`;
    return;
  }
  list.innerHTML = state.alerts
    .slice(0, 6)
    .map((al) => {
      const cls =
        al.level === 'LOCKED'
          ? 'badge-amber'
          : al.level === 'WARN'
          ? 'badge-amber'
          : 'badge-green';
      const styleAttr =
        al.level === 'LOCKED'
          ? 'style="background:var(--danger-soft);color:var(--danger);border-color:rgba(239,68,68,0.4)"'
          : '';
      return `
      <div class="mini-item alert-row-item">
        <div>
          <span class="badge ${cls} alert-badge-tag" ${styleAttr}>${escapeHtml(al.level)}</span>
          <strong style="margin-left:0.4rem">${escapeHtml(al.code)}</strong>
          <div class="muted" style="margin-top:0.2rem">${escapeHtml(formatAlertText(al))}</div>
        </div>
        <span class="muted">${escapeHtml(al.time)}</span>
      </div>`;
    })
    .join('');
}

// Render các thẻ hiển thị độ ẩm và trạng thái cảm biến của từng vùng tưới.
function renderZoneSensors() {
  const container = document.getElementById('zoneSensorsGrid');
  if (!container) return;

  if (state.zones.length === 0) {
    container.innerHTML = `<p class="muted" style="margin:0">${getLang() === 'en' ? 'No valves configured yet.' : 'Chưa cấu hình van nào.'}</p>`;
    return;
  }

  container.innerHTML = state.zones
    .map((z) => {
      const mText = formatSoilPct(z);
      const barPct = getSoilBarPct(z);
      const st = getZoneSensorStatus(z);
      const pm = getZonePhaseMeta(z);
      return `
      <div class="zone-sensor-card ${pm.cardClass}" id="zoneSensorCard-${z.id}">
        <div class="zone-sensor-top">
          <div class="zone-sensor-name">${escapeHtml(getZoneDisplayName(z))}</div>
          <span class="badge ${st.badgeClass}" id="zoneSensorStatus-${z.id}">${st.label}</span>
        </div>
        <div class="zone-phase-row">
          <span class="phase-pill ${pm.pillClass}" id="zonePhasePill-${z.id}">${escapeHtml(pm.label)}</span>
          ${
            z.phase === 'FAULT_LOCKED'
              ? `<button type="button" class="btn btn-emergency btn-reset-mini" data-reset-zone-fault="${z.id}">${t('action.reset')}</button>`
              : ''
          }
        </div>
        <div class="zone-sensor-reading">
          <span class="zone-sensor-val" id="zoneSensorVal-${z.id}">${mText}</span>
          <span class="muted">${z.smartMode ? t('mode.smartShort') : t('mode.schedShort')}</span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" id="zoneSensorBar-${z.id}" style="width:${barPct}%"></div>
        </div>
        <div class="zone-sensor-foot">
          <span>${t('status.threshold')}: <strong>${z.minMoisture}%–${z.maxMoisture}%</strong></span>
        </div>
      </div>`;
    })
    .join('');

  container.querySelectorAll('[data-reset-zone-fault]').forEach((btn) => {
    btn.addEventListener('click', () => resetFaults(Number(btn.dataset.resetZoneFault)));
  });
}

// Cập nhật nhanh các con số telemetry (độ ẩm, lưu lượng, đếm ngược van) mà không dựng lại toàn bộ DOM.
function updateLiveTelemetryDom() {
  updateEmergencyStopBtnDom();
  const openCount = state.zones.filter((z) => z.isOpen).length;

  const badge = document.getElementById('activeValvesBadge');
  badge.textContent = openCount;
  badge.classList.toggle('visible', openCount > 0);

  const locale = getLang() === 'en' ? 'en-US' : 'vi-VN';
  document.getElementById('currentDateTime').textContent = new Date().toLocaleString(locale, {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  // Update per-zone sensor cards & valve countdowns without full DOM rebuild
  state.zones.forEach((z) => {
    const mText = formatSoilPct(z);
    const barPct = getSoilBarPct(z);
    const st = getZoneSensorStatus(z);

    const pm = getZonePhaseMeta(z);
    const zCard = document.getElementById(`zoneSensorCard-${z.id}`);
    if (zCard) {
      zCard.className = `zone-sensor-card ${pm.cardClass}`.trim();
    }
    const zPill = document.getElementById(`zonePhasePill-${z.id}`);
    if (zPill) {
      zPill.className = `phase-pill ${pm.pillClass}`.trim();
      zPill.textContent =
        !z.isOpen && z.phaseRemainingSec > 0
          ? `${pm.label} (${formatCountdown(z.phaseRemainingSec)})`
          : pm.label;
    }

    const zVal = document.getElementById(`zoneSensorVal-${z.id}`);
    if (zVal) zVal.textContent = mText;
    const zBar = document.getElementById(`zoneSensorBar-${z.id}`);
    if (zBar) zBar.style.width = `${barPct}%`;
    const zSt = document.getElementById(`zoneSensorStatus-${z.id}`);
    if (zSt) {
      zSt.textContent = st.label;
      zSt.className = `badge ${st.badgeClass}`;
    }

    const isPending = pendingValveCmds.has(z.id);
    const timerEl = document.getElementById(`valveTimer-${z.id}`);
    if (timerEl) {
      timerEl.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? `${t('status.remaining')} ${formatCountdown(z.remainingSec)}`
        : t('status.closed');
    }
    const moistEl = document.getElementById(`valveMoist-${z.id}`);
    if (moistEl) moistEl.textContent = mText;
    const barEl = document.getElementById(`valveBar-${z.id}`);
    if (barEl) barEl.style.width = `${barPct}%`;

    const modalTimerEl = document.getElementById(`modalValveTimer-${z.id}`);
    if (modalTimerEl) {
      modalTimerEl.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? `${t('status.remaining')} ${formatCountdown(z.remainingSec)}`
        : t('status.closed');
    }
    const modalMoistEl = document.getElementById(`modalValveMoist-${z.id}`);
    if (modalMoistEl) modalMoistEl.textContent = mText;
    const modalBarEl = document.getElementById(`modalValveBar-${z.id}`);
    if (modalBarEl) modalBarEl.style.width = `${barPct}%`;

    const qvRow = document.getElementById(`quickValveRow-${z.id}`);
    if (qvRow) {
      qvRow.classList.toggle('is-open', Boolean(z.isOpen));
      qvRow.classList.toggle('is-pending', isPending);
    }
    const qvMoist = document.getElementById(`quickValveMoist-${z.id}`);
    if (qvMoist) qvMoist.textContent = mText;
    const qvTimer = document.getElementById(`quickValveTimer-${z.id}`);
    if (qvTimer) {
      qvTimer.textContent = isPending
        ? t('valve.sending')
        : z.isOpen
        ? formatCountdown(z.remainingSec)
        : t('status.closedShort');
      qvTimer.className = `badge ${isPending ? 'badge-amber' : z.isOpen ? 'badge-green' : 'badge-outline'}`;
    }
    const qvToggle = document.getElementById(`quickValveToggle-${z.id}`);
    if (qvToggle && !isPending && qvToggle.checked !== Boolean(z.isOpen)) {
      qvToggle.checked = Boolean(z.isOpen);
    }
  });
}

// Render toàn bộ giao diện trang Tổng quan (KPI, thẻ van nhanh, tóm tắt thời tiết, cảnh báo).
function renderOverview() {
  const adj = computeSmartAdjustment();
  const isNightNow = state.weather.isDay === false;
  const wIconInfo = weatherCodeToVi(state.weather.code);
  const skyClass = getWeatherSkyClass(state.weather.code, !isNightNow);
  applyWeatherSkyClass(document.getElementById('smartBanner'), skyClass);

  const forecast = getEffectiveDailyForecast();
  const today = forecast[0];
  const rangeStr = today ? `${today.tMin}° / ${today.tMax}°` : '';

  document.getElementById('bannerCityBadge').textContent = getCityName(state.city);
  const bigTempEl = document.getElementById('bannerBigTemp');
  if (bigTempEl) bigTempEl.textContent = `${Math.round(Number(state.weather.temp) || 0)}°`;
  document.getElementById('bannerMultiplierBadge').textContent = `${t('weather.factor')} ${adj.badge}`;
  document.getElementById('bannerWeatherSummary').textContent = rangeStr ? `${wIconInfo.text}  ${rangeStr}` : wIconInfo.text;
  document.getElementById('bannerDecisionText').textContent = adj.reason;

  const iconEl = document.getElementById('bannerWeatherIcon');
  if (iconEl) iconEl.innerHTML = renderWeatherGlyphSvg(state.weather.code, isNightNow, 34);

  const bannerRainEl = document.getElementById('bannerRainVal');
  if (bannerRainEl) bannerRainEl.textContent = `${state.weather.rainProb}%`;
  const bannerWindEl = document.getElementById('bannerWindVal');
  if (bannerWindEl) bannerWindEl.textContent = `${state.weather.windSpeed} km/h`;
  const bannerHumEl = document.getElementById('bannerHumVal');
  if (bannerHumEl) bannerHumEl.textContent = `${Math.round(state.sensors.airHum)}%`;

  const stripEl = document.getElementById('bannerHourlyStrip');
  if (stripEl) {
    const hourly = getEffectiveHourlyWeather().slice(0, 12);
    stripEl.innerHTML = hourly
      .map(
        (h, idx) => `
      <div class="banner-hour-item${idx === 0 ? ' is-now' : ''}">
        <span class="banner-hour-time">${idx === 0 ? t('weather.now') : escapeHtml(h.hourLabel)}</span>
        <span class="banner-hour-glyph">${renderWeatherGlyphSvg(h.code, h.isDay === false, 24)}</span>
        <strong class="banner-hour-temp">${h.temp}°</strong>
        ${(Number(h.rainProb) || 0) >= 20 ? `<span class="banner-hour-rain">${Math.round(h.rainProb)}%</span>` : ''}
      </div>`
      )
      .join('');
  }

  renderZoneSensors();

  // Quick valves
  const qvContainer = document.getElementById('quickValvesList');
  if (state.zones.length === 0) {
    qvContainer.innerHTML = `<p class="muted" style="margin:0">${getLang() === 'en' ? 'No valves yet. Go to Valve Control to add one.' : 'Chưa có van nào. Vào Điều khiển van để thêm.'}</p>`;
  } else {
    qvContainer.innerHTML = state.zones
      .map(
        (z) => {
          const isPending = pendingValveCmds.has(z.id);
          return `
      <div class="quick-valve-row ${z.isOpen ? 'is-open' : ''} ${isPending ? 'is-pending' : ''}" id="quickValveRow-${z.id}">
        <div class="qv-left">
          <span class="qv-dot"></span>
          <div>
            <div class="qv-name">${escapeHtml(getZoneDisplayName(z))}</div>
            <div class="qv-meta">${z.hasSensor === false ? (getLang() === 'en' ? 'No sensor' : 'Không cảm biến') : `${t('status.soilMoisture')}: <strong id="quickValveMoist-${z.id}">${formatSoilPct(z)}</strong>`} • ${t('status.threshold')} ${z.minMoisture}%–${z.maxMoisture}%</div>
          </div>
        </div>
        <div class="qv-right">
          <span class="badge ${isPending ? 'badge-amber' : z.isOpen ? 'badge-green' : 'badge-outline'}" id="quickValveTimer-${z.id}">${isPending ? t('valve.sending') : z.isOpen ? formatCountdown(z.remainingSec) : t('status.closedShort')}</span>
          <label class="switch">
            <input type="checkbox" id="quickValveToggle-${z.id}" aria-label="${escapeHtml(getZoneDisplayName(z))}" ${z.isOpen ? 'checked' : ''} ${isPending ? 'disabled' : ''} data-quick-valve="${z.id}" />
            <span class="slider"></span>
          </label>
        </div>
      </div>`;
        }
      )
      .join('');
  }

  qvContainer.querySelectorAll('[data-quick-valve]').forEach((el) => {
    el.addEventListener('change', (e) => {
      toggleValve(Number(e.target.dataset.quickValve), e.target.checked, null, 'Thủ công');
    });
  });

  // Overview schedules
  const osList = document.getElementById('overviewSchedulesList');
  const activeScheds = state.schedules
    .filter((s) => s.enabled)
    .slice()
    .sort((a, b) => a.time.localeCompare(b.time) || a.zoneId - b.zoneId)
    .slice(0, 4);
  if (activeScheds.length === 0) {
    osList.innerHTML = `<p class="muted" style="margin:0">${t('sched.empty')}</p>`;
  } else {
    osList.innerHTML = activeScheds
      .map((s) => {
        const z = state.zones.find((item) => item.id === s.zoneId);
        return `
        <div class="mini-item">
          <div>
            <strong>${s.time}</strong> — ${escapeHtml(z ? getZoneDisplayName(z) : `${t('status.valvePrefix')} ${s.zoneId}`)}
            <div class="muted">${formatDaysCompact(s.days)} • ${s.duration} ${t('status.minute')}</div>
          </div>
          <span class="badge badge-green">${t('status.enabled')}</span>
        </div>`;
      })
      .join('');
  }

  // Overview logs
  const olList = document.getElementById('overviewLogsList');
  olList.innerHTML = state.logs
    .slice(0, 4)
    .map(
      (l) => `
      <div class="mini-item">
        <span>${escapeHtml(formatLogText(l))}</span>
        <span class="muted">${l.time}</span>
      </div>`
    )
    .join('');

  renderFaultBanner();
  renderAlertsCenter();
  lucide.createIcons();
}

// Trả về nhãn hiển thị chế độ vận hành tổng thể (Thủ công/Tự động/Lịch/Tùy chỉnh).
function getGlobalModeDisplayLabel() {
  if (state.mode === 'manual') return t('mode.manual');
  const allSmart = state.zones.every((z) => z.smartMode);
  const allSched = state.zones.every((z) => !z.smartMode);
  if (allSmart) return t('mode.auto');
  if (allSched) return t('mode.schedule');
  return t('mode.custom');
}

// Render trang Cài đặt hệ thống (thành phố, ngưỡng mưa, chế độ mô phỏng, tham số an toàn v2).
function renderSettings() {
  document.getElementById('ruleSkipRain').checked = state.rules.skipRain;
  document.getElementById('rainThreshSlider').value = state.rules.rainThreshold;
  document.getElementById('rainThreshVal').textContent = state.rules.rainThreshold;
  document.getElementById('ruleHotBoost').checked = state.rules.hotBoost;
  document.getElementById('ruleCoolReduce').checked = state.rules.coolReduce;
  document.getElementById('ruleMiddayGuard').checked = state.rules.middayGuard;

  const v2 = state.v2Config;
  const setVal = (id, val, lblId) => {
    const el = document.getElementById(id);
    if (el) el.value = val;
    const lbl = document.getElementById(lblId);
    if (lbl) lbl.textContent = val;
  };
  setVal('cfgInfiltrationMin', v2.infiltrationDelayMin, 'cfgInfiltrationVal');
  setVal('cfgMinDeltaPct', v2.minMoistureDelta, 'cfgMinDeltaVal');
  setVal('cfgWaitRainMin', v2.waitRainMin, 'cfgWaitRainVal');
  setVal('cfgFaultRetryMin', v2.faultRetryMin, 'cfgFaultRetryVal');
  setVal('cfgMaxValveOnMin', v2.maxValveOnMin, 'cfgMaxValveOnVal');
  setVal('cfgEmergencyDryPct', v2.emergencyDryPct, 'cfgEmergencyDryVal');
  const seqEl = document.getElementById('cfgSequentialQueue');
  if (seqEl) seqEl.checked = Boolean(v2.sequentialQueue);

  const adj = computeSmartAdjustment();
  const box = document.getElementById('computedDecisionBox');
  if (box) {
    box.innerHTML = `
      <strong>${t('weather.decisionTitle')} ${adj.badge}</strong>
      <p style="margin:0.25rem 0 0">${adj.reason}</p>
    `;
  }

  updatePwaUi();
  lucide.createIcons();
}

// Render danh sách nhật ký hoạt động gần đây trên giao diện.
function renderLogs() {
  const filter = document.getElementById('logFilter').value;
  const rows = state.logs.filter((l) => filter === 'all' || l.type === filter);
  const badgeMap = {
    valve: `<span class="badge badge-green">${t('logs.valve')}</span>`,
    auto: `<span class="badge badge-amber">${t('mode.smartShort')}</span>`,
    mqtt: '<span class="badge badge-cyan">MQTT</span>',
  };

  document.getElementById('fullLogsBody').innerHTML =
    rows.length === 0
      ? `<tr><td colspan="3" class="muted">${t('logs.empty')}</td></tr>`
      : rows
          .map(
            (l) => `
          <tr>
            <td><code>${l.time}</code></td>
            <td>${badgeMap[l.type] || l.type}</td>
            <td>${escapeHtml(formatLogText(l))}</td>
          </tr>`
          )
          .join('');
}

// Render trang chẩn đoán MQTT (trạng thái kết nối, thông số broker và dòng log PUB/SUB).
function renderMqttView() {
  document.getElementById('simModeToggle').checked = state.simMode;

  const simBadge = document.getElementById('simModeBadge');
  if (simBadge) {
    simBadge.textContent = state.simMode ? t('mqtt.simOnBadge') : t('mqtt.simOffBadge');
    simBadge.className = state.simMode ? 'badge badge-green' : 'badge badge-cyan';
  }
  const simActions = document.getElementById('simTestActions');
  if (simActions) {
    simActions.hidden = !state.simMode;
  }

  renderEspConnectionUi();

  const prefix = state.mqttConfig.topicPrefix.replace(/\/+$/, '');
  const isEn = getLang() === 'en';
  const topics = [
    { role: t('mqtt.topicSensors'), topic: `${prefix}/sensors` },
    { role: t('hist.mqttTopicHistory'), topic: `${prefix}/history/d/{01..31}` },
    { role: 'ESP32 → Web (State Machine v2)', topic: `${prefix}/state` },
    { role: 'ESP32 → Web (Cảnh báo & Lỗi)', topic: `${prefix}/alert` },
    { role: t('mqtt.topicStatus'), topic: `${prefix}/status` },
    { role: t('mqtt.topicValveSet'), topic: `${prefix}/valve/{id}/set` },
    { role: t('mqtt.topicZoneConfig'), topic: `${prefix}/zone/{id}/config` },
    { role: t('mqtt.topicZoneMode'), topic: `${prefix}/zone/{id}/mode` },
    { role: t('mqtt.topicZoneCal'), topic: `${prefix}/zone/{id}/calibrate` },
    { role: t('mqtt.topicScheduleSet'), topic: `${prefix}/schedule/set` },
    { role: isEn ? 'Web → ESP32 (Operating Mode)' : 'Web → ESP32 (Chế độ vận hành)', topic: `${prefix}/mode/set` },
    { role: isEn ? 'Web → ESP32 (GPIO Pin Mapping)' : 'Web → ESP32 (Cấu hình chân GPIO)', topic: `${prefix}/hardware/config` },
    { role: 'Web → ESP32 (Tham số an toàn)', topic: `${prefix}/system/config` },
    { role: t('mqtt.topicEmergencyStop'), topic: `${prefix}/emergency/stop` },
    { role: 'Web → ESP32 (Reset khóa lỗi)', topic: `${prefix}/fault/reset` },
    { role: 'Web ↔ Web (Đồng bộ cấu hình Retained)', topic: `${prefix}/app/config` },
  ];
  document.getElementById('topicList').innerHTML = topics
    .map(
      (item) => `
      <div class="topic-row">
        <span>${item.role}</span>
        <code>${item.topic}</code>
      </div>`
    )
    .join('');
}

// Hàm điều phối gọi render lại toàn bộ các khu vực giao diện và cập nhật biểu đồ.
function renderAll() {
  renderEspConnectionUi();
  updateEmergencyStopBtnDom();
  updateLiveTelemetryDom();
  renderOverview();
  renderValves();
  renderSchedules();
  renderWeather();
  renderSettings();
  renderLogs();
  renderMqttView();
}
