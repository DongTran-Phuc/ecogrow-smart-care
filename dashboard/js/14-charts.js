/* =========================================================
 * MODULE 14: BIỂU ĐỒ CHART.JS & BỘ LỌC LỊCH SỬ
 * Nhiệm vụ: Xây dựng, cập nhật dữ liệu và đồng bộ màu Sáng/Tối cho
 * biểu đồ độ ẩm 24h và biểu đồ lượng nước 7 ngày; quản lý lịch chọn
 * khoảng ngày lịch sử (tối đa 7 ngày liên tiếp).
 * ========================================================= */

// ---------------- Charts ----------------
// Đọc bảng màu biểu đồ từ biến CSS theo giao diện Sáng/Tối hiện tại.
function getChartPalette() {
  const styles = getComputedStyle(document.documentElement);
  return {
    gridColor: styles.getPropertyValue('--chart-grid').trim(),
    textColor: styles.getPropertyValue('--chart-text').trim(),
    mutedColor: styles.getPropertyValue('--text-muted').trim(),
    green: styles.getPropertyValue('--accent').trim(),
    amber: styles.getPropertyValue('--amber').trim(),
    cyan: styles.getPropertyValue('--cyan').trim(),
    isDark: document.documentElement.getAttribute('data-theme') === 'dark',
  };
}

// Tính màu nền và viền cho các cột biểu đồ lượng nước (làm nổi bật ngày đang chọn).
function getBarColorsForDates(dateKeys, mapObj, pal) {
  const missingBg = pal.isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(100, 116, 139, 0.18)';
  const selectedStroke = pal.isDark ? '#ecf7f1' : '#0f291a';
  const bg = [];
  const border = [];
  const borderWidth = [];
  dateKeys.forEach((ymd) => {
    const ok = hasDayAnyData(ymd, mapObj);
    bg.push(ok ? pal.green : missingBg);
    const isSel = ymd === historyViewState.selectedDay;
    border.push(isSel ? selectedStroke : (ok ? pal.green : missingBg));
    borderWidth.push(isSel ? 2 : 0);
  });
  return { bg, border, borderWidth };
}

// Tổng hợp nhãn ngày và mảng tổng lượng nước/thời gian tưới cho biểu đồ 7 ngày.
function getUsageChartDataPack() {
  const mapObj = getActiveHistoryMap();
  const dateKeys = getSelectedDateKeys();
  const todayYmd = formatDateKey();
  const labels = dateKeys.map((ymd) => formatShortDateLabel(ymd));
  const secValues = [];
  const minValues = [];
  const hasFlags = [];
  dateKeys.forEach((ymd) => {
    const rec = mapObj[ymd];
    const ok = hasDayAnyData(ymd, mapObj);
    hasFlags.push(ok);
    let sec = rec ? Math.max(0, Number(rec.waterSec) || 0) : 0;
    if (!state.simMode && ymd === todayYmd) {
      sec += Math.max(0, liveWaterInflightSec);
    }
    secValues.push(sec);
    minValues.push(ok || sec > 0 ? Math.round((sec / 60) * 10) / 10 : 0);
  });
  return { dateKeys, labels, secValues, minValues, hasFlags };
}

// Đảm bảo ngày đang chọn luôn nằm bên trong khoảng ngày lọc lịch sử.
function ensureSelectedDayInRange() {
  const keys = getSelectedDateKeys();
  if (keys.length === 0) return;
  if (!keys.includes(historyViewState.selectedDay)) {
    historyViewState.selectedDay = keys[keys.length - 1];
  }
}

// Chọn một ngày cụ thể để hiển thị chi tiết trên biểu đồ độ ẩm và cập nhật UI.
function selectMoistureDate(ymd) {
  if (!parseDateKey(ymd)) return;
  historyViewState.selectedDay = ymd;
  updateChartsData();
  renderHistoryToolbarAndPills();
}

