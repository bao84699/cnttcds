/**
 * Google Apps Script — Thu thập Thống kê Truy cập & Ước tính Doanh thu Quảng cáo
 * Dành cho trang web ôn thi CNTT trong Chuyển đổi số (và các web tĩnh Vercel khác).
 *
 * Tự động tạo 4 trang tính (tab):
 *   1. TongQuan_QuangCao : Dashboard tổng hợp Unique Visitors, Sessions, Pageviews,
 *                          Thời lượng TB, tỷ lệ Mobile/Desktop & Mô phỏng doanh thu QC (eCPM).
 *   2. TheoNgay          : Thống kê gộp theo từng ngày.
 *   3. NguoiDung         : Mỗi người dùng (visitorId ẩn danh) 1 dòng.
 *   4. PhienTruyCap      : Nhật ký từng phiên truy cập (upsert theo sessionId, không trùng lặp).
 */

var TAB_DASH    = 'TongQuan_QuangCao';
var TAB_DAILY   = 'TheoNgay';
var TAB_USERS   = 'NguoiDung';
var TAB_SESSION = 'PhienTruyCap';

var HEAD_DAILY = [
  'Ngày', 'Số phiên', 'Tổng trang xem', 'Tổng thời lượng (phút)',
  'Thời lượng TB/phiên (phút)', 'Phiên Mobile/Tablet', 'Phiên Desktop', 'Bài thi đã nộp'
];

var HEAD_USERS = [
  'Visitor ID', 'Trang web', 'Lần đầu vào', 'Hoạt động gần nhất',
  'Số phiên', 'Tổng trang xem', 'Tổng thời lượng (phút)', 'Bài thi đã nộp',
  'Thiết bị', 'Nguồn vào đầu tiên'
];

var HEAD_SESSION = [
  'Session ID', 'Ngày', 'Bắt đầu', 'Cập nhật cuối', 'Visitor ID',
  'Loại khách', 'Thời lượng (giây)', 'Thời lượng (phút)', 'Trang xem',
  'Bài thi đã nộp', 'Các mục đã xem', 'Thiết bị', 'Màn hình',
  'Nguồn (Referrer)', 'Trang web', 'Host'
];

