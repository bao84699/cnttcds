/* =========================================================
   CNTT. — Ứng dụng Ôn tập & Thi thử CNTT trong Chuyển đổi số
   © 2026 NVB — All rights reserved.
   Web tĩnh hoàn toàn (localStorage), không cần Backend.
   ========================================================= */
(function () {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D'];
  const CHAPTERS = [
    { id: 1, short: 'Chương 1', name: 'Chuyển đổi số & AI DN', full: 'Chương 1: Chuyển đổi số, Mô hình kinh doanh số & Ứng dụng AI trong doanh nghiệp', color: 'c-yellow', art: 'ch1', icon: '☁️', group: 'base' },
    { id: 4, short: 'Chương 4', name: 'Mạng & IoT', full: 'Chương 4: Mạng máy tính, Hạ tầng viễn thông và IoT', color: 'c-mint', art: 'ch4', icon: '📡', group: 'base' },
    { id: 6, short: 'Chương 6', name: 'Big Data & BI', full: 'Chương 6: Dữ liệu lớn (Big Data), Trí tuệ doanh nghiệp (BI) & Phân tích dữ liệu', color: 'c-blue', art: 'ch6', icon: '📊', group: 'base' },
    { id: 7, short: 'Chương 7', name: 'Web 2.0 & Search', full: 'Chương 7: Web 2.0, Mạng xã hội, Công cụ tìm kiếm và Web ngữ nghĩa', color: 'c-pink', art: 'ch7', icon: '🌐', group: 'base' },
    { id: 8, short: 'Chương 8', name: 'Bán lẻ & TMĐT', full: 'Chương 8: Bán lẻ thông minh, Thương mại điện tử, Quyền riêng tư & Đạo đức số', color: 'c-coral', art: 'ch8', icon: '🛒', group: 'focus' },
    { id: 9, short: 'Chương 9', name: 'AI, Robot & Quantum', full: 'Chương 9: Trí tuệ nhân tạo (AI), Robot học, Điện toán lượng tử & Đạo đức công nghệ', color: 'c-blue', art: 'ch9', icon: '🤖', group: 'focus' },
    { id: 10, short: 'Chương 10', name: 'Đạo đức & Bền vững', full: 'Chương 10: Đạo đức kinh doanh, Phát triển bền vững và Outsourcing IT', color: 'c-mint', art: 'ch10', icon: '🌱', group: 'focus' }
  ];
  const CH_BY_ID = Object.fromEntries(CHAPTERS.map(c => [c.id, c]));
  const BASE_CHS = [1, 4, 6, 7];
  const FOCUS_CHS = [8, 9, 10];
  const ALL_CH_IDS = CHAPTERS.map(c => c.id);

  function getChapterMeta(ch) {
    if (CH_BY_ID[ch]) return CH_BY_ID[ch];
    if (!ch) return { id: 0, short: 'Chưa phân loại', name: 'Khác', full: 'Câu hỏi bổ sung chưa gắn chương', color: 'c-yellow', art: 'bank', icon: '📘', group: 'base' };
    return { id: ch, short: `Chương ${ch}`, name: `Chương ${ch}`, full: `Chương ${ch}: Nội dung tự nạp`, color: 'c-blue', art: 'bank', icon: '📘', group: 'base' };
  }

  function levelLabel(lvl) {
    if (lvl === 3) return 'Vận dụng cao';
    if (lvl === 2) return 'Thông hiểu';
    return 'Nhận biết';
  }

  const DEFAULT_SETTINGS = {
    theme: 'light',
    fs: 1,
    name: 'Sinh viên CĐS',
    wrongNeed: 2,
    sound: true,
    exam: { n: 50, min: 60, src: 'all', weightMode: 'even', focusPct: 70, shuffleQ: true, shuffleOpts: true, proctor: true },
    chap: { selected: [8, 9, 10], src: 'all', order: 'seq', shuffleOpts: true, instant: true },
    bank: { src: 'std', order: 'seq', shuffleOpts: false, stageSize: 50, instant: true }
  };

  // ---------- Storage helpers ----------
  const ST = {
    get(k, fallback) {
      try {
        const raw = localStorage.getItem('cnttcds.' + k);
        return raw ? JSON.parse(raw) : fallback;
      } catch (e) { return fallback; }
    },
    set(k, val) {
      try { localStorage.setItem('cnttcds.' + k, JSON.stringify(val)); } catch (e) {}
    },
    del(k) {
      try { localStorage.removeItem('cnttcds.' + k); } catch (e) {}
    }
  };

  function mergeDeep(base, over) {
    const out = Object.assign({}, base);
    Object.keys(over || {}).forEach(k => {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k]) {
        out[k] = mergeDeep(base[k], over[k]);
      } else if (over[k] !== undefined) {
        out[k] = over[k];
      }
    });
    return out;
  }

  let settings = mergeDeep(DEFAULT_SETTINGS, ST.get('settings', {}));
  let wrongMap = ST.get('wrong', {});
  let stars = ST.get('stars', {});
  let mastered = ST.get('mastered', {});
  let chStats = ST.get('chStats', {});
  let history = ST.get('history', []);
  let stageDone = ST.get('stageDone', {});
  let streak = ST.get('streak', { count: 0, days: [] });
  let customBank = ST.get('customBank', []);
  let S = ST.get('session', null);

  // ---------- Question Bank Assembly ----------
  const RAW = window.CNTT_DATA || { std: [], ext: [] };
  let ALL_Q = [];
  let BY_ID = {};

  function normalizeQuestion(q, src, idx) {
    const num = q.n || (idx + 1);
    const ch = Math.max(0, Math.min(20, +q.ch || 0));
    const id = `${src}:c${ch}:${num}:${idx}`;
    return {
      id,
      num,
      src,
      srcName: src === 'std' ? 'Kho Chuẩn (Mức 1–2)' : src === 'ext' ? 'Vận dụng cao (Mức 3)' : 'Đề tự nạp',
      ch,
      lvl: +q.lvl || 1,
      code: String(q.code || '').trim(),
      q: String(q.q || '').trim(),
      o: (q.o || []).slice(0, 4),
      a: +q.a || 0,
      h: String(q.h || '').trim(),
      e: String(q.e || '').trim(),
      r: String(q.r || '').trim(),
      p: String(q.p || '').trim()
    };
  }

  function rebuildBank() {
    const list = [];
    (RAW.std || []).forEach((q, i) => list.push(normalizeQuestion(q, 'std', i)));
    (RAW.ext || []).forEach((q, i) => list.push(normalizeQuestion(q, 'ext', i)));
    (customBank || []).forEach((q, i) => list.push(normalizeQuestion(q, 'custom', i)));
    ALL_Q = list;
    BY_ID = {};
    list.forEach(q => { BY_ID[q.id] = q; });
  }
  rebuildBank();

  function poolBySource(src) {
    if (src === 'std') return ALL_Q.filter(q => q.src === 'std');
    if (src === 'ext') return ALL_Q.filter(q => q.src === 'ext');
    if (src === 'custom') return ALL_Q.filter(q => q.src === 'custom');
    if (src === 'core') return ALL_Q.filter(q => q.src === 'std' || q.src === 'ext');
    return ALL_Q.slice();
  }

  function activeChapterList() {
    const extra = [...new Set(ALL_Q.map(q => q.ch).filter(ch => ch > 0 && !CH_BY_ID[ch]))].sort((a, b) => a - b);
    return CHAPTERS.concat(extra.map(getChapterMeta));
  }

  // ---------- DOM & Helpers ----------
  const $app = document.getElementById('app');
  const $topNav = document.getElementById('topNav');
  const $topTools = document.getElementById('topTools');
  const $rail = document.getElementById('rail');
  const $mobNav = document.getElementById('mobNav');
  const $mobBar = document.getElementById('mobBar');
  const $sheetBackdrop = document.getElementById('sheetBackdrop');
  const $modal = document.getElementById('modal');
  const $toast = document.getElementById('toast');

  let toastTimer = null;
  let timerId = null;
  let pendingConfirm = null;
  let observer = null;
  let audioCtx = null;

  let nbTab = 'wrong';
  let nbCh = 0;
  let dataTab = 'import';
  let importPreview = null;
  let importDraft = '';

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const shuffle = arr => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const fmt = sec => {
    sec = Math.max(0, Math.round(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };
  const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const artBox = (key, cls) => window.CNTT_ART ? window.CNTT_ART.box(key, cls) : `<div class="art ${cls || ''}"></div>`;
  const artSvg = key => window.CNTT_ART ? window.CNTT_ART.svg(key) : '';

  function saveSettings() { ST.set('settings', settings); }
  function saveSession() { S ? ST.set('session', S) : ST.del('session'); }

  function applyThemeAndFont() {
    document.documentElement.setAttribute('data-theme', settings.theme === 'dark' ? 'dark' : 'light');
    document.documentElement.style.setProperty('--qscale', settings.fs || 1);
  }

  function showToast(msg, ms = 2600) {
    $toast.textContent = msg;
    $toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $toast.hidden = true; }, ms);
  }

  function touchStreak() {
    const today = todayKey();
    if (!streak.days.includes(today)) {
      const y = new Date(); y.setDate(y.getDate() - 1);
      streak.count = streak.days.includes(todayKey(y)) ? (streak.count || 0) + 1 : 1;
      streak.days = [...streak.days.slice(-29), today];
      ST.set('streak', streak);
    }
  }

  function playChime(kind) {
    if (!settings.sound) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const notes = kind === 'end' ? [523.25, 659.25, 783.99] : [659.25, 523.25];
      notes.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = audioCtx.currentTime + idx * 0.14;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.start(t); osc.stop(t + 0.25);
      });
    } catch (e) {}
  }

  function modal(html, onSubmit) {
    pendingConfirm = onSubmit || null;
    $modal.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${html}</div>`;
    $modal.hidden = false;
  }
  function closeModal() {
    $modal.hidden = true;
    $modal.innerHTML = '';
    pendingConfirm = null;
  }

  // ---------- Icons (Nav) ----------
  const NAV_ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5M9 3h6"/></svg>',
    chapters: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 10h18M9 15h6"/></svg>',
    notebook: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10M12 20V4M6 20v-6"/></svg>',
    data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>'
  };

  function wrongCount() {
    return Object.keys(wrongMap).filter(id => BY_ID[id]).length;
  }
  function starCount() {
    return Object.keys(stars).filter(id => BY_ID[id]).length;
  }

  function currentRoute() {
    const h = (location.hash || '#/').replace(/^#/, '');
    const [path, qs] = h.split('?');
    const params = new URLSearchParams(qs || '');
    return { path: path || '/', params };
  }

  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function historyReplace(hash) {
    try { history.replaceState(null, '', hash); } catch (e) {}
  }

  // ---------- Topbar & Mobile Chrome ----------
  function renderChrome(route) {
    const nw = wrongCount();
    const ns = starCount();
    const items = [
      { hash: '#/', key: 'home', label: 'Tổng quan', title: 'Trang tổng quan', icon: NAV_ICONS.home },
      { hash: '#/exam', key: 'exam', label: "Thi thử 60'", title: 'Thi thử chuẩn phòng thi 50 câu – 60 phút', icon: NAV_ICONS.exam },
      { hash: '#/chapters', key: 'chapters', label: 'Theo Chương', title: 'Ôn cuốn chiếu theo Chương', icon: NAV_ICONS.chapters },
      { hash: '#/bank', key: 'bank', label: `Kho ${ALL_Q.length} câu`, title: 'Cày trọn bộ ngân hàng đề theo chặng', icon: NAV_ICONS.bank },
      { hash: '#/notebook', key: 'notebook', label: 'Sổ tay sai', title: 'Sổ tay lỗi sai & Câu đánh dấu sao', icon: NAV_ICONS.notebook, badge: nw + ns },
      { hash: '#/stats', key: 'stats', label: 'Thống kê', title: 'Lịch sử thi & Biểu đồ lỗ hổng kiến thức', icon: NAV_ICONS.stats },
      { hash: '#/data', key: 'data', label: 'Nạp đề', title: 'Nạp đề Text/JSON, Sao lưu & Giao diện', icon: NAV_ICONS.data }
    ];
    const activeKey = route === '/session' && S
      ? (S.mode === 'exam' ? 'exam' : S.mode === 'chapters' ? 'chapters' : S.mode === 'bank' ? 'bank' : 'notebook')
      : (route === '/' ? 'home' : route.slice(1));

    $topNav.innerHTML = items.map(it => `
      <a class="nav-item ${activeKey === it.key ? 'active' : ''}" href="${it.hash}" title="${it.title}">
        ${it.icon}
        <span class="lbl">${it.label}</span>
        ${it.badge ? `<span class="nb">${it.badge}</span>` : ''}
      </a>`).join('');

    const darkOn = settings.theme === 'dark';
    const pctFont = Math.round((settings.fs || 1) * 100);
    $topTools.innerHTML = `
      <button type="button" class="icon-btn sm" data-act="fontDown" title="Thu nhỏ cỡ chữ">A-</button>
      <button type="button" class="icon-btn sm" data-act="fontUp" title="Phóng to cỡ chữ">A+</button>
      <span class="muted lbl" style="font-size:11.5px;font-weight:700">${pctFont}%</span>
      <button type="button" class="icon-btn sm" data-act="toggleTheme" title="${darkOn ? 'Chuyển nền sáng' : 'Bật Dark Mode dịu mắt'}">${darkOn ? '☀️' : '🌙'}</button>
      <a class="icon-btn sm mob-only" href="#/stats" title="Thống kê" aria-label="Thống kê">📊</a>`;

    const mobItems = [
      { hash: '#/', key: 'home', label: 'Tổng quan', icon: NAV_ICONS.home },
      { hash: '#/exam', key: 'exam', label: 'Thi thử', icon: NAV_ICONS.exam },
      { hash: '#/chapters', key: 'chapters', label: 'Chương', icon: NAV_ICONS.chapters },
      { hash: '#/bank', key: 'bank', label: 'Kho đề', icon: NAV_ICONS.bank },
      { hash: '#/notebook', key: 'notebook', label: 'Sổ tay', icon: NAV_ICONS.notebook, badge: nw },
      { hash: '#/data', key: 'data', label: 'Dữ liệu', icon: NAV_ICONS.data }
    ];
    $mobNav.innerHTML = mobItems.map(it => `
      <a href="${it.hash}" class="${activeKey === it.key ? 'active' : ''}">
        ${it.icon}<span>${it.label}</span>
        ${it.badge ? `<i class="nb">${it.badge}</i>` : ''}
      </a>`).join('');
  }

  // ---------- Search Bar & Top Row ----------
  function topRowHtml({ backHref, title, subtitle, withSearch }) {
    const backBtn = backHref
      ? `<a class="icon-btn" href="${backHref}" title="Quay lại">◀</a>`
      : `<button type="button" class="icon-btn" data-act="back" title="Quay lại">◀</button>`;
    if (withSearch) {
      return `<div class="toprow">
        ${backHref ? backBtn : ''}
        <div class="search">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
            <input id="searchBox" type="search" placeholder="Tìm câu hỏi, từ khóa (VD: SMAC, Amazon Go, HSBC, #12, C914)..." autocomplete="off">
          </div>
          <div class="search-drop" id="searchDrop" hidden></div>
        </div>
        <a class="btn yellow sm" href="#/exam">Thi 50 câu →</a>
      </div>`;
    }
    return `<div class="toprow">
      ${backBtn}
      <div class="page-title">
        <h1>${esc(title)}</h1>
        ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
      </div>
    </div>`;
  }

  // ---------- Right Rail (Overview/Pages) ----------
  function chapterAccuracy(ch) {
    const s = chStats[ch];
    if (!s || !s.total) return null;
    return Math.round((s.ok / s.total) * 100);
  }

  function renderProfileRail() {
    const mCount = Object.keys(mastered).filter(id => BY_ID[id]).length;
    const nw = wrongCount();
    const resume = S && !S.submitted;
    const recentExams = history.slice(-3).reverse();

    let featHtml = '';
    if (resume) {
      const doneN = S.ids.filter(id => S.answers[id] !== undefined).length;
      const timeLeft = S.endAt ? `Còn ${fmt((S.endAt - Date.now()) / 1000)}` : `${doneN}/${S.ids.length} câu`;
      featHtml = `<button type="button" class="feat" data-act="resumeSession">
        ${artBox(S.mode === 'exam' ? 'exam' : 'bank')}
        <div class="fb">
          <span class="tag pink" style="margin-bottom:6px">Đang làm dở</span>
          <h4><span>${esc(S.title)}</span><small>${timeLeft}</small></h4>
          <p><span>Tiếp tục làm bài</span><span>${Math.round(doneN / S.ids.length * 100)}%</span></p>
        </div>
      </button>`;
    } else if (nw > 0) {
      featHtml = `<button type="button" class="feat" data-act="startWrong">
        ${artBox('notebook')}
        <div class="fb">
          <span class="tag yellow" style="margin-bottom:6px">Cần ôn ngay</span>
          <h4><span>Sổ tay lỗi sai</span><small>${nw} câu</small></h4>
          <p><span>Đúng ${settings.wrongNeed} lần liên tiếp để gỡ</span><span>Ôn →</span></p>
        </div>
      </button>`;
    } else {
      featHtml = `<a class="feat" href="#/exam" style="text-decoration:none;display:block">
        ${artBox('exam')}
        <div class="fb">
          <span class="tag mint" style="margin-bottom:6px">Sẵn sàng</span>
          <h4><span>Đề thi thử 50 câu</span><small>60 phút</small></h4>
          <p><span>Chuẩn phòng thi • Bốc từ ${ALL_Q.length} câu</span><span>Thi ngay →</span></p>
        </div>
      </a>`;
    }

    const railChs = [8, 9, 10, 6].map(cid => {
      const c = getChapterMeta(cid);
      const pool = ALL_Q.filter(q => q.ch === cid);
      const okCount = pool.filter(q => mastered[q.id]).length;
      const acc = chapterAccuracy(cid);
      const pct = acc !== null ? acc : (pool.length ? Math.round(okCount / pool.length * 100) : 0);
      const lbl = acc !== null ? `Đúng ${acc}%` : `${okCount}/${pool.length} câu`;
      const barCls = acc !== null && acc < 65 ? 'c-bad' : c.color;
      return `<a class="litem" href="#/chapters?ch=${cid}">
        <div class="thumb ${c.color}">${c.icon}</div>
        <div>
          <b>${c.short}: ${c.name}</b>
          <small><span>${pool.length} câu</span><span>${lbl}</span></small>
          <div class="bar"><i class="${barCls}" style="width:${pct}%"></i></div>
        </div>
      </a>`;
    }).join('');

    const weekLabels = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
    const now = new Date(), day = (now.getDay() + 6) % 7;
    const mon = new Date(now); mon.setDate(now.getDate() - day);
    const weekHtml = weekLabels.map((lb, idx) => {
      const d = new Date(mon); d.setDate(mon.getDate() + idx);
      const on = streak.days.includes(todayKey(d));
      return `<div class="wd ${on ? 'on' : ''}" title="${todayKey(d)}">${on ? '★' : lb}</div>`;
    }).join('');

    const latestHist = recentExams.length
      ? `<div class="card" style="padding:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <b style="font-family:var(--slab);font-size:14px">Lần thi gần nhất</b>
            <a href="#/stats" class="see-all" style="font-size:12px">Chi tiết</a>
          </div>
          ${recentExams.map(h => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;padding:4px 0;border-top:1px dashed var(--soft-line)">
            <span>${esc(h.title || 'Thi 50 câu')}</span>
            <b style="color:${h.score >= 5 ? 'var(--ok)' : 'var(--bad)'}">${h.score.toFixed(1)}đ</b>
          </div>`).join('')}
        </div>`
      : '';

    $rail.innerHTML = `<div class="rail-inner">
      <div class="profile">
        <div class="avatar">${artSvg('avatar')}</div>
        <div>
          <h3 data-act="editName" title="Bấm để đổi tên">${esc(settings.name)}</h3>
          <p>Đã vững ${mCount}/${ALL_Q.length} câu • ${streak.count || 0} ngày liền</p>
        </div>
      </div>
      <h3 class="rt">Đang ôn &amp; Trọng tâm</h3>
      ${featHtml}
      ${railChs}
      ${latestHist}
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;font-weight:800">
          <span>Chuỗi ôn tuần này</span><span>🔥 ${streak.count || 0} ngày</span>
        </div>
        <div class="week">${weekHtml}</div>
      </div>
    </div>`;
  }

  // ---------- PAGE 1: HOME ----------
  function renderHome() {
    const total = ALL_Q.length;
    const extCount = ALL_Q.filter(q => q.src === 'ext').length;
    const stdCount = ALL_Q.filter(q => q.src === 'std').length;
    const mCount = Object.keys(mastered).filter(id => BY_ID[id]).length;
    const mPct = total ? Math.round(mCount / total * 100) : 0;
    const nw = wrongCount();
    const ns = starCount();
    const exams = history.filter(h => h.mode === 'exam');
    const bestScore = exams.length ? Math.max(...exams.map(h => h.score)).toFixed(2) : '—';

    const chList = activeChapterList();
    const chPills = chList.map(c => `
      <a class="pill" href="#/chapters?ch=${c.id}" style="text-decoration:none">
        <span class="dot ${c.color}">${c.icon}</span>
        <span>${c.short}</span>
      </a>`).join('');

    const chapterCards = chList.map(c => {
      const list = ALL_Q.filter(q => q.ch === c.id);
      const done = list.filter(q => mastered[q.id]).length;
      const pct = list.length ? Math.round(done / list.length * 100) : 0;
      const tag = FOCUS_CHS.includes(c.id)
        ? '<span class="tag pink badge">Ứng dụng &amp; Đạo đức</span>'
        : '<span class="tag mint badge">Nền tảng số</span>';
      return `<a class="icard" href="#/chapters?ch=${c.id}">
        ${tag}
        ${artBox(c.art)}
        <div class="ic-body">
          <div class="ic-title"><span>${c.short}: ${c.name}</span><b>${list.length} câu</b></div>
          <div class="ic-meta"><span class="mini">${c.icon}</span><span>Đã vững ${done}/${list.length} câu</span></div>
          <div class="bar"><i class="${c.color}" style="width:${pct}%"></i></div>
        </div>
      </a>`;
    }).join('');

    $app.innerHTML = `
      ${topRowHtml({ withSearch: true })}

      <div class="kpi-strip">
        <div class="kpi-box"><div class="kpi-ic k-blue">📚</div><div><b>${total}</b><small>Tổng ngân hàng câu</small></div></div>
        <div class="kpi-box"><div class="kpi-ic k-mint">⚡</div><div><b>${mPct}%</b><small>Đã vững (${mCount}/${total})</small></div></div>
        <div class="kpi-box"><div class="kpi-ic k-pink">🔁</div><div><b style="color:${nw ? 'var(--bad)' : 'var(--ok)'}">${nw}</b><small>Câu sai cần ôn</small></div></div>
        <div class="kpi-box"><div class="kpi-ic k-yellow">🏆</div><div><b>${bestScore}</b><small>Điểm thi cao nhất</small></div></div>
      </div>

      <div class="pills">${chPills}</div>

      <div class="sec-head">
        <h2>Chế độ luyện &amp; thi</h2>
        <a class="see-all" href="#/bank">Xem kho đề (${total})</a>
      </div>
      <div class="grid3">
        <a class="icard" href="#/exam">
          <span class="tag pink badge">Chuẩn phòng thi</span>
          ${artBox('exam')}
          <div class="ic-body">
            <div class="ic-title"><span>Thi thử 50 câu</span><b>60'</b></div>
            <div class="ic-meta"><span class="mini">⏱</span><span>Ẩn đáp án • Rời tab &amp; Đếm ngược</span></div>
          </div>
        </a>
        <a class="icard" href="#/chapters">
          <span class="tag mint badge">Học nhanh</span>
          ${artBox('ch1')}
          <div class="ic-body">
            <div class="ic-title"><span>Ôn theo Chương</span><b>7 chương</b></div>
            <div class="ic-meta"><span class="mini">💡</span><span>Gợi ý + Giải thích + Mã CLO</span></div>
          </div>
        </a>
        <a class="icard" href="#/bank">
          <span class="tag yellow badge">Chia chặng 50</span>
          ${artBox('bank')}
          <div class="ic-body">
            <div class="ic-title"><span>Cày trọn bộ đề</span><b>${total} câu</b></div>
            <div class="ic-meta"><span class="mini">📚</span><span>${stdCount} chuẩn + ${extCount} vận dụng</span></div>
          </div>
        </a>
      </div>

      <div class="sec-head">
        <h2>Lộ trình trọng tâm</h2>
        <a class="see-all" href="#/stats">Phân tích lỗ hổng</a>
      </div>
      <div class="feature-grid">
        <button type="button" class="icard big" data-act="quickFocusExam">
          <span class="tag yellow badge">Gợi ý tốt nhất</span>
          ${artBox('exam')}
          <div class="ic-body">
            <div class="ic-title"><span>Thi ngay đề Trọng tâm (70% Ch.8–10 &amp; 30% Ch.1,4,6,7)</span><b>50 câu</b></div>
            <div class="ic-meta"><span class="mini">🎯</span><span>Đảo phương án A–D • Giám sát rời tab • Chấm thang 10 ngay</span></div>
          </div>
        </button>
        <div class="stack">
          <button type="button" class="icard" data-act="startExtQuick">
            <span class="tag mint badge">Mức độ 3</span>
            ${artBox('ch9')}
            <div class="ic-body">
              <div class="ic-title"><span>Kho Vận dụng cao</span><b>${extCount} câu</b></div>
              <div class="ic-meta"><span class="mini">🧠</span><span>Phân tích tình huống &amp; Đánh giá</span></div>
            </div>
          </button>
          <a class="icard" href="#/notebook">
            <span class="tag pink badge">${nw} sai • ${ns} sao</span>
            ${artBox('notebook')}
            <div class="ic-body">
              <div class="ic-title"><span>Sổ tay lỗi sai</span><b>${nw + ns} câu</b></div>
              <div class="ic-meta"><span class="mini">★</span><span>Đúng 2 lần liên tiếp để gỡ</span></div>
            </div>
          </a>
        </div>
      </div>

      <div class="sec-head">
        <h2>Theo từng Chương (Ch.1 – Ch.10)</h2>
        <a class="see-all" href="#/chapters">Chọn nhiều chương</a>
      </div>
      <div class="grid3">${chapterCards}</div>
    `;
  }

  // ---------- Exam Quota Calculator (Weighted Chapters) ----------
  function computeExamQuotas(cfg) {
    const pool = poolBySource(cfg.src);
    const chList = activeChapterList();
    const byCh = {};
    chList.forEach(c => { byCh[c.id] = pool.filter(q => q.ch === c.id); });
    const target = Math.min(cfg.n, pool.length);
    const quotas = {};
    chList.forEach(c => { quotas[c.id] = 0; });
    if (!target) return { quotas, byCh, target: 0, poolSize: pool.length };

    const gBase = chList.filter(c => !FOCUS_CHS.includes(c.id) && byCh[c.id].length > 0).map(c => c.id);
    const gFocus = chList.filter(c => FOCUS_CHS.includes(c.id) && byCh[c.id].length > 0).map(c => c.id);
    const availBase = gBase.reduce((s, id) => s + byCh[id].length, 0);
    const availFocus = gFocus.reduce((s, id) => s + byCh[id].length, 0);

    function allocGroup(ids, want) {
      let left = want;
      while (left > 0 && ids.some(id => quotas[id] < byCh[id].length)) {
        let progressed = false;
        const active = ids.filter(id => quotas[id] < byCh[id].length);
        const share = Math.max(1, Math.floor(left / active.length));
        for (const id of active) {
          const room = byCh[id].length - quotas[id];
          const take = Math.min(room, share, left);
          if (take > 0) {
            quotas[id] += take;
            left -= take;
            progressed = true;
          }
          if (left === 0) break;
        }
        if (!progressed) break;
      }
      return left;
    }

    if (cfg.weightMode === 'even') {
      const allChs = chList.map(c => c.id).filter(id => byCh[id].length > 0);
      allocGroup(allChs, target);
    } else {
      const pctFocus = cfg.weightMode === 'focus70' ? 70 : (cfg.focusPct ?? 70);
      let wantFocus = Math.min(availFocus, Math.round(target * pctFocus / 100));
      let wantBase = Math.min(availBase, target - wantFocus);
      if (wantBase + wantFocus < target) {
        const extraFocus = Math.min(availFocus - wantFocus, target - wantBase - wantFocus);
        wantFocus += extraFocus;
        wantBase += Math.min(availBase - wantBase, target - wantBase - wantFocus);
      }
      allocGroup(gFocus, wantFocus);
      allocGroup(gBase, wantBase);
    }
    return { quotas, byCh, target, poolSize: pool.length };
  }

  // ---------- PAGE 2: EXAM SETUP ----------
  function renderExamSetup() {
    const cfg = settings.exam;
    const chList = activeChapterList();
    const { quotas, byCh, target, poolSize } = computeExamQuotas(cfg);
    const qBase = chList.filter(c => !FOCUS_CHS.includes(c.id)).reduce((s, c) => s + (quotas[c.id] || 0), 0);
    const qFocus = chList.filter(c => FOCUS_CHS.includes(c.id)).reduce((s, c) => s + (quotas[c.id] || 0), 0);
    const pctBase = target ? Math.round(qBase / target * 100) : 0;
    const pctFocus = target ? 100 - pctBase : 0;
    const resumeExam = S && S.mode === 'exam' && !S.submitted;
    const stdCount = ALL_Q.filter(q => q.src === 'std').length;
    const extCount = ALL_Q.filter(q => q.src === 'ext').length;

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: "Thi thử chuẩn phòng thi", subtitle: "Bốc đề ngẫu nhiên, ẩn đáp án khi làm bài, tự động thu bài khi hết giờ" })}
      <div class="hero">
        <div class="hb">
          <span class="tag pink" style="justify-self:start">Chế độ phòng thi thật</span>
          <h2>${target} câu ngẫu nhiên • ${cfg.min} phút</h2>
          <p>Hỗ trợ phân bổ tỷ trọng theo chương, đảo phương án A–D chống học vẹt, tự động lưu bài mỗi thao tác và đếm số lần rời tab.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px">
            <button type="button" class="btn dark lg" data-act="startExam" ${target ? '' : 'disabled'}>Bắt đầu thi ngay →</button>
            ${resumeExam ? `<button type="button" class="btn yellow lg" data-act="resumeSession">Tiếp tục đề đang làm</button>` : ''}
          </div>
        </div>
        ${artBox('exam')}
      </div>

      <div class="card">
        <div class="opt-group">
          <label>1. Nguồn ngân hàng câu hỏi</label>
          <div class="seg">
            <button type="button" class="${cfg.src === 'all' ? 'on' : ''}" data-act="setExam" data-k="src" data-v="all">Toàn bộ (${ALL_Q.length} câu)</button>
            <button type="button" class="${cfg.src === 'std' ? 'on' : ''}" data-act="setExam" data-k="src" data-v="std">Kho Chuẩn Mức 1–2 (${stdCount})</button>
            <button type="button" class="${cfg.src === 'ext' ? 'on' : ''}" data-act="setExam" data-k="src" data-v="ext">Vận dụng cao Mức 3 (${extCount})</button>
            ${customBank.length ? `<button type="button" class="${cfg.src === 'custom' ? 'on' : ''}" data-act="setExam" data-k="src" data-v="custom">Đề tự nạp (${customBank.length})</button>` : ''}
          </div>
        </div>

        <div class="opt-group">
          <label>2. Số câu hỏi &amp; Thời gian làm bài</label>
          <div class="seg">
            <button type="button" class="${cfg.n === 50 && cfg.min === 60 ? 'on' : ''}" data-act="setExamPreset" data-n="50" data-min="60">Chuẩn 50 câu – 60 phút</button>
            <button type="button" class="${cfg.n === 40 && cfg.min === 45 ? 'on' : ''}" data-act="setExamPreset" data-n="40" data-min="45">Nhanh 40 câu – 45 phút</button>
            <button type="button" class="${cfg.n === 25 && cfg.min === 25 ? 'on' : ''}" data-act="setExamPreset" data-n="25" data-min="25">Mini 25 câu – 25 phút</button>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:4px;font-size:13px;font-weight:700">
            <span>Tùy chỉnh:</span>
            <label>Số câu <input class="num-input" type="number" min="5" max="${Math.max(5, poolSize)}" value="${cfg.n}" data-act="numExam" data-k="n"></label>
            <label>Phút <input class="num-input" type="number" min="5" max="180" value="${cfg.min}" data-act="numExam" data-k="min"></label>
          </div>
        </div>

        <div class="opt-group">
          <label>3. Phân bổ tỷ trọng theo Chương</label>
          <div class="seg">
            <button type="button" class="${cfg.weightMode === 'even' ? 'on' : ''}" data-act="setExam" data-k="weightMode" data-v="even">Chia đều các chương</button>
            <button type="button" class="${cfg.weightMode === 'focus70' ? 'on' : ''}" data-act="setExam" data-k="weightMode" data-v="focus70">Trọng tâm 70% Ch.8–10 / 30% Ch.1,4,6,7</button>
            <button type="button" class="${cfg.weightMode === 'custom' ? 'on' : ''}" data-act="setExam" data-k="weightMode" data-v="custom">Tự chỉnh tỷ lệ</button>
          </div>
          ${cfg.weightMode === 'custom' ? `<div class="range-row">
            <span style="font-size:12.5px;font-weight:700">Ch.1,4,6,7: ${100 - cfg.focusPct}%</span>
            <input type="range" min="0" max="100" step="5" value="${cfg.focusPct}" data-act="sliderFocus">
            <span style="font-size:12.5px;font-weight:700">Ch.8–10: ${cfg.focusPct}%</span>
          </div>` : ''}
          <div class="split-bar" title="Phân bổ dự kiến">
            <span style="width:${pctFocus}%;background:var(--pink)"><span class="sb-lbl">Ch.8–10: ${qFocus} câu</span>(${pctFocus}%)</span>
            <span style="width:${pctBase}%;background:var(--mint)"><span class="sb-lbl">Ch.1,4,6,7: ${qBase} câu</span>(${pctBase}%)</span>
          </div>
          <div class="split-leg">
            <span>● Ch.8–10 (TMĐT, AI &amp; Đạo đức): <b>${qFocus} câu (${pctFocus}%)</b></span>
            <span>● Ch.1,4,6,7 (Nền tảng số, Mạng, Big Data, Web): <b>${qBase} câu (${pctBase}%)</b></span>
          </div>
          <div class="ch-wgrid">
            ${chList.map(c => `<div class="ch-witem"><span>${c.icon} ${c.short}</span><b>${quotas[c.id] || 0} <small class="muted">/ ${(byCh[c.id] || []).length}</small></b></div>`).join('')}
          </div>
        </div>

        <div class="opt-group" style="margin-bottom:0">
          <label>4. Trải nghiệm phòng thi chuẩn Azota</label>
          <div class="switch-row">
            <div><b>Đảo ngẫu nhiên vị trí 4 phương án A, B, C, D</b><small>Giữ nguyên nhãn A, B, C, D bên ngoài nhưng tráo nội dung bên trong chống học vẹt.</small></div>
            <label class="sw"><input type="checkbox" ${cfg.shuffleOpts ? 'checked' : ''} data-act="togExam" data-k="shuffleOpts"><span></span></label>
          </div>
          <div class="switch-row">
            <div><b>Đảo thứ tự câu hỏi trong đề</b><small>Trộn ngẫu nhiên vị trí các câu sau khi bốc theo tỷ trọng chương.</small></div>
            <label class="sw"><input type="checkbox" ${cfg.shuffleQ ? 'checked' : ''} data-act="togExam" data-k="shuffleQ"><span></span></label>
          </div>
          <div class="switch-row" style="margin-bottom:0">
            <div><b>Chế độ Tập trung / Giám sát rời tab</b><small>Dùng Page Visibility API đếm số lần chuyển tab khi đang làm bài thi.</small></div>
            <label class="sw"><input type="checkbox" ${cfg.proctor ? 'checked' : ''} data-act="togExam" data-k="proctor"><span></span></label>
          </div>
        </div>
      </div>
    `;
  }

  // ---------- PAGE 3: CHAPTER PRACTICE ----------
  function renderChapters(params) {
    const cfg = settings.chap;
    const chList = activeChapterList();
    const chParam = params.get('ch');
    if (chParam && /^\d{1,2}$/.test(chParam)) {
      cfg.selected = [+chParam];
      saveSettings();
      historyReplace('#/chapters');
    }
    const pool = poolBySource(cfg.src);
    const selSet = new Set(cfg.selected);
    const matching = pool.filter(q => selSet.has(q.ch));
    const firstCh = cfg.selected.length === 1 ? getChapterMeta(cfg.selected[0]) : null;

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: 'Luyện tập theo từng Chương', subtitle: 'Chọn riêng lẻ từng chương hoặc tick chọn nhiều chương cùng lúc để ôn cuốn chiếu' })}
      <div class="hero">
        <div class="hb">
          <span class="tag mint" style="justify-self:start">Chế độ Học nhanh • Nhớ tại chỗ</span>
          <h2>${matching.length} câu hỏi từ ${cfg.selected.length} chương</h2>
          <p>Khi bật Học nhanh, chọn đáp án xong sẽ tô xanh/đỏ tức thì kèm khung Giải thích, Gợi ý tư duy và Mã chuẩn đầu ra bên dưới.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn dark lg" data-act="startChapters" ${matching.length ? '' : 'disabled'}>Bắt đầu ôn ${matching.length} câu →</button>
          </div>
        </div>
        ${artBox(firstCh ? firstCh.art : 'ch1')}
      </div>

      <div class="card">
        <div class="opt-group">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">
            <label class="opt-label">1. Tick chọn các Chương cần ôn</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn sm" data-act="chPreset" data-v="all">Tất cả (${chList.length})</button>
              <button type="button" class="btn sm mint" data-act="chPreset" data-v="base">Nền tảng (Ch.1,4,6,7)</button>
              <button type="button" class="btn sm pink" data-act="chPreset" data-v="focus">Ứng dụng &amp; Đạo đức (Ch.8–10)</button>
              <button type="button" class="btn sm" data-act="chPreset" data-v="none">Bỏ chọn</button>
            </div>
          </div>
          <div class="ch-tiles">
            ${chList.map(c => {
              const cnt = pool.filter(q => q.ch === c.id).length;
              const on = selSet.has(c.id);
              return `<button type="button" class="ch-tile ${on ? 'on' : ''}" data-act="togCh" data-ch="${c.id}" ${cnt ? '' : 'disabled'}>
                <div class="thumb ${c.color}">${c.icon}</div>
                <div><b>${c.short}: ${c.name}</b><small>${cnt} câu khả dụng</small></div>
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="opt-group">
          <label>2. Nguồn câu hỏi &amp; Thứ tự làm bài</label>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            <div class="seg">
              <button type="button" class="${cfg.src === 'all' ? 'on' : ''}" data-act="setChap" data-k="src" data-v="all">Toàn bộ (${ALL_Q.length})</button>
              <button type="button" class="${cfg.src === 'std' ? 'on' : ''}" data-act="setChap" data-k="src" data-v="std">Chuẩn Mức 1–2</button>
              <button type="button" class="${cfg.src === 'ext' ? 'on' : ''}" data-act="setChap" data-k="src" data-v="ext">Vận dụng cao Mức 3</button>
            </div>
            <div class="seg">
              <button type="button" class="${cfg.order === 'seq' ? 'on' : ''}" data-act="setChap" data-k="order" data-v="seq">Tuần tự</button>
              <button type="button" class="${cfg.order === 'rnd' ? 'on' : ''}" data-act="setChap" data-k="order" data-v="rnd">Xáo trộn</button>
            </div>
          </div>
        </div>

        <div class="switch-row">
          <div><b>Chế độ Học nhanh (Instant Feedback)</b><small>Chọn xong hiện ngay màu xanh/đỏ kèm Giải thích và Mã CLO để ghi nhớ tại chỗ.</small></div>
          <label class="sw"><input type="checkbox" ${cfg.instant ? 'checked' : ''} data-act="togChap" data-k="instant"><span></span></label>
        </div>
        <div class="switch-row" style="margin-bottom:0">
          <div><b>Đảo thứ tự phương án A, B, C, D</b><small>Tráo ngẫu nhiên nội dung 4 lựa chọn để chống học vẹt theo chữ cái.</small></div>
          <label class="sw"><input type="checkbox" ${cfg.shuffleOpts ? 'checked' : ''} data-act="togChap" data-k="shuffleOpts"><span></span></label>
        </div>
      </div>
    `;
  }

  // ---------- PAGE 4: FULL BANK + STAGES ----------
  function renderBank() {
    const cfg = settings.bank;
    const rawPool = poolBySource(cfg.src);
    const stSize = cfg.stageSize || rawPool.length || 50;
    const numStages = cfg.stageSize === 0 ? 1 : Math.max(1, Math.ceil(rawPool.length / stSize));

    let stagesHtml = '';
    if (!rawPool.length) {
      stagesHtml = `<div class="empty">${artBox('empty')}<p>Kho này chưa có câu hỏi nào. Hãy mở <a href="#/data">Trình nạp đề</a> để thêm câu hỏi!</p></div>`;
    } else if (cfg.order === 'rnd') {
      stagesHtml = `<div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
        <div>
          <b style="font-family:var(--slab);font-size:17px">Xáo trộn toàn kho (${rawPool.length} câu)</b>
          <div class="muted" style="font-size:13px;font-weight:600">Toàn bộ ${rawPool.length} câu được trộn ngẫu nhiên và chia thành ${numStages} chặng (${cfg.stageSize || rawPool.length} câu/chặng).</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${Array.from({ length: numStages }, (_, idx) => {
            const from = idx * stSize + 1, to = Math.min(rawPool.length, (idx + 1) * stSize);
            return `<button type="button" class="btn yellow" data-act="startBankStage" data-idx="${idx}">Chặng ${idx + 1} (${from}–${to}) →</button>`;
          }).join('')}
        </div>
      </div>`;
    } else {
      stagesHtml = `<div class="stages">${Array.from({ length: numStages }, (_, idx) => {
        const from = idx * stSize + 1;
        const to = cfg.stageSize === 0 ? rawPool.length : Math.min(rawPool.length, (idx + 1) * stSize);
        const key = `${cfg.src}:${cfg.stageSize}:${idx}`;
        const st = stageDone[key];
        const slice = rawPool.slice(from - 1, to);
        const mCnt = slice.filter(q => mastered[q.id]).length;
        const pct = slice.length ? Math.round(mCnt / slice.length * 100) : 0;
        const cls = st ? 'done' : (mCnt > 0 ? 'cur' : '');
        return `<button type="button" class="stage ${cls}" data-act="startBankStage" data-idx="${idx}">
          <div class="st-top">
            <span class="tag ${st ? 'mint' : 'yellow'}">Chặng ${idx + 1}</span>
            <small>${st ? `✓ ${st.ok}/${st.total}` : `${mCnt}/${slice.length} vững`}</small>
          </div>
          <h4>Câu ${from} – ${to}</h4>
          <small>${slice.length} câu • Tuần tự</small>
          <div class="bar"><i class="${st ? 'c-ok' : 'c-blue'}" style="width:${pct}%"></i></div>
        </button>`;
      }).join('')}</div>`;
    }

    const stdN = ALL_Q.filter(q => q.src === 'std').length;
    const extN = ALL_Q.filter(q => q.src === 'ext').length;

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: 'Cày trọn bộ ngân hàng đề', subtitle: `Tách riêng ${stdN} câu Chuẩn & ${extN} câu Vận dụng cao hoặc gộp chung ${stdN + extN} câu, chia chặng nhỏ dễ cày` })}
      <div class="card" style="margin-bottom:16px">
        <div class="opt-group">
          <label>1. Chọn kho ngân hàng đề</label>
          <div class="seg">
            <button type="button" class="${cfg.src === 'std' ? 'on' : ''}" data-act="setBank" data-k="src" data-v="std">Kho Chuẩn (${stdN} câu)</button>
            <button type="button" class="${cfg.src === 'ext' ? 'on' : ''}" data-act="setBank" data-k="src" data-v="ext">Vận dụng cao (${extN} câu)</button>
            <button type="button" class="${cfg.src === 'core' ? 'on' : ''}" data-act="setBank" data-k="src" data-v="core">Gộp chung (${stdN + extN} câu)</button>
            ${customBank.length ? `<button type="button" class="${cfg.src === 'custom' ? 'on' : ''}" data-act="setBank" data-k="src" data-v="custom">Đề tự nạp (${customBank.length})</button>` : ''}
            ${customBank.length ? `<button type="button" class="${cfg.src === 'all' ? 'on' : ''}" data-act="setBank" data-k="src" data-v="all">Tất cả (${ALL_Q.length})</button>` : ''}
          </div>
        </div>

        <div class="opt-group">
          <label>2. Chế độ làm &amp; Chia chặng</label>
          <div style="display:flex;gap:12px;flex-wrap:wrap">
            <div class="seg">
              <button type="button" class="${cfg.order === 'seq' ? 'on' : ''}" data-act="setBank" data-k="order" data-v="seq">Làm tuần tự (không sót câu)</button>
              <button type="button" class="${cfg.order === 'rnd' ? 'on' : ''}" data-act="setBank" data-k="order" data-v="rnd">Làm xáo trộn</button>
            </div>
            <div class="seg">
              <button type="button" class="${cfg.stageSize === 25 ? 'on' : ''}" data-act="setBankStage" data-v="25">25 câu/chặng</button>
              <button type="button" class="${cfg.stageSize === 50 ? 'on' : ''}" data-act="setBankStage" data-v="50">50 câu/chặng</button>
              <button type="button" class="${cfg.stageSize === 100 ? 'on' : ''}" data-act="setBankStage" data-v="100">100 câu/chặng</button>
              <button type="button" class="${cfg.stageSize === 0 ? 'on' : ''}" data-act="setBankStage" data-v="0">Liền 1 mạch</button>
            </div>
          </div>
        </div>

        <div class="switch-row">
          <div><b>Học nhanh (hiện đáp án &amp; giải thích ngay khi chọn)</b><small>Tắt đi nếu bạn muốn làm hết cả chặng rồi mới chấm điểm một lượt.</small></div>
          <label class="sw"><input type="checkbox" ${cfg.instant ? 'checked' : ''} data-act="togBank" data-k="instant"><span></span></label>
        </div>
        <div class="switch-row" style="margin-bottom:0">
          <div><b>Đảo thứ tự phương án A, B, C, D</b><small>Tránh nhớ vẹt vị trí chữ cái khi cày lại nhiều lần.</small></div>
          <label class="sw"><input type="checkbox" ${cfg.shuffleOpts ? 'checked' : ''} data-act="togBank" data-k="shuffleOpts"><span></span></label>
        </div>
      </div>

      <div class="sec-head" style="margin-top:8px">
        <h2>Chọn chặng để bắt đầu</h2>
        <span class="muted" style="font-size:13px;font-weight:700">${rawPool.length} câu</span>
      </div>
      ${stagesHtml}
    `;
  }

  // ---------- PAGE 5: NOTEBOOK (WRONG + STARRED) ----------
  function renderNotebook() {
    const need = settings.wrongNeed || 2;
    const chList = activeChapterList();
    const wrongIds = Object.keys(wrongMap).filter(id => BY_ID[id]);
    const starIds = Object.keys(stars).filter(id => BY_ID[id]);
    const baseIds = nbTab === 'wrong' ? wrongIds : starIds;
    const listIds = nbCh ? baseIds.filter(id => BY_ID[id].ch === nbCh) : baseIds;

    const chFilterPills = `<div class="pills" style="margin-bottom:14px">
      <button type="button" class="pill plain ${nbCh === 0 ? 'on' : ''}" data-act="setNbCh" data-ch="0">Tất cả (${baseIds.length})</button>
      ${chList.map(c => {
        const cnt = baseIds.filter(id => BY_ID[id].ch === c.id).length;
        return `<button type="button" class="pill plain ${nbCh === c.id ? 'on' : ''}" data-act="setNbCh" data-ch="${c.id}">${c.short} (${cnt})</button>`;
      }).join('')}
    </div>`;

    const rows = listIds.length
      ? `<div class="nlist">${listIds.map(id => {
          const q = BY_ID[id];
          const c = getChapterMeta(q.ch);
          const w = wrongMap[id];
          const dots = w ? `<span class="streak-dots" title="Cần đúng ${need} lần liên tiếp để tự gỡ">
            ${Array.from({ length: need }, (_, i) => `<i class="${i < (w.streak || 0) ? 'on' : ''}"></i>`).join('')}
          </span>` : '';
          return `<div class="nrow">
            <div>
              <div class="nr-meta">
                <span class="tag ${c.color}">${c.short}</span>
                ${q.code ? `<span class="code-pill">${esc(q.code)}</span>` : ''}
                <span>Câu #${q.num}</span>
                ${w ? `<span style="color:var(--bad)">Sai ${w.fails} lần</span><span>Đúng liên tiếp: ${w.streak || 0}/${need}</span>${dots}` : ''}
              </div>
              <p>${esc(q.q)}</p>
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="icon-btn sm ${stars[id] ? 'on-star' : ''}" data-act="nbStar" data-id="${esc(id)}" title="Gắn / Bỏ sao">★</button>
              <button type="button" class="btn sm" data-act="openSingleQ" data-id="${esc(id)}">Xem</button>
              ${nbTab === 'wrong' ? `<button type="button" class="icon-btn sm" data-act="rmWrong" data-id="${esc(id)}" title="Gỡ khỏi danh sách sai">✕</button>` : ''}
            </div>
          </div>`;
        }).join('')}</div>`
      : `<div class="empty">${artBox('empty')}
          <p>${nbTab === 'wrong'
            ? 'Tuyệt vời! Hiện chưa có câu sai nào trong mục này.'
            : 'Chưa có câu nào được gắn sao. Hãy bấm biểu tượng ★ ở các câu dễ nhầm để lưu lại ôn trước giờ thi!'}</p>
        </div>`;

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: 'Sổ tay lỗi sai & Câu đánh dấu', subtitle: `Tự động gom câu sai từ mọi chế độ • Trả lời đúng ${need} lần liên tiếp để gỡ` })}
      <div class="hero">
        <div class="hb">
          <span class="tag yellow" style="justify-self:start">Ôn đúng điểm yếu</span>
          <h2>${wrongIds.length} câu sai • ${starIds.length} câu gắn sao</h2>
          <p>Gắn sao ★ ở các câu phân biệt thuật ngữ (SMAC, BPR/BPM, ANI/AGI/ASI, IntServ/DiffServ, GDPR...) để mở ôn lại nhanh trước giờ thi.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button type="button" class="btn dark" data-act="startWrong" ${wrongIds.length ? '' : 'disabled'}>Ôn ${wrongIds.length} câu sai →</button>
            <button type="button" class="btn yellow" data-act="startStar" ${starIds.length ? '' : 'disabled'}>Ôn ${starIds.length} câu gắn sao →</button>
            ${wrongIds.length ? `<button type="button" class="btn sm" data-act="clearWrong">Xóa sạch câu sai</button>` : ''}
          </div>
        </div>
        ${artBox('notebook')}
      </div>

      <div class="tabs" style="justify-content:space-between;align-items:center">
        <div class="seg">
          <button type="button" class="${nbTab === 'wrong' ? 'on' : ''}" data-act="setNbTab" data-v="wrong">Câu hay sai (${wrongIds.length})</button>
          <button type="button" class="${nbTab === 'star' ? 'on' : ''}" data-act="setNbTab" data-v="star">Câu gắn sao ★ (${starIds.length})</button>
        </div>
        <div style="display:flex;gap:8px;align-items:center;font-size:13px;font-weight:700">
          <span>Đúng liên tiếp để gỡ:</span>
          <div class="seg">
            ${[1, 2, 3].map(n => `<button type="button" class="${need === n ? 'on' : ''}" data-act="setWrongNeed" data-n="${n}">${n} lần</button>`).join('')}
          </div>
        </div>
      </div>
      ${chFilterPills}
      ${rows}
    `;
  }

  // ---------- PAGE 6: STATS & KNOWLEDGE GAPS ----------
  function renderChartSvg(items) {
    if (!items.length) return '';
    const W = 620, H = 210, padL = 34, padR = 16, padT = 18, padB = 30;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const pts = items.map((h, i) => {
      const x = items.length === 1 ? padL + plotW / 2 : padL + (i / (items.length - 1)) * plotW;
      const y = padT + (1 - Math.min(10, Math.max(0, h.score)) / 10) * plotH;
      return { x, y, h };
    });
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaPath = pts.length > 1
      ? `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${padT + plotH} L${pts[0].x.toFixed(1)},${padT + plotH} Z`
      : '';
    const grid = [0, 5, 8, 10].map(v => {
      const y = padT + (1 - v / 10) * plotH;
      return `<line class="ax" x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}"/><text x="4" y="${y + 4}">${v}đ</text>`;
    }).join('');
    const dots = pts.map((p, i) => `
      <circle class="pt" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5"/>
      <text x="${p.x.toFixed(1)}" y="${p.y - 9}" text-anchor="middle">${p.h.score.toFixed(1)}</text>
      <text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle">#${i + 1}</text>
    `).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}">${grid}${areaPath ? `<path class="ar" d="${areaPath}"/>` : ''}${pts.length > 1 ? `<path class="ln" d="${linePath}"/>` : ''}${dots}</svg>`;
  }

  function renderStats() {
    const chList = activeChapterList();
    const exams = history.filter(h => h.mode === 'exam');
    const best = exams.length ? Math.max(...exams.map(h => h.score)) : 0;
    const avg = exams.length ? exams.reduce((s, h) => s + h.score, 0) / exams.length : 0;
    const totalAns = chList.reduce((s, c) => s + ((chStats[c.id] && chStats[c.id].total) || 0), 0);
    const totalOk = chList.reduce((s, c) => s + ((chStats[c.id] && chStats[c.id].ok) || 0), 0);
    const overallAcc = totalAns ? Math.round(totalOk / totalAns * 100) : 0;

    const chGaps = chList.map(c => {
      const st = chStats[c.id] || { ok: 0, total: 0 };
      const acc = st.total ? Math.round(st.ok / st.total * 100) : null;
      return { c, st, acc };
    });
    const weakList = chGaps.filter(x => x.acc !== null).sort((a, b) => a.acc - b.acc);

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: 'Lịch sử & Lỗ hổng kiến thức', subtitle: 'Theo dõi tiến bộ qua các lần thi thử và tỷ lệ làm đúng từng chương' })}
      <div class="res-stats" style="margin-top:0;margin-bottom:16px">
        <div class="rs tm"><b>${exams.length}</b><span>Lần thi thử</span></div>
        <div class="rs ok"><b>${best.toFixed(2)}</b><span>Điểm cao nhất</span></div>
        <div class="rs bl"><b>${avg.toFixed(2)}</b><span>Điểm trung bình</span></div>
        <div class="rs ${overallAcc >= 70 || !totalAns ? 'ok' : 'no'}"><b>${totalAns ? overallAcc + '%' : '—'}</b><span>Tỷ lệ đúng (${totalOk}/${totalAns})</span></div>
      </div>

      <div class="grid2" style="margin-bottom:16px">
        <div class="card">
          <h3 style="margin:0 0 10px;font-size:17px">Biểu đồ điểm số các lần thi</h3>
          ${exams.length
            ? renderChartSvg(exams.slice(-12))
            : `<div class="muted" style="font-size:13.5px;padding:18px 0">Chưa có bài thi thử nào. Hãy hoàn thành một đề 50 câu để xem biểu đồ tiến bộ!</div>`}
        </div>
        <div class="card">
          <h3 style="margin:0 0 10px;font-size:17px">Tỷ lệ làm đúng theo Chương</h3>
          ${chGaps.map(({ c, st, acc }) => {
            const cls = acc === null ? 'c-blue' : (acc >= 80 ? 'c-ok' : acc >= 65 ? 'c-yellow' : 'c-bad');
            return `<div class="chrow">
              <span>${c.icon} ${c.short}</span>
              <div class="bar thick"><i class="${cls}" style="width:${acc || 0}%"></i></div>
              <span>${acc !== null ? `${acc}% (${st.ok}/${st.total})` : 'Chưa làm'}</span>
            </div>`;
          }).join('')}
        </div>
      </div>

      ${weakList.length && weakList[0].acc < 75 ? `<div class="card" style="margin-bottom:16px;background:var(--pink-soft)">
        <div class="weak">
          <div class="thumb ${weakList[0].c.color}">${weakList[0].c.icon}</div>
          <div>
            <b>Chương cần ưu tiên cày lại: ${weakList[0].c.full}</b>
            <div style="font-size:13px;font-weight:600">Tỷ lệ đúng hiện tại đạt <b>${weakList[0].acc}%</b> (${weakList[0].st.ok}/${weakList[0].st.total} lượt trả lời)</div>
          </div>
          <a class="btn dark sm" href="#/chapters?ch=${weakList[0].c.id}">Ôn ngay →</a>
        </div>
      </div>` : ''}

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap">
          <h3 style="margin:0;font-size:17px">Lịch sử làm bài (${history.length})</h3>
          ${history.length ? `<button type="button" class="btn sm" data-act="clearHist">Xóa lịch sử</button>` : ''}
        </div>
        ${history.length
          ? `<div style="overflow:auto"><table class="htable">
              <thead><tr><th>Thời gian</th><th>Chế độ</th><th>Đúng</th><th>Điểm</th><th>Làm bài</th><th>Rời tab</th></tr></thead>
              <tbody>${history.slice().reverse().map(h => `<tr>
                <td>${new Date(h.at).toLocaleString('vi-VN')}</td>
                <td>${esc(h.title || 'Thi thử')}</td>
                <td>${h.correct}/${h.total}</td>
                <td><b style="color:${h.score >= 5 ? 'var(--ok)' : 'var(--bad)'}">${h.score.toFixed(2)}</b></td>
                <td>${fmt(h.used)}${h.auto ? ' (hết giờ)' : ''}</td>
                <td>${h.leaves ? `<span style="color:var(--bad);font-weight:700">${h.leaves} lần</span>` : '0'}</td>
              </tr>`).join('')}</tbody>
            </table></div>`
          : `<div class="muted" style="font-size:13.5px">Chưa có lịch sử làm bài nào.</div>`}
      </div>
    `;
  }

  // ---------- PAGE 7: DATA IMPORTER, BACKUP & SETTINGS ----------
  const SAMPLE_TEXT = `CHƯƠNG 9: TRÍ TUỆ NHÂN TẠO VÀ ĐẠO ĐỨC CÔNG NGHỆ
