/* =========================================================
 * MODULE 05: HÀM TIỆN ÍCH DÙNG CHUNG
 * Nhiệm vụ: Định dạng thời gian & đếm ngược, ghi nhật ký hoạt động,
 * hiển thị thông báo nổi (Toast) và escape HTML an toàn chống XSS.
 * ========================================================= */

// ---------------- Helpers ----------------
// Trả về chuỗi giờ hiện tại dạng HH:MM:SS theo múi giờ Việt Nam.
function nowTimeStr() {
  return new Date().toLocaleTimeString('vi-VN', { hour12: false });
}

// Định dạng số giây đếm ngược thành chuỗi MM:SS.
function formatCountdown(sec) {
  const total = Math.max(0, Math.ceil(Number(sec) || 0));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

// Thêm một bản ghi mới vào đầu nhật ký hoạt động (giữ tối đa 50 dòng) và lưu state.
function addLog(type, text, textEn = '') {
  state.logs.unshift({ time: nowTimeStr(), type, text, textEn: textEn || undefined });
  if (state.logs.length > 80) state.logs.pop();
  saveState();
  renderLogs();
}

// Tự suy đoán mức độ thông báo Toast (error/warn/success/info) dựa trên từ khóa nội dung.
function inferToastTone(text, explicitType) {
  if (explicitType === 'success' || explicitType === 'warn' || explicitType === 'error' || explicitType === 'info') {
    return explicitType;
  }
  const lower = String(text || '').toLowerCase();
  const errorKeys = [
    'lỗi', 'khóa', 'tắc van', 'đứt dây', 'không tải', 'từ chối', 'không hợp lệ', 'dừng khẩn cấp',
    'error', 'fault', 'locked', 'invalid', 'rejected', 'emergency stop',
  ];
  if (errorKeys.some((k) => lower.includes(k))) return 'error';
  const warnKeys = [
    'chưa có', 'không thể', 'chặn', 'ngoại tuyến', 'tối đa', 'cần ', 'vui lòng', 'hãy ', 'chênh', 'nhỏ hơn', 'tối thiểu', 'cảnh báo',
    'blocked', 'offline', 'maximum', 'please', 'gap', 'at least', 'clamped', 'warning',
  ];
  if (warnKeys.some((k) => lower.includes(k))) return 'warn';
  const successKeys = [
    'đã ', 'thành công', 'hoàn tất', 'lưu', 'áp dụng', 'đồng bộ',
    'saved', 'added', 'applied', 'switched', 'synced', 'cleared', 'restored', 'entered', 'fast-forwarded', 'calibrated', 'resumed', 'installed',
  ];
  if (successKeys.some((k) => lower.includes(k))) return 'success';
  return 'info';
}

// Hiển thị thông báo nổi (Toast) trên màn hình với tự động ẩn và màu sắc theo trạng thái.
function showToast(msg, opts = {}) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const text = String(msg ?? '').trim();
  if (!text) return;

  const isMobile = window.innerWidth <= 860;
  const maxVisible = isMobile ? 1 : 2;
  const tone = inferToastTone(text, opts.type);
  const duration =
    opts.duration ||
    (isMobile
      ? (text.length > 65 || tone === 'error' ? 3100 : 2300)
      : (text.length > 65 || tone === 'error' ? 3800 : 2800));

  const activeToasts = Array.from(container.children).filter((child) => !child.classList.contains('is-leaving'));
  const existing = activeToasts.find((child) => child.dataset.toastKey === text);
  if (existing) {
    existing._repeatCount = (existing._repeatCount || 1) + 1;
    const countEl = existing.querySelector('.toast-count');
    if (countEl) {
      countEl.textContent = `×${existing._repeatCount}`;
      countEl.hidden = false;
    }
    if (typeof existing._resetTimer === 'function') existing._resetTimer(duration);
    existing.classList.remove('toast-bump');
    void existing.offsetWidth;
    existing.classList.add('toast-bump');
    return;
  }

  while (activeToasts.length >= maxVisible) {
    const oldest = activeToasts.shift();
    if (oldest && typeof oldest._dismiss === 'function') {
      oldest._dismiss(true);
    } else if (oldest) {
      oldest.remove();
    }
  }

  const el = document.createElement('div');
  el.className = `toast toast--${tone}${text.length > 52 ? ' is-multiline' : ''}`;
  el.dataset.toastKey = text;
  el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
  el._repeatCount = 1;

  const dot = document.createElement('span');
  dot.className = 'toast-dot';
  dot.setAttribute('aria-hidden', 'true');

  const textEl = document.createElement('span');
  textEl.className = 'toast-text';
  textEl.textContent = text;

  const countEl = document.createElement('span');
  countEl.className = 'toast-count';
  countEl.hidden = true;

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'toast-close';
  closeBtn.setAttribute('aria-label', getLang() === 'en' ? 'Dismiss notification' : 'Đóng thông báo');
  closeBtn.textContent = '×';

  el.appendChild(dot);
  el.appendChild(textEl);
  el.appendChild(countEl);
  el.appendChild(closeBtn);

  let timerId = null;
  let leaving = false;
  let touchStartY = null;

  const dismiss = (immediate = false) => {
    if (leaving) return;
    leaving = true;
    clearTimeout(timerId);
    if (immediate) {
      el.remove();
      return;
    }
    el.classList.add('is-leaving');
    setTimeout(() => {
      el.remove();
    }, 180);
  };

  const resetTimer = (ms = duration) => {
    if (leaving) return;
    clearTimeout(timerId);
    timerId = setTimeout(() => dismiss(false), ms);
  };

  el._dismiss = dismiss;
  el._resetTimer = resetTimer;

  el.addEventListener('click', () => dismiss(false));
  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismiss(false);
  });
  el.addEventListener('mouseenter', () => {
    if (!isMobile) clearTimeout(timerId);
  });
  el.addEventListener('mouseleave', () => {
    if (!isMobile) resetTimer(1300);
  });
  el.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length === 1) {
        touchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );
  el.addEventListener(
    'touchmove',
    (e) => {
      if (touchStartY == null || !e.touches || e.touches.length !== 1) return;
      if (e.touches[0].clientY - touchStartY < -22) {
        touchStartY = null;
        dismiss(false);
      }
    },
    { passive: true }
  );

  container.appendChild(el);
  resetTimer(duration);
}

// Thoát các ký tự đặc biệt HTML (&, <, >, ", ') để tránh lỗi hiển thị và XSS.
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