function doGet(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureAllSheets_(ss);
  return ContentService.createTextOutput(JSON.stringify({
    ok: true,
    sheet: ss.getName(),
    time: fmtTime_(Date.now())
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var parsed = JSON.parse(raw);
    var items = Array.isArray(parsed) ? parsed : (parsed.events || [parsed]);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ensureAllSheets_(ss);

    items.forEach(function (ev) {
      if (!ev || !ev.sessionId || !ev.visitorId) return;
      var delta = upsertSession_(sh.session, ev);
      upsertUser_(sh.users, ev, delta);
      upsertDaily_(sh.daily, ev, delta);
    });

    return ContentService.createTextOutput(JSON.stringify({
      ok: true,
      processed: items.length
    })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({
      ok: false,
      error: String(err)
    })).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function ensureAllSheets_(ss) {
  var daily   = getOrCreateTable_(ss, TAB_DAILY,   HEAD_DAILY,   '#5b6cf0');
  var users   = getOrCreateTable_(ss, TAB_USERS,   HEAD_USERS,   '#2f9e5b');
  var session = getOrCreateTable_(ss, TAB_SESSION, HEAD_SESSION, '#1d1d1f');
  var dash    = ensureDashboard_(ss);
  return { dash: dash, daily: daily, users: users, session: session };
}

function getOrCreateTable_(ss, name, headers, color) {
  var s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, headers.length).setValues([headers])
      .setFontWeight('bold')
      .setBackground(color)
      .setFontColor('#ffffff');
    s.setFrozenRows(1);
  }
  return s;
}

function ensureDashboard_(ss) {
  var s = ss.getSheetByName(TAB_DASH);
  if (s) return s;

  s = ss.insertSheet(TAB_DASH, 0);
  s.getRange('A1:E1').merge()
    .setValue('THỐNG KÊ TRUY CẬP & MÔ PHỎNG DOANH THU QUẢNG CÁO')
    .setFontSize(14).setFontWeight('bold')
    .setBackground('#1d1d1f').setFontColor('#fcc434');
  s.getRange('A2:E2').merge()
    .setValue('Số liệu tự động cập nhật từ các tab TheoNgay, NguoiDung, PhienTruyCap. Chỉnh sửa các ô màu vàng để thử nghiệm eCPM.')
    .setFontStyle('italic').setFontColor('#555555');

  // Bảng 1: Chỉ số tổng hợp
  s.getRange('A4:C4').setValues([['CHỈ SỐ TỔNG HỢP', 'Giá trị', 'Ghi chú']])
    .setFontWeight('bold').setBackground('#5b6cf0').setFontColor('#ffffff');

  var metrics = [
    ['Tổng người dùng duy nhất (Unique Visitors)', '=COUNTA(NguoiDung!A2:A)', 'Đếm theo Visitor ID trong trình duyệt', '#,##0'],
    ['Người dùng quay lại (>= 2 phiên)', '=COUNTIF(NguoiDung!E2:E, ">=2")', 'Sinh viên quay lại ôn nhiều lần', '#,##0'],
    ['Tỷ lệ khách quay lại', '=IFERROR(B6/B5, 0)', 'Càng cao càng giữ chân tốt', '0.0%'],
    ['Tổng phiên truy cập (Sessions)', '=COUNTA(PhienTruyCap!A2:A)', 'Mỗi lần mở tab học/thi', '#,##0'],
    ['Tổng lượt xem trang (Pageviews)', '=SUM(PhienTruyCap!I2:I)', 'Số lần chuyển mục / mở trang', '#,##0'],
    ['Số trang xem TB / phiên', '=IFERROR(B9/B8, 0)', 'Ảnh hưởng trực tiếp số lần hiện QC', '0.00'],
    ['Tổng thời lượng hoạt động (phút)', '=SUM(PhienTruyCap!H2:H)', 'Chỉ tính lúc tab mở và có tương tác', '#,##0.0'],
    ['Thời lượng TB / phiên (phút)', '=IFERROR(AVERAGE(PhienTruyCap!H2:H), 0)', 'Thời gian gắn bó trung bình', '0.00'],
    ['Tỷ lệ truy cập Mobile / Tablet', '=IFERROR((COUNTIF(PhienTruyCap!L2:L,"Mobile")+COUNTIF(PhienTruyCap!L2:L,"Tablet"))/B8, 0)', 'Giúp chọn kích thước banner phù hợp', '0.0%'],
    ['Tổng lượt nộp bài thi', '=SUM(PhienTruyCap!J2:J)', 'Lượt hoàn thành bài thi / luyện tập', '#,##0'],
    ['Số ngày đã thu thập dữ liệu', '=COUNTA(TheoNgay!A2:A)', 'Số ngày có người truy cập', '#,##0'],
    ['Lượt xem trang TB / ngày', '=IFERROR(B9/B15, 0)', 'Cơ sở để dự phóng 30 ngày', '#,##0.0']
  ];

  for (var i = 0; i < metrics.length; i++) {
    var row = 5 + i;
    s.getRange(row, 1, 1, 3).setValues([[metrics[i][0], metrics[i][1], metrics[i][2]]]);
    s.getRange(row, 2).setFontWeight('bold').setNumberFormat(metrics[i][3]);
  }

  // Bảng 2: Tham số giả định quảng cáo
  s.getRange('A18:C18').setValues([['THAM SỐ MÔ PHỎNG QUẢNG CÁO', 'Giá trị', 'Diễn giải (ô màu vàng sửa được)']])
    .setFontWeight('bold').setBackground('#2f9e5b').setFontColor('#ffffff');

  s.getRange('A19:C19').setValues([['Số vị trí quảng cáo / trang', 2, 'Ví dụ: 1 banner chân trang + 1 banner sau khi nộp bài']]);
  s.getRange('B19').setBackground('#fff3bf').setFontWeight('bold').setNumberFormat('#,##0');

  s.getRange('A20:C20').setValues([['Tỷ lệ hiển thị (trừ AdBlock)', 0.8, 'Khoảng 75%–85% với người dùng sinh viên']]);
  s.getRange('B20').setBackground('#fff3bf').setFontWeight('bold').setNumberFormat('0%');

  s.getRange('A21:C21').setValues([['Tỷ giá USD / VNĐ', 25500, 'Quy đổi sang tiền Việt']]);
  s.getRange('B21').setBackground('#fff3bf').setFontWeight('bold').setNumberFormat('#,##0');

  s.getRange('A22:C22').setValues([['Tổng lượt hiển thị QC ước tính (Impressions)', '=B9*B19*B20', 'Pageviews x Vị trí x Tỷ lệ hiển thị']]);
  s.getRange('B22').setFontWeight('bold').setNumberFormat('#,##0');

  s.getRange('A23:C23').setValues([['Impressions dự phóng / 30 ngày', '=B16*30*B19*B20', 'Nếu duy trì tốc độ truy cập hiện tại']]);
  s.getRange('B23').setFontWeight('bold').setNumberFormat('#,##0');

  // Bảng 3: Kịch bản eCPM
  s.getRange('A25:E25').setValues([[
    'KỊCH BẢN DOANH THU (eCPM)', 'eCPM (USD / 1k lượt hiện QC)',
    'Doanh thu tích lũy (VNĐ)', 'Dự phóng 30 ngày (USD)', 'Dự phóng 30 ngày (VNĐ)'
  ]]).setFontWeight('bold').setBackground('#e67700').setFontColor('#ffffff');

  var scenarios = [
    ['Thận trọng (AdSense mới / ngoài mùa thi)', 0.3],
    ['Trung bình (Traffic sinh viên ổn định)', 0.7],
    ['Tối ưu / Cao điểm mùa thi cuối kỳ', 1.5]
  ];
  for (var j = 0; j < scenarios.length; j++) {
    var r = 26 + j;
    s.getRange(r, 1, 1, 5).setValues([[
      scenarios[j][0],
      scenarios[j][1],
      '=IFERROR((B22/1000)*B' + r + '*B21, 0)',
      '=IFERROR((B23/1000)*B' + r + ', 0)',
      '=IFERROR(D' + r + '*B21, 0)'
    ]]);
    s.getRange(r, 2).setBackground('#fff3bf').setFontWeight('bold').setNumberFormat('$#,##0.00');
    s.getRange(r, 3).setFontWeight('bold').setNumberFormat('#,##0 "đ"');
    s.getRange(r, 4).setNumberFormat('$#,##0.00');
    s.getRange(r, 5).setFontWeight('bold').setNumberFormat('#,##0 "đ"');
  }

  s.setColumnWidth(1, 310);
  s.setColumnWidth(2, 160);
  s.setColumnWidth(3, 280);
  s.setColumnWidth(4, 170);
  s.setColumnWidth(5, 180);
  return s;
}

function findRowByCol1_(sheet, key) {
  var last = sheet.getLastRow();
  if (last < 2) return -1;
  var vals = sheet.getRange(2, 1, last - 1, 1).getValues();
  var target = String(key).trim();
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0]).trim() === target) return i + 2;
  }
  return -1;
}