Câu 1: Trong ứng dụng machine learning tại ngân hàng, "black box effect" đề cập đến điều gì?
A. Tăng tốc độ xử lý dữ liệu
B. Khó giải thích cách AI đưa ra quyết định
C. Tăng độ chính xác dự đoán
D. Giảm chi phí lao động
Đáp án: B
Mã: C914
Gợi ý: Hộp đen nghĩa là không nhìn thấy cơ chế suy luận bên trong mô hình.
Giải thích: Chương 9 (Hiệu ứng hộp đen · Mã C914): Black box effect chỉ việc mô hình học máy phức tạp không minh bạch cách ra quyết định.`;

  function parseImportInput(raw) {
    const t = String(raw || '').trim();
    if (!t) return null;
    if (t.startsWith('[') || t.startsWith('{')) {
      try {
        return window.CNTTParser.fromJSON(JSON.parse(t));
      } catch (err) {
        return { questions: [], errors: ['JSON không hợp lệ: ' + err.message], warnings: [] };
      }
    }
    return window.CNTTParser.parse(t);
  }

  function renderDataPage() {
    const darkOn = settings.theme === 'dark';
    const pctFont = Math.round((settings.fs || 1) * 100);
    let previewHtml = '';
    if (importPreview) {
      const r = importPreview;
      const byCh = {};
      r.questions.forEach(q => { byCh[q.ch] = (byCh[q.ch] || 0) + 1; });
      const chSummary = Object.keys(byCh).sort((a, b) => a - b).map(ch => `Ch.${ch}: ${byCh[ch]}`).join(' • ');
      previewHtml = `<div class="preview">
        <b>Kết quả nhận diện:</b> <span style="color:var(--ok);font-weight:800">${r.questions.length} câu hợp lệ</span>
        ${chSummary ? `<span> (${chSummary})</span>` : ''}
        ${r.errors.length ? `<div class="er" style="margin-top:6px"><b>Lỗi (${r.errors.length}):</b><ul>${r.errors.slice(0, 12).map(e => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
        ${r.warnings.length ? `<div class="wr" style="margin-top:6px"><b>Lưu ý (${r.warnings.length}):</b><ul>${r.warnings.slice(0, 8).map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
      </div>`;
    }

    $app.innerHTML = `
      ${topRowHtml({ backHref: '#/', title: 'Quản lý dữ liệu & Giao diện', subtitle: 'Nạp đề trực tiếp từ Text/JSON, sao lưu tiến độ đa thiết bị, Dark Mode & cỡ chữ' })}
      <div class="tabs">
        <div class="seg">
          <button type="button" class="${dataTab === 'import' ? 'on' : ''}" data-act="setDataTab" data-v="import">📥 Nạp đề từ Text / JSON</button>
          <button type="button" class="${dataTab === 'backup' ? 'on' : ''}" data-act="setDataTab" data-v="backup">💾 Sao lưu &amp; Đồng bộ (.json)</button>
          <button type="button" class="${dataTab === 'prefs' ? 'on' : ''}" data-act="setDataTab" data-v="prefs">🎨 Giao diện &amp; Tùy chỉnh</button>
        </div>
      </div>

      ${dataTab === 'import' ? `<div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <div>
            <h3 style="margin:0;font-size:17px">Dán văn bản thô hoặc JSON để nạp vào trình duyệt</h3>
            <small class="muted">Hiện đang lưu <b>${customBank.length}</b> câu tự nạp (cùng ${ALL_Q.length - customBank.length} câu có sẵn).</small>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm" data-act="fillSample">Điền mẫu chuẩn</button>
            <label class="btn sm" style="cursor:pointer">📂 Chọn file .txt/.json<input type="file" accept=".txt,.json,text/plain,application/json" hidden data-act="loadImportFile"></label>
          </div>
        </div>
        <textarea id="importArea" class="import" placeholder="Dán các câu hỏi dạng:&#10;Câu 1: ... C914&#10;A. ...&#10;B. ...&#10;C. ...&#10;D. ...&#10;Đáp án: B&#10;Giải thích: Chương 9 ...">${esc(importDraft || '')}</textarea>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <button type="button" class="btn yellow" data-act="parsePreview">Kiểm tra định dạng</button>
          <button type="button" class="btn dark" data-act="saveImport" data-mode="append">➕ Thêm vào kho tự nạp</button>
          <button type="button" class="btn pink" data-act="saveImport" data-mode="replace">🔄 Thay thế kho tự nạp</button>
          ${customBank.length ? `<button type="button" class="btn mint" data-act="startCustomBank">Luyện ${customBank.length} câu tự nạp →</button>
            <button type="button" class="btn sm" data-act="exportCustomTxt">Xuất .txt</button>
            <button type="button" class="btn sm" data-act="clearCustom">Xóa kho tự nạp</button>` : ''}
        </div>
        ${previewHtml}
        <details style="margin-top:14px;font-size:13px">
          <summary style="cursor:pointer;font-weight:700">Xem hướng dẫn định dạng hỗ trợ (hỗ trợ cả mã CLO như C914)</summary>
          <pre class="sample">${esc(SAMPLE_TEXT)}</pre>
        </details>
      </div>` : ''}

      ${dataTab === 'backup' ? `<div class="grid2">
        <div class="card">
          ${artBox('bank')}
          <h3 style="margin:12px 0 6px;font-size:18px">Xuất dữ liệu học tập (.json)</h3>
          <p class="muted" style="font-size:13.5px;margin:0 0 14px">Đóng gói toàn bộ sổ tay lỗi sai (${wrongCount()} câu), câu gắn sao (${starCount()} câu), lịch sử thi (${history.length} lần), thống kê từng chương và đề tự nạp thành 1 file JSON để chuyển từ laptop sang điện thoại.</p>
          <button type="button" class="btn dark block" data-act="exportBackup">⬇ Tải file sao lưu (.json)</button>
        </div>
        <div class="card">
          ${artBox('notebook')}
          <h3 style="margin:12px 0 6px;font-size:18px">Nhập dữ liệu học tập (.json)</h3>
          <p class="muted" style="font-size:13.5px;margin:0 0 14px">Chọn file <code class="inline">cnttcds-backup-*.json</code> đã xuất từ thiết bị khác để đồng bộ lại toàn bộ tiến độ ôn thi của bạn.</p>
          <label class="btn yellow block" style="cursor:pointer">⬆ Chọn file sao lưu (.json)<input type="file" accept=".json,application/json" hidden data-act="importBackup"></label>
          <button type="button" class="btn sm block" style="margin-top:10px" data-act="resetProgress">🗑 Đặt lại toàn bộ tiến độ</button>
        </div>
      </div>` : ''}

      ${dataTab === 'prefs' ? `<div class="card">
        <div class="opt-group">
          <label>Tên hiển thị của bạn</label>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input id="nameInput" class="num-input" style="flex:1 1 170px;min-width:0;max-width:260px" value="${esc(settings.name)}" maxlength="40">
            <button type="button" class="btn dark sm" data-act="saveName">Lưu tên</button>
          </div>
        </div>
        <div class="switch-row">
          <div><b>Chế độ nền tối (Dark Mode)</b><small>Dịu mắt khi ôn thi buổi tối mà vẫn giữ độ tương phản rõ nét.</small></div>
          <label class="sw"><input type="checkbox" ${darkOn ? 'checked' : ''} data-act="toggleTheme"><span></span></label>
        </div>
        <div class="switch-row">
          <div><b>Âm báo nhẹ ở 5 phút cuối &amp; khi hết giờ</b><small>Dùng âm thanh Web Audio tích hợp sẵn, không cần kết nối mạng.</small></div>
          <label class="sw"><input type="checkbox" ${settings.sound ? 'checked' : ''} data-act="togSound"><span></span></label>
        </div>
        <div class="opt-group" style="margin-bottom:0">
          <label>Cỡ chữ câu hỏi &amp; giải thích (${pctFont}%)</label>
          <div class="font-row">
            <button type="button" class="btn sm" data-act="fontDown">A- Thu nhỏ</button>
            <input type="range" min="0.85" max="1.35" step="0.05" value="${settings.fs || 1}" data-act="fontSlider">
            <button type="button" class="btn sm" data-act="fontUp">A+ Phóng to</button>
            <button type="button" class="btn sm" data-act="fontReset">Mặc định</button>
          </div>
        </div>
      </div>` : ''}
    `;
  }

  // ---------- SESSION CREATION & SUBMISSION ----------
  const RE_KEEP_LAST = /^(?:bao gồm\s+)?tất cả\s+(?:các\s+)?(?:đáp án|phương án)/i;
  function makeOptsMap(questions, shuffleOpts) {
    const map = {};
    questions.forEach(q => {
      const base = q.o.map((_, i) => i);
      if (!shuffleOpts) { map[q.id] = base; return; }
      const last = base.length - 1;
      map[q.id] = (last === 3 && RE_KEEP_LAST.test(q.o[last] || ''))
        ? shuffle(base.slice(0, last)).concat(last)
        : shuffle(base);
    });
    return map;
  }

  function startSession(opts) {
    const qs = opts.questions.filter(Boolean);
    if (!qs.length) { showToast('Không có câu hỏi phù hợp để bắt đầu.'); return; }
    const durSec = opts.min ? opts.min * 60 : 0;
    const now = Date.now();
    S = {
      id: 's_' + now,
      mode: opts.mode,
      title: opts.title,
      stageKey: opts.stageKey || null,
      ids: qs.map(q => q.id),
      optsOrder: makeOptsMap(qs, opts.shuffleOpts),
      answers: {},
      checked: {},
      recorded: {},
      flags: {},
      hints: {},
      curIdx: 0,
      startAt: now,
      endAt: durSec ? now + durSec * 1000 : 0,
      durSec,
      instant: !!opts.instant,
      proctor: !!opts.proctor,
      leaves: 0,
      warned5m: false,
      submitted: false,
      result: null,
      filter: 'all'
    };
    touchStreak();
    saveSession();
    go('#/session');
  }

  function startExamSession() {
    const doLaunch = () => {
      const cfg = settings.exam;
      const { quotas, byCh } = computeExamQuotas(cfg);
      let picked = [];
      activeChapterList().forEach(c => {
        const take = quotas[c.id] || 0;
        if (take > 0) picked = picked.concat(shuffle(byCh[c.id]).slice(0, take));
      });
      if (cfg.shuffleQ) picked = shuffle(picked);
      startSession({
        mode: 'exam',
        title: `Thi thử ${picked.length} câu (${cfg.min} phút)`,
        questions: picked,
        min: cfg.min,
        shuffleOpts: cfg.shuffleOpts,
        instant: false,
        proctor: cfg.proctor
      });
    };
    if (S && S.mode === 'exam' && !S.submitted) {
      modal(`<h3>Bắt đầu đề thi mới?</h3>
        <p>Bạn đang có bài thi làm dở (${Object.keys(S.answers).length}/${S.ids.length} câu). Tạo đề mới sẽ hủy bài cũ.</p>
        <div class="actions">
          <button type="button" class="btn" data-act="closeModal">Giữ bài cũ</button>
          <button type="button" class="btn bad" data-act="confirmModal">Tạo đề mới</button>
        </div>`, doLaunch);
      return;
    }
    doLaunch();
  }

  function recordOutcome(q, isOk, allowWrongRemove) {
    chStats[q.ch] = chStats[q.ch] || { ok: 0, total: 0 };
    chStats[q.ch].total++;
    if (isOk) {
      chStats[q.ch].ok++;
      mastered[q.id] = true;
      if (allowWrongRemove && wrongMap[q.id]) {
        wrongMap[q.id].streak = (wrongMap[q.id].streak || 0) + 1;
        if (wrongMap[q.id].streak >= (settings.wrongNeed || 2)) {
          delete wrongMap[q.id];
          return 'removed';
        }
      }
    } else {
      const prev = wrongMap[q.id] || { fails: 0, streak: 0 };
      wrongMap[q.id] = { fails: (prev.fails || 0) + 1, streak: 0, lastAt: Date.now() };
    }
    return '';
  }

  function flushPersistStats() {
    ST.set('chStats', chStats);
    ST.set('mastered', mastered);
    ST.set('wrong', wrongMap);
  }

  function submitSession(auto) {
    if (!S || S.submitted) return;
    const execute = () => {
      clearInterval(timerId); timerId = null;
      let correct = 0, wrong = 0, blank = 0;
      const per = {};
      S.ids.forEach(id => {
        const q = BY_ID[id];
        if (!q) return;
        per[q.ch] = per[q.ch] || { n: 0, ok: 0 };
        per[q.ch].n++;
        const ans = S.answers[id];
        if (ans === undefined) {
          blank++;
          if (!S.recorded[id]) {
            recordOutcome(q, false, false);
            S.recorded[id] = true;
          }
        } else if (ans === q.a) {
          correct++;
          per[q.ch].ok++;
          if (!S.recorded[id]) {
            recordOutcome(q, true, true);
            S.recorded[id] = true;
          }
        } else {
          wrong++;
          if (!S.recorded[id]) {
            recordOutcome(q, false, false);
            S.recorded[id] = true;
          }
        }
        S.checked[id] = true;
      });
      flushPersistStats();

      const total = S.ids.length || 1;
      const score = (correct / total) * 10;
      const used = S.durSec
        ? Math.min(S.durSec, Math.max(1, Math.round((Date.now() - S.startAt) / 1000)))
        : Math.max(1, Math.round((Date.now() - S.startAt) / 1000));
      const flagged = S.ids.filter(id => S.flags[id]).length;

      S.submitted = true;
      S.filter = 'all';
      S.result = { at: Date.now(), score, correct, wrong, blank, total: S.ids.length, used, auto: !!auto, leaves: S.leaves || 0, flagged, per };

      if (S.mode === 'exam' || S.mode === 'bank') {
        history.push({ id: S.id, at: S.result.at, mode: S.mode, title: S.title, total: S.ids.length, correct, wrong, blank, score, used, auto: !!auto, leaves: S.leaves || 0 });
        if (history.length > 80) history = history.slice(-80);
        ST.set('history', history);
      }
      if (S.stageKey) {
        stageDone[S.stageKey] = { ok: correct, total: S.ids.length, at: Date.now() };
        ST.set('stageDone', stageDone);
      }
      saveSession();
      closeModal();
      if (window.CNTTAnalytics) {
        window.CNTTAnalytics.trackEvent('exam_submit', { mode: S.mode, score: Number(score.toFixed(2)), total: S.ids.length });
      }
      if (auto) {
        playChime('end');
        showToast('⏰ Hết giờ! Hệ thống đã tự động thu bài và chấm điểm.', 3600);
      }
      render();
      window.scrollTo(0, 0);
    };

    if (auto) { execute(); return; }
    const blankN = S.ids.filter(id => S.answers[id] === undefined).length;
    const flagN = S.ids.filter(id => S.flags[id]).length;
    modal(`<h3>${isExamActive() ? 'Nộp bài thi?' : 'Hoàn thành &amp; Chấm điểm?'}</h3>
      <p>Đã trả lời <b>${S.ids.length - blankN}/${S.ids.length}</b> câu.${blankN ? ` Còn <b style="color:var(--bad)">${blankN}</b> câu bỏ trống.` : ''}${flagN ? ` Có <b>${flagN}</b> câu đang gắn cờ.` : ''}</p>
      <div class="actions">
        <button type="button" class="btn" data-act="closeModal">Làm tiếp</button>
        <button type="button" class="btn bad" data-act="confirmModal">Xác nhận nộp</button>
      </div>`, execute);
  }

  // ---------- SESSION RENDERING & PALETTE ----------
  function isExamActive() {
    return S && S.mode === 'exam' && !S.submitted;
  }

  function questionStatus(id) {
    if (!S) return '';
    const q = BY_ID[id];
    if (!q) return 'blank';
    const sel = S.answers[id];
    const revealed = S.submitted || (!isExamActive() && S.checked[id]);
    if (revealed) {
      if (sel === undefined) return 'blank';
      return sel === q.a ? 'ok' : 'no';
    }
    if (sel !== undefined) return 'done';
    if (S.flags[id]) return 'flag';
    return '';
  }

  function matchesFilter(id) {
    if (!S || !S.submitted || S.filter === 'all') return true;
    const q = BY_ID[id], sel = S.answers[id];
    if (!q) return false;
    if (S.filter === 'wrong') return sel !== undefined && sel !== q.a;
    if (S.filter === 'blank') return sel === undefined;
    if (S.filter === 'flag') return !!S.flags[id];
    return true;
  }

  function questionCardInner(id, idx) {
    const q = BY_ID[id];
    if (!q) return '';
    const c = getChapterMeta(q.ch);
    const order = S.optsOrder[id] || [0, 1, 2, 3];
    const sel = S.answers[id];
    const examLive = isExamActive();
    const revealed = S.submitted || (!examLive && S.checked[id]);
    const showHint = !examLive && S.hints && S.hints[id] && q.h;

    const optsHtml = order.map((origIdx, dispIdx) => {
      let cls = 'opt';
      if (revealed) {
        cls += ' lock';
        if (origIdx === q.a) cls += ' right';
        else if (origIdx === sel) cls += ' wrong';
        else cls += ' dim';
      } else if (origIdx === sel) {
        cls += ' sel';
      }
      return `<button type="button" class="${cls}" data-act="pickOpt" data-id="${esc(id)}" data-orig="${origIdx}">
        <span class="ol">${LETTERS[dispIdx]}</span>
        <span class="ot">${esc(q.o[origIdx])}</span>
      </button>`;
    }).join('');

    const hintHtml = showHint
      ? `<div class="hint-box"><b>💡 Gợi ý tư duy</b>${esc(q.h)}</div>`
      : '';

    let fbHtml = '';
    if (revealed) {
      const dispRight = LETTERS[order.indexOf(q.a)];
      const dispSel = sel !== undefined ? LETTERS[order.indexOf(sel)] : null;
      const ok = sel === q.a;
      const wInfo = wrongMap[id];
      const streakTxt = (S.mode === 'wrong' && ok)
        ? (wInfo ? `Chuỗi đúng: ${wInfo.streak}/${settings.wrongNeed}` : '🎉 Đã gỡ khỏi Sổ tay lỗi sai!')
        : '';
      const refBadge = q.r ? `<span class="ref">${esc(q.r)}</span>` : (q.code ? `<span class="ref">${esc(q.code)}</span>` : '');
      const expBody = q.e
        ? `<div class="explain"><h5>💡 Giải thích &amp; Tham chiếu ${refBadge}</h5><p>${esc(q.e)}</p></div>`
        : `<div class="explain none"><h5>📘 Tham chiếu chương</h5><p>${esc(c.full)}</p></div>`;

      fbHtml = `<div class="fb">
        <div class="verdict ${sel === undefined ? 'blank' : (ok ? 'ok' : 'no')}">
          <span>${sel === undefined ? '⚪ Chưa chọn đáp án' : (ok ? '✅ Chính xác!' : '❌ Chưa đúng')}</span>
          <span>Đáp án đúng: <b>${dispRight}</b>${dispSel && !ok ? ` • Bạn chọn: <b>${dispSel}</b>` : ''}</span>
          ${streakTxt ? `<span class="vs">${streakTxt}</span>` : ''}
          ${!S.submitted ? `<button type="button" class="btn sm" style="margin-left:auto" data-act="redoQ" data-id="${esc(id)}">↺ Chọn lại</button>` : ''}
        </div>
        ${expBody}
      </div>`;
    }

    return `
      <div class="qc-top">
        <span class="qc-num">Câu ${String(idx + 1).padStart(2, '0')}</span>
        <span class="tag ${c.color}">${c.icon} ${c.short}</span>
        ${q.code ? `<span class="code-pill ${q.lvl === 3 ? 'lvl3' : ''}" title="${levelLabel(q.lvl)}">${esc(q.code)} · ${levelLabel(q.lvl)}</span>` : ''}
        <span class="qc-src">#${q.num}</span>
        <div class="qc-tools">
          ${!examLive && q.h ? `<button type="button" class="icon-btn sm ${showHint ? 'on-hint' : ''}" data-act="hintQ" data-id="${esc(id)}" title="Gợi ý hướng làm (Phím H)">💡</button>` : ''}
          <button type="button" class="icon-btn sm ${S.flags[id] ? 'on-flag' : ''}" data-act="flagQ" data-id="${esc(id)}" title="Gắn cờ phân vân (Phím F)">🚩</button>
          <button type="button" class="icon-btn sm ${stars[id] ? 'on-star' : ''}" data-act="starQ" data-id="${esc(id)}" title="Đánh dấu ngôi sao vào Sổ tay (Phím S)">${stars[id] ? '★' : '☆'}</button>
        </div>
      </div>
      <div class="qc-text">${esc(q.q)}</div>
      <div class="qc-opts">${optsHtml}</div>
      ${hintHtml}
      ${fbHtml}
    `;
  }

  function renderResultBox() {
    const R = S.result;
    if (!R) return '';
    const deg = Math.round((R.score / 10) * 360);
    const ringCol = R.score >= 8 ? 'var(--ok)' : R.score >= 5 ? 'var(--yellow)' : 'var(--bad)';
    const counts = {
      all: S.ids.length,
      wrong: S.ids.filter(id => BY_ID[id] && S.answers[id] !== undefined && S.answers[id] !== BY_ID[id].a).length,
      blank: S.ids.filter(id => S.answers[id] === undefined).length,
      flag: S.ids.filter(id => S.flags[id]).length
    };
    return `
      <div class="res-hero">
        <div class="score-ring" style="background:conic-gradient(${ringCol} ${deg}deg, var(--cream-2) 0deg)">
          <div class="in">
            <b>${R.score.toFixed(1)}</b>
            <small>Thang 10</small>
          </div>
        </div>
        <div>
          <span class="tag ${R.score >= 5 ? 'mint' : 'pink'}" style="margin-bottom:6px">${R.auto ? 'Hết giờ • Tự động thu bài' : 'Đã chấm điểm'}</span>
          <h2>${esc(S.title)}</h2>
          <p class="muted" style="margin:0;font-size:13px;font-weight:600">Hoàn thành lúc ${new Date(R.at).toLocaleString('vi-VN')}${R.leaves ? ` • Rời tab ${R.leaves} lần` : ''}</p>
          <div class="res-stats">
            <div class="rs ok"><b>${R.correct}</b><span>Đúng</span></div>
            <div class="rs no"><b>${R.wrong}</b><span>Sai</span></div>
            <div class="rs bl"><b>${R.blank}</b><span>Bỏ trống</span></div>
            <div class="rs tm"><b>${fmt(R.used)}</b><span>Thời gian</span></div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
            ${S.mode === 'exam' ? `<button type="button" class="btn dark sm" data-act="startExam">Thi đề mới</button>` : ''}
            ${wrongCount() ? `<button type="button" class="btn pink sm" data-act="startWrong">Ôn ${wrongCount()} câu sai</button>` : ''}
            <a class="btn sm" href="#/">Về trang chủ</a>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <h3 style="margin:0 0 8px;font-size:16px">Tỷ lệ đúng theo Chương trong bài này</h3>
        ${Object.keys(R.per).sort((a, b) => a - b).map(ch => {
          const p = R.per[ch], pc = Math.round(p.ok / p.n * 100), c = getChapterMeta(+ch);
          return `<div class="chrow">
            <span>${c.icon} ${c.short}</span>
            <div class="bar thick"><i class="${pc >= 70 ? 'c-ok' : pc >= 50 ? 'c-yellow' : 'c-bad'}" style="width:${pc}%"></i></div>
            <span>${p.ok}/${p.n} (${pc}%)</span>
          </div>`;
        }).join('')}
      </div>

      <div class="filters">
        <button type="button" class="${S.filter === 'all' ? 'on' : ''}" data-act="setFilter" data-f="all">Tất cả<i>(${counts.all})</i></button>
        <button type="button" class="${S.filter === 'wrong' ? 'on' : ''}" data-act="setFilter" data-f="wrong">Chỉ câu sai<i>(${counts.wrong})</i></button>
        <button type="button" class="${S.filter === 'blank' ? 'on' : ''}" data-act="setFilter" data-f="blank">Câu chưa làm<i>(${counts.blank})</i></button>
        <button type="button" class="${S.filter === 'flag' ? 'on' : ''}" data-act="setFilter" data-f="flag">Đã gắn cờ<i>(${counts.flag})</i></button>
      </div>
    `;
  }

  function renderSessionPalette() {
    const done = S.ids.filter(id => S.answers[id] !== undefined).length;
    const pct = S.ids.length ? Math.round(done / S.ids.length * 100) : 0;
    const examLive = isExamActive();
    const leftSec = examLive ? Math.max(0, Math.round((S.endAt - Date.now()) / 1000)) : 0;

    const palBtns = S.ids.map((id, idx) => {
      const st = questionStatus(id);
      const flCls = S.flags[id] && st !== 'flag' ? 'fl' : '';
      const ansDot = S.answers[id] !== undefined && (st === 'flag') ? 'ans-dot' : '';
      const curCls = idx === S.curIdx ? 'cur' : '';
      const hidCls = !matchesFilter(id) ? 'hidden-f' : '';
      return `<button type="button" class="pn ${st} ${flCls} ${ansDot} ${curCls} ${hidCls}" data-act="jumpQ" data-idx="${idx}">${String(idx + 1).padStart(2, '0')}</button>`;
    }).join('');

    $rail.innerHTML = `<div class="rail-inner">
      ${examLive ? `<div class="timer-card ${leftSec <= 300 ? 'low' : ''}" id="timerCard">
        <div><small>Thời gian còn lại</small><div class="timer" id="timerVal">${fmt(leftSec)}</div></div>
        <button type="button" class="btn dark sm" data-act="submitSession">Nộp bài</button>
      </div>` : ''}

      ${S.proctor && !S.submitted ? `<div class="leave-chip" id="leaveChip">
        <span>👁️ Giám sát tập trung</span>
        <b>Rời tab: ${S.leaves || 0} lần</b>
      </div>` : ''}

      <div class="pal-card">
        <h4><span>Bảng câu hỏi</span><span style="display:flex;gap:8px;align-items:center"><span id="palCount">${done}/${S.ids.length}</span><button type="button" class="btn sm sheet-close" data-act="toggleSheet">✕ Đóng</button></span></h4>
        <div class="pc-sub">Bấm vào số câu để cuộn mượt tới ngay</div>
        <div class="bar" style="margin-bottom:10px"><i id="palBar" class="c-blue" style="width:${pct}%"></i></div>
        <div class="pgrid" id="palGrid">${palBtns}</div>
        <div class="legend">
          <span>Chưa làm</span>
          ${S.submitted || !examLive ? '<span class="l-ok">Đúng</span><span class="l-no">Sai</span>' : ''}
          <span class="l-done">Đã chọn</span>
          <span class="l-flag">Gắn cờ</span>
        </div>
        ${!S.submitted ? `<div style="margin-top:12px">
          <button type="button" class="btn ${examLive ? 'bad' : 'dark'} block" data-act="submitSession">${examLive ? 'Nộp bài thi ngay' : 'Chấm điểm & Tổng kết'}</button>
        </div>` : ''}
      </div>

      <div class="card kbd-help" style="padding:12px 14px">
        <b>Phím tắt nhanh:</b><br>
        <kbd>A</kbd> <kbd>B</kbd> <kbd>C</kbd> <kbd>D</kbd> hoặc <kbd>1</kbd>–<kbd>4</kbd> chọn đáp án<br>
        <kbd>←</kbd> <kbd>→</kbd> chuyển câu • <kbd>F</kbd> gắn cờ • <kbd>S</kbd> sao${!examLive ? ' • <kbd>H</kbd> gợi ý' : ''}
      </div>
    </div>`;

    $mobBar.hidden = false;
    $mobBar.innerHTML = `
      <div class="mb-info">
        ${examLive ? `<span class="mob-timer ${leftSec <= 300 ? 'low' : ''}" id="mobTimer">${fmt(leftSec)}</span>` : ''}
        <span id="mobCount">${done}/${S.ids.length} câu</span>
      </div>
      <button type="button" class="btn sm yellow" data-act="toggleSheet">Bảng câu</button>
      ${!S.submitted ? `<button type="button" class="btn sm bad" data-act="submitSession">Nộp bài</button>` : `<a class="btn sm dark" href="#/">Trang chủ</a>`}
    `;
  }

  function renderSession() {
    if (!S || !S.ids || !S.ids.length) { go('#/'); return; }
    document.body.classList.add('in-session');
    const backDest = S.mode === 'exam' ? '#/exam' : S.mode === 'chapters' ? '#/chapters' : S.mode === 'bank' ? '#/bank' : '#/notebook';
    const filteredIds = S.ids.map((id, idx) => ({ id, idx })).filter(x => matchesFilter(x.id));

    $app.innerHTML = `
      <div class="sess-head">
        <a class="icon-btn" href="${backDest}" title="Thoát phiên (tiến độ vẫn tự động lưu)">◀</a>
        <div class="page-title">
          <h1>${esc(S.title)}</h1>
          <p>${S.submitted ? 'Chế độ xem lại bài chi tiết' : (isExamActive() ? 'Ẩn đáp án • Tự động lưu mỗi thao tác' : (S.instant ? 'Học nhanh: chọn đáp án xem giải thích ngay' : 'Chế độ tự kiểm tra'))}</p>
        </div>
      </div>

      ${S.submitted ? renderResultBox() : ''}

      <div class="qlist" id="qlist">
        ${filteredIds.length
          ? filteredIds.map(x => `<article class="qcard ${x.idx === S.curIdx ? 'cur' : ''}" id="q_${x.idx}" data-qid="${esc(x.id)}" data-idx="${x.idx}">${questionCardInner(x.id, x.idx)}</article>`).join('')
          : `<div class="empty">${artBox('empty')}<p>Không có câu nào khớp bộ lọc này.</p></div>`}
      </div>

      ${!S.submitted ? `<div class="sess-foot">
        <button type="button" class="btn lg ${isExamActive() ? 'bad' : 'dark'}" data-act="submitSession">${isExamActive() ? 'Nộp bài thi ngay' : 'Hoàn thành & Chấm điểm'}</button>
      </div>` : ''}
    `;

    renderSessionPalette();
    startSessionTimer();
    observeVisibleQuestion();
  }

  function patchQuestionAndPalette(id) {
    const idx = S.ids.indexOf(id);
    if (idx < 0) return;
    const card = document.getElementById('q_' + idx);
    if (card) card.innerHTML = questionCardInner(id, idx);

    const pn = document.querySelector(`#palGrid .pn[data-idx="${idx}"]`);
    if (pn) {
      const st = questionStatus(id);
      const flCls = S.flags[id] && st !== 'flag' ? 'fl' : '';
      const ansDot = S.answers[id] !== undefined && st === 'flag' ? 'ans-dot' : '';
      const curCls = idx === S.curIdx ? 'cur' : '';
      const hidCls = !matchesFilter(id) ? 'hidden-f' : '';
      pn.className = `pn ${st} ${flCls} ${ansDot} ${curCls} ${hidCls}`;
    }

    const done = S.ids.filter(i => S.answers[i] !== undefined).length;
    const pct = S.ids.length ? Math.round(done / S.ids.length * 100) : 0;
    const pc = document.getElementById('palCount');
    const mc = document.getElementById('mobCount');
    const pb = document.getElementById('palBar');
    if (pc) pc.textContent = `${done}/${S.ids.length}`;
    if (mc) mc.textContent = `${done}/${S.ids.length} câu`;
    if (pb) pb.style.width = `${pct}%`;
  }

  function setCurrentIdx(idx, scrollInto) {
    if (!S || !S.ids.length) return;
    idx = Math.max(0, Math.min(S.ids.length - 1, idx));
    const oldIdx = S.curIdx;
    S.curIdx = idx;
    const oldCard = document.getElementById('q_' + oldIdx);
    const newCard = document.getElementById('q_' + idx);
    if (oldCard) oldCard.classList.remove('cur');
    if (newCard) {
      newCard.classList.add('cur');
      if (scrollInto) newCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    const oldPn = document.querySelector(`#palGrid .pn[data-idx="${oldIdx}"]`);
    const newPn = document.querySelector(`#palGrid .pn[data-idx="${idx}"]`);
    if (oldPn) oldPn.classList.remove('cur');
    if (newPn) newPn.classList.add('cur');
  }

  function observeVisibleQuestion() {
    if (observer) { observer.disconnect(); observer = null; }
    if (typeof IntersectionObserver !== 'function') return;
    observer = new IntersectionObserver(entries => {
      let best = null;
      entries.forEach(en => {
        if (en.isIntersecting && (!best || en.intersectionRatio > best.intersectionRatio)) best = en;
      });
      if (best) {
        const idx = +best.target.dataset.idx;
        if (!Number.isNaN(idx) && S && idx !== S.curIdx) setCurrentIdx(idx, false);
      }
    }, { threshold: 0.45 });
    document.querySelectorAll('.qcard').forEach(el => observer.observe(el));
  }

  function startSessionTimer() {
    clearInterval(timerId); timerId = null;
    if (!isExamActive()) return;
    const tick = () => {
      if (!isExamActive()) { clearInterval(timerId); timerId = null; return; }
      const left = Math.round((S.endAt - Date.now()) / 1000);
      const tc = document.getElementById('timerCard');
      const tv = document.getElementById('timerVal');
      const mt = document.getElementById('mobTimer');
      if (tv) tv.textContent = fmt(left);
      if (mt) mt.textContent = fmt(left);
      const low = left <= 300;
      if (tc) tc.classList.toggle('low', low);
      if (mt) mt.classList.toggle('low', low);
      if (low && left > 0 && !S.warned5m) {
        S.warned5m = true;
        saveSession();
        playChime('warn');
        showToast('⏰ Chỉ còn 5 phút cuối! Kiểm tra lại các câu gắn cờ nhé.', 3800);
      }
      if (left <= 0) {
        clearInterval(timerId); timerId = null;
        submitSession(true);
      }
    };
    tick();
    timerId = setInterval(tick, 1000);
  }

  function closeSheet() {
    document.body.classList.remove('sheet-open');
    $sheetBackdrop.hidden = true;
  }

  // ---------- MAIN ROUTER ----------
  function render() {
    clearInterval(timerId); timerId = null;
    if (observer) { observer.disconnect(); observer = null; }
    closeSheet();
    document.body.classList.remove('in-session');
    $mobBar.hidden = true;

    const { path, params } = currentRoute();
    renderChrome(path);
    if (window.CNTTAnalytics) window.CNTTAnalytics.trackPage(path);

    if (path === '/session' && S) {
      renderSession();
      return;
    }
    if (path === '/exam') renderExamSetup();
    else if (path === '/chapters') renderChapters(params);
    else if (path === '/bank') renderBank();
    else if (path === '/notebook') renderNotebook();
    else if (path === '/stats') renderStats();
    else if (path === '/data') renderDataPage();
    else renderHome();

    renderProfileRail();
    window.scrollTo(0, 0);
  }

  // ---------- EVENT HANDLERS ----------
  function pickOption(id, origIdx) {
    if (!S || S.submitted) return;
    const q = BY_ID[id];
    if (!q) return;
    const idx = S.ids.indexOf(id);
    if (idx >= 0 && idx !== S.curIdx) setCurrentIdx(idx, false);
    if (!isExamActive() && S.checked[id]) return;

    S.answers[id] = origIdx;
    if (!isExamActive() && S.instant) {
      S.checked[id] = true;
      if (!S.recorded[id]) {
        const res = recordOutcome(q, origIdx === q.a, true);
        S.recorded[id] = true;
        flushPersistStats();
        if (res === 'removed') showToast('🎉 Đúng đủ lần liên tiếp — đã gỡ khỏi Sổ tay lỗi sai!');
      }
    }
    saveSession();
    patchQuestionAndPalette(id);
  }

  function toggleFlag(id) {
    if (!S || !BY_ID[id]) return;
    const idx = S.ids.indexOf(id);
    if (idx >= 0 && idx !== S.curIdx) setCurrentIdx(idx, false);
    S.flags[id] = !S.flags[id];
    saveSession();
    patchQuestionAndPalette(id);
  }

  function toggleHint(id) {
    if (!S || isExamActive() || !BY_ID[id] || !BY_ID[id].h) return;
    S.hints = S.hints || {};
    S.hints[id] = !S.hints[id];
    saveSession();
    patchQuestionAndPalette(id);
  }

  function toggleStar(id) {
    if (!BY_ID[id]) return;
    if (S && S.ids) {
      const idx = S.ids.indexOf(id);
      if (idx >= 0 && idx !== S.curIdx) setCurrentIdx(idx, false);
    }
    if (stars[id]) { delete stars[id]; showToast('Đã bỏ khỏi danh sách gắn sao'); }
    else { stars[id] = true; showToast('★ Đã lưu vào Sổ tay câu gắn sao'); }
    ST.set('stars', stars);
    if (S && S.ids.includes(id)) patchQuestionAndPalette(id);
    else render();
  }

  document.addEventListener('click', e => {
    const drop = document.getElementById('searchDrop');
    if (drop && !e.target.closest('.search')) drop.hidden = true;
    const btn = e.target.closest('[data-act]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.act;

    switch (act) {
      case 'back': history.back(); break;
      case 'closeModal': closeModal(); break;
      case 'confirmModal': {
        const fn = pendingConfirm;
        closeModal();
        if (fn) fn();
        break;
      }
      case 'toggleSheet': {
        const open = !document.body.classList.contains('sheet-open');
        document.body.classList.toggle('sheet-open', open);
        $sheetBackdrop.hidden = !open;
        break;
      }
      case 'toggleTheme':
        settings.theme = settings.theme === 'dark' ? 'light' : 'dark';
        saveSettings(); applyThemeAndFont();
        if (currentRoute().path === '/session' && S) renderSession(); else render();
        break;
      case 'fontUp':
        settings.fs = Math.min(1.35, Math.round(((settings.fs || 1) + 0.05) * 100) / 100);
        saveSettings(); applyThemeAndFont();
        showToast(`Cỡ chữ: ${Math.round(settings.fs * 100)}%`, 1200);
        if (currentRoute().path === '/data' || currentRoute().path === '/session') render(); else renderChrome(currentRoute().path);
        break;
      case 'fontDown':
        settings.fs = Math.max(0.85, Math.round(((settings.fs || 1) - 0.05) * 100) / 100);
        saveSettings(); applyThemeAndFont();
        showToast(`Cỡ chữ: ${Math.round(settings.fs * 100)}%`, 1200);
        if (currentRoute().path === '/data' || currentRoute().path === '/session') render(); else renderChrome(currentRoute().path);
        break;
      case 'fontReset':
        settings.fs = 1; saveSettings(); applyThemeAndFont(); render(); break;
      case 'editName':
        modal(`<h3>Đổi tên hồ sơ</h3>
          <input id="modalNameIn" class="num-input" style="width:100%" value="${esc(settings.name)}" maxlength="40">
          <div class="actions"><button type="button" class="btn" data-act="closeModal">Hủy</button><button type="button" class="btn dark" data-act="confirmModal">Lưu</button></div>`, () => {
          const v = (document.getElementById('modalNameIn').value || '').trim();
          if (v) { settings.name = v; saveSettings(); }
          closeModal(); renderProfileRail();
        });
        break;

      // Home shortcuts
      case 'quickFocusExam':
        settings.exam = Object.assign({}, settings.exam, { n: 50, min: 60, weightMode: 'focus70' });
        saveSettings();
        startExamSession();
        break;
      case 'startExtQuick':
        startSession({
          mode: 'bank',
          title: 'Kho Vận dụng cao (Mức 3)',
          questions: poolBySource('ext'),
          shuffleOpts: settings.bank.shuffleOpts,
          instant: true
        });
        break;
      case 'resumeSession':
        if (S) go('#/session');
        break;

      // Exam setup
      case 'setExam':
        settings.exam[btn.dataset.k] = btn.dataset.v;
        saveSettings(); renderExamSetup(); break;
      case 'setExamPreset':
        settings.exam.n = +btn.dataset.n;
        settings.exam.min = +btn.dataset.min;
        saveSettings(); renderExamSetup(); break;
      case 'togExam': break;
      case 'startExam': startExamSession(); break;

      // Chapters setup
      case 'togCh': {
        const cid = +btn.dataset.ch;
        const set = new Set(settings.chap.selected);
        if (set.has(cid)) set.delete(cid); else set.add(cid);
        settings.chap.selected = [...set].sort((a, b) => a - b);
        saveSettings(); renderChapters(new URLSearchParams()); break;
      }
      case 'chPreset':
        if (btn.dataset.v === 'all') settings.chap.selected = activeChapterList().map(c => c.id);
        else if (btn.dataset.v === 'base') settings.chap.selected = BASE_CHS.slice();
        else if (btn.dataset.v === 'focus') settings.chap.selected = FOCUS_CHS.slice();
        else settings.chap.selected = [];
        saveSettings(); renderChapters(new URLSearchParams()); break;
      case 'setChap':
        settings.chap[btn.dataset.k] = btn.dataset.v;
        saveSettings(); renderChapters(new URLSearchParams()); break;
      case 'startChapters': {
        const cfg = settings.chap;
        const set = new Set(cfg.selected);
        let qs = poolBySource(cfg.src).filter(q => set.has(q.ch));
        if (cfg.order === 'rnd') qs = shuffle(qs);
        const label = cfg.selected.length === 1 ? getChapterMeta(cfg.selected[0]).full : `Ôn ${cfg.selected.length} chương (${cfg.selected.map(i => 'Ch.' + i).join(', ')})`;
        startSession({ mode: 'chapters', title: label, questions: qs, shuffleOpts: cfg.shuffleOpts, instant: cfg.instant });
        break;
      }

      // Bank setup
      case 'setBank':
        settings.bank[btn.dataset.k] = btn.dataset.v;
        saveSettings(); renderBank(); break;
      case 'setBankStage':
        settings.bank.stageSize = +btn.dataset.v;
        saveSettings(); renderBank(); break;
      case 'startBankStage': {
        const cfg = settings.bank;
        const raw = poolBySource(cfg.src);
        const pool = cfg.order === 'rnd' ? shuffle(raw) : raw;
        const idx = +btn.dataset.idx;
        const size = cfg.stageSize || pool.length;
        const from = idx * size, to = cfg.stageSize ? Math.min(pool.length, from + size) : pool.length;
        const slice = pool.slice(from, to);
        const srcLbl = cfg.src === 'std' ? 'Kho Chuẩn' : cfg.src === 'ext' ? 'Vận dụng cao' : cfg.src === 'custom' ? 'Đề tự nạp' : 'Kho tổng hợp';
        startSession({
          mode: 'bank',
          title: `${srcLbl} • Chặng ${idx + 1} (Câu ${from + 1}–${to})`,
          stageKey: cfg.order === 'seq' ? `${cfg.src}:${cfg.stageSize}:${idx}` : null,
          questions: slice,
          shuffleOpts: cfg.shuffleOpts,
          instant: cfg.instant
        });
        break;
      }

      // Notebook
      case 'setNbTab': nbTab = btn.dataset.v; renderNotebook(); break;
      case 'setNbCh': nbCh = +btn.dataset.ch; renderNotebook(); break;
      case 'setWrongNeed': settings.wrongNeed = +btn.dataset.n; saveSettings(); renderNotebook(); break;
      case 'nbStar': toggleStar(btn.dataset.id); break;
      case 'rmWrong': delete wrongMap[btn.dataset.id]; ST.set('wrong', wrongMap); render(); break;
      case 'clearWrong':
        modal(`<h3>Xóa toàn bộ câu sai?</h3><p>Hành động này sẽ làm sạch danh sách ${wrongCount()} câu sai đang theo dõi.</p>
          <div class="actions"><button type="button" class="btn" data-act="closeModal">Hủy</button><button type="button" class="btn bad" data-act="confirmModal">Xóa sạch</button></div>`, () => {
          wrongMap = {}; ST.set('wrong', wrongMap); closeModal(); render();
        });
        break;
      case 'startWrong': {
        const ids = Object.keys(wrongMap).filter(id => BY_ID[id]);
        startSession({ mode: 'wrong', title: `Ôn lại ${ids.length} câu sai`, questions: shuffle(ids.map(id => BY_ID[id])), shuffleOpts: true, instant: true });
        break;
      }
      case 'startStar': {
        const ids = Object.keys(stars).filter(id => BY_ID[id]);
        startSession({ mode: 'notebook', title: `Ôn ${ids.length} câu gắn sao ★`, questions: ids.map(id => BY_ID[id]), shuffleOpts: false, instant: true });
        break;
      }
      case 'openSingleQ': {
        const q = BY_ID[btn.dataset.id];
        if (q) startSession({ mode: 'notebook', title: `Xem nhanh Ch.${q.ch || '?'} #${q.num}`, questions: [q], shuffleOpts: false, instant: true });
        break;
      }

      // Session actions
      case 'pickOpt': pickOption(btn.dataset.id, +btn.dataset.orig); break;
      case 'redoQ': {
        const id = btn.dataset.id;
        if (!S || S.submitted) return;
        delete S.answers[id];
        delete S.checked[id];
        saveSession();
        patchQuestionAndPalette(id);
        break;
      }
      case 'flagQ': toggleFlag(btn.dataset.id); break;
      case 'hintQ': toggleHint(btn.dataset.id); break;
      case 'starQ': toggleStar(btn.dataset.id); break;
      case 'jumpQ': {
        const idx = +btn.dataset.idx;
        if (S && S.submitted && !matchesFilter(S.ids[idx])) {
          S.filter = 'all'; saveSession(); renderSession();
        }
        setCurrentIdx(idx, true);
        closeSheet();
        break;
      }
      case 'submitSession': submitSession(false); break;
      case 'setFilter':
        if (S) { S.filter = btn.dataset.f; saveSession(); renderSession(); }
        break;

      // Stats
      case 'clearHist':
        modal(`<h3>Xóa lịch sử làm bài?</h3><p>Xóa ${history.length} bản ghi điểm số (không ảnh hưởng đến Sổ tay lỗi sai).</p>
          <div class="actions"><button type="button" class="btn" data-act="closeModal">Hủy</button><button type="button" class="btn bad" data-act="confirmModal">Xóa</button></div>`, () => {
          history = []; ST.set('history', history); closeModal(); renderStats();
        });
        break;

      // Data Importer & Backup
      case 'setDataTab': dataTab = btn.dataset.v; renderDataPage(); break;
      case 'fillSample': {
        const ta = document.getElementById('importArea');
        if (ta) { ta.value = SAMPLE_TEXT; importDraft = SAMPLE_TEXT; importPreview = parseImportInput(SAMPLE_TEXT); renderDataPage(); }
        break;
      }
      case 'parsePreview': {
        const ta = document.getElementById('importArea');
        importDraft = ta ? ta.value : '';
        importPreview = parseImportInput(importDraft);
        if (!importPreview) showToast('Hãy dán văn bản hoặc JSON vào ô trước.');
        renderDataPage();
        break;
      }
      case 'saveImport': {
        const ta = document.getElementById('importArea');
        importDraft = ta ? ta.value : '';
        const res = parseImportInput(importDraft);
        importPreview = res;
        if (!res || !res.questions.length) {
          showToast('Chưa có câu hỏi hợp lệ nào để lưu.');
          renderDataPage(); return;
        }
        if (btn.dataset.mode === 'replace') customBank = res.questions;
        else customBank = customBank.concat(res.questions);
        ST.set('customBank', customBank);
        rebuildBank();
        showToast(`✅ Đã lưu ${res.questions.length} câu vào kho tự nạp (tổng ${customBank.length} câu).`);
        render();
        break;
      }
      case 'startCustomBank':
        startSession({ mode: 'bank', title: `Đề tự nạp (${customBank.length} câu)`, questions: poolBySource('custom'), shuffleOpts: false, instant: true });
        break;
      case 'exportCustomTxt': {
        const txt = window.CNTTParser.toText(customBank);
        downloadBlob(txt, `cnttcds-de-tu-nap-${todayKey()}.txt`, 'text/plain;charset=utf-8');
        break;
      }
      case 'clearCustom':
        modal(`<h3>Xóa kho đề tự nạp?</h3><p>Xóa toàn bộ ${customBank.length} câu bạn đã nạp trong trình duyệt.</p>
          <div class="actions"><button type="button" class="btn" data-act="closeModal">Hủy</button><button type="button" class="btn bad" data-act="confirmModal">Xóa</button></div>`, () => {
          customBank = []; ST.set('customBank', customBank); rebuildBank(); closeModal(); render();
        });
        break;
      case 'exportBackup': {
        const payload = {
          app: 'CNTTCDS.exame',
          author: 'NVB',
          version: 1,
          exportedAt: new Date().toISOString(),
          settings, wrongMap, stars, mastered, chStats, history, stageDone, streak, customBank
        };
        downloadBlob(JSON.stringify(payload, null, 2), `cnttcds-backup-${todayKey()}.json`, 'application/json');
        showToast('💾 Đã tải xuống file sao lưu dữ liệu học tập.');
        break;
      }
      case 'resetProgress':
        modal(`<h3>Đặt lại toàn bộ tiến độ?</h3><p>Xóa lịch sử thi, sổ tay lỗi sai, câu gắn sao và thống kê chương (giữ nguyên bộ đề nạp thêm).</p>
          <div class="actions"><button type="button" class="btn" data-act="closeModal">Hủy</button><button type="button" class="btn bad" data-act="confirmModal">Đặt lại</button></div>`, () => {
          wrongMap = {}; stars = {}; mastered = {}; chStats = {}; history = []; stageDone = {}; streak = { count: 0, days: [] }; S = null;
          ['wrong', 'stars', 'mastered', 'chStats', 'history', 'stageDone', 'streak', 'session'].forEach(k => ST.del(k));
          closeModal(); showToast('Đã đặt lại tiến độ về ban đầu.'); render();
        });
        break;
      case 'saveName': {
        const inp = document.getElementById('nameInput');
        const v = inp ? inp.value.trim() : '';
        if (v) { settings.name = v; saveSettings(); showToast('Đã lưu tên hồ sơ.'); renderProfileRail(); }
        break;
      }
    }
  });

  function downloadBlob(text, filename, mime) {
    const blob = new Blob([text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
  }

  document.addEventListener('change', e => {
    const el = e.target;
    const act = el.dataset && el.dataset.act;
    if (!act) return;
    if (act === 'togExam') {
      settings.exam[el.dataset.k] = !!el.checked;
      saveSettings();
    } else if (act === 'numExam') {
      const val = Math.max(5, +el.value || 5);
      settings.exam[el.dataset.k] = val;
      saveSettings(); renderExamSetup();
    } else if (act === 'sliderFocus') {
      settings.exam.focusPct = +el.value;
      saveSettings(); renderExamSetup();
    } else if (act === 'togChap') {
      settings.chap[el.dataset.k] = !!el.checked;
      saveSettings();
    } else if (act === 'togBank') {
      settings.bank[el.dataset.k] = !!el.checked;
      saveSettings();
    } else if (act === 'toggleTheme') {
      settings.theme = el.checked ? 'dark' : 'light';
      saveSettings(); applyThemeAndFont(); renderDataPage();
    } else if (act === 'togSound') {
      settings.sound = !!el.checked;
      saveSettings();
    } else if (act === 'fontSlider') {
      settings.fs = +el.value;
      saveSettings(); applyThemeAndFont(); renderDataPage();
    } else if (act === 'loadImportFile' && el.files && el.files[0]) {
      const f = el.files[0];
      f.text().then(txt => {
        importDraft = txt;
        importPreview = parseImportInput(txt);
        renderDataPage();
      });
    } else if (act === 'importBackup' && el.files && el.files[0]) {
      const f = el.files[0];
      f.text().then(txt => {
        try {
          const data = JSON.parse(txt);
          if (!data || data.app !== 'CNTTCDS.exame') throw new Error('Không đúng định dạng file sao lưu CNTTCDS.exame');
          if (data.settings) settings = mergeDeep(DEFAULT_SETTINGS, data.settings);
          wrongMap = data.wrongMap || {};
          stars = data.stars || {};
          mastered = data.mastered || {};
          chStats = data.chStats || {};
          history = data.history || [];
          stageDone = data.stageDone || {};
          streak = data.streak || { count: 0, days: [] };
          if (Array.isArray(data.customBank)) customBank = data.customBank;
          saveSettings();
          ST.set('wrong', wrongMap); ST.set('stars', stars); ST.set('mastered', mastered);
          ST.set('chStats', chStats); ST.set('history', history); ST.set('stageDone', stageDone);
          ST.set('streak', streak); ST.set('customBank', customBank);
          rebuildBank(); applyThemeAndFont();
          showToast('✅ Đã khôi phục toàn bộ dữ liệu học tập!');
          render();
        } catch (err) {
          showToast('❌ Lỗi nhập file: ' + err.message, 3500);
        }
      });
    }
  });

  // Instant search on Home
  document.addEventListener('input', e => {
    if (e.target.id === 'importArea') { importDraft = e.target.value; return; }
    if (e.target.id !== 'searchBox') return;
    const drop = document.getElementById('searchDrop');
    if (!drop) return;
    const raw = e.target.value.trim().toLowerCase();
    if (!raw) { drop.hidden = true; drop.innerHTML = ''; return; }
    const numOnly = raw.replace(/^#/, '');
    const hits = ALL_Q.filter(q => {
      if (/^\d+$/.test(numOnly) && String(q.num) === numOnly) return true;
      return (q.q + ' ' + q.e + ' ' + q.code + ' ' + q.o.join(' ')).toLowerCase().includes(raw);
    }).slice(0, 14);
    if (!hits.length) {
      drop.innerHTML = '<div class="muted" style="padding:10px;font-size:13px">Không tìm thấy câu hỏi phù hợp.</div>';
      drop.hidden = false; return;
    }
    drop.innerHTML = hits.map(q => {
      const c = getChapterMeta(q.ch);
      return `<button type="button" class="sitem" data-act="openSingleQ" data-id="${esc(q.id)}">
        <b>#${q.num}</b>
        <span>${esc(q.q)}</span>
        <span class="tag ${c.color}">Ch.${q.ch || '?'}</span>
      </button>`;
    }).join('');
    drop.hidden = false;
  });

  $sheetBackdrop.addEventListener('click', closeSheet);
  $modal.addEventListener('click', e => { if (e.target === $modal) closeModal(); });

  // Keyboard shortcuts during session
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$modal.hidden) { closeModal(); return; }
    if (e.key === 'Escape' && document.body.classList.contains('sheet-open')) { closeSheet(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (currentRoute().path !== '/session' || !S || !S.ids.length || !$modal.hidden) return;

    const k = (e.key || '').toUpperCase();
    const curId = S.ids[S.curIdx];
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      for (let i = S.curIdx + 1; i < S.ids.length; i++) {
        if (matchesFilter(S.ids[i])) { setCurrentIdx(i, true); break; }
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      for (let i = S.curIdx - 1; i >= 0; i--) {
        if (matchesFilter(S.ids[i])) { setCurrentIdx(i, true); break; }
      }
    } else if (k === 'F') {
      e.preventDefault();
      toggleFlag(curId);
    } else if (k === 'S') {
      e.preventDefault();
      toggleStar(curId);
    } else if (k === 'H' && !isExamActive()) {
      e.preventDefault();
      toggleHint(curId);
    } else if (!S.submitted) {
      const dispIdx = ['A', 'B', 'C', 'D'].indexOf(k) >= 0 ? ['A', 'B', 'C', 'D'].indexOf(k) : ['1', '2', '3', '4'].indexOf(k);
      if (dispIdx >= 0) {
        const order = S.optsOrder[curId] || [0, 1, 2, 3];
        if (order[dispIdx] !== undefined) {
          e.preventDefault();
          pickOption(curId, order[dispIdx]);
        }
      }
    }
  });

  // Page Visibility API — Proctor focus monitoring during active exam
  document.addEventListener('visibilitychange', () => {
    if (!isExamActive() || !S.proctor) return;
    if (document.visibilityState === 'hidden') {
      S.leaves = (S.leaves || 0) + 1;
      saveSession();
      const chip = document.getElementById('leaveChip');
      if (chip) {
        const b = chip.querySelector('b');
        if (b) b.textContent = `Rời tab: ${S.leaves} lần`;
      }
    } else if (document.visibilityState === 'visible' && S.leaves > 0) {
      showToast(`👁️ Ghi nhận vừa rời tab (${S.leaves} lần) — giữ tập trung thi thật nhé!`, 3200);
    }
  });

  window.addEventListener('hashchange', render);
  applyThemeAndFont();
  if (S && S.mode === 'exam' && !S.submitted && S.endAt && Date.now() >= S.endAt) {
    submitSession(true);
  } else {
    render();
  }
})();