// Render thanh công cụ chọn khoảng ngày lịch sử và các nút chọn nhanh ngày.
function renderHistoryToolbarAndPills() {
  ensureSelectedDayInRange();
  const mapObj = getActiveHistoryMap();
  const keys = getSelectedDateKeys();
  const count = keys.length;
  const rangeLabel = document.getElementById('historyRangeLabel');
  if (rangeLabel && count > 0) {
    rangeLabel.textContent =
      count === 1
        ? `${formatDmyDate(keys[0])} (1 ${t('hist.daysUnit')})`
        : `${formatDmyDate(keys[0])} – ${formatDmyDate(keys[count - 1])} (${count} ${t('hist.daysUnit')})`;
  }

  const waterTitle = document.getElementById('waterUsageChartTitle');
  if (waterTitle) {
    waterTitle.textContent =
      count === 7 && historyViewState.endDate === formatDateKey()
        ? t('card.waterUsage7d')
        : `${t('hist.waterRangeTitle')} (${count} ${t('hist.daysUnit')} — ${t('hist.minUnit')})`;
  }

  const mSub = document.getElementById('moistureSelectedDateSubtitle');
  if (mSub) {
    mSub.textContent = `${formatShortDateLabel(historyViewState.selectedDay)} (${formatDmyDate(historyViewState.selectedDay)}) • ${t('hist.hourlySub')}`;
  }

  const pillsWrap = document.getElementById('moistureDayPills');
  if (pillsWrap) {
    pillsWrap.innerHTML = keys
      .map((ymd) => {
        const has = hasDayMoistureData(mapObj[ymd]);
        const active = ymd === historyViewState.selectedDay;
        const cls = `day-select-pill ${has ? 'has-data' : 'no-data'} ${active ? 'active' : ''}`.trim();
        const titleTxt = has ? `${formatDmyDate(ymd)} — ${t('hist.hasData')}` : `${formatDmyDate(ymd)} — ${t('hist.noData')}`;
        return `<button type="button" class="${cls}" data-moisture-day="${ymd}" title="${escapeHtml(titleTxt)}"><span class="pill-dot"></span><span>${escapeHtml(formatShortDateLabel(ymd))}</span></button>`;
      })
      .join('');
    pillsWrap.querySelectorAll('[data-moisture-day]').forEach((btn) => {
      btn.addEventListener('click', () => selectMoistureDate(btn.dataset.moistureDay));
    });
  }

  const emptyEl = document.getElementById('moistureNoDataHint');
  if (emptyEl) {
    const rec = mapObj[historyViewState.selectedDay];
    const hasM = hasDayMoistureData(rec);
    emptyEl.hidden = hasM;
    if (!hasM) {
      emptyEl.textContent = `${t('hist.noMoistureForDay')} ${formatDmyDate(historyViewState.selectedDay)}`;
    }
  }
}

// Render lưới lịch popover cho phép người dùng chọn khoảng ngày tối đa 7 ngày.
function renderHistoryCalendar() {
  const titleEl = document.getElementById('calMonthTitle');
  const wkEl = document.getElementById('calWeekdays');
  const gridEl = document.getElementById('calDaysGrid');
  const hintEl = document.getElementById('calHintText');
  const nextBtn = document.getElementById('calNextMonthBtn');
  if (!titleEl || !wkEl || !gridEl) return;

  const isEn = getLang() === 'en';
  const y = historyViewState.calYear;
  const m = historyViewState.calMonth;
  const today = new Date();
  const todayYmd = formatDateKey(today);
  const mapObj = getActiveHistoryMap();

  const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  titleEl.textContent = isEn ? `${monthNamesEn[m]} ${y}` : `Tháng ${m + 1}, ${y}`;

  if (nextBtn) {
    const atCurrentMonth = y > today.getFullYear() || (y === today.getFullYear() && m >= today.getMonth());
    nextBtn.disabled = atCurrentMonth;
  }

  const wkDays = isEn ? CAL_WEEKDAYS_EN : CAL_WEEKDAYS_VI;
  wkEl.innerHTML = wkDays.map((d) => `<div class="cal-weekday">${d}</div>`).join('');

  const firstDay = new Date(y, m, 1, 12, 0, 0);
  const leadingBlanks = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(y, m + 1, 0, 12, 0, 0).getDate();
  const pStart = historyViewState.pendingStart;

  const cells = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push('<div class="cal-day-spacer"></div>');
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ymd = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const isFuture = ymd > todayYmd;
    const isToday = ymd === todayYmd;
    const hasData = !isFuture && hasDayAnyData(ymd, mapObj);
    const inRange = !pStart && ymd >= historyViewState.startDate && ymd <= historyViewState.endDate;
    const isStart = pStart ? ymd === pStart : ymd === historyViewState.startDate;
    const isEnd = !pStart && ymd === historyViewState.endDate;

    const cls = [
      'cal-day',
      isFuture ? 'is-future' : (hasData ? 'has-data' : 'no-data'),
      isToday ? 'is-today' : '',
      inRange ? 'in-range' : '',
      isStart ? 'range-start' : '',
      isEnd ? 'range-end' : '',
    ]
      .filter(Boolean)
      .join(' ');
    const tip = isFuture
      ? ''
      : `${formatDmyDate(ymd)} — ${hasData ? t('hist.hasData') : t('hist.noData')}`;
    cells.push(
      `<button type="button" class="${cls}" data-cal-date="${ymd}" ${isFuture ? 'disabled' : ''} title="${escapeHtml(tip)}"><span>${d}</span>${hasData ? '<span class="cal-dot"></span>' : ''}</button>`
    );
  }
  gridEl.innerHTML = cells.join('');

  if (hintEl) {
    hintEl.textContent = pStart ? t('hist.calHintEnd') : t('hist.calHintIdle');
  }

  gridEl.querySelectorAll('[data-cal-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const picked = btn.dataset.calDate;
      if (!picked || picked > todayYmd) return;
      if (!historyViewState.pendingStart) {
        historyViewState.pendingStart = picked;
        renderHistoryCalendar();
        return;
      }
      const res = clampRangeMax7(historyViewState.pendingStart, picked, todayYmd);
      historyViewState.pendingStart = null;
      historyViewState.startDate = res.startDate;
      historyViewState.endDate = res.endDate;
      const keys = getSelectedDateKeys();
      const mapCur = getActiveHistoryMap();
      // Prefer the latest day with moisture data inside the newly picked range
      const withData = keys.slice().reverse().find((k) => hasDayMoistureData(mapCur[k]));
      historyViewState.selectedDay = withData || keys[keys.length - 1] || picked;
      if (res.clamped) showToast(t('hist.calClampedToast'));
      setHistoryPopoverOpen(false);
      updateChartsData();
      renderHistoryToolbarAndPills();
    });
  });
}