function upsertSession_(sheet, ev) {
  var dateStr = ev.date || fmtDate_(ev.ts);
  var startStr = fmtTime_(ev.startAt || ev.ts);
  var nowStr = fmtTime_(ev.ts);
  var inSec = Math.max(0, Number(ev.activeSec) || 0);
  var inPv = Math.max(1, Number(ev.pageviews) || 1);
  var inExams = Math.max(0, Number(ev.exams) || 0);
  var row = findRowByCol1_(sheet, ev.sessionId);

  if (row < 0) {
    var minVal = Math.round((inSec / 60) * 100) / 100;
    sheet.appendRow([
      ev.sessionId,
      dateStr,
      startStr,
      nowStr,
      ev.visitorId,
      ev.isReturning ? 'Quay lại' : 'Mới',
      inSec,
      minVal,
      inPv,
      inExams,
      ev.routes || '',
      ev.device || '',
      ev.screen || '',
      ev.source || '',
      ev.siteId || '',
      ev.host || ''
    ]);
    return { isNewSession: true, dSec: inSec, dPv: inPv, dExams: inExams, dateStr: dateStr };
  }

  var cur = sheet.getRange(row, 1, 1, HEAD_SESSION.length).getValues()[0];
  var oldSec = Number(cur[6]) || 0;
  var oldPv = Number(cur[8]) || 0;
  var oldExams = Number(cur[9]) || 0;

  // Đảm bảo chỉ tăng tiến theo max để tránh mất dữ liệu khi beacon đến trễ
  var newSec = Math.max(oldSec, inSec);
  var newPv = Math.max(oldPv, inPv);
  var newExams = Math.max(oldExams, inExams);
  var newMin = Math.round((newSec / 60) * 100) / 100;

  sheet.getRange(row, 1, 1, HEAD_SESSION.length).setValues([[
    cur[0],
    cur[1] || dateStr,
    cur[2] || startStr,
    nowStr,
    cur[4] || ev.visitorId,
    cur[5] || (ev.isReturning ? 'Quay lại' : 'Mới'),
    newSec,
    newMin,
    newPv,
    newExams,
    (ev.routes && String(ev.routes).length >= String(cur[10] || '').length) ? ev.routes : (cur[10] || ''),
    ev.device || cur[11] || '',
    ev.screen || cur[12] || '',
    cur[13] || ev.source || '',
    cur[14] || ev.siteId || '',
    cur[15] || ev.host || ''
  ]]);

  return {
    isNewSession: false,
    dSec: newSec - oldSec,
    dPv: newPv - oldPv,
    dExams: newExams - oldExams,
    dateStr: cur[1] || dateStr
  };
}

