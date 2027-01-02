/* =========================================================
 * MODULE 15: GẮN SỰ KIỆN DOM & KHỞI CHẠY ỨNG DỤNG
 * Nhiệm vụ: Khởi tạo `state = loadState()` sau khi đủ 15 module,
 * đăng ký toàn bộ sự kiện tương tác người dùng (initEvents — chia 16
 * nhóm sự kiện rõ ràng), tự động ẩn/hiện topbar trên di động và khởi
 * chạy Dashboard (kèm làm mới UI ngay khi quay lại tab).
 * ========================================================= */

// Khởi tạo trạng thái toàn cục sau khi toàn bộ 15 module đã được nạp đầy đủ.
state = loadState();

// ---------------- Event Bindings ----------------
// Đăng ký toàn bộ các trình lắng nghe sự kiện DOM (nút bấm, form, tab, phím tắt, bộ lọc).
function initEvents() {
  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-goto]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goto));
  });

  const smartBanner = document.getElementById('smartBanner');
  if (smartBanner) {
    smartBanner.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchView('weather');
      }
    });
  }

  const navItems = Array.from(document.querySelectorAll('.nav-menu .nav-item'));
  navItems.forEach((btn, idx) => {
    btn.addEventListener('keydown', (e) => {
      const nextIdx = e.key === 'ArrowDown' ? idx + 1 : e.key === 'ArrowUp' ? idx - 1 : null;
      if (nextIdx === null || !navItems[nextIdx]) return;
      e.preventDefault();
      navItems[nextIdx].focus();
    });
  });

  window.addEventListener('resize', () => positionNavActivePill(true));

  document.getElementById('mobileMenuBtn').addEventListener('click', () => {
    const sb = document.getElementById('sidebar');
    const bd = document.getElementById('sidebarBackdrop');
    const isOpen = sb.classList.toggle('open');
    bd?.classList.toggle('open', isOpen);
    if (isOpen) {
      setTimeout(() => positionNavActivePill(true), 20);
    }
  });

  document.getElementById('sidebarCloseBtn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebarBackdrop')?.addEventListener('click', closeMobileSidebar);

  document.getElementById('sidebarCollapseBtn')?.addEventListener('click', () => {
    applySidebarCollapsed(!state.sidebarCollapsed);
  });

  const themeBtn = document.getElementById('themeToggleBtn');
  themeBtn?.addEventListener('click', () => {
    toggleThemeWithRipple(themeBtn);
  });

  document.getElementById('emergencyStopBtn').addEventListener('click', emergencyStopAll);
  initHistoryCalendarEvents();

  // === 1. Hộp thoại xác nhận, Slide-to-Confirm & Hoàn tác (Undo) ===
  slideConfirmCtrl = initSlideConfirmController();
  undoCtrl = initUndoController();
  document.getElementById('confirmOkBtn')?.addEventListener('click', () => closeConfirmModal(true));
  document.getElementById('confirmCancelBtn')?.addEventListener('click', () => closeConfirmModal(false));
  document.getElementById('confirmCloseBtn')?.addEventListener('click', () => closeConfirmModal(false));
  document.getElementById('confirmModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'confirmModal') closeConfirmModal(false);
  });

  // === 2. Modal thêm / cài đặt van tưới ===
  document.getElementById('closeValveModalBtn')?.addEventListener('click', closeValveSettingsModal);
  document.getElementById('valveSettingsModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'valveSettingsModal') closeValveSettingsModal();
  });

  document.getElementById('openAddValveModalBtn')?.addEventListener('click', openAddValveModal);
  document.getElementById('closeAddValveModalBtn')?.addEventListener('click', closeAddValveModal);
  document.getElementById('addValveCancelBtn')?.addEventListener('click', closeAddValveModal);
  document.getElementById('addValveModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'addValveModal') closeAddValveModal();
  });
  document.getElementById('addValveHasSensor')?.addEventListener('change', (e) => {
    const has = e.target.checked;
    document.getElementById('addValveSensorWrap').hidden = !has;
    document.getElementById('addValveNoSensorNote').hidden = has;
  });
  document.getElementById('addValveForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const isEn = getLang() === 'en';
    const name = document.getElementById('addValveName').value.trim();
    if (!name) return;
    const relayGpio = Number(document.getElementById('addValveRelayGpio').value);
    const hasSensor = document.getElementById('addValveHasSensor').checked;
    const sensorGpio = hasSensor ? Number(document.getElementById('addValveSensorGpio').value) : null;
    const durationMin = Math.max(1, Math.min(120, Number(document.getElementById('addValveDuration').value) || 10));
    const usedIds = new Set(state.zones.map((z) => Number(z.id)));
    let nextId = null;
    for (let cand = 1; cand <= MAX_DYNAMIC_ZONES; cand += 1) {
      if (!usedIds.has(cand)) {
        nextId = cand;
        break;
      }
    }
    if (nextId === null) {
      showToast(isEn ? `Maximum ${MAX_DYNAMIC_ZONES} valves supported.` : `Tối đa ${MAX_DYNAMIC_ZONES} van tưới.`, 'error');
      return;
    }
    const minsOffset = ((nextId - 1) % 6) * 15;
    const defHh = String(6 + Math.floor(minsOffset / 60)).padStart(2, '0');
    const defMm = String(minsOffset % 60).padStart(2, '0');
    const defaultTime = `${defHh}:${defMm}`;

    const newZone = {
      id: nextId,
      name,
      plantType: isEn ? 'Custom Zone' : 'Cây trồng tùy chỉnh',
      plantPresetId: 'custom',
      plantCategory: isEn ? 'Custom' : 'Tùy chỉnh',
      plantCareTip: '',
      gpioPin: `GPIO ${relayGpio}`,
      relayGpio,
      hasSensor,
      sensorGpio,
      soilMoisture: state.simMode && hasSensor ? 50 : null,
      minMoisture: 40,
      maxMoisture: 72,
      isOpen: false,
      smartMode: hasSensor,
      defaultTime,
      selectedDuration: durationMin,
      remainingSec: 0,
      phase: 'IDLE',
      phaseRemainingSec: 0,
      faultCode: 'NONE',
      faultCount: 0,
      moistureBefore: 50,
      infiltrationFromPrime: false,
      remainingTwoThirdsSec: 0,
      rainDetected: false,
      simNoWaterFault: false,
      soilRaw: null,
      soilDryRaw: DEFAULT_SOIL_DRY_RAW,
      soilWetRaw: DEFAULT_SOIL_WET_RAW,
    };

    state.zones.push(newZone);
    ensureDefaultSchedulesForZone(newZone);
    publishHardwareConfigToEsp();
    publishSchedulesToEsp();
    publishMqtt(`zone/${newZone.id}/config`, {
      name: newZone.name,
      plantType: newZone.plantType,
      minMoisture: newZone.minMoisture,
      maxMoisture: newZone.maxMoisture,
      durationMin: newZone.selectedDuration,
      relayGpio: newZone.relayGpio,
      hasSensor: newZone.hasSensor,
      sensorGpio: newZone.sensorGpio,
      smartMode: Boolean(newZone.smartMode),
    });

    addLog(
      'valve',
      `Đã thêm Van ${newZone.id} (${newZone.name}) — ${formatZonePinLabel(relayGpio, hasSensor, sensorGpio)}.`,
      `Added Valve ${newZone.id} (${newZone.name}) — ${formatZonePinLabel(relayGpio, hasSensor, sensorGpio)}.`
    );
    showToast(
      isEn
        ? `Added valve "${name}" & default schedule (${defaultTime})!`
        : `Đã thêm van "${name}" & lịch mặc định (${defaultTime})!`
    );
    saveState();
    syncAppConfigToCloud();
    closeAddValveModal();
    rebuildCharts();
    renderAll();
  });

  // === 3. Modal lịch tưới ===
  document.getElementById('openScheduleModalBtn')?.addEventListener('click', () => openScheduleModal('smart'));
  document.getElementById('closeScheduleModalBtn')?.addEventListener('click', closeScheduleModal);
  document.getElementById('scheduleModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'scheduleModal') closeScheduleModal();
  });
  document.querySelectorAll('[data-sched-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => switchScheduleModalTab(tabBtn.dataset.schedTab));
  });

  // === 4. Cài đặt ứng dụng PWA ===
  document.getElementById('sidebarInstallAppBtn')?.addEventListener('click', openInstallAppModal);
  document.getElementById('settingsInstallAppBtn')?.addEventListener('click', openInstallAppModal);
  document.getElementById('closeInstallModalBtn')?.addEventListener('click', closeInstallAppModal);
  document.getElementById('installModalDoneBtn')?.addEventListener('click', closeInstallAppModal);
  document.getElementById('installAppModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'installAppModal') closeInstallAppModal();
  });
  document.getElementById('pwaDirectInstallBtn')?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    updatePwaUi();
  });

  // === 5. Đặt lại dữ liệu mặc định ===
  document.getElementById('resetStateBtn')?.addEventListener('click', () => {
    const isEn = getLang() === 'en';
    openConfirmModal({
      title: t('rule.resetTitle'),
      message: isEn
        ? 'This will remove custom schedules and reset moisture thresholds for all 3 valves. Continue?'
        : 'Thao tác này sẽ xóa các lịch tưới tự tạo và đặt lại ngưỡng ẩm gốc cho cả 3 van. Tiếp tục?',
      confirmText: t('action.reset'),
      onConfirm: () => {
        const keepLang = getLang();
        const keepSim = state.simMode;
        const keepLoggedIn = state.loggedIn;
        const keepRemember = Boolean(state.rememberMe);
        const keepMqtt = structuredClone(state.mqttConfig);
        localStorage.removeItem(STORAGE_KEY);
        state = structuredClone(DEFAULT_STATE);
        state.lang = keepLang;
        state.simMode = keepSim;
        state.loggedIn = keepLoggedIn;
        state.rememberMe = keepRemember;
        state.mqttConfig = keepMqtt;
        seedDefaultSchedulesForZones(state.zones);
        if (keepSim) {
          state.simSchedulesSeeded = true;
          simHistorySeedDate = '';
          seedSimHistoryIfNeeded();
          resetHistoryRangeToLast7();
        } else {
          resetLiveTelemetryForRealMode(false);
          publishHardwareConfigToEsp();
          publishSchedulesToEsp();
          publishMqtt('mode/set', { mode: state.mode });
          publishMqtt('system/config', buildSystemConfigPayload());
          state.zones.forEach((z) => {
            publishMqtt(`zone/${z.id}/config`, {
              name: z.name,
              plantType: z.plantType,
              minMoisture: z.minMoisture,
              maxMoisture: z.maxMoisture,
              durationMin: z.selectedDuration,
              relayGpio: z.relayGpio,
              hasSensor: z.hasSensor !== false,
              sensorGpio: z.hasSensor !== false ? z.sensorGpio : null,
              smartMode: Boolean(z.smartMode),
            });
          });
          syncAppConfigToCloud();
        }
        applyLanguageStatic(false);
        applyTheme(state.theme);
        applySidebarCollapsed(state.sidebarCollapsed);
        saveState();
        rebuildCharts();
        renderAll();
        showToast(isEn ? 'Restored all default settings.' : 'Đã khôi phục toàn bộ cài đặt mặc định.');
      },
    });
  });

  // === 6. Bộ lọc cẩm nang chăm sóc ===
  document.querySelectorAll('[data-guide-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.guideFilter;
      document.querySelectorAll('[data-guide-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.guide-card').forEach((card) => {
        card.hidden = cat !== 'all' && card.dataset.guideCat !== cat;
      });
    });
  });

  // === 7. Phím tắt Escape đóng modal ===
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('confirmModal')?.classList.contains('open')) closeConfirmModal(false);
    else if (document.getElementById('addValveModal')?.classList.contains('open')) closeAddValveModal();
    else if (document.getElementById('valveSettingsModal')?.classList.contains('open')) closeValveSettingsModal();
    else if (document.getElementById('scheduleModal')?.classList.contains('open')) closeScheduleModal();
    else if (document.getElementById('installAppModal')?.classList.contains('open')) closeInstallAppModal();
    else closeMobileSidebar();
  });

  // === 8. Chuyển chế độ vận hành (Thông minh / Lịch / Thủ công) ===
  document.querySelectorAll('#modeSegmented .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMode = btn.dataset.mode;
      if (targetMode === state.mode) return;
      const isEn = getLang() === 'en';

      const applyGlobalMode = () => {
        state.mode = targetMode;
        let added = 0;
        if (targetMode === 'auto') {
          state.zones.forEach((z) => {
            z.smartMode = z.hasSensor !== false;
            publishMqtt(`zone/${z.id}/mode`, { smartMode: Boolean(z.smartMode) });
          });
        } else if (targetMode === 'schedule') {
          state.zones.forEach((z) => {
            z.smartMode = false;
            publishMqtt(`zone/${z.id}/mode`, { smartMode: false });
            added += ensureDefaultSchedulesForZone(z);
          });
          publishSchedulesToEsp();
        }
        publishMqtt('mode/set', { mode: state.mode });
        addLog(
          'auto',
          `Chuyển chế độ vận hành sang: ${btn.textContent.trim()}${added > 0 ? ` (tự cập nhật ${added} lịch tưới)` : ''}.`,
          `Switched operating mode to ${btn.textContent.trim()}${added > 0 ? ` (updated ${added} schedules)` : ''}.`
        );
        saveState();
        syncAppConfigToCloud();
        renderAll();
        showToast(
          isEn
            ? (added > 0 ? `Switched to Scheduled & updated ${added} schedules` : `Switched to: ${btn.textContent.trim()}`)
            : (added > 0 ? `Đã chuyển sang Theo lịch hẹn & cập nhật ${added} lịch tưới` : `Đã chuyển sang: ${btn.textContent.trim()}`)
        );
      };

      if (targetMode === 'auto') {
        applyGlobalMode();
      } else {
        const desc =
          targetMode === 'schedule'
            ? (isEn
              ? 'Switch the entire system to Scheduled mode? Valves will no longer auto-open by moisture thresholds.'
              : 'Bạn có chắc muốn chuyển toàn bộ hệ thống sang chế độ Theo lịch hẹn? Các van sẽ không tự bật theo ngưỡng ẩm nữa.')
            : (isEn
              ? 'Switch to Manual mode? Valves will only open/close when toggled directly.'
              : 'Bạn có chắc muốn chuyển sang chế độ Thủ công? Hệ thống sẽ chỉ đóng/mở van khi bạn bấm trực tiếp.');
        openConfirmModal({
          title: isEn ? `Switch to ${btn.textContent.trim()}` : `Chuyển sang ${btn.textContent.trim()}`,
          message: desc,
          confirmText: isEn ? 'Slide to switch mode' : 'Trượt để chuyển chế độ',
          requireSlide: true,
          onConfirm: applyGlobalMode,
        });
      }
    });
  });

  // === 9. Bảng nhận diện cây & đề xuất lịch tự động ===
  const autoZoneSel = document.getElementById('autoSchedZone');
  if (autoZoneSel) {
    autoZoneSel.addEventListener('change', (e) => {
      schedAutoDraft.zoneId = Number(e.target.value);
      const z = state.zones.find((item) => item.id === schedAutoDraft.zoneId);
      if (z) {
        const preset = getPresetById(z.plantPresetId);
        schedAutoDraft.presetId = preset ? preset.id : 'custom';
        schedAutoDraft.customName = preset ? '' : z.plantType;
        schedAutoDraft.recognition = preset ? null : recognizeCustomPlant(z.plantType);
        schedAutoDraft.archetypeOverride = false;
      }
      renderAutoSchedulePanel();
    });
  }

  const autoPlantSel = document.getElementById('autoSchedPlantSelect');
  if (autoPlantSel) {
    autoPlantSel.addEventListener('change', (e) => {
      schedAutoDraft.presetId = e.target.value;
      schedAutoDraft.archetypeOverride = false;
      if (schedAutoDraft.presetId === 'custom' && schedAutoDraft.customName) {
        const rec = recognizeCustomPlant(schedAutoDraft.customName);
        schedAutoDraft.recognition = rec;
        schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      }
      renderAutoSchedulePanel();
    });
  }

  const autoCustomInp = document.getElementById('autoSchedCustomName');
  if (autoCustomInp) {
    autoCustomInp.addEventListener('input', (e) => {
      schedAutoDraft.customName = e.target.value;
      schedAutoDraft.archetypeOverride = false;
      const rec = recognizeCustomPlant(schedAutoDraft.customName);
      schedAutoDraft.recognition = rec;
      schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';

      const archEl = document.getElementById('autoSchedArchetype');
      if (archEl) archEl.value = schedAutoDraft.archetypeKey;
      const prevEl = document.getElementById('autoSchedPreview');
      if (prevEl) {
        prevEl.innerHTML = renderPlantPreviewHtml(
          resolveDraftProfile({
            selectedPreset: schedAutoDraft.presetId,
            customName: schedAutoDraft.customName,
            archetypeKey: schedAutoDraft.archetypeKey,
            archetypeOverride: false,
            recognition: schedAutoDraft.recognition,
          }),
          false
        );
      }
    });

    autoCustomInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('autoSchedIdentifyBtn')?.click();
      }
    });
  }

  const autoArchSel = document.getElementById('autoSchedArchetype');
  if (autoArchSel) {
    autoArchSel.addEventListener('change', (e) => {
      schedAutoDraft.archetypeKey = e.target.value;
      schedAutoDraft.archetypeOverride = true;
      renderAutoSchedulePanel();
    });
  }

  const autoIdentifyBtn = document.getElementById('autoSchedIdentifyBtn');
  if (autoIdentifyBtn) {
    autoIdentifyBtn.addEventListener('click', async () => {
      if (!schedAutoDraft.customName.trim()) {
        showToast('Hãy nhập tên cây hoặc cỏ để nhận diện.');
        return;
      }
      schedAutoDraft.loading = true;
      schedAutoDraft.archetypeOverride = false;
      renderAutoSchedulePanel();

      const rec = await recognizeCustomPlantAsync(schedAutoDraft.customName);
      schedAutoDraft.loading = false;
      schedAutoDraft.recognition = rec;
      schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
      renderAutoSchedulePanel();
      showToast(`Đã nhận diện "${rec.displayName}": ${rec.minMoisture}%–${rec.maxMoisture}%`);
    });
  }

  const autoApplyBtn = document.getElementById('autoSchedApplyBtn');
  if (autoApplyBtn) {
    autoApplyBtn.addEventListener('click', async () => {
      if (schedAutoDraft.presetId === 'custom') {
        if (!schedAutoDraft.customName.trim()) {
          showToast('Vui lòng nhập tên cây/cỏ trước khi tạo lịch.');
          return;
        }
        if (!schedAutoDraft.archetypeOverride &&
            (!schedAutoDraft.recognition ||
              normalizeViText(schedAutoDraft.recognition.displayName) !== normalizeViText(schedAutoDraft.customName))) {
          schedAutoDraft.loading = true;
          renderAutoSchedulePanel();
          const rec = await recognizeCustomPlantAsync(schedAutoDraft.customName);
          schedAutoDraft.loading = false;
          schedAutoDraft.recognition = rec;
          schedAutoDraft.archetypeKey = rec.archetypeKey || 'balanced_garden';
        }
      }

      const profile = resolveDraftProfile({
        selectedPreset: schedAutoDraft.presetId,
        customName: schedAutoDraft.customName,
        archetypeKey: schedAutoDraft.archetypeKey,
        archetypeOverride: schedAutoDraft.archetypeOverride,
        recognition: schedAutoDraft.recognition,
      });
      const displayName = schedAutoDraft.presetId === 'custom'
        ? schedAutoDraft.customName.trim()
        : profile.name;

      // Sync valve card draft so both views reflect the chosen plant
      plantUiDrafts[schedAutoDraft.zoneId] = {
        selectedPreset: schedAutoDraft.presetId,
        customName: schedAutoDraft.presetId === 'custom' ? displayName : '',
        archetypeKey: schedAutoDraft.archetypeKey,
        archetypeOverride: Boolean(schedAutoDraft.archetypeOverride),
        recognition: schedAutoDraft.recognition,
        autoSched: true,
        loading: false,
      };
      applyPlantProfileToZone(schedAutoDraft.zoneId, profile, displayName, true);
      closeScheduleModal();
    });
  }

  // === 10. Sắp xếp & form thêm/sửa lịch tưới ===
  document.getElementById('scheduleSortSelect')?.addEventListener('change', (e) => {
    scheduleSortBy = e.target.value === 'zone' ? 'zone' : 'time';
    renderSchedules();
  });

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

    if (editingScheduleId) {
      const target = state.schedules.find((s) => s.id === editingScheduleId);
      if (target) {
        target.zoneId = zoneId;
        target.time = time;
        target.duration = duration;
        target.days = days;
        target.smartSkip = smartSkip;
        target.isDefault = false;
        addLog('auto', `Đã sửa lịch tưới: Van ${zoneId} lúc ${time} (${duration} phút).`);
        showToast('Đã cập nhật lịch tưới!');
      }
    } else {
      state.schedules.push({
        id: 's_' + Date.now(),
        zoneId,
        time,
        duration,
        days,
        smartSkip,
        enabled: true,
        fromSim: Boolean(state.simMode),
      });
      addLog('auto', `Đã thêm lịch mới: Van ${zoneId} lúc ${time} (${duration} phút).`);
      showToast('Đã lưu lịch tưới mới!');
    }

    saveState();
    publishSchedulesToEsp();
    syncAppConfigToCloud();
    renderSchedules();
    renderOverview();
    closeScheduleModal();
  });

  // === 11. Cài đặt thành phố & ngưỡng mưa thời tiết ===
  document.getElementById('citySelect').addEventListener('change', (e) => {
    state.city = resolveCityKey(e.target.value);
    saveState();
    renderOverview();
    syncAppConfigToCloud();
    if (!state.simMode && mqttConnected) {
      publishMqtt('system/config', buildSystemConfigPayload());
    }
    fetchWeather();
  });

  let weatherRuleSyncTimer = null;
  const syncWeatherRulesToEsp = () => {
    syncAppConfigToCloud();
    if (!state.simMode && mqttConnected) {
      publishMqtt('system/config', buildSystemConfigPayload());
    }
  };

  document.getElementById('rainThreshSlider').addEventListener('input', (e) => {
    state.rules.rainThreshold = Number(e.target.value);
    saveState();
    renderWeather();
    renderSettings();
    renderOverview();
    clearTimeout(weatherRuleSyncTimer);
    weatherRuleSyncTimer = setTimeout(syncWeatherRulesToEsp, 300);
  });

  ['ruleSkipRain', 'ruleHotBoost', 'ruleCoolReduce', 'ruleMiddayGuard'].forEach((id) => {
    document.getElementById(id).addEventListener('change', () => {
      state.rules.skipRain = document.getElementById('ruleSkipRain').checked;
      state.rules.hotBoost = document.getElementById('ruleHotBoost').checked;
      state.rules.coolReduce = document.getElementById('ruleCoolReduce').checked;
      state.rules.middayGuard = document.getElementById('ruleMiddayGuard').checked;
      saveState();
      syncWeatherRulesToEsp();
      renderWeather();
      renderSettings();
      renderOverview();
    });
  });

  // === 12. Lọc & xóa nhật ký hoạt động ===
  document.getElementById('logFilter').addEventListener('change', renderLogs);
  document.getElementById('clearLogsBtn').addEventListener('click', (e) => {
    if (state.logs.length === 0) return;
    const backupLogs = state.logs.slice();
    if (!undoCtrl) {
      state.logs = [];
      saveState();
      renderLogs();
      renderOverview();
      return;
    }
    state.logs = [];
    renderLogs();
    renderOverview();
    undoCtrl.start({
      label: 'Hoàn tác xóa nhật ký',
      announce: 'Đã xóa nhật ký. Có thể hoàn tác trong 5 giây.',
      keyboard: e.detail === 0,
      onCommit: () => {
        saveState();
      },
      onUndo: () => {
        state.logs = backupLogs;
        saveState();
        renderLogs();
        renderOverview();
      },
    });
  });

  // === 13. Banner lỗi, kết nối lại ESP32 & trung tâm cảnh báo ===
  document.getElementById('globalReconnectEspBtn')?.addEventListener('click', () => {
    if (state.simMode) return;
    if (state.mqttConfig && state.mqttConfig.brokerUrl && state.mqttConfig.username && state.mqttConfig.password) {
      connectMqtt();
    } else {
      showAuthOverlay();
    }
  });
  document.getElementById('globalOfflineToggleBtn')?.addEventListener('click', () => {
    offlineBannerCollapsed = !offlineBannerCollapsed;
    renderEspConnectionUi();
  });
  document.getElementById('globalResetFaultBtn')?.addEventListener('click', () => resetFaults(null));
  document.getElementById('clearAlertsBtn')?.addEventListener('click', () => {
    state.alerts = [];
    saveState();
    renderAlertsCenter();
    showToast(getLang() === 'en' ? 'Cleared alert list.' : 'Đã xóa danh sách cảnh báo.');
  });

  // === 14. Cấu hình tham số an toàn v2 ===
  const v2BindSlider = (id, lblId, field) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const val = Number(e.target.value);
      state.v2Config[field] = val;
      const lbl = document.getElementById(lblId);
      if (lbl) lbl.textContent = val;
      saveState();
    });
  };
  v2BindSlider('cfgInfiltrationMin', 'cfgInfiltrationVal', 'infiltrationDelayMin');
  v2BindSlider('cfgMinDeltaPct', 'cfgMinDeltaVal', 'minMoistureDelta');
  v2BindSlider('cfgWaitRainMin', 'cfgWaitRainVal', 'waitRainMin');
  v2BindSlider('cfgFaultRetryMin', 'cfgFaultRetryVal', 'faultRetryMin');
  v2BindSlider('cfgMaxValveOnMin', 'cfgMaxValveOnVal', 'maxValveOnMin');
  v2BindSlider('cfgEmergencyDryPct', 'cfgEmergencyDryVal', 'emergencyDryPct');
  document.getElementById('cfgSequentialQueue')?.addEventListener('change', (e) => {
    state.v2Config.sequentialQueue = e.target.checked;
    saveState();
  });
  document.getElementById('saveV2ConfigBtn')?.addEventListener('click', () => {
    saveState();
    syncV2ConfigToEsp();
  });

  // === 15. Điều khiển chế độ mô phỏng & kịch bản kiểm thử ===
  document.getElementById('simModeToggle').addEventListener('change', (e) => {
    state.simMode = e.target.checked;
    if (state.simMode) {
      if (mqttClient) {
        disconnectMqtt();
      }
      state.zones = structuredClone(DEFAULT_STATE.zones);
      state.schedules = [];
      restoreSimDefaultsIfEmpty();
      seedDefaultSchedulesForZones(state.zones);
      state.simSchedulesSeeded = true;
      simHistorySeedDate = '';
      seedSimHistoryIfNeeded();
      resetHistoryRangeToLast7();
    } else {
      resetLiveTelemetryForRealMode(true);
      resetHistoryRangeToLast7();
      saveState();
      rebuildCharts();
      renderAll();
      if (state.loggedIn && state.mqttConfig.username && state.mqttConfig.password) {
        connectMqtt();
      } else {
        showAuthOverlay();
      }
      showToast(
        getLang() === 'en' ? 'Simulation OFF — Ready for real ESP32 MQTT' : 'Đã tắt Giả lập — Sẵn sàng nối ESP32 thật'
      );
      return;
    }
    saveState();
    rebuildCharts();
    renderAll();
    showToast(
      state.simMode
        ? (getLang() === 'en' ? 'Simulation Mode ON' : 'Đã bật Chế độ Giả lập ESP32')
        : (getLang() === 'en' ? 'Simulation OFF — Ready for real ESP32 MQTT' : 'Đã tắt Giả lập — Sẵn sàng nối ESP32 thật')
    );
  });

  document.getElementById('simDryBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 15;
    z.soilMoisture = 22;
    z.simNoWaterFault = false;
    z.rainDetected = false;
    requestZoneCycleV2(z, z.selectedDuration, 'Giả lập đất khô', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulated dry soil (22%) on Zone 1!' : 'Giả lập đất khô 22% trên Van 1!');
  });

  document.getElementById('simPrimeRainBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 80;
    state.rules.skipRain = true;
    z.soilMoisture = 26;
    z.simNoWaterFault = false;
    z.rainDetected = false;
    z.phase = 'IDLE';
    requestZoneCycleV2(z, z.selectedDuration, 'Giả lập Mưa 80% + Khô', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Rain 80% + Dry soil -> Priming 1/3 started!' : 'Dự báo mưa 80% + Đất khô → Đang tưới mồi 1/3!');
  });

  document.getElementById('simRainDropBtn')?.addEventListener('click', () => {
    state.weather.rainProb = 20;
    addLog('auto', 'Giả lập % dự báo mưa tụt xuống 20% (< ngưỡng cài).');
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Forecast rain dropped to 20%!' : '% dự báo mưa đã hạ xuống 20%!');
  });

  document.getElementById('simRealRainBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    if (z.phase === 'WAIT_RAIN') {
      z.soilMoisture = z.maxMoisture + 2;
    } else {
      z.soilMoisture = Math.min(90, (z.soilMoisture || 50) + 8);
      z.rainDetected = true;
    }
    pushAlert('INFO', 'RAIN_DETECTED', z.id, `Phát hiện mưa thật từ cảm biến ẩm đất tại ${z.name} (${Math.round(z.soilMoisture)}%).`);
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulated real rain arrival!' : 'Đã giả lập mưa thật!');
  });

  document.getElementById('simFaultDryBtn')?.addEventListener('click', () => {
    const z = state.zones[0];
    if (!z) return;
    state.weather.rainProb = 15;
    z.soilMoisture = 25;
    z.simNoWaterFault = true;
    z.rainDetected = false;
    z.phase = 'IDLE';
    requestZoneCycleV2(z, 6, 'Test lỗi tắc van', { bypassTimeGuard: true });
    dispatchQueuedZonesV2();
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? 'Simulating jammed valve / no water (moisture will not rise). Fast-forward +15m twice to test Lock!' : 'Đang giả lập tắc van/hết nước — bấm Tua nhanh +15p để kiểm tra báo lỗi!');
  });

  document.getElementById('simFaultAdcBtn')?.addEventListener('click', () => {
    const z = state.zones[state.zones.length - 1];
    if (!z) return;
    z.soilMoisture = 0;
    z.isOpen = false;
    z.remainingSec = 0;
    z.phase = 'FAULT_LOCKED';
    z.faultCode = 'ADC_LOW';
    pushAlert('LOCKED', 'ADC_LOW', z.id, `Lỗi phần cứng Tầng 1 tại ${z.name}: giá trị ADC chạm biên 0 (nghi đứt/chập dây cảm biến).`);
    saveState();
    renderAll();
    showToast(getLang() === 'en' ? `Simulated ADC wire-cut fault on Valve ${z.id}!` : `Đã giả lập lỗi đứt dây cảm biến trên Van ${z.id}!`);
  });

  document.getElementById('simFastForwardBtn')?.addEventListener('click', () => {
    fastForwardSim(15);
  });

  document.getElementById('simResetFaultsBtn')?.addEventListener('click', () => resetFaults(null));

  // === 16. Màn hình đăng nhập & đăng xuất MQTT ===
  document.getElementById('loginTogglePassBtn')?.addEventListener('click', () => {
    const passEl = document.getElementById('loginPassword');
    const btnEl = document.getElementById('loginTogglePassBtn');
    if (!passEl || !btnEl) return;
    const show = passEl.type === 'password';
    passEl.type = show ? 'text' : 'password';
    btnEl.textContent = show ? t('auth.hidePass') : t('auth.showPass');
  });

  document.getElementById('authLoginForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const isEn = getLang() === 'en';
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;
    const brokerUrl = state.mqttConfig.brokerUrl || DEFAULT_STATE.mqttConfig.brokerUrl;
    const topicPrefix = state.mqttConfig.topicPrefix || 'ecogrow/esp32';
    const errEl = document.getElementById('loginErrorMsg');
    const submitBtn = document.getElementById('loginSubmitBtn');

    if (!username || !password) {
      if (errEl) {
        errEl.hidden = false;
        errEl.textContent = isEn ? 'Please enter both username and password.' : 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.';
      }
      return;
    }

    if (errEl) {
      errEl.hidden = true;
      errEl.textContent = '';
    }
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = t('auth.connecting');
    }

    state.simMode = false;
    state.rememberMe = Boolean(document.getElementById('loginRememberMe')?.checked);
    state.mqttConfig = {
      ...state.mqttConfig,
      brokerUrl,
      topicPrefix,
      username,
      password,
    };
    saveState();
    renderMqttView();
    connectMqtt();
  });

  document.getElementById('loginDemoBtn')?.addEventListener('click', () => {
    disconnectMqtt();
    state.simMode = true;
    state.loggedIn = false;
    state.zones = structuredClone(DEFAULT_STATE.zones);
    state.schedules = [];
    restoreSimDefaultsIfEmpty();
    seedDefaultSchedulesForZones(state.zones);
    state.simSchedulesSeeded = true;
    simHistorySeedDate = '';
    seedSimHistoryIfNeeded();
    resetHistoryRangeToLast7();
    saveState();
    rebuildCharts();
    renderAll();
    hideAuthOverlay();
    showToast(getLang() === 'en' ? 'Entered Simulation Mode' : 'Đã vào Chế độ Giả lập');
  });

  document.getElementById('sidebarLogoutBtn')?.addEventListener('click', logoutAuth);
  document.getElementById('topbarLogoutBtn')?.addEventListener('click', logoutAuth);
  document.getElementById('settingsLogoutBtn')?.addEventListener('click', logoutAuth);
}