// Mở hoặc đóng hộp lịch chọn khoảng ngày lịch sử.
function setHistoryPopoverOpen(open) {
  const pop = document.getElementById('historyCalPopover');
  const btn = document.getElementById('historyCalToggleBtn');
  historyViewState.popoverOpen = Boolean(open);
  if (pop) pop.hidden = !historyViewState.popoverOpen;
  if (btn) btn.setAttribute('aria-expanded', String(historyViewState.popoverOpen));
  if (historyViewState.popoverOpen) {
    renderHistoryCalendar();
  } else {
    historyViewState.pendingStart = null;
  }
}

// Đặt lại khoảng xem lịch sử về 7 ngày gần nhất tính đến hôm nay.
function resetHistoryRangeToLast7() {
  const todayYmd = formatDateKey();
  const now = new Date();
  historyViewState.startDate = addDaysKey(todayYmd, -(HISTORY_MAX_RANGE_DAYS - 1));
  historyViewState.endDate = todayYmd;
  historyViewState.selectedDay = todayYmd;
  historyViewState.calYear = now.getFullYear();
  historyViewState.calMonth = now.getMonth();
  historyViewState.pendingStart = null;
  updateChartsData();
  renderHistoryToolbarAndPills();
  if (historyViewState.popoverOpen) renderHistoryCalendar();
}

// Gắn các sự kiện click/chuyển tháng/chọn ngày cho bộ lịch lọc lịch sử.
function initHistoryCalendarEvents() {
  const toggleBtn = document.getElementById('historyCalToggleBtn');
  const pop = document.getElementById('historyCalPopover');
  const prevBtn = document.getElementById('calPrevMonthBtn');
  const nextBtn = document.getElementById('calNextMonthBtn');
  const resetBtn = document.getElementById('historyReset7dBtn');

  toggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setHistoryPopoverOpen(!historyViewState.popoverOpen);
  });

  pop?.addEventListener('click', (e) => {
    e.stopPropagation();
  });

  prevBtn?.addEventListener('click', () => {
    let m = historyViewState.calMonth - 1;
    let y = historyViewState.calYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    }
    historyViewState.calMonth = m;
    historyViewState.calYear = y;
    renderHistoryCalendar();
  });

  nextBtn?.addEventListener('click', () => {
    const today = new Date();
    let m = historyViewState.calMonth + 1;
    let y = historyViewState.calYear;
    if (m > 11) {
      m = 0;
      y += 1;
    }
    if (y > today.getFullYear() || (y === today.getFullYear() && m > today.getMonth())) return;
    historyViewState.calMonth = m;
    historyViewState.calYear = y;
    renderHistoryCalendar();
  });

  resetBtn?.addEventListener('click', resetHistoryRangeToLast7);

  document.addEventListener('click', (e) => {
    if (!historyViewState.popoverOpen) return;
    if (pop && !pop.contains(e.target) && toggleBtn && !toggleBtn.contains(e.target)) {
      setHistoryPopoverOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && historyViewState.popoverOpen) {
      setHistoryPopoverOpen(false);
    }
  });
}

