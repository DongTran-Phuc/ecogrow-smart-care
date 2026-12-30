/* =========================================================
 * MODULE 09: ĐIỀU KHIỂN VAN & DỪNG KHẨN CẤP (E-STOP)
 * Nhiệm vụ: Bật/tắt van thủ công, quản lý chế độ dừng khẩn cấp
 * (Emergency Stop - E-Stop) toàn hệ thống và tính lưu lượng nước tức thời.
 * ========================================================= */

// ---------------- Valve Control ----------------
// Bật hoặc tắt một van tưới (gửi lệnh MQTT ở chế độ thật hoặc đổi trạng thái ở mô phỏng).
function toggleValve(zoneId, forceOpen = null, customDuration = null, source = 'Thủ công') {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone) return;

  const targetOpen = forceOpen !== null ? forceOpen : !zone.isOpen;
  if (!state.simMode && (!mqttConnected || !state.esp.online)) {
    showToast(t('valve.offlineBlockToast'), 'error');
    renderAll();
    return;
  }
  if (targetOpen && isEmergencyStopActive()) {
    showToast(t('estop.blockedToast'));
    renderAll();
    return;
  }

  const baseMin = Math.max(1, Number(customDuration ?? zone.selectedDuration) || 10);
  const adj = computeSmartAdjustment();
  const mult = source === 'Thủ công' ? 1 : adj.multiplier || 1;
  const durSec = targetOpen ? Math.max(60, Math.round(baseMin * 60 * mult)) : 0;
  const durMin = targetOpen ? Math.max(1, Math.ceil(durSec / 60)) : 0;

  if (!state.simMode) {
    if (pendingValveCmds.has(zone.id)) return;
    pendingValveCmds.set(zone.id, { targetOpen, durationMin: durMin, sentAt: Date.now(), source });
    publishValveCommand(zone.id, targetOpen, durMin);
    renderAll();
    return;
  }

  zone.isOpen = targetOpen;
  if (targetOpen) {
    zone.remainingSec = durSec;
    addLog('valve', `Mở Van ${zone.id} (${zone.name}) — ${Math.round(zone.remainingSec / 60)} phút [${source}].`);
    showToast(`Đã mở ${zone.name}`);
  } else {
    zone.remainingSec = 0;
    addLog('valve', `Đóng Van ${zone.id} (${zone.name}) [${source}].`);
  }

  publishValveCommand(zone.id, zone.isOpen, durMin);
  recalcFlow();
  saveState();
  renderAll();
}

// Kiểm tra hệ thống có đang trong thời gian khóa dừng khẩn cấp (E-Stop) hay không.
function isEmergencyStopActive() {
  return Boolean(state.emergencyStopUntil && state.emergencyStopUntil > Date.now());
}

// Trả về số giây còn lại của trạng thái dừng khẩn cấp E-Stop.
function getEmergencyStopRemainingSec() {
  if (!isEmergencyStopActive()) return 0;
  return Math.max(0, Math.ceil((state.emergencyStopUntil - Date.now()) / 1000));
}

// Gửi lệnh dừng khẩn cấp hoặc hủy dừng khẩn cấp xuống ESP32 qua MQTT.
function publishEmergencyStopCommand(active, durationSec = 900) {
  publishMqtt('emergency/stop', { active: Boolean(active), durationSec: active ? durationSec : 0 });
}

// Cập nhật giao diện và bộ đếm thời gian trên nút dừng khẩn cấp (E-Stop).
function updateEmergencyStopBtnDom() {
  const btn = document.getElementById('emergencyStopBtn');
  if (!btn) return;
  const span = btn.querySelector('span');
  const active = isEmergencyStopActive();
  btn.classList.toggle('is-active', active);
  btn.setAttribute('aria-pressed', String(active));
  if (span) {
    if (active) {
      const remSec = getEmergencyStopRemainingSec();
      span.textContent = `${t('action.emergencyStopped')} ${formatCountdown(remSec)}`;
    } else {
      span.textContent = t('action.emergencyStop');
    }
  }
}

