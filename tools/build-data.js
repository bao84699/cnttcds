/**
 * Đóng gói ngân hàng 270 câu hỏi môn CNTT trong Chuyển đổi số -> js/data.js
 * Chạy: node tools/build-data.js
 *
 * Phân chia thành 2 kho:
 * - std : Kho Chuẩn (Mức 1–2: Nhận biết & Thông hiểu)
 * - ext : Kho Mở rộng (Mức 3: Vận dụng & Phân tích cao)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const P = require('../js/parser.js');

const ROOT = path.resolve(__dirname, '..');
const CHAPTER_FILES = [
  'data-src/ch1-chuyen-doi-so.txt',
  'data-src/ch4-mang-iot.txt',
  'data-src/ch6-bigdata-bi.txt',
  'data-src/ch7-web20-mxh.txt',
  'data-src/ch8-ban-le-tmdt.txt',
  'data-src/ch9-ai-robot-quantum.txt',
  'data-src/ch10-dao-duc-ben-vung.txt'
];

const allQuestions = [];
let failed = false;

for (const rel of CHAPTER_FILES) {
  const fullPath = path.join(ROOT, rel);
  const txt = fs.readFileSync(fullPath, 'utf8')
    .split('\n')
    .filter(l => !l.startsWith('#'))
    .join('\n');
  const res = P.parse(txt);
  const byCh = {};
  res.questions.forEach(q => { byCh[q.ch] = (byCh[q.ch] || 0) + 1; });
  console.log(`${rel}: ${res.questions.length} câu`, JSON.stringify(byCh));
  res.errors.forEach(e => console.error('  ✗', e));
  res.warnings.slice(0, 15).forEach(w => console.warn('  !', w));
  if (res.errors.length) failed = true;
  allQuestions.push(...res.questions);
}

const std = allQuestions.filter(q => (q.lvl || 1) < 3);
const ext = allQuestions.filter(q => (q.lvl || 1) === 3);

const byChAll = {};
allQuestions.forEach(q => { byChAll[q.ch] = (byChAll[q.ch] || 0) + 1; });
console.log(`\nTổng hợp: ${allQuestions.length} câu (std=${std.length}, ext=${ext.length})`);
console.log('Phân bổ theo chương:', JSON.stringify(byChAll));

const out = {
  version: new Date().toISOString().slice(0, 10),
  std,
  ext
};

const js = '/* Tự động sinh bởi tools/build-data.js — không sửa tay. */\nwindow.CNTT_DATA = ' + JSON.stringify(out) + ';\n';
fs.writeFileSync(path.join(ROOT, 'js/data.js'), js, 'utf8');
console.log(`→ js/data.js (${(js.length / 1024).toFixed(1)} KB)${failed ? ' — CÓ LỖI!' : ''}`);
process.exitCode = failed ? 1 : 0;