// Cập nhật lại dữ liệu cho hai biểu đồ Chart.js mà không cần hủy và tạo mới.
function updateChartsData() {
  if (typeof Chart === 'undefined') return;
  if (!charts.overview && !charts.usage && !charts.zones) {
    rebuildCharts();
    return;
  }
  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];
  const mapObj = getActiveHistoryMap();
  ensureSelectedDayInRange();

  if (charts.overview) {
    const rolling = getRolling24hSeries();
    charts.overview.data.labels = rolling.labels;
    charts.overview.data.datasets = state.zones.map((z, idx) => ({
      label: `${getZoneDisplayName(z)} (%)`,
      data: rolling.byZoneId[z.id] || new Array(24).fill(null),
      borderColor: palette[idx % palette.length],
      backgroundColor: palette[idx % palette.length],
      tension: 0.3,
      spanGaps: false,
      pointRadius: 2,
    }));
    charts.overview.update('none');
  }

  if (charts.usage) {
    const pack = getUsageChartDataPack();
    const barColors = getBarColorsForDates(pack.dateKeys, mapObj, pal);
    charts.usage._ecoDateKeys = pack.dateKeys;
    charts.usage._ecoSecValues = pack.secValues;
    charts.usage._ecoHasFlags = pack.hasFlags;
    charts.usage.data.labels = pack.labels;
    charts.usage.data.datasets[0].label = t('chart.waterUsed');
    charts.usage.data.datasets[0].data = pack.minValues;
    charts.usage.data.datasets[0].backgroundColor = barColors.bg;
    charts.usage.data.datasets[0].borderColor = barColors.border;
    charts.usage.data.datasets[0].borderWidth = barColors.borderWidth;
    charts.usage.update('none');
  }

  if (charts.zones) {
    const dayRec = mapObj[historyViewState.selectedDay];
    charts.zones.data.labels = HOURS_24_LABELS;
    charts.zones.data.datasets = state.zones.map((z, idx) => ({
      label: getZoneDisplayName(z),
      data: getZoneMoistureDayArray(dayRec, z.id),
      borderColor: palette[idx % palette.length],
      backgroundColor: palette[idx % palette.length],
      tension: 0.3,
      spanGaps: false,
      pointRadius: 2.5,
    }));
    charts.zones.update('none');
  }
}

// Cập nhật màu chữ, lưới và đường dữ liệu trên biểu đồ khi đổi giao diện Sáng/Tối.
function updateChartThemeColors() {
  if (typeof Chart === 'undefined') return;
  const list = Object.values(charts).filter(Boolean);
  if (list.length === 0) {
    rebuildCharts();
    return;
  }

  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];
  const mapObj = getActiveHistoryMap();

  if (charts.overview) {
    charts.overview.data.datasets.forEach((ds, i) => {
      ds.borderColor = palette[i % palette.length];
      ds.backgroundColor = palette[i % palette.length];
    });
  }
  if (charts.usage) {
    const keys = charts.usage._ecoDateKeys || getSelectedDateKeys();
    const barColors = getBarColorsForDates(keys, mapObj, pal);
    charts.usage.data.datasets[0].backgroundColor = barColors.bg;
    charts.usage.data.datasets[0].borderColor = barColors.border;
    charts.usage.data.datasets[0].borderWidth = barColors.borderWidth;
  }
  if (charts.zones) {
    charts.zones.data.datasets.forEach((ds, i) => {
      ds.borderColor = palette[i % palette.length];
      ds.backgroundColor = palette[i % palette.length];
    });
  }

  list.forEach((c) => {
    if (c.options.plugins?.legend?.labels) c.options.plugins.legend.labels.color = pal.textColor;
    if (c.options.scales?.x) {
      c.options.scales.x.ticks.color = pal.textColor;
      c.options.scales.x.grid.color = pal.gridColor;
    }
    if (c.options.scales?.y) {
      c.options.scales.y.ticks.color = pal.textColor;
      c.options.scales.y.grid.color = pal.gridColor;
    }
    c.update('none');
  });
}