// Kích hoạt dừng khẩn cấp toàn bộ van trong khoảng thời gian quy định và ghi cảnh báo.
function activateEmergencyStop(durationSec = 900) {
  let stopped = 0;
  state.emergencyStopUntil = Date.now() + durationSec * 1000;
  state.zones.forEach((z) => {
    if (z.isOpen) {
      const remSec = Math.max(0, Math.round(z.remainingSec || 0));
      z.isOpen = false;
      z.remainingSec = 0;
      z.remainingTwoThirdsSec = 0;
      if (z.phase !== 'FAULT_LOCKED') {
        if (remSec > 0) {
          z.phase = 'QUEUED';
          z.phaseRemainingSec = remSec;
        } else if (z.phase === 'WATER_FULL' || z.phase === 'WATER_PRIME' || z.phase === 'WATER_REMAIN') {
          z.phase = 'IDLE';
          z.phaseRemainingSec = 0;
        }
      }
      stopped++;
    }
  });
  publishEmergencyStopCommand(true, durationSec);
  recalcFlow();
  saveState();
  renderAll();
  addLog('valve', `DỪNG KHẨN CẤP toàn bộ van (${stopped} van đã đóng, khóa tạm 15 phút).`);
  showToast(t('estop.activatedToast'));
}

// Khôi phục cho phép hàng đợi tưới tự động chạy lại sau khi gỡ dừng khẩn cấp.
function resumeQueuedAfterEmergencyStop() {
  if (isEmergencyStopActive() || isAnyZoneLockedV2()) return;
  if (state.simMode || state.mode !== 'manual') {
    dispatchQueuedZonesV2();
  }
}

// Hủy trạng thái dừng khẩn cấp E-Stop và gửi lệnh mở khóa xuống ESP32.
function clearEmergencyStop(autoExpired = false) {
  const wasSet = Boolean(state.emergencyStopUntil);
  state.emergencyStopUntil = 0;
  if (!wasSet && autoExpired) return;
  if (!autoExpired) {
    publishEmergencyStopCommand(false, 0);
  }
  resumeQueuedAfterEmergencyStop();
  recalcFlow();
  saveState();
  renderAll();
  addLog(
    'valve',
    autoExpired
      ? 'Hết 15 phút dừng khẩn cấp — đã kiểm tra lại điều kiện để chạy tiếp.'
      : 'Tắt dừng khẩn cấp thủ công — đã kiểm tra lại điều kiện để chạy tiếp.'
  );
  showToast(autoExpired ? t('estop.expiredToast') : t('estop.resumedToast'));
}

// Xử lý thao tác bấm nút dừng khẩn cấp (ngắt tất cả van đang mở hoặc gỡ khóa E-Stop).
function emergencyStopAll() {
  if (isEmergencyStopActive()) {
    openConfirmModal({
      title: t('estop.confirmResumeTitle'),
      message: t('estop.confirmResumeMsg'),
      confirmText: t('estop.slideResume'),
      requireSlide: true,
      dangerSlide: false,
      onConfirm: () => clearEmergencyStop(false),
    });
  } else {
    openConfirmModal({
      title: t('estop.confirmStopTitle'),
      message: t('estop.confirmStopMsg'),
      confirmText: t('estop.slideStop'),
      requireSlide: true,
      dangerSlide: true,
      onConfirm: () => activateEmergencyStop(15 * 60),
    });
  }
}

// Tính lại tổng lưu lượng nước tức thời dựa trên các van đang mở ở chế độ mô phỏng.
function recalcFlow() {
  const totalFlow = state.zones.reduce((sum, z) => sum + (z.isOpen ? z.flowLpm : 0), 0);
  state.sensors.flowRate = Math.round(totalFlow * 10) / 10;
}
