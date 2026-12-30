/* =========================================================
 * MODULE 07: KHUNG GIAO DIỆN, ĐIỀU HƯỚNG, MODAL & PWA
 * Nhiệm vụ: Quản lý giao diện Sáng/Tối (hiệu ứng gợn sóng), thu gọn
 * thanh Sidebar, chuyển đổi ngôn ngữ tĩnh, bọc aria-hidden cho icon
 * Lucide, bẫy focus WAI-ARIA cho Modal, điều hướng view theo URL hash,
 * hộp thoại xác nhận/kéo trượt/Undo và hỗ trợ cài đặt PWA.
 * ========================================================= */

// ---------------- Theme & Sidebar ----------------
// Áp dụng giao diện sáng hoặc tối lên thuộc tính data-theme của tài liệu và cập nhật biểu đồ.
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  const hint = theme === 'dark' ? t('theme.toLight') : t('theme.toDark');
  if (btn) {
    btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    btn.setAttribute('aria-label', hint);
    btn.setAttribute('title', hint);
  }
  saveState();
  updateChartThemeColors();
}

let langAnimToken = 0;

// Trả về mã view (trang) đang hiển thị hiện tại trên Dashboard.
function getCurrentViewId() {
  const active = document.querySelector('.view.active');
  return active ? active.id.replace('view-', '') : 'overview';
}

/* Topbar title: full `views.*` on desktop, short `nav.*` on phones. */
// Cập nhật tiêu đề thanh header trên cùng khớp với view và ngôn ngữ đang mở.
function updatePageTitle(viewId = getCurrentViewId()) {
  const pageTitle = document.getElementById('pageTitle');
  if (!pageTitle) return;
  const fullText = t(`views.${viewId}`);
  let shown = fullText;
  if (window.matchMedia('(max-width: 600px)').matches) {
    shown = t(`nav.${viewId}`);
    if (viewId === 'guide' && window.matchMedia('(max-width: 420px)').matches) shown = t('mnav.guide');
  }
  pageTitle.textContent = shown;
  pageTitle.title = fullText;
}

let pageTitleResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(pageTitleResizeTimer);
  pageTitleResizeTimer = setTimeout(() => updatePageTitle(), 150);
});

// Gán nội dung đã dịch vào phần tử DOM (dùng innerHTML cho các khóa được phép HTML).
function setI18nContent(el, key) {
  const val = t(key);
  if (HTML_I18N_KEYS.has(key)) {
    el.innerHTML = val;
  } else {
    el.textContent = val;
  }
}