// Hủy và khởi tạo lại toàn bộ đối tượng biểu đồ Chart.js (độ ẩm 24h & lượng nước 7 ngày).
function rebuildCharts() {
  if (typeof Chart === 'undefined') return;
  const pal = getChartPalette();
  const palette = [pal.green, pal.cyan, pal.amber, '#8b5cf6', '#ec4899', '#14b8a6'];

  Object.values(charts).forEach((c) => c && c.destroy());
  charts = {};

  ensureSelectedDayInRange();
  const mapObj = getActiveHistoryMap();
  const rolling = getRolling24hSeries();
  const dayRec = mapObj[historyViewState.selectedDay];
  const usagePack = getUsageChartDataPack();
  const barColors = getBarColorsForDates(usagePack.dateKeys, mapObj, pal);

  const ctx1 = document.getElementById('overviewChart');
  if (ctx1) {
    charts.overview = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: rolling.labels,
        datasets: state.zones.map((z, idx) => ({
          label: `${getZoneDisplayName(z)} (%)`,
          data: rolling.byZoneId[z.id] || new Array(24).fill(null),
          borderColor: palette[idx % palette.length],
          backgroundColor: palette[idx % palette.length],
          tension: 0.3,
          spanGaps: false,
          pointRadius: 2,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: pal.textColor } } },
        scales: {
          x: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor } },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, min: 0, max: 100 },
        },
      },
    });
  }

  const ctx2 = document.getElementById('waterUsageChart');
  if (ctx2) {
    charts.usage = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: usagePack.labels,
        datasets: [
          {
            label: t('chart.waterUsed'),
            data: usagePack.minValues,
            backgroundColor: barColors.bg,
            borderColor: barColors.border,
            borderWidth: barColors.borderWidth,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        onClick: (_evt, elements) => {
          if (!elements || elements.length === 0) return;
          const idx = elements[0].index;
          const keys = charts.usage?._ecoDateKeys || [];
          if (keys[idx]) selectMoistureDate(keys[idx]);
        },
        plugins: {
          legend: { labels: { color: pal.textColor } },
          tooltip: {
            callbacks: {
              title: (items) => {
                const idx = items?.[0]?.dataIndex ?? 0;
                const keys = charts.usage?._ecoDateKeys || [];
                return keys[idx] ? `${formatShortDateLabel(keys[idx])} (${formatDmyDate(keys[idx])})` : '';
              },
              label: (ctx) => {
                const idx = ctx.dataIndex;
                const flags = charts.usage?._ecoHasFlags || [];
                const secs = charts.usage?._ecoSecValues || [];
                if (!flags[idx] && !(secs[idx] > 0)) {
                  return t('hist.noDataTooltip');
                }
                return `${t('chart.waterUsed')}: ${formatWaterDuration(secs[idx])}`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: (ctx) => {
                const flags = charts.usage?._ecoHasFlags || [];
                return flags[ctx.index] === false ? pal.mutedColor : pal.textColor;
              },
            },
            grid: { color: pal.gridColor },
          },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, beginAtZero: true },
        },
      },
    });
    charts.usage._ecoDateKeys = usagePack.dateKeys;
    charts.usage._ecoSecValues = usagePack.secValues;
    charts.usage._ecoHasFlags = usagePack.hasFlags;
  }

  const ctx3 = document.getElementById('zonesMoistureChart');
  if (ctx3) {
    charts.zones = new Chart(ctx3, {
      type: 'line',
      data: {
        labels: HOURS_24_LABELS,
        datasets: state.zones.map((z, idx) => ({
          label: getZoneDisplayName(z),
          data: getZoneMoistureDayArray(dayRec, z.id),
          borderColor: palette[idx % palette.length],
          backgroundColor: palette[idx % palette.length],
          tension: 0.3,
          spanGaps: false,
          pointRadius: 2.5,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { labels: { color: pal.textColor } } },
        scales: {
          x: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor } },
          y: { ticks: { color: pal.textColor }, grid: { color: pal.gridColor }, min: 0, max: 100 },
        },
      },
    });
  }

  renderHistoryToolbarAndPills();
}

