/* =========================================================
   CNTTAnalytics — Thu thập thống kê truy cập & thời lượng về Google Sheets
   © 2026 NVB — All rights reserved.
   Dùng sendBeacon / fetch(no-cors) không chặn giao diện, không dính lỗi CORS.
   ========================================================= */
(function (root) {
  'use strict';

  var CONFIG = {
    // Dán URL Web App Google Apps Script vào đây trước khi push lên Vercel:
    // Ví dụ: 'https://script.google.com/macros/s/AKfycb.../exec'
    SHEET_URL: 'https://script.google.com/macros/s/AKfycbzViogV2wq08QGJlgwVKj49IEz1grj9A5sUNn5c7In97CCDBXpijr97bgvkIW9YoDbP/exec',
    SITE_ID: 'CNTTCDS',
    HEARTBEAT_SEC: 60,     // gửi cập nhật thời lượng mỗi 60 giây hoạt động
    IDLE_TIMEOUT_SEC: 60,  // ngưng đếm nếu không tương tác quá 60 giây
    TRACK_LOCALHOST: false // đổi thành true nếu muốn test tự động trên localhost
  };

  var LS_VID = 'cnttcds.vid';
  var LS_VCOUNT = 'cnttcds.vcount';
  var LS_SHEET_OVERRIDE = 'cnttcds.sheetUrl';

  function getSheetUrl() {
    try {
      var ov = localStorage.getItem(LS_SHEET_OVERRIDE);
      if (ov && /^https:\/\/script\.google\.com\//i.test(ov)) return ov.trim();
    } catch (e) {}
    return String(CONFIG.SHEET_URL || '').trim();
  }

  function isLocalEnv() {
    try {
      var proto = location.protocol || '';
      var host = (location.hostname || '').toLowerCase();
      return proto === 'file:' || host === 'localhost' || host === '127.0.0.1' || host === '';
    } catch (e) {
      return false;
    }
  }

  function canSend(force) {
    var url = getSheetUrl();
    if (!url) return false;
    if (!force && !CONFIG.TRACK_LOCALHOST && isLocalEnv()) return false;
    return true;
  }

  function randId(len) {
    var s = '';
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var i = 0; i < len; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }

  function getOrCreateVisitor() {
    var vid = '';
    var vcount = 0;
    try {
      vid = localStorage.getItem(LS_VID) || '';
      vcount = parseInt(localStorage.getItem(LS_VCOUNT) || '0', 10) || 0;
      if (!vid) {
        vid = 'v_' + Date.now().toString(36) + '_' + randId(6);
        localStorage.setItem(LS_VID, vid);
      }
      vcount += 1;
      localStorage.setItem(LS_VCOUNT, String(vcount));
    } catch (e) {
      if (!vid) vid = 'v_' + Date.now().toString(36) + '_' + randId(6);
      if (!vcount) vcount = 1;
    }
    return { vid: vid, visitCount: vcount, isReturning: vcount > 1 };
  }

  function detectDevice() {
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
    var w = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1280;
    if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return 'Tablet';
    if (/mobi|iphone|ipod|android/i.test(ua) || w <= 760) return 'Mobile';
    return 'Desktop';
  }

  function detectSource() {
    try {
      var qs = new URLSearchParams(location.search || '');
      var utm = qs.get('utm_source');
      if (utm) return 'utm:' + utm;
      var ref = document.referrer || '';
      if (!ref) return 'Direct';
      var u = new URL(ref);
      return u.hostname || ref;
    } catch (e) {
      return 'Direct';
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function localDateStr(ts) {
    var d = ts ? new Date(ts) : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  var visitor = getOrCreateVisitor();
  var nowTs = Date.now();
  var state = {
    sessionId: 's_' + nowTs.toString(36) + '_' + randId(5),
    visitorId: visitor.vid,
    isReturning: visitor.isReturning,
    visitCount: visitor.visitCount,
    siteId: CONFIG.SITE_ID,
    host: (typeof location !== 'undefined' && location.hostname) ? location.hostname : '',
    device: detectDevice(),
    screen: (typeof window !== 'undefined') ? (window.innerWidth + 'x' + window.innerHeight) : '',
    source: detectSource(),
    date: localDateStr(nowTs),
    startAt: nowTs,
    lastActivityAt: nowTs,
    activeSec: 0,
    pageviews: 0,
    exams: 0,
    routes: [],
    lastSentActiveSec: -1,
    lastSentPageviews: -1,
    lastSentExams: -1,
    startedSent: false
  };

  function markActivity() {
    state.lastActivityAt = Date.now();
  }

  function buildPayload(reason) {
    return {
      kind: 'analytics_session',
      reason: reason || 'heartbeat',
      siteId: state.siteId,
      host: state.host,
      sessionId: state.sessionId,
      visitorId: state.visitorId,
      isReturning: state.isReturning,
      visitCount: state.visitCount,
      date: state.date,
      startAt: state.startAt,
      ts: Date.now(),
      activeSec: state.activeSec,
      pageviews: state.pageviews,
      exams: state.exams,
      routes: state.routes.slice(0, 25).join(' > '),
      device: state.device,
      screen: state.screen,
      source: state.source
    };
  }

  function send(reason, useBeacon, force) {
    if (!canSend(force)) return false;
    var url = getSheetUrl();
    var payload = buildPayload(reason);
    var body = JSON.stringify(payload);

    state.lastSentActiveSec = state.activeSec;
    state.lastSentPageviews = state.pageviews;
    state.lastSentExams = state.exams;
    state.startedSent = true;

    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        var blob = new Blob([body], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(url, blob)) return true;
      } catch (e) {}
    }

    if (typeof fetch === 'function') {
      try {
        fetch(url, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: body,
          keepalive: true
        }).catch(function () {});
        return true;
      } catch (e) {}
    }
    return false;
  }

  function hasChanges() {
    return !state.startedSent ||
      state.activeSec !== state.lastSentActiveSec ||
      state.pageviews !== state.lastSentPageviews ||
      state.exams !== state.lastSentExams;
  }

  function trackPage(route) {
    markActivity();
    var r = String(route || '/');
    state.pageviews += 1;
    if (state.routes[state.routes.length - 1] !== r) {
      state.routes.push(r);
      if (state.routes.length > 30) state.routes = state.routes.slice(-30);
    }
    if (!state.startedSent) {
      send('session_start', false, false);
    }
  }

  function trackEvent(name, meta) {
    markActivity();
    if (name === 'exam_submit') {
      state.exams += 1;
      send('exam_submit', false, false);
    } else if (meta && meta.flush) {
      send(name || 'event', false, false);
    }
  }

  function flush(useBeacon) {
    if (!hasChanges()) return false;
    return send(useBeacon ? 'page_exit' : 'flush', !!useBeacon, false);
  }

  function test() {
    if (!getSheetUrl()) {
      return { ok: false, error: 'Chưa cấu hình CONFIG.SHEET_URL trong js/analytics.js' };
    }
    var sent = send('manual_test', false, true);
    return { ok: sent, payload: buildPayload('manual_test') };
  }

  // Đếm thời gian hoạt động thực tế mỗi giây (chỉ khi tab đang hiển thị & còn tương tác)
  if (typeof setInterval === 'function' && typeof document !== 'undefined') {
    setInterval(function () {
      if (document.visibilityState !== 'visible') return;
      var idleSec = (Date.now() - state.lastActivityAt) / 1000;
      if (idleSec > CONFIG.IDLE_TIMEOUT_SEC) return;
      state.activeSec += 1;
      if (state.activeSec > 0 && state.activeSec % CONFIG.HEARTBEAT_SEC === 0) {
        send('heartbeat', false, false);
      }
    }, 1000);

    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, markActivity, { passive: true });
    });

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flush(true);
      else markActivity();
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', function () { flush(true); });
    }
  }

  root.CNTTAnalytics = {
    trackPage: trackPage,
    trackEvent: trackEvent,
    flush: flush,
    test: test,
    getConfig: function () { return Object.assign({}, CONFIG, { activeUrl: getSheetUrl() }); },
    getState: function () { return Object.assign({}, state); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