// ---------------- Mobile Topbar Auto-Hide ----------------
// Tự động ẩn thanh topbar khi cuộn xuống và hiện lại khi cuộn lên trên màn hình điện thoại.
function initMobileTopbarAutoHide() {
  const topbar = document.querySelector('.topbar');
  if (!topbar) return;
  let lastScrollY = window.scrollY || 0;
  let ticking = false;

  const updateOnScroll = () => {
    ticking = false;
    if (window.innerWidth > 860) {
      topbar.classList.remove('topbar-hidden');
      lastScrollY = window.scrollY || 0;
      return;
    }
    const currentY = Math.max(0, window.scrollY || 0);
    if (currentY <= 32) {
      topbar.classList.remove('topbar-hidden');
    } else if (currentY - lastScrollY > 8 && currentY > 56) {
      topbar.classList.add('topbar-hidden');
    } else if (lastScrollY - currentY > 8) {
      topbar.classList.remove('topbar-hidden');
    }
    lastScrollY = currentY;
  };

  window.addEventListener('scroll', () => {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(updateOnScroll);
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860) {
      topbar.classList.remove('topbar-hidden');
    }
  }, { passive: true });
}

// ---------------- Init ----------------
document.addEventListener('DOMContentLoaded', () => {
  installLucideAriaWrapper();
  initLanguageSwitcher();
  applyTheme(state.theme);
  applySidebarCollapsed(state.sidebarCollapsed);
  positionNavActivePill(true);
  initPwaSupport();
  initEvents();
  initMobileTopbarAutoHide();
  renderCitySelectOptions();
  renderAll();
  const initialHashView = getViewFromHash();
  if (initialHashView && initialHashView !== 'overview') {
    switchView(initialHashView, { syncHash: false });
  }
  const syncFromHash = () => {
    const hashView = getViewFromHash();
    if (hashView && hashView !== getCurrentViewId()) {
      switchView(hashView, { syncHash: false });
    }
  };
  window.addEventListener('popstate', syncFromHash);
  window.addEventListener('hashchange', syncFromHash);
  fetchWeather();
  if (!state.simMode) {
    if (state.loggedIn && state.mqttConfig && state.mqttConfig.brokerUrl) {
      hideAuthOverlay();
      connectMqtt();
    } else {
      showAuthOverlay();
    }
  } else {
    hideAuthOverlay();
  }
  setInterval(runTick, 1000);
  setInterval(() => { if (!document.hidden) maybeRefreshWeather(false); }, 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      maybeRefreshWeather(false);
      updateLiveTelemetryDom();
      renderFaultBanner();
    }
  });
  window.addEventListener('online', () => maybeRefreshWeather(true));
});