// Cập nhật toàn bộ văn bản tĩnh, placeholder và nhãn aria theo ngôn ngữ hiện tại.
function applyLanguageStatic(animate = false) {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('doc.title');

  const codeEl = document.getElementById('langCodeLabel');
  if (codeEl) codeEl.textContent = lang.toUpperCase();

  const langBtn = document.getElementById('langToggleBtn');
  if (langBtn) {
    const meta = LANG_OPTIONS.find((item) => item.id === lang) || LANG_OPTIONS[0];
    langBtn.setAttribute('aria-label', `${t('lang.label')}: ${meta.name}`);
    langBtn.setAttribute('title', meta.name);
  }

  document.querySelectorAll('#langDropdown .lang-op').forEach((op) => {
    const on = op.dataset.lang === lang;
    op.classList.toggle('is-on', on);
    op.setAttribute('aria-selected', String(on));
  });

  renderCitySelectOptions();

  document.querySelectorAll('#schedDays .day-pill').forEach((pill) => {
    const day = pill.dataset.day;
    pill.textContent = lang === 'en' && DAY_EN_MAP[day] ? DAY_EN_MAP[day] : day;
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((inp) => {
    inp.placeholder = t(inp.dataset.i18nPlaceholder);
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const sp = btn.querySelector('[data-i18n]');
    if (sp && sp.dataset.i18n) btn.title = t(sp.dataset.i18n);
  });

  const isEn = lang === 'en';
  const collapseBtn = document.getElementById('sidebarCollapseBtn');
  if (collapseBtn) {
    const collapseLbl = state.sidebarCollapsed
      ? (isEn ? 'Expand sidebar' : 'Mở rộng thanh bên')
      : (isEn ? 'Collapse sidebar' : 'Thu gọn thanh bên');
    collapseBtn.setAttribute('aria-label', collapseLbl);
    collapseBtn.setAttribute('title', collapseLbl);
  }
  const navMenu = document.querySelector('.nav-menu');
  if (navMenu) navMenu.setAttribute('aria-label', isEn ? 'Main navigation' : 'Điều hướng chính');
  const closeMenuBtn = document.getElementById('sidebarCloseBtn');
  if (closeMenuBtn) {
    const lbl = isEn ? 'Close menu' : 'Đóng menu';
    closeMenuBtn.setAttribute('title', lbl);
    closeMenuBtn.setAttribute('aria-label', lbl);
  }
  const openMenuBtn = document.getElementById('mobileMenuBtn');
  if (openMenuBtn) openMenuBtn.setAttribute('aria-label', isEn ? 'Open menu' : 'Mở menu');
  const installBtn = document.getElementById('sidebarInstallAppBtn');
  if (installBtn) installBtn.setAttribute('title', t('action.installApp'));
  const logoutTitle = t('auth.logout');
  document.getElementById('sidebarLogoutBtn')?.setAttribute('title', logoutTitle);
  document.getElementById('topbarLogoutBtn')?.setAttribute('title', logoutTitle);
  document.getElementById('smartBanner')?.setAttribute('aria-label', isEn ? 'View detailed weather forecast' : 'Xem dự báo thời tiết chi tiết');
  document.querySelector('.banner-oppo-metrics')?.setAttribute('aria-label', isEn ? 'Current weather metrics' : 'Chỉ số thời tiết hiện tại');

  const logFilterEl = document.getElementById('logFilter');
  if (logFilterEl) logFilterEl.setAttribute('aria-label', t('logs.filterLabel'));

  renderGuide();

  updatePageTitle();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = Array.from(document.querySelectorAll('[data-i18n]'));
  const token = ++langAnimToken;

  if (!animate || reduced) {
    targets.forEach((el) => setI18nContent(el, el.dataset.i18n));
    updateEmergencyStopBtnDom();
    renderHistoryToolbarAndPills();
    if (historyViewState.popoverOpen) renderHistoryCalendar();
    return;
  }

  let animIndex = 0;
  targets.forEach((el) => {
    const key = el.dataset.i18n;
    if (key === 'action.emergencyStop' && isEmergencyStopActive()) {
      updateEmergencyStopBtnDom();
      return;
    }
    const tag = el.tagName;
    const isVisibleOptionOrHidden = tag === 'OPTION' || el.offsetParent === null;
    if (isVisibleOptionOrHidden) {
      setI18nContent(el, key);
      return;
    }

    const delay = Math.min(animIndex, 10) * 24;
    animIndex += 1;

    const currentHtml = el.innerHTML;
    el.innerHTML = `<span class="lang-sw"><span>${currentHtml}</span></span>`;
    const sw = el.querySelector('.lang-sw');
    if (!sw) {
      setI18nContent(el, key);
      return;
    }

    setTimeout(() => {
      if (token !== langAnimToken || !sw.isConnected) return;
      sw.classList.remove('is-in');
      sw.classList.add('is-go');

      setTimeout(() => {
        if (token !== langAnimToken || !el.isConnected) return;
        const inner = sw.querySelector('span');
        if (!inner) {
          setI18nContent(el, key);
          return;
        }
        if (HTML_I18N_KEYS.has(key)) inner.innerHTML = t(key);
        else inner.textContent = t(key);

        sw.classList.remove('is-go');
        void sw.offsetWidth;
        sw.classList.add('is-in');

        setTimeout(() => {
          if (token !== langAnimToken || !el.isConnected) return;
          setI18nContent(el, key);
        }, 360);
      }, 220);
    }, delay);
  });

  renderHistoryToolbarAndPills();
  updateChartsData();
  if (historyViewState.popoverOpen) renderHistoryCalendar();
}

// Khởi tạo nút/menu chuyển đổi ngôn ngữ Việt–Anh và gắn sự kiện chọn.
function initLanguageSwitcher() {
  const wrap = document.getElementById('langSwitcher');
  const btn = document.getElementById('langToggleBtn');
  const dd = document.getElementById('langDropdown');
  if (!wrap || !btn || !dd) return;

  dd.innerHTML = LANG_OPTIONS.map(
    (opt) => `
    <button type="button" class="lang-op" role="option" data-lang="${opt.id}" lang="${opt.id}">
      <span class="lang-op-code" aria-hidden="true">${opt.code}</span>
      <span>${opt.name}</span>
      <svg viewBox="0 0 14 14" aria-hidden="true">
        <path d="M2.5 7.5l3 3 6-6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>`
  ).join('');

  const setOpen = (open) => {
    wrap.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    setOpen(!wrap.classList.contains('is-open'));
  });

  dd.querySelectorAll('.lang-op').forEach((op) => {
    op.addEventListener('click', () => {
      const chosen = op.dataset.lang;
      setOpen(false);
      if (!chosen || chosen === getLang()) return;
      state.lang = chosen;
      saveState();
      applyLanguageStatic(true);
      applyTheme(state.theme);
      rebuildCharts();
      renderAll();
    });
  });

  document.addEventListener('click', (e) => {
    if (!wrap.contains(e.target)) setOpen(false);
  });

  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setOpen(false);
      btn.focus();
    }
  });

  applyLanguageStatic(false);
}

