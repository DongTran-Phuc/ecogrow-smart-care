/* =========================================================
 * MODULE 06: BỘ MÁY NHẬN DIỆN CÂY TRỒNG & ĐỀ XUẤT LỊCH
 * Nhiệm vụ: Chuẩn hóa tiếng Việt, nhận diện loại cây từ tên người
 * dùng nhập (theo từ khóa nội bộ và tra cứu Wikipedia), tính toán
 * hồ sơ độ ẩm/thời lượng tưới đề xuất và áp dụng vào cấu hình van.
 * ========================================================= */

// ---------------- Plant Recognition & Auto-Schedule Engine ----------------
// Chuẩn hóa văn bản tiếng Việt (chuyển chữ thường, bỏ dấu, gom khoảng trắng) để so khớp.
function normalizeViText(str) {
  return String(str || '')
    .trim()
    .replace(/[đĐ]/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Tìm hồ sơ cây trồng mẫu trong PLANT_PRESETS theo mã presetId.
function getPresetById(presetId) {
  return PLANT_PRESETS.find((p) => p.id === presetId) || null;
}

// Tạo chuỗi tóm tắt ngắn về khung giờ và chu kỳ ngày tưới của một hồ sơ cây.
function formatScheduleSummary(schedules) {
  const isEn = getLang() === 'en';
  if (!Array.isArray(schedules) || schedules.length === 0) return isEn ? 'No schedule' : 'Chưa có lịch';
  const unit = isEn ? 'm' : 'p';
  return schedules
    .map((s) => `${s.time} (${s.duration}${unit} • ${formatDaysCompact(s.days)})`)
    .join(' | ');
}

// Nhận diện nhanh cây trồng tự nhập bằng bộ quy tắc từ khóa nội bộ CUSTOM_PLANT_RULES.
function recognizeCustomPlant(rawName) {
  const displayName = String(rawName || '').trim();
  const norm = normalizeViText(displayName);

  if (!norm) {
    const base = SOIL_ARCHETYPES.balanced_garden;
    return {
      ...base,
      id: 'custom',
      displayName: 'Cây trồng tùy chỉnh',
      confidence: 'low',
      sourceLabel: 'Mặc định tiêu chuẩn',
    };
  }

  // Layer 1: Exact / longest keyword phrase match in local botanical dictionary
  let bestRule = null;
  let bestScore = 0;
  for (const rule of CUSTOM_PLANT_RULES) {
    for (const kw of rule.keywords) {
      if (norm === kw) {
        bestRule = rule;
        bestScore = 1000 + kw.length;
        break;
      }
      const paddedNorm = ` ${norm} `;
      const paddedKw = ` ${kw} `;
      if (paddedNorm.includes(paddedKw) && kw.length > bestScore) {
        bestRule = rule;
        bestScore = kw.length;
      } else if (kw.length >= 5 && norm.includes(kw) && kw.length > bestScore) {
        bestRule = rule;
        bestScore = kw.length;
      }
    }
    if (bestScore >= 1000) break;
  }

  if (bestRule) {
    return {
      id: 'custom',
      archetypeKey: bestRule.archetype,
      categoryLabel: bestRule.categoryLabel,
      minMoisture: bestRule.minMoisture,
      maxMoisture: bestRule.maxMoisture,
      duration: bestRule.duration,
      schedules: structuredClone(bestRule.schedules),
      careTip: bestRule.careTip,
      displayName,
      confidence: 'high',
      sourceLabel: 'Nhận diện từ CSDL Thực vật',
    };
  }

  // Layer 2: Vietnamese botanical prefix heuristics
  if (norm.startsWith('co ') || norm.includes('tham co') || norm.includes('grass') || norm.includes('turf')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Thảm cỏ sân vườn (Suy luận)',
      minMoisture: 40,
      maxMoisture: 72,
      duration: 10,
      schedules: [{ time: '06:00', duration: 10, days: ['T2', 'T4', 'T6', 'CN'] }],
      careTip: 'Nhận diện nhóm thảm cỏ: giữ ẩm bề mặt đều, tưới sáng sớm.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('rau ') || norm.startsWith('cai ') || norm.includes('xa lach')) {
    return {
      ...SOIL_ARCHETYPES.hydro_high,
      id: 'custom',
      archetypeKey: 'hydro_high',
      categoryLabel: 'Nhóm rau ăn lá (Suy luận)',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('lan ') || norm.includes('phong lan') || norm.includes('orchid')) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Nhóm phong lan (Suy luận)',
      minMoisture: 45,
      maxMoisture: 70,
      duration: 4,
      schedules: [
        { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
        { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      ],
      careTip: 'Nhóm lan ưa thoáng khí, tưới phun thời lượng ngắn sáng và chiều.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('hoa ') || norm.startsWith('bong ')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Nhóm cây hoa (Suy luận)',
      minMoisture: 42,
      maxMoisture: 70,
      duration: 7,
      schedules: [{ time: '06:15', duration: 7, days: ['T2', 'T3', 'T5', 'T6', 'CN'] }],
      careTip: 'Nhóm cây hoa cảnh: tưới gốc buổi sáng, tránh úng kéo dài.',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.includes('xuong rong') || norm.includes('sen da') || norm.includes('mong nuoc')) {
    return {
      ...SOIL_ARCHETYPES.succulent_arid,
      id: 'custom',
      archetypeKey: 'succulent_arid',
      displayName,
      confidence: 'medium',
      sourceLabel: 'Nhận diện theo nhóm thực vật',
    };
  }

  if (norm.startsWith('cay ') || norm.includes('an qua')) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Cây thân gỗ / Sân vườn',
      minMoisture: 44,
      maxMoisture: 73,
      duration: 10,
      displayName,
      confidence: 'low',
      sourceLabel: 'Nhận diện theo nhóm cây',
    };
  }

  return {
    ...SOIL_ARCHETYPES.balanced_garden,
    id: 'custom',
    archetypeKey: 'balanced_garden',
    displayName,
    confidence: 'low',
    sourceLabel: 'Mặc định tiêu chuẩn (có thể chỉnh nhóm ẩm)',
  };
}

// Phân loại nhóm cây và mẫu đất/độ ẩm từ đoạn mô tả văn bản lấy trên Wikipedia.
function classifyWikipediaExtract(extractText, displayName) {
  const norm = normalizeViText(extractText);
  if (!norm) return null;

  if (/(mong nuoc|xuong rong|succulent|cactaceae|cactus|xerophyte|crassulaceae|agave|aloe)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.succulent_arid,
      id: 'custom',
      archetypeKey: 'succulent_arid',
      categoryLabel: 'Cây mọng nước (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(phong lan|orchidaceae|bieu sinh|epiphyte)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Phong lan / Biểu sinh (Wikipedia)',
      minMoisture: 45,
      maxMoisture: 70,
      duration: 4,
      schedules: [
        { time: '06:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
        { time: '16:30', duration: 4, days: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] },
      ],
      careTip: 'Thực vật biểu sinh/lan cần giá thể thoáng và tưới phun ngắn 2 cử.',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(chiu han|kho han|drought|arid|mediterranean)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.semi_dry_bloom,
      id: 'custom',
      archetypeKey: 'semi_dry_bloom',
      categoryLabel: 'Cây chịu nắng hạn (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(thuy sinh|dam lay|duong xi|wetland|fern|aquatic|ua am|ban can)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.hydro_high,
      id: 'custom',
      archetypeKey: 'hydro_high',
      categoryLabel: 'Cây ưa ẩm cao (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(hoa thao|poaceae|tham co|grass|turfgrass)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Họ Hòa thảo / Cỏ (Wikipedia)',
      minMoisture: 40,
      maxMoisture: 72,
      duration: 10,
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(rau|than thao|gia vi|vegetable|herb|apiaceae|brassicaceae|solanaceae|cucurbitaceae)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.moist_fruiting,
      id: 'custom',
      archetypeKey: 'moist_fruiting',
      categoryLabel: 'Rau & Thảo mộc (Wikipedia)',
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  if (/(cay an qua|than go|cay bui|fruit|tree|shrub|rutaceae)/.test(norm)) {
    return {
      ...SOIL_ARCHETYPES.balanced_garden,
      id: 'custom',
      archetypeKey: 'balanced_garden',
      categoryLabel: 'Cây thân gỗ / Ăn quả (Wikipedia)',
      minMoisture: 45,
      maxMoisture: 74,
      duration: 11,
      displayName,
      confidence: 'high',
      sourceLabel: 'CSDL Thực vật + Wikipedia',
    };
  }

  return null;
}

// Gọi Wikipedia REST API (vi hoặc en) để tìm kiếm và lấy tóm tắt về tên cây.
async function fetchWikiSummaryByLang(lang, query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&format=json&origin=*`;
    const searchRes = await fetch(searchUrl, { signal: controller.signal });
    if (!searchRes.ok) return '';
    const searchData = await searchRes.json();
    const hit = searchData?.query?.search?.[0];
    if (!hit?.pageid) return '';

    const extUrl = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&pageids=${hit.pageid}&format=json&origin=*`;
    const extRes = await fetch(extUrl, { signal: controller.signal });
    if (!extRes.ok) return '';
    const extData = await extRes.json();
    return extData?.query?.pages?.[hit.pageid]?.extract || '';
  } catch {
    return '';
  } finally {
    clearTimeout(timer);
  }
}

// Tra cứu thông tin cây trồng trên Wikipedia (ưu tiên tiếng Việt, fallback sang tiếng Anh).
async function lookupPlantWikipedia(rawName) {
  const query = String(rawName || '').trim();
  if (!query) return null;

  const viExtract = await fetchWikiSummaryByLang('vi', query);
  const viResult = classifyWikipediaExtract(viExtract, query);
  if (viResult) return viResult;

  const enExtract = await fetchWikiSummaryByLang('en', query);
  return classifyWikipediaExtract(enExtract, query);
}

// Nhận diện cây trồng kết hợp kiểm tra từ khóa cục bộ và tra cứu trực tuyến Wikipedia.
async function recognizeCustomPlantAsync(rawName) {
  const local = recognizeCustomPlant(rawName);
  if (local.confidence === 'high') {
    return local;
  }
  const wiki = await lookupPlantWikipedia(rawName);
  return wiki || local;
}

// Lấy hoặc khởi tạo bản nháp chỉnh sửa thông tin cây trồng trong Modal cài đặt của một vùng.
function getZoneDraft(zone) {
  if (!plantUiDrafts[zone.id]) {
    const preset = getPresetById(zone.plantPresetId);
    plantUiDrafts[zone.id] = {
      selectedPreset: preset ? preset.id : 'custom',
      customName: preset ? '' : zone.plantType,
      archetypeKey: 'balanced_garden',
      recognition: preset ? null : recognizeCustomPlant(zone.plantType),
      autoSched: true,
      loading: false,
      selectedDuration: zone.selectedDuration,
      minMoisture: zone.minMoisture,
      maxMoisture: zone.maxMoisture,
      name: zone.name,
      relayGpio: Number(zone.relayGpio || ESP32_RELAY_GPIOS[0]),
      hasSensor: zone.hasSensor !== false,
      sensorGpio: zone.sensorGpio != null ? Number(zone.sensorGpio) : ESP32_SENSOR_ADC1_GPIOS[0],
      plantDirty: false,
    };
  }
  return plantUiDrafts[zone.id];
}

// Trả về bản sao thông tin cây trồng với tên/nhóm/lưu ý đã dịch theo ngôn ngữ hiện tại.
function localizePlantObj(obj) {
  if (!obj || getLang() !== 'en') return obj;
  const pEn = obj.id && PLANT_PRESET_EN[obj.id];
  if (pEn) return { ...obj, name: pEn.name, categoryLabel: pEn.categoryLabel, careTip: pEn.careTip };
  const aEn = (obj.archetype || obj.key) && ARCHETYPE_EN[obj.archetype || obj.key];
  if (aEn) return { ...obj, categoryLabel: aEn.categoryLabel, careTip: aEn.careTip };
  return obj;
}

// Sinh mã HTML các thẻ <option> danh sách cây mẫu gom theo từng nhóm cây.
function buildPlantSelectOptionsHtml(selectedValue) {
  const isEn = getLang() === 'en';
  const groupsHtml = PLANT_GROUPS.map((grp) => {
    const opts = PLANT_PRESETS.filter((p) => p.group === grp.id)
      .map((p) => {
        const lp = localizePlantObj(p);
        return `<option value="${p.id}" ${selectedValue === p.id ? 'selected' : ''}>${escapeHtml(lp.name)} (${p.minMoisture}%–${p.maxMoisture}%)</option>`;
      })
      .join('');
    return `<optgroup label="${escapeHtml(isEn && grp.enLabel ? grp.enLabel : grp.label)}">${opts}</optgroup>`;
  }).join('');

  const customLbl = isEn ? 'Custom plant / grass name...' : 'Tự cài tên cây / cỏ khác...';
  return `${groupsHtml}<option value="custom" ${selectedValue === 'custom' ? 'selected' : ''}>${customLbl}</option>`;
}

// Sinh mã HTML các thẻ <option> cho danh sách mẫu đất/đặc tính tưới (SOIL_ARCHETYPES).
function buildArchetypeOptionsHtml(selectedKey) {
  const isEn = getLang() === 'en';
  return Object.values(SOIL_ARCHETYPES)
    .map((a) => {
      const lbl = isEn && ARCHETYPE_EN[a.key] ? ARCHETYPE_EN[a.key].label : a.label;
      return `<option value="${a.key}" ${selectedKey === a.key ? 'selected' : ''}>${escapeHtml(lbl)}</option>`;
    })
    .join('');
}

// Tổng hợp hồ sơ cây trồng cuối cùng (ngưỡng ẩm, thời lượng, lịch gợi ý) từ bản nháp hiện tại.
function resolveDraftProfile(draft) {
  const isEn = getLang() === 'en';
  if (draft.selectedPreset !== 'custom') {
    const preset = getPresetById(draft.selectedPreset);
    if (preset) {
      const lp = localizePlantObj(preset);
      return {
        ...lp,
        displayName: lp.name,
        sourceLabel: isEn ? 'Common Preset' : 'Giống cây phổ biến',
      };
    }
  }

  const customName = (draft.customName || '').trim() || (isEn ? 'Custom Plant' : 'Cây trồng tùy chỉnh');
  if (draft.recognition && normalizeViText(draft.recognition.displayName) === normalizeViText(customName)) {
    if (draft.archetypeOverride && SOIL_ARCHETYPES[draft.archetypeKey]) {
      const arch = localizePlantObj(SOIL_ARCHETYPES[draft.archetypeKey]);
      return {
        ...arch,
        id: 'custom',
        displayName: customName,
        sourceLabel: isEn ? 'Custom Moisture Group' : 'Tùy chỉnh nhóm độ ẩm',
      };
    }
    return localizePlantObj(draft.recognition);
  }

  const arch = localizePlantObj(SOIL_ARCHETYPES[draft.archetypeKey] || SOIL_ARCHETYPES.balanced_garden);
  return {
    ...arch,
    id: 'custom',
    displayName: customName,
    sourceLabel: isEn ? 'Auto-Detected' : 'Suy luận tự động',
  };
}

// Sinh HTML xem trước thông tin nhận diện cây, độ ẩm đề xuất và lịch tưới gợi ý.
function renderPlantPreviewHtml(profile, loading = false) {
  const isEn = getLang() === 'en';
  if (loading) {
    return `<div class="plant-tip">${isEn ? 'Looking up botanical traits & soil moisture profile...' : 'Đang tra cứu đặc tính sinh học &amp; độ ẩm đất cho giống cây...'}</div>`;
  }
  const lp = localizePlantObj(profile);
  const targetText = isEn ? 'Target soil moisture:' : 'Độ ẩm đất mục tiêu:';
  const perRun = isEn ? 'min/run' : 'phút/lần';
  const recText = isEn ? 'Suggested schedule:' : 'Lịch đề xuất:';
  return `
    <div class="plant-preview-head">
      <span class="plant-badge">${escapeHtml(lp.categoryLabel)}</span>
      <span class="muted">${escapeHtml(lp.sourceLabel || '')}</span>
    </div>
    <div class="plant-preview-stats">
      <span>${targetText} <strong>${lp.minMoisture}% – ${lp.maxMoisture}%</strong> (${lp.duration} ${perRun})</span>
      <span>${recText} <strong>${escapeHtml(formatScheduleSummary(lp.schedules))}</strong></span>
    </div>
    <div class="plant-tip">${escapeHtml(lp.careTip)}</div>
  `;
}

// Đồng bộ ngưỡng ẩm tối thiểu/tối đa và thời lượng tưới của bản nháp theo hồ sơ cây.
function syncDraftThresholdsFromProfile(draft, profile) {
  if (!draft || !profile) return;
  const fixed = enforceMinGap(profile.minMoisture, profile.maxMoisture);
  draft.minMoisture = fixed.minMoisture;
  draft.maxMoisture = fixed.maxMoisture;
  const dur = Math.round(Number(profile.duration));
  if (!Number.isNaN(dur) && dur > 0) {
    draft.selectedDuration = dur;
  }
}

// Áp dụng hồ sơ cây trồng vào vùng tưới, tùy chọn tự sinh lịch tưới, lưu state và đồng bộ ESP32.
function applyPlantProfileToZone(zoneId, profile, displayName, autoCreateSchedule = true, overrides = null) {
  const zone = state.zones.find((z) => z.id === zoneId);
  if (!zone || !profile) return;

  const cleanName = String(displayName || profile.displayName || profile.name || '').trim() || zone.plantType;
  const rawMin = overrides && typeof overrides.minMoisture === 'number' ? overrides.minMoisture : profile.minMoisture;
  const rawMax = overrides && typeof overrides.maxMoisture === 'number' ? overrides.maxMoisture : profile.maxMoisture;
  const fixedGap = enforceMinGap(rawMin, rawMax);
  const durM = overrides && typeof overrides.duration === 'number' ? overrides.duration : profile.duration;
  zone.plantType = cleanName;
  zone.plantPresetId = profile.id || 'custom';
  zone.plantCategory = profile.categoryLabel;
  zone.plantCareTip = profile.careTip;
  zone.minMoisture = fixedGap.minMoisture;
  zone.maxMoisture = fixedGap.maxMoisture;
  zone.selectedDuration = durM;

  publishMqtt(`zone/${zone.id}/config`, {
    name: zone.name,
    plantType: zone.plantType,
    minMoisture: zone.minMoisture,
    maxMoisture: zone.maxMoisture,
    durationMin: zone.selectedDuration,
    relayGpio: zone.relayGpio,
    hasSensor: zone.hasSensor !== false,
    sensorGpio: zone.hasSensor !== false ? zone.sensorGpio : null,
    smartMode: Boolean(zone.smartMode),
  });

  let createdCount = 0;
  if (autoCreateSchedule && Array.isArray(profile.schedules) && profile.schedules.length > 0) {
    state.schedules = state.schedules.filter((s) => !(s.zoneId === zone.id && s.autoGenerated));
    const baseTs = Date.now();
    profile.schedules.forEach((slot, idx) => {
      state.schedules.push({
        id: `s_auto_${zone.id}_${idx}_${baseTs}`,
        zoneId: zone.id,
        time: slot.time,
        duration: slot.duration,
        days: [...slot.days],
        smartSkip: true,
        enabled: true,
        autoGenerated: true,
        fromSim: Boolean(state.simMode),
        plantName: cleanName,
      });
      createdCount++;
    });
    publishSchedulesToEsp();
  }

  saveState();
  syncAppConfigToCloud();
  const schedSummary = createdCount > 0 ? ` & tạo ${createdCount} lịch tự động (${formatScheduleSummary(profile.schedules)})` : '';
  addLog('auto', `Cài đặt Van ${zone.id} (${zone.name}) cho "${cleanName}": ẩm ${zone.minMoisture}%–${zone.maxMoisture}%${schedSummary}.`);
  showToast(`Đã áp dụng "${cleanName}" (${zone.minMoisture}%–${zone.maxMoisture}%)${createdCount > 0 ? ' và tự lên lịch!' : '!'}`);
  renderAll();
}

