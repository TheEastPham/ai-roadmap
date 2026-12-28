/* Hàm thuần, không đụng tới DOM. Dùng được trong trình duyệt và trong Node (test). */
(function (root) {
  "use strict";

  const SCHEMA_VERSION = 1;
  const APP_ID = "ai-roadmap";
  const PASS_SCORE = 80;
  const BACKUP_DAYS = 7;
  const QUESTION_IDS = ["q1", "q2"];
  // Tuần của lộ trình cũ: không hiển thị nữa nhưng dữ liệu đã nhập vẫn được giữ và xuất ra.
  const RETIRED_WEEKS = ["w3", "w4", "w5", "w8", "c1", "c2", "c3", "c4", "c5", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8"];

  // Ngày được biểu diễn bằng chuỗi YYYY-MM-DD; tính toán theo số ngày để không lệch múi giờ.
  const dayNum = (iso) => {
    const [y, m, d] = iso.split("-").map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  const isoOf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
  const addDays = (iso, n) => isoOf(dayNum(iso) + n);
  const diffDays = (from, to) => dayNum(to) - dayNum(from);
  const localISO = (date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && isoOf(dayNum(s)) === s;

  /* Lịch sau khi dời. Tuần nghỉ (Tết) cố định theo lịch; tuần học rơi vào đó thì lùi sang tuần sau. */
  function schedule(weeks, shifts) {
    const breaks = new Set(weeks.filter((w) => w.type === "break").map((w) => w.start));
    let offset = 0;
    let prev = null;
    return weeks.map((w, i) => {
      for (const s of shifts) if (s.from === w.id) offset += s.weeks;
      if (w.type === "break") return { ...w, start: w.start, end: addDays(w.start, 6) };
      let start = addDays(w.start, 7 * offset);
      if (prev && dayNum(start) < dayNum(prev) + 7) start = addDays(prev, 7);
      while (breaks.has(start)) start = addDays(start, 7);
      prev = start;
      return { ...w, start, end: addDays(start, 6) };
    });
  }

  function tryShift(weeks, shifts, from, n) {
    const week = weeks.find((w) => w.id === from);
    if (!week || week.type === "break") return { ok: false, error: "Không dời được tuần này." };
    if (!Number.isInteger(n) || n === 0 || Math.abs(n) > 52) return { ok: false, error: "Số tuần phải từ 1 đến 52." };
    const before = schedule(weeks, shifts);
    const next = shifts.concat({ from, weeks: n });
    const after = schedule(weeks, next);
    const i = weeks.findIndex((w) => w.id === from);
    // Dời sớm phải đúng bằng số tuần yêu cầu, không đè lên tuần trước hay tuần nghỉ.
    if (n < 0 && after[i].start !== addDays(before[i].start, 7 * n)) {
      return { ok: false, error: "Không dời sớm được: sẽ đè lên tuần trước hoặc tuần nghỉ." };
    }
    return { ok: true, shifts: next };
  }

  /* status: before | week | break | gap | after */
  function currentPosition(sched, today) {
    const sorted = sched.slice().sort((a, b) => dayNum(a.start) - dayNum(b.start));
    const t = dayNum(today);
    const hit = sorted.find((w) => t >= dayNum(w.start) && t <= dayNum(w.end));
    if (hit) return { status: hit.type === "break" ? "break" : "week", week: hit };
    if (t < dayNum(sorted[0].start)) return { status: "before", week: sorted[0], days: diffDays(today, sorted[0].start) };
    if (t > dayNum(sorted[sorted.length - 1].end)) return { status: "after", week: null };
    return { status: "gap", week: sorted.find((w) => dayNum(w.start) > t) };
  }

  const filled = (s) => typeof s === "string" && s.trim().length > 0;

  /* Mỗi tuần học có 3 câu: week.checks (câu 1, 2) rồi tới week.gate (câu 3).
     Câu 3 lưu ở pre/post như trước nên câu trả lời cũ vẫn đúng chỗ; câu 1, 2 lưu trong answers. */
  const questionsOf = (week) =>
    ((week && week.checks) || []).concat({ id: "gate", level: "Tình huống", text: week && week.gate, ok: (week && week.gateOk) || [] });
  const answerOf = (p, id) => {
    p = p || {};
    return id === "gate" ? { draft: p.preDraft, pre: p.pre, post: p.post, good: p.good } : (p.answers && p.answers[id]) || {};
  };
  function withAnswer(p, id, patch) {
    p = p || {};
    if (id !== "gate") return { ...p, answers: { ...p.answers, [id]: { ...answerOf(p, id), ...patch } } };
    const { draft, ...rest } = patch;
    return { ...p, ...rest, ...(draft === undefined ? {} : { preDraft: draft }) };
  }

  function missingForPass(p, week) {
    p = p || {};
    const missing = [];
    const qs = questionsOf(week);
    const which = (test) => qs.map((q, i) => (test(answerOf(p, q.id)) ? i + 1 : 0)).filter(Boolean);
    const label = (nums) => (qs.length > 1 ? " (câu " + nums.join(", ") + ")" : "");
    // Câu 1, 2 có thể được thêm sau khi tuần đã mở, nên không đòi câu trả lời đầu tuần của chúng.
    if (!p.preAt || !filled(p.pre)) missing.push("câu trả lời đầu tuần");
    const noPost = which((a) => !filled(a.post));
    if (noPost.length) missing.push("câu trả lời cuối tuần" + label(noPost));
    const notGood = which((a) => filled(a.post) && a.good !== true);
    if (notGood.length) missing.push("tự chấm đủ ý" + label(notGood));
    if (!filled(p.evidence)) missing.push("bằng chứng thực hành");
    if (p.taught !== true) missing.push("xác nhận đã giảng lại");
    return missing;
  }
  const isPassed = (p, week) => missingForPass(p, week).length === 0;
  const isComplete = (week, p) => (week.type === "learn" ? isPassed(p, week) : !!(p && p.done));

  /* Mục thi `id` (ví dụ "1.7") học ở những tuần nào và tới đâu: done khi mọi tuần đó đã qua cửa. */
  function topicStatus(weeks, progress, id) {
    const at = weeks.filter((w) => (w.topics || []).some((t) => (t[2] || []).includes(id)));
    const started = (w) => { const p = progress[w.id] || {}; return !!(p.preAt || p.preDraft || p.answers); };
    const status = at.length && at.every((w) => isPassed(progress[w.id], w)) ? "done" : at.some(started) ? "learning" : "todo";
    return { weeks: at, status };
  }

  const overdueWeeks = (sched, progress, today) =>
    sched.filter((w) => w.type !== "break" && dayNum(w.end) < dayNum(today) && !isComplete(w, progress[w.id]));

  const nextWeek = (sched, progress) =>
    sched.find((w) => w.type !== "break" && !isComplete(w, progress[w.id])) || null;

  const unpassedBefore = (sched, progress, weekId) => {
    const i = sched.findIndex((w) => w.id === weekId);
    return sched.slice(0, i).filter((w) => w.type === "learn" && !isPassed(progress[w.id], w));
  };

  function nextStep(week, p) {
    p = p || {};
    if (week.type !== "learn") return "Thực hành: " + week.practice;
    if (!p.preAt) return "Viết câu trả lời đầu tuần (chưa đọc gì)";
    const answers = questionsOf(week).map((q) => answerOf(p, q.id));
    if (answers.some((a) => !filled(a.post))) return "Đọc, làm thực hành rồi trả lời lại câu hỏi";
    if (answers.some((a) => a.good !== true)) return "Tự chấm câu trả lời theo ý cần có";
    if (!filled(p.evidence)) return "Ghi bằng chứng thực hành";
    return "Giảng lại cho một người rồi xác nhận";
  }

  function isReady(mocks) {
    if (!mocks || mocks.length < 2) return false;
    // Sắp theo ngày; cùng ngày thì giữ thứ tự nhập (sort ổn định).
    const last = mocks.slice().sort((a, b) => dayNum(a.date) - dayNum(b.date)).slice(-2);
    return last.every((m) => m.score >= PASS_SCORE);
  }

  function examDates(exams, sched, chosen) {
    return exams.map((e) => {
      const week = sched.find((w) => w.id === e.examWeekId) || null;
      const set = chosen[e.id];
      return { exam: e, date: set || (week && week.start), estimated: !set, week };
    });
  }
  function nearestExam(exams, sched, chosen, today) {
    const upcoming = examDates(exams.filter((e) => !e.postponed), sched, chosen)
      // Ngày tạm tính còn hiệu lực đến hết tuần thi.
      .filter((x) => diffDays(today, x.estimated ? x.week.end : x.date) >= 0)
      .sort((a, b) => dayNum(a.date) - dayNum(b.date));
    return upcoming.length ? { ...upcoming[0], days: Math.max(0, diffDays(today, upcoming[0].date)) } : null;
  }

  const emptyState = () => ({
    schemaVersion: SCHEMA_VERSION,
    progress: {},
    shifts: [],
    mocks: { claude: [], aws: [] },
    examDates: {},
    tasks: {},
    firstChangeAt: null,
    lastExportAt: null
  });

  const hasData = (s) =>
    Object.keys(s.progress).length > 0 || s.shifts.length > 0 || Object.keys(s.tasks).length > 0 ||
    Object.keys(s.examDates).length > 0 || Object.values(s.mocks).some((m) => m.length > 0);

  function needsBackup(state, today) {
    if (!hasData(state)) return false;
    const since = state.lastExportAt || state.firstChangeAt;
    return !!since && diffDays(since, today) > BACKUP_DAYS;
  }

  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

  /* Kiểm tra chặt và chỉ chép các trường đã biết. Ném Error có thông báo tiếng Việt. */
  function validateState(raw, data) {
    const fail = (msg) => { throw new Error(msg); };
    if (!isObj(raw)) fail("Dữ liệu không đúng định dạng.");
    if (raw.schemaVersion !== SCHEMA_VERSION) fail("Phiên bản dữ liệu không được hỗ trợ: " + String(raw.schemaVersion).slice(0, 20));
    for (const k of ["progress", "mocks", "examDates", "tasks"]) if (!isObj(raw[k])) fail("Thiếu hoặc sai mục “" + k + "”.");
    if (!Array.isArray(raw.shifts)) fail("Thiếu hoặc sai mục “shifts”.");

    const out = emptyState();
    const weekIds = new Set(data.weeks.filter((w) => w.type !== "break").map((w) => w.id));
    for (const [id, p] of Object.entries(raw.progress)) {
      if (!weekIds.has(id) && !RETIRED_WEEKS.includes(id)) fail("Có tuần không tồn tại trong lộ trình.");
      if (!isObj(p)) fail("Sai dữ liệu tuần " + id + ".");
      const clean = {};
      for (const k of ["preDraft", "pre", "post", "evidence"]) {
        if (p[k] === undefined) continue;
        if (typeof p[k] !== "string") fail("Sai ghi chú ở tuần " + id + ".");
        clean[k] = p[k];
      }
      for (const k of ["taught", "done", "good"]) {
        if (p[k] === undefined) continue;
        if (typeof p[k] !== "boolean") fail("Sai ô xác nhận ở tuần " + id + ".");
        clean[k] = p[k];
      }
      if (p.answers !== undefined) {
        if (!isObj(p.answers)) fail("Sai câu trả lời ở tuần " + id + ".");
        clean.answers = {};
        for (const q of QUESTION_IDS) {
          const a = p.answers[q];
          if (a === undefined) continue;
          if (!isObj(a)) fail("Sai câu trả lời ở tuần " + id + ".");
          clean.answers[q] = {};
          for (const [k, type] of [["draft", "string"], ["pre", "string"], ["post", "string"], ["good", "boolean"]]) {
            if (a[k] === undefined) continue;
            if (typeof a[k] !== type) fail("Sai câu trả lời ở tuần " + id + ".");
            clean.answers[q][k] = a[k];
          }
        }
      }
      if (p.preAt !== undefined) {
        if (!isDate(p.preAt)) fail("Sai ngày ở tuần " + id + ".");
        clean.preAt = p.preAt;
      }
      out.progress[id] = clean;
    }
    for (const s of raw.shifts) {
      if (!isObj(s) || !(weekIds.has(s.from) || RETIRED_WEEKS.includes(s.from)) || !Number.isInteger(s.weeks) || s.weeks === 0 || Math.abs(s.weeks) > 52) fail("Sai dữ liệu dời lịch.");
      out.shifts.push({ from: s.from, weeks: s.weeks });
    }
    for (const e of data.exams) {
      const list = raw.mocks[e.id] === undefined ? [] : raw.mocks[e.id];
      if (!Array.isArray(list)) fail("Sai điểm thi thử.");
      out.mocks[e.id] = list.map((m) => {
        if (!isObj(m) || !isDate(m.date) || typeof m.score !== "number" || !(m.score >= 0 && m.score <= 100)) fail("Sai điểm thi thử.");
        return { date: m.date, score: m.score, note: typeof m.note === "string" ? m.note : "" };
      });
      const d = raw.examDates[e.id];
      if (d !== undefined) {
        if (!isDate(d)) fail("Sai ngày thi.");
        out.examDates[e.id] = d;
      }
    }
    for (const t of data.firstWeekTasks) if (raw.tasks[t.id] === true) out.tasks[t.id] = true;
    for (const k of ["firstChangeAt", "lastExportAt"]) {
      if (raw[k] === null || raw[k] === undefined) continue;
      if (!isDate(raw[k])) fail("Sai ngày sao lưu.");
      out[k] = raw[k];
    }
    return out;
  }

  const exportText = (state, today) =>
    JSON.stringify({ app: APP_ID, exportedAt: today, data: { ...state, lastExportAt: today } }, null, 2);

  function parseImport(text, data) {
    let file;
    try { file = JSON.parse(text); } catch (e) { throw new Error("File không phải JSON hợp lệ."); }
    if (!isObj(file) || file.app !== APP_ID) throw new Error("Đây không phải file sao lưu của ứng dụng này.");
    return validateState(file.data, data);
  }

  const api = {
    SCHEMA_VERSION, PASS_SCORE, dayNum, addDays, diffDays, localISO, isDate, schedule, tryShift,
    currentPosition, topicStatus, questionsOf, answerOf, withAnswer, missingForPass, isPassed, isComplete, overdueWeeks, nextWeek, unpassedBefore,
    nextStep, isReady, examDates, nearestExam, emptyState, hasData, needsBackup, validateState,
    exportText, parseImport
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Logic = api;
})(this);