// Chuyển đổi chế độ Sáng/Tối kèm hiệu ứng lan tỏa tròn (ripple) mượt mà.
function toggleThemeWithRipple(triggerEl) {
  if (isThemeTransitioning) return;

  const nextTheme = state.theme === 'light' ? 'dark' : 'light';
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rm || typeof document.startViewTransition !== 'function' || !triggerEl) {
    applyTheme(nextTheme);
    return;
  }

  const r = triggerEl.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const cr = Math.hypot(
    Math.max(cx, window.innerWidth - cx),
    Math.max(cy, window.innerHeight - cy)
  ) * 1.08;

  const token = ++themeTransitionToken;
  isThemeTransitioning = true;
  document.documentElement.classList.add('is-theme-vt');

  const cleanup = () => {
    if (token !== themeTransitionToken) return;
    isThemeTransitioning = false;
    document.documentElement.classList.remove('is-theme-vt');
  };

  try {
    const vt = document.startViewTransition(() => {
      applyTheme(nextTheme);
    });
    vt.ready
      .then(() => {
        const anim = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
              `circle(${cr.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`,
            ],
          },
          {
            duration: 540,
            easing: 'cubic-bezier(0.25, 0.9, 0.3, 1)',
            fill: 'both',
            pseudoElement: '::view-transition-new(root)',
          }
        );
        anim.finished.catch(() => {});
      })
      .catch(() => {});
    vt.finished.finally(cleanup);
    setTimeout(cleanup, 700);
  } catch {
    cleanup();
    applyTheme(nextTheme);
  }
}

// Tính toán và di chuyển viên thuốc đánh dấu mục menu đang active trên sidebar.
function positionNavActivePill(instant = false) {
  const pill = document.getElementById('navActivePill');
  const activeNav = document.querySelector('.nav-menu .nav-item.active');
  if (!pill || !activeNav) return;

  const y = activeNav.offsetTop;
  if (instant) {
    pill.style.transition = 'none';
    pill.style.setProperty('--py', `${y}px`);
    void pill.offsetWidth;
    pill.style.transition = '';
  } else {
    pill.style.setProperty('--py', `${y}px`);
  }
}

// Áp dụng trạng thái thu gọn/mở rộng thanh menu sidebar trên desktop.
function applySidebarCollapsed(collapsed) {
  state.sidebarCollapsed = Boolean(collapsed);
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.classList.toggle('collapsed', state.sidebarCollapsed);
  }
  const btn = document.getElementById('sidebarCollapseBtn');
  if (btn) {
    const isEn = getLang() === 'en';
    const collapseLbl = state.sidebarCollapsed
      ? (isEn ? 'Expand sidebar' : 'Mở rộng thanh bên')
      : (isEn ? 'Collapse sidebar' : 'Thu gọn thanh bên');
    btn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
    btn.setAttribute('aria-label', collapseLbl);
    btn.setAttribute('title', collapseLbl);
  }
  saveState();
  setTimeout(() => {
    positionNavActivePill(true);
    Object.values(charts).forEach((c) => c && c.resize());
  }, 600);
}

// Đóng thanh menu sidebar trượt trên màn hình điện thoại.
function closeMobileSidebar() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebarBackdrop')?.classList.remove('open');
}