function upsertUser_(sheet, ev, delta) {
  var nowStr = fmtTime_(ev.ts);
  var row = findRowByCol1_(sheet, ev.visitorId);
  if (row < 0) {
    var minVal = Math.round((delta.dSec / 60) * 100) / 100;
    sheet.appendRow([
      ev.visitorId,
      ev.siteId || '',
      nowStr,
      nowStr,
      1,
      delta.dPv,
      minVal,
      delta.dExams,
      ev.device || '',
      ev.source || ''
    ]);
    return;
  }
  var cur = sheet.getRange(row, 1, 1, HEAD_USERS.length).getValues()[0];
  var sessCount = (Number(cur[4]) || 0) + (delta.isNewSession ? 1 : 0);
  var pvTotal = (Number(cur[5]) || 0) + delta.dPv;
  var minTotal = Math.round(((Number(cur[6]) || 0) + delta.dSec / 60) * 100) / 100;
  var examTotal = (Number(cur[7]) || 0) + delta.dExams;

  sheet.getRange(row, 1, 1, HEAD_USERS.length).setValues([[
    cur[0],
    cur[1] || ev.siteId || '',
    cur[2] || nowStr,
    nowStr,
    sessCount,
    pvTotal,
    minTotal,
    examTotal,
    ev.device || cur[8] || '',
    cur[9] || ev.source || ''
  ]]);
}

function upsertDaily_(sheet, ev, delta) {
  var dateStr = delta.dateStr || fmtDate_(ev.ts);
  var isMob = (ev.device === 'Mobile' || ev.device === 'Tablet');
  var row = findRowByCol1_(sheet, dateStr);
  if (row < 0) {
    var minVal = Math.round((delta.dSec / 60) * 100) / 100;
    var rowNum = sheet.getLastRow() + 1;
    sheet.appendRow([
      dateStr,
      1,
      delta.dPv,
      minVal,
      '=IFERROR(D' + rowNum + '/B' + rowNum + ', 0)',
      isMob ? 1 : 0,
      isMob ? 0 : 1,
      delta.dExams
    ]);
    return;
  }

  var cur = sheet.getRange(row, 1, 1, HEAD_DAILY.length).getValues()[0];
  var sessCount = (Number(cur[1]) || 0) + (delta.isNewSession ? 1 : 0);
  var pvTotal = (Number(cur[2]) || 0) + delta.dPv;
  var minTotal = Math.round(((Number(cur[3]) || 0) + delta.dSec / 60) * 100) / 100;
  var mobCount = (Number(cur[5]) || 0) + (delta.isNewSession && isMob ? 1 : 0);
  var deskCount = (Number(cur[6]) || 0) + (delta.isNewSession && !isMob ? 1 : 0);
  var examTotal = (Number(cur[7]) || 0) + delta.dExams;

  sheet.getRange(row, 1, 1, HEAD_DAILY.length).setValues([[
    dateStr,
    sessCount,
    pvTotal,
    minTotal,
    '=IFERROR(D' + row + '/B' + row + ', 0)',
    mobCount,
    deskCount,
    examTotal
  ]]);
}

function fmtDate_(ts) {
  var d = ts ? new Date(Number(ts)) : new Date();
  return Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh', 'yyyy-MM-dd');
}

function fmtTime_(ts) {
  var d = ts ? new Date(Number(ts)) : new Date();
  return Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss');
}
