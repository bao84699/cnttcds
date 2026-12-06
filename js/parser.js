/*
 * CNTTParser — Bộ tách đề trắc nghiệm môn CNTT trong Chuyển đổi số (Browser & Node).
 * © 2026 NVB — All rights reserved.
 *
 * Định dạng hỗ trợ (không phân biệt hoa thường):
 *   CHƯƠNG 1: ...                 (đặt chương mặc định cho các câu phía sau)
 *   Câu 12: Nội dung câu hỏi ...  (hoặc "Câu 12." / "12." / kèm mã C111 ở đầu hoặc cuối)
 *   A. phương án ...              (A–D hoặc a–d, chấp nhận "." hoặc ")"; thêm * để đánh dấu đúng)
 *   Đáp án: B                     (hoặc "Đáp án đúng: b. nội dung...", "ĐA: B", "Answer: B")
 *   Mã: C111                      (tùy chọn – mã C<ch><level><clo>)
 *   Chương: 1                     (tùy chọn)
 *   Gợi ý: ...                    (tùy chọn)
 *   Giải thích: Chương 1 (...): ...
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CNTTParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LETTERS = ['A', 'B', 'C', 'D'];
  const RE_HEADER = /^(?:#+\s*)?CH(?:ƯƠNG|UONG)\s+(\d+|[IVX]+)\b/i;
  const RE_Q = /^(?:Câu|Cau|Question)\s*(\d+)\s*[:.)\-–]\s*(.*)$/i;
  const RE_Q_BARE = /^(\d{1,4})\s*[.)]\s+(\S.*)$/;
  const RE_OPT = /^(\*?)\s*([A-Da-d])\s*[.)]\s*(.*)$/;
  const RE_ANS = /^(?:Đáp\s*án(?:\s*đúng)?|Dap\s*an|ĐA|Answer|Key)\s*[:\-–]?\s*\(?([A-Da-d])\)?(?:\s*[.)]\s*.*|\b|$)/i;
  const RE_EXP = /^(?:Giải\s*thích|Giai\s*thich|GT|Explanation|Lời\s*giải)\s*[:\-–]?\s*(.*)$/i;
  const RE_HINT = /^(?:Gợi\s*ý|Goi\s*y|Hint)\s*[:\-–]?\s*(.*)$/i;
  const RE_CODE = /^(?:Mã|Ma|Code|CLO)\s*[:\-–]?\s*(C\d{3,4})\b/i;
  const RE_CH = /^(?:Chương|Chuong)\s*[:\-–]\s*(\d+)/i;
  const RE_INLINE_CODE_START = /^(C\d{3,4})\s+(.+)$/;
  const RE_INLINE_CODE_END = /^(.+?)\s+(C\d{3,4})$/;
  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

  function toNum(s) {
    if (/^\d+$/.test(s)) return +s;
    return ROMAN[String(s).toUpperCase()] || 0;
  }

  /** Tách thông tin chương & mức độ tư duy từ mã CLO dạng C1011 hoặc C934 */
  function parseCodeMeta(code) {
    const m = String(code || '').trim().toUpperCase().match(/^C(\d{1,2})([1-3])(\d)$/);
    if (!m) return { code: String(code || '').trim().toUpperCase(), ch: 0, lvl: 0 };
    return { code: m[0], ch: +m[1], lvl: +m[2] };
  }

  function norm(text) {
    return String(text || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u00a0\u2007\u202f]/g, ' ')
      .replace(/\u200b/g, '')
      .split('\n')
      .map(l => l.replace(/\s+/g, ' ').trim());
  }

  /** Tách phần "Chương X (Chủ đề · Mã Cxxx): nội dung" thành { ch, ref, page, body } */
  function splitExplanation(exp) {
    const out = { ch: 0, ref: '', page: '', body: exp || '' };
    if (!exp) return out;
    const m = exp.match(/^Chương\s*(\d+)\s*(?:\(([^)]*)\))?\s*[:.\-–]?\s*([\s\S]*)$/i);
    const k = !m && exp.match(/^(Kiến thức[^(:\n]*?)\s*(?:\(([^)]*)\))?\s*:\s*([\s\S]+)$/i);
    if (m) {
      out.ch = +m[1];
      out.ref = (m[2] || '').trim();
      out.body = (m[3] || '').trim() || exp;
    } else if (k) {
      out.ref = k[2] ? `${k[1].trim()} · ${k[2].trim()}` : k[1].trim();
      out.body = k[3].trim();
    } else {
      const c = exp.match(/Chương\s*(\d+)/i);
      if (c) out.ch = +c[1];
      const r = exp.match(/\(([^)]*tr(?:ang)?\.?\s*\d[^)]*)\)/i);
      if (r) out.ref = r[1].trim();
    }
    const p = (out.ref || exp).match(/tr(?:ang)?\.?\s*(\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*)/i);
    if (p) out.page = p[1].replace(/\s+/g, '');
    return out;
  }

  function stripInlineCode(qText, existingCode) {
    let text = String(qText || '').trim();
    let code = existingCode || '';
    const mStart = text.match(RE_INLINE_CODE_START);
    if (mStart) {
      if (!code) code = mStart[1].toUpperCase();
      text = mStart[2].trim();
    } else {
      const mEnd = text.match(RE_INLINE_CODE_END);
      if (mEnd) {
        if (!code) code = mEnd[2].toUpperCase();
        text = mEnd[1].trim();
      }
    }
    return { text, code };
  }

  /**
   * parse(text, opts) -> { questions: [...], errors: [...], warnings: [...] }
   * question = { n, ch, lvl, code, q, o: [..4], a: 0..3, h: '', e: '', r: '', p: '' }
   */
  function parse(text, opts) {
    opts = opts || {};
    const lines = norm(text);
    const questions = [], errors = [], warnings = [];
    let cur = null, curCh = opts.defaultChapter || 0, mode = 'q'; // q | opt | ans | exp | hint
    let lineNo = 0;

    function finish() {
      if (!cur) return;
      const q = cur;
      cur = null;
      if (q.o.length < 2) { errors.push(`Câu ${q.n} (dòng ${q.line}): chỉ có ${q.o.length} phương án.`); return; }
      if (q.a < 0 && q.starred >= 0) q.a = q.starred;
      if (q.a < 0) { errors.push(`Câu ${q.n} (dòng ${q.line}): không tìm thấy "Đáp án".`); return; }
      if (q.a >= q.o.length) { errors.push(`Câu ${q.n}: đáp án ${LETTERS[q.a]} không có trong các phương án.`); return; }

      const stripped = stripInlineCode(q.q, q.code);
      const codeMeta = parseCodeMeta(stripped.code);
      const ex = splitExplanation(q.e.trim());

      let ch = q.ch || ex.ch || codeMeta.ch || q.hdrCh || 0;
      if (!ch && opts.inheritChapter !== false && questions.length) {
        ch = questions[questions.length - 1].ch;
        if (ch) warnings.push(`Câu ${q.n}: không ghi chương → lấy theo câu trước (Chương ${ch}).`);
      }
      if (!ch) warnings.push(`Câu ${q.n}: chưa xác định được chương.`);

      const lvl = codeMeta.lvl || q.lvl || 1;
      questions.push({
        n: q.n,
        ch,
        lvl,
        code: codeMeta.code || stripped.code || '',
        q: stripped.text,
        o: q.o.map(s => s.trim()),
        a: q.a,
        h: q.h.trim(),
        e: q.e.trim(),
        r: ex.ref,
        p: ex.page
      });
    }

    for (const raw of lines) {
      lineNo++;
      const l = raw;
      if (!l) continue;

      const h = l.match(RE_HEADER);
      if (h && !RE_Q.test(l) && (mode !== 'q' || !cur)) {
        finish(); curCh = toNum(h[1]); mode = 'q'; continue;
      }

      let m = l.match(RE_Q);
      if (!m && (!cur || cur.o.length >= 2 || mode === 'exp' || mode === 'ans' || mode === 'hint')) {
        const b = l.match(RE_Q_BARE);
        if (b && !/^\d+\s*[.)]\s*\d/.test(l)) m = b;
      }
      if (m) {
        finish();
        cur = { n: +m[1], q: m[2] || '', o: [], a: -1, starred: -1, h: '', e: '', code: '', ch: 0, lvl: 0, hdrCh: curCh, line: lineNo };
        mode = 'q';
        continue;
      }
      if (!cur) { if (!h) warnings.push(`Dòng ${lineNo} bị bỏ qua: "${l.slice(0, 60)}"`); continue; }

      const ans = l.match(RE_ANS);
      if (ans && mode !== 'exp') { cur.a = LETTERS.indexOf(ans[1].toUpperCase()); mode = 'ans'; continue; }

      const cd = l.match(RE_CODE);
      if (cd && mode !== 'exp') { cur.code = cd[1].toUpperCase(); continue; }

      const chl = l.match(RE_CH);
      if (chl && mode !== 'exp') { cur.ch = +chl[1]; continue; }

      const ht = l.match(RE_HINT);
      if (ht && mode !== 'exp') { cur.h = ht[1]; mode = 'hint'; continue; }

      const ex = l.match(RE_EXP);
      if (ex) { cur.e = ex[1]; mode = 'exp'; continue; }

      if (mode === 'exp') { cur.e += (cur.e ? '\n' : '') + l; continue; }
      if (mode === 'hint') { cur.h += (cur.h ? ' ' : '') + l; continue; }

      const o = l.match(RE_OPT);
      const expected = LETTERS[cur.o.length];
      if (o && o[2].toUpperCase() === expected && mode !== 'ans') {
        let t = o[3];
        let star = !!o[1];
        if (/\s*(\*|\(đúng\)|\[đúng\])$/i.test(t)) { star = true; t = t.replace(/\s*(\*|\(đúng\)|\[đúng\])$/i, ''); }
        if (star) cur.starred = cur.o.length;
        cur.o.push(t);
        mode = 'opt';
        continue;
      }

      if (mode === 'opt' && cur.o.length) cur.o[cur.o.length - 1] += ' ' + l;
      else if (mode === 'q') cur.q += (cur.q ? ' ' : '') + l;
      else warnings.push(`Câu ${cur.n}: dòng ${lineNo} không nhận dạng được: "${l.slice(0, 60)}"`);
    }
    finish();

    return { questions, errors, warnings };
  }

  /** Chuẩn hóa mảng JSON do người dùng dán vào (chấp nhận nhiều kiểu khóa) */
  function fromJSON(arr) {
    if (!Array.isArray(arr)) arr = (arr && (arr.questions || arr.data)) || [];
    const out = [], errors = [];
    arr.forEach((x, i) => {
      const o = x.o || x.options || x.choices || [];
      const opts = o.map(v => (typeof v === 'string' ? v : (v.t || v.text || ''))).map(s => String(s).replace(/^[A-Da-d]\s*[.)]\s*/, ''));
      let a = x.a !== undefined ? x.a : (x.ans !== undefined ? x.ans : x.answer);
      if (typeof a === 'string') a = LETTERS.indexOf(a.trim().toUpperCase());
      const e = String(x.e || x.exp || x.explain || x.explanation || '');
      const h = String(x.h || x.hint || '');
      const rawCode = String(x.code || x.clo || '').trim().toUpperCase();
      const stripped = stripInlineCode(String(x.q || x.question || x.title || ''), rawCode);
      const codeMeta = parseCodeMeta(stripped.code);
      const ex = splitExplanation(e);
      const q = {
        n: +(x.n || x.id || x.num || i + 1),
        ch: +(x.ch || x.chapter || ex.ch || codeMeta.ch || 0),
        lvl: +(x.lvl || x.level || codeMeta.lvl || 1),
        code: codeMeta.code || stripped.code || '',
        q: stripped.text,
        o: opts,
        a,
        h: h.trim(),
        e: e.trim(),
        r: x.r || x.ref || ex.ref,
        p: String(x.p || x.page || ex.page || '')
      };
      if (!q.q || opts.length < 2 || !(a >= 0 && a < opts.length)) errors.push(`Mục ${i + 1}: thiếu câu hỏi / phương án / đáp án.`);
      else out.push(q);
    });
    return { questions: out, errors, warnings: [] };
  }

  /** Xuất ngược ra văn bản chuẩn */
  function toText(list) {
    return list.map(q => {
      const lines = [`Câu ${q.n}: ${q.q}`];
      q.o.forEach((t, i) => lines.push(`${LETTERS[i]}. ${t}`));
      lines.push(`Đáp án: ${LETTERS[q.a]}`);
      if (q.code) lines.push(`Mã: ${q.code}`);
      if (q.ch && !/^Chương\s*\d/i.test(q.e || '')) lines.push(`Chương: ${q.ch}`);
      if (q.h) lines.push(`Gợi ý: ${q.h}`);
      if (q.e) lines.push(`Giải thích: ${q.e}`);
      return lines.join('\n');
    }).join('\n\n');
  }

  return { parse, fromJSON, toText, splitExplanation, parseCodeMeta, LETTERS };
});