// ---------------- Decorative Lucide Icons Helper ----------------
// Gắn aria-hidden='true' cho các biểu tượng Lucide mang tính trang trí.
function markDecorativeLucideIcons() {
  document.querySelectorAll('svg.lucide:not([aria-hidden])').forEach((svg) => {
    const owner = svg.closest('button, a, [role="button"], .plant-box-title, .cal-head, .mode-pill, .banner-oppo-loc, .banner-metric-lbl, .badge, .guide-card-head, .auth-logo, .brand-logo, .confirm-icon, .fault-banner-icon');
    if (!owner) {
      svg.setAttribute('aria-hidden', 'true');
      return;
    }
    const hasAriaLabel = owner.hasAttribute('aria-label') || owner.hasAttribute('aria-labelledby');
    const hasText = Boolean((owner.textContent || '').trim());
    if (hasAriaLabel || hasText || owner.classList.contains('auth-logo') || owner.classList.contains('brand-logo') || owner.classList.contains('confirm-icon') || owner.classList.contains('fault-banner-icon')) {
      svg.setAttribute('aria-hidden', 'true');
    }
  });
}

// Bọc hàm lucide.createIcons để tự động gắn thuộc tính hỗ trợ truy cập sau mỗi lần render icon.
function installLucideAriaWrapper() {
  if (typeof lucide === 'undefined' || typeof lucide.createIcons !== 'function' || lucide._ecoAriaWrapped) return;
  const orig = lucide.createIcons.bind(lucide);
  lucide.createIcons = (...args) => {
    const res = orig(...args);
    markDecorativeLucideIcons();
    return res;
  };
  lucide._ecoAriaWrapped = true;
}

// ---------------- Modal Focus Management (WAI-ARIA) ----------------
const MODAL_STACK_IDS = ['confirmModal', 'addValveModal', 'valveSettingsModal', 'scheduleModal', 'installAppModal'];
const MODAL_FOCUSABLE_SEL = 'a[href], button:not([disabled]):not([hidden]), input:not([disabled]):not([type="hidden"]):not([hidden]), select:not([disabled]):not([hidden]), textarea:not([disabled]):not([hidden]), [tabindex]:not([tabindex="-1"]):not([hidden])';
let modalFocusTrapBound = false;

// Tìm hộp thoại (modal) đang mở ở lớp trên cùng.
function getTopOpenModal() {
  for (let i = 0; i < MODAL_STACK_IDS.length; i += 1) {
    const el = document.getElementById(MODAL_STACK_IDS[i]);
    if (el && el.classList.contains('open')) return el;
  }
  return null;
}

// Lấy danh sách các phần tử có thể focus bằng bàn phím bên trong một modal.
function getModalFocusable(modalEl) {
  const dialog = modalEl.querySelector('.modal-dialog') || modalEl;
  return Array.from(dialog.querySelectorAll(MODAL_FOCUSABLE_SEL)).filter((el) => {
    if (el.hidden || el.closest('[hidden]')) return false;
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && el.getClientRects().length > 0;
  });
}

// Giữ vòng lặp Tab/Shift+Tab nằm gọn bên trong modal và đóng modal khi nhấn Escape.
function handleModalFocusTrapKeydown(e) {
  if (e.key !== 'Tab') return;
  const topModal = getTopOpenModal();
  if (!topModal) return;
  const focusables = getModalFocusable(topModal);
  if (focusables.length === 0) {
    e.preventDefault();
    const dlg = topModal.querySelector('.modal-dialog');
    if (dlg) {
      if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
      dlg.focus();
    }
    return;
  }
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = document.activeElement;
  if (e.shiftKey) {
    if (active === first || !topModal.contains(active)) {
      e.preventDefault();
      last.focus();
    }
  } else if (active === last || !topModal.contains(active)) {
    e.preventDefault();
    first.focus();
  }
}

// Lưu phần tử focus cũ, chuyển focus vào modal vừa mở và kích hoạt bẫy phím Tab.
function activateModalFocus(modalEl) {
  if (!modalEl) return;
  if (!modalFocusTrapBound) {
    document.addEventListener('keydown', handleModalFocusTrapKeydown);
    modalFocusTrapBound = true;
  }
  if (!modalEl._prevFocus && document.activeElement && document.activeElement !== document.body && !modalEl.contains(document.activeElement)) {
    modalEl._prevFocus = document.activeElement;
  }
  const moveFocus = () => {
    if (!modalEl.classList.contains('open')) return;
    const focusables = getModalFocusable(modalEl);
    if (focusables.length > 0) {
      focusables[0].focus({ preventScroll: true });
    } else {
      const dlg = modalEl.querySelector('.modal-dialog');
      if (dlg) {
        if (!dlg.hasAttribute('tabindex')) dlg.setAttribute('tabindex', '-1');
        dlg.focus({ preventScroll: true });
      }
    }
  };
  if (typeof window.requestAnimationFrame === 'function') window.requestAnimationFrame(moveFocus);
  else setTimeout(moveFocus, 0);
}

// Gỡ bẫy focus khi đóng modal và trả focus về phần tử mở modal trước đó.
function releaseModalFocus(modalEl) {
  if (!modalEl) return;
  const prev = modalEl._prevFocus;
  modalEl._prevFocus = null;
  if (prev && prev.isConnected && typeof prev.focus === 'function') {
    const nextOpen = getTopOpenModal();
    if (!nextOpen) {
      prev.focus({ preventScroll: true });
    }
  }
}

// ---------------- Navigation ----------------
const VALID_VIEWS = new Set(['overview', 'valves', 'schedules', 'weather', 'analytics', 'mqtt', 'settings', 'guide']);

// Đọc tên view hợp lệ từ phần #hash trên URL trình duyệt.
function getViewFromHash() {
  const raw = String(window.location.hash || '').replace(/^#/, '').trim().toLowerCase();
  return VALID_VIEWS.has(raw) ? raw : null;
}

// Chuyển sang hiển thị một trang (view) cụ thể, cập nhật menu, tiêu đề, hash và biểu đồ.
function switchView(viewId, opts = {}) {
  const safeView = VALID_VIEWS.has(viewId) ? viewId : 'overview';
  const prevView = getCurrentViewId();

  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  const target = document.getElementById(`view-${safeView}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item, .m-nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === safeView);
  });

  positionNavActivePill(false);

  updatePageTitle(safeView);
  document.querySelector('.topbar')?.classList.remove('topbar-hidden');
  closeMobileSidebar();
  if (prevView !== safeView) {
    window.scrollTo(0, 0);
  }

  if (opts.syncHash !== false && window.history && typeof window.history.pushState === 'function') {
    const nextHash = `#${safeView}`;
    if (window.location.hash !== nextHash) {
      if (prevView === safeView) window.history.replaceState(null, '', nextHash);
      else window.history.pushState(null, '', nextHash);
    }
  }

  if (safeView === 'weather' || safeView === 'overview') {
    maybeRefreshWeather(false);
  }

  if (safeView === 'analytics' || safeView === 'overview') {
    updateChartsData();
    if (safeView === 'analytics') {
      renderHistoryToolbarAndPills();
    }
    setTimeout(() => Object.values(charts).forEach((c) => c && c.resize()), 60);
  }
}

// ---------------- Modals & PWA Install ----------------
// Khởi tạo thanh thông báo hoàn tác (Undo) kèm thanh đếm ngược khi xóa/thay đổi dữ liệu.
function initUndoController() {
  const pill = document.getElementById('undoPill');
  const fg = document.getElementById('undoRingFg');
  const num = document.getElementById('undoRingNum');
  const labelEl = document.getElementById('undoPillLabel');
  const live = document.getElementById('undoLive');
  if (!pill || !fg || !num) return null;

  const LIFE = 5000;
  const C = 2 * Math.PI * 10;
  let slot = null;
  let raf = 0;
  let last = 0;
  let paused = false;

  // Hiện hoặc ẩn thanh hoàn tác (Undo Pill) và tùy chọn focus nút hoàn tác khi thao tác bằng bàn phím.
  function showPill(on, keyboard) {
    pill.classList.toggle('is-on', on);
    pill.tabIndex = on ? 0 : -1;
    if (on) pill.removeAttribute('aria-hidden');
    else pill.setAttribute('aria-hidden', 'true');
    if (on && keyboard) pill.focus();
  }

  // Chốt ngay thao tác đang chờ hoàn tác khi hết thời gian đếm ngược hoặc có thao tác mới.
  function commitNow() {
    if (!slot) return;
    const current = slot;
    slot = null;
    cancelAnimationFrame(raf);
    raf = 0;
    showPill(false);
    if (current.onCommit) current.onCommit();
  }

  // Cập nhật vòng tròn tiến trình đếm ngược 5 giây trên Undo Pill theo từng khung hình.
  function tick(now) {
    raf = 0;
    if (!pill.isConnected || !slot) return;
    if (!paused) slot.left -= Math.min(100, now - last);
    last = now;
    const f = Math.max(0, slot.left / LIFE);
    fg.style.strokeDasharray = `${(C * f).toFixed(2)} ${C.toFixed(2)}`;
    num.textContent = String(Math.max(1, Math.ceil(slot.left / 1000)));
    if (slot.left <= 0) {
      commitNow();
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  // Bắt đầu một phiên hoàn tác mới kèm nhãn hiển thị, callback chốt (onCommit) và callback hoàn tác (onUndo).
  function start({ label = 'Hoàn tác', announce = '', onCommit, onUndo, keyboard = false }) {
    if (slot) commitNow();
    slot = { left: LIFE, onCommit, onUndo };
    paused = false;
    last = performance.now();
    if (labelEl) labelEl.textContent = label;
    fg.style.strokeDasharray = `${C.toFixed(2)} ${C.toFixed(2)}`;
    num.textContent = '5';
    showPill(true, keyboard);
    if (live && announce) live.textContent = announce;
    raf = requestAnimationFrame(tick);
  }

  pill.addEventListener('click', (e) => {
    if (!slot) return;
    const current = slot;
    const keyboard = e.detail === 0;
    slot = null;
    cancelAnimationFrame(raf);
    raf = 0;
    showPill(false);
    if (current.onUndo) current.onUndo(keyboard);
    if (live) live.textContent = 'Đã hoàn tác';
  });

  pill.addEventListener('pointerenter', () => { paused = true; });
  pill.addEventListener('pointerleave', () => { paused = false; });
  pill.addEventListener('focus', () => { paused = true; });
  pill.addEventListener('blur', () => { paused = false; });

  return { start, commitNow };
}

// Khởi tạo nút kéo trượt xác nhận (dùng cho thao tác nhạy cảm như dừng khẩn cấp hoặc xóa).
function initSlideConfirmController() {
  const root = document.getElementById('slideConfirmRoot');
  if (!root) return null;
  const tr = root.querySelector('.sc-tr');
  const th = document.getElementById('slideConfirmThumb');
  const labelEl = document.getElementById('slideConfirmLabel');
  const doneLabelEl = document.getElementById('slideConfirmDoneLabel');
  const liveEl = document.getElementById('slideConfirmLive');
  const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const TH = 50;
  const PAD = 4;
  const DONE_W = 172;
  let x = 0;
  let v = 0;
  let target = 0;
  let raf = 0;
  let drag = null;
  let done = false;
  let tComplete = 0;
  let tIdle = 0;

  // Tính quãng đường kéo trượt tối đa hợp lệ của nút tròn bên trong thanh trượt xác nhận.
  function getMax() {
    const w = tr.clientWidth || 280;
    return Math.max(80, w - TH - PAD * 2);
  }

  // Cập nhật vị trí nút trượt, độ dài nền tiến trình và giá trị aria-valuenow theo tọa độ kéo xr.
  function paint(xr) {
    const max = getMax();
    const px = Math.max(0, Math.min(max, xr));
    const q = Math.min(0.16, Math.max(0, -xr) / 36);
    const p = max > 0 ? px / max : 0;
    root.style.setProperty('--sc-x', `${px.toFixed(2)}px`);
    root.style.setProperty('--sc-p', p.toFixed(3));
    th.style.setProperty('--sc-qx', (1 - q).toFixed(3));
    th.style.setProperty('--sc-qy', (1 + q * 0.5).toFixed(3));
    th.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  }

  // Hoàn tất xác nhận khi người dùng kéo đủ ngưỡng và kích hoạt callback hành động.
  function finish() {
    done = true;
    cancelAnimationFrame(raf);
    raf = 0;
    root.classList.remove('is-run');
    root.classList.add('is-done');
    x = DONE_W - TH - PAD * 2;
    paint(x);
    th.setAttribute('aria-valuetext', 'done');
    if (liveEl) liveEl.textContent = doneLabelEl?.textContent || 'Đã xác nhận';
    clearTimeout(tComplete);
    tComplete = setTimeout(() => {
      closeConfirmModal(true);
    }, rm ? 220 : 620);
  }

  // Xử lý đưa trạng thái thanh trượt về nghỉ sạch sẽ sau khi hoàn tất hoặc hủy kéo.
  function onRest() {
    if (target >= getMax() && !done && !drag) finish();
  }

  // Nội suy lò xo theo từng frame để nút trượt bật về đầu thanh mượt mà khi người dùng thả sớm.
  function frame() {
    raf = 0;
    if (!root.isConnected) return;
    const max = getMax();
    for (let i = 0; i < 4; i++) {
      const a = 260 * (target - x) - 15 * v;
      v += a / 240;
      x += v / 240;
    }
    paint(x);
    if (target >= max && !drag && !done && x >= max - 0.5) {
      finish();
      return;
    }
    if (Math.abs(target - x) < 0.05 && Math.abs(v) < 0.05) {
      x = target;
      v = 0;
      paint(x);
      onRest();
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  // Đặt mục tiêu vị trí trượt t và kích hoạt hoạt ảnh lò xo về vị trí đó.
  function go(t) {
    target = t;
    if (rm) {
      x = t;
      v = 0;
      paint(x);
      onRest();
      return;
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  // Đặt lại thanh trượt xác nhận về trạng thái ban đầu ngay lập tức không qua hoạt ảnh.
  function resetInstant() {
    cancelAnimationFrame(raf);
    raf = 0;
    clearTimeout(tComplete);
    clearTimeout(tIdle);
    drag = null;
    done = false;
    x = 0;
    v = 0;
    target = 0;
    root.classList.remove('is-run', 'is-done', 'is-back');
    paint(0);
    th.removeAttribute('aria-valuetext');
    if (liveEl) liveEl.textContent = '';
  }

  // Đổi nhãn hướng dẫn trước khi kéo và nhãn hiển thị sau khi kéo xác nhận xong.
  function setLabels(promptText, doneText = 'Đã xác nhận') {
    if (labelEl) labelEl.textContent = promptText || 'Trượt để xác nhận';
    if (doneLabelEl) doneLabelEl.textContent = doneText;
    th.setAttribute('aria-label', promptText || 'Trượt để xác nhận');
  }

  th.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || done) return;
    const r = tr.getBoundingClientRect();
    drag = {
      x0: e.clientX,
      b: x,
      k: (tr.offsetWidth || r.width || 280) / (r.width || 1),
      lx: e.clientX,
      lt: performance.now(),
      vel: 0,
    };
    cancelAnimationFrame(raf);
    raf = 0;
    v = 0;
    root.classList.add('is-run');
    clearTimeout(tIdle);
    try {
      th.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures
    }
  });

  th.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const max = getMax();
    const now = performance.now();
    const dt = Math.max(1, now - drag.lt);
    drag.vel = drag.vel * 0.6 + (((e.clientX - drag.lx) * drag.k) / dt) * 0.4;
    drag.lx = e.clientX;
    drag.lt = now;
    const raw = drag.b + (e.clientX - drag.x0) * drag.k;
    x = raw < 0 ? raw * 0.25 : raw > max ? max + (raw - max) * 0.15 : raw;
    paint(x);
    if (raw >= max) {
      drag = null;
      root.classList.remove('is-run');
      go(max);
    }
  });

  // Kết thúc thao tác kéo (thả chuột/chạm tay): chốt xác nhận nếu vượt ngưỡng, ngược lại bật về đầu.
  function up() {
    if (!drag) return;
    const max = getMax();
    const fling = drag.vel * 160;
    drag = null;
    root.classList.remove('is-run');
    if (x + fling >= max * 0.9) go(max);
    else go(0);
  }

  th.addEventListener('pointerup', up);
  th.addEventListener('pointercancel', up);

  th.addEventListener('keydown', (e) => {
    if (done) return;
    const max = getMax();
    const step = max / 4;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'End') {
      e.preventDefault();
      go(max);
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      go(Math.min(max, target + step));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'Home') {
      e.preventDefault();
      go(e.key === 'Home' ? 0 : Math.max(0, target - step));
    } else {
      return;
    }
    clearTimeout(tIdle);
    tIdle = setTimeout(() => {
      if (root.isConnected && !done && target < max) go(0);
    }, 1600);
  });

  paint(0);
  return { resetInstant, setLabels };
}

// Mở hộp thoại xác nhận với tiêu đề, mô tả, nhãn nút và callback xử lý tùy chỉnh.
function openConfirmModal({ title, message, confirmText = '', requireSlide = false, dangerSlide = false, onConfirm, onCancel }) {
  const modal = document.getElementById('confirmModal');
  if (!modal) {
    if (onConfirm) onConfirm();
    return;
  }
  confirmModalState = { onConfirm, onCancel };
  document.getElementById('confirmTitle').textContent = title || t('action.confirm');
  document.getElementById('confirmMessage').textContent = message || '';

  const okBtn = document.getElementById('confirmOkBtn');
  const slideRoot = document.getElementById('slideConfirmRoot');

  if (requireSlide && slideRoot && slideConfirmCtrl) {
    okBtn.hidden = true;
    slideRoot.hidden = false;
    const isDanger = Boolean(dangerSlide);
    slideRoot.classList.toggle('is-danger', isDanger);
    modal.classList.toggle('is-danger-modal', isDanger);
    slideConfirmCtrl.resetInstant();
    slideConfirmCtrl.setLabels(confirmText || t('slide.confirm'), t('slide.done'));
  } else {
    if (slideRoot) {
      slideRoot.hidden = true;
      slideRoot.classList.remove('is-danger');
    }
    modal.classList.remove('is-danger-modal');
    okBtn.hidden = false;
    okBtn.textContent = confirmText || t('action.confirmSwitch');
  }

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

// Đóng hộp thoại xác nhận và trả lại trạng thái focus trước đó.
function closeConfirmModal(confirmed) {
  const modal = document.getElementById('confirmModal');
  if (!modal) return;
  slideConfirmCtrl?.resetInstant();
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  const cb = confirmModalState;
  confirmModalState = null;
  releaseModalFocus(modal);
  if (cb) {
    if (confirmed && cb.onConfirm) cb.onConfirm();
    else if (!confirmed && cb.onCancel) cb.onCancel();
  }
}

// Kiểm tra ứng dụng web có đang chạy ở chế độ cài đặt độc lập (PWA standalone) hay không.
function isRunningStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

// Cập nhật trạng thái hiển thị nút và gợi ý cài đặt ứng dụng PWA theo nền tảng thiết bị.
function updatePwaUi() {
  const badge = document.getElementById('pwaStatusBadge');
  const directBtn = document.getElementById('pwaDirectInstallBtn');
  const hint = document.getElementById('installModalHint');
  const sidebarInstallBtn = document.getElementById('sidebarInstallAppBtn');
  const settingsInstallBtn = document.getElementById('settingsInstallAppBtn');
  const pwaCard = document.getElementById('pwaInstallCard');

  if (isRunningStandalone()) {
    if (sidebarInstallBtn) sidebarInstallBtn.hidden = true;
    if (settingsInstallBtn) settingsInstallBtn.hidden = true;
    if (pwaCard) pwaCard.hidden = true;
    if (badge) {
      badge.textContent = t('pwa.standalone');
      badge.className = 'badge badge-green';
    }
    if (hint) hint.textContent = t('pwaModal.hintStandalone');
    if (directBtn) directBtn.hidden = true;
    return;
  }

  if (sidebarInstallBtn) sidebarInstallBtn.hidden = false;
  if (settingsInstallBtn) settingsInstallBtn.hidden = false;
  if (pwaCard) pwaCard.hidden = false;

  if (deferredInstallPrompt) {
    if (badge) {
      badge.textContent = t('pwa.quick');
      badge.className = 'badge badge-green';
    }
    if (hint) hint.textContent = t('pwaModal.hintQuick');
    if (directBtn) directBtn.hidden = false;
  } else {
    if (badge) {
      badge.textContent = t('pwa.guide');
      badge.className = 'badge badge-outline';
    }
    if (hint) hint.textContent = t('pwaModal.hintGuide');
    if (directBtn) directBtn.hidden = true;
  }
}

// Mở hộp thoại hướng dẫn cài đặt ứng dụng web lên điện thoại/máy tính.
function openInstallAppModal() {
  updatePwaUi();
  const modal = document.getElementById('installAppModal');
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  lucide.createIcons();
  activateModalFocus(modal);
}

// Đóng hộp thoại hướng dẫn cài đặt ứng dụng PWA.
function closeInstallAppModal() {
  const modal = document.getElementById('installAppModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  releaseModalFocus(modal);
}

// Đăng ký Service Worker và lắng nghe sự kiện beforeinstallprompt cho tính năng PWA.
function initPwaSupport() {
  if ('serviceWorker' in navigator && ['http:', 'https:'].includes(window.location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    updatePwaUi();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    updatePwaUi();
    closeInstallAppModal();
    showToast('Đã cài đặt EcoGrow lên thiết bị!');
  });

  updatePwaUi();
}
