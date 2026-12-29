"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../data.js");
const L = require("../logic.js");

const base = () => L.schedule(D.weeks, []);
const at = (day, shifts = []) => L.currentPosition(L.schedule(D.weeks, shifts), day);
const byId = (s, id) => s.find((w) => w.id === id);
const passed = {
  preAt: "2026-12-28", pre: "a", post: "b", good: true, evidence: "c", taught: true,
  answers: { q1: { pre: "a", post: "b", good: true }, q2: { pre: "a", post: "b", good: true } }
};
const w1 = D.weeks.find((w) => w.id === "w1");

test("dữ liệu: ngày đều là thứ Hai, không trùng, tỷ trọng đủ 100%", () => {
  for (const w of D.weeks) assert.equal(new Date(w.start + "T00:00:00Z").getUTCDay(), 1, w.id);
  assert.equal(new Set(D.weeks.map((w) => w.id)).size, D.weeks.length);
  for (const e of D.exams) assert.equal(e.domains.reduce((n, d) => n + d.weight, 0), 100, e.id);
  assert.deepEqual(base().map((w) => w.start), D.weeks.map((w) => w.start));
});

test("mục đọc thêm DDIA: đủ trường, tổng thời gian vừa phần đọc của tuần", () => {
  const withDdia = D.weeks.filter((w) => w.ddia);
  assert.deepEqual(withDdia.map((w) => w.id), ["w1", "w2", "ctx", "mcp", "w6", "w7"]);
  for (const w of withDdia) {
    assert.ok(w.ddia.minutes > 0 && w.ddia.minutes <= 30, w.id);
    assert.ok(w.ddia.sections.length > 0 && w.ddia.sections.every((s) => /^Chương \d+ \(.+\) › \S.*\d+%/.test(s)), w.id);
    assert.ok(w.ddia.why.trim(), w.id);
  }
});

test("AI Engineering Guidebook: mỗi phần đọc có số trang và tên mục để tìm", () => {
  const weeks = D.weeks.filter((w) => w.guidebook);
  assert.deepEqual(weeks.map((w) => w.id), ["w1", "w2", "ctx", "mcp", "w6"]);
  for (const w of weeks) {
    const [from, to] = w.guidebook.pages.split("–").map(Number);
    assert.ok(from > 0 && from < to && to <= 384, w.id);
    assert.ok(w.guidebook.find.length > 0 && w.guidebook.find.every((x) => x.trim()) && w.guidebook.why.trim(), w.id);
  }
  assert.ok(w1.guidebook.find.includes("5 Levels of Agentic AI Systems"));
  assert.ok(D.guidebook.url.startsWith("https://"));
  assert.equal(D.method.priority.length, 4);
});

test("tuần hiện tại: trước, trong, Tết, sau, và các biên", () => {
  assert.equal(at("2026-12-26").status, "before");
  assert.equal(at("2026-12-26").days, 2);
  assert.equal(at("2026-12-28").week.id, "w1");
  assert.equal(at("2027-01-03").week.id, "w1");
  assert.equal(at("2027-01-04").week.id, "w2");
  assert.equal(at("2027-02-08").status, "break");
  assert.equal(at("2027-02-14").status, "break");
  assert.equal(at("2027-02-15").week.id, "w7");
  assert.equal(at("2027-03-07").week.id, "m2");
  assert.equal(at("2027-03-08").status, "after");
});

test("ngày theo giờ máy, không lệch sang UTC", () => {
  assert.equal(L.localISO(new Date(2027, 0, 4, 0, 5)), "2027-01-04");
  assert.equal(L.localISO(new Date(2027, 0, 4, 23, 55)), "2027-01-04");
});

test("dời lịch: chỉ tuần được chọn và các tuần sau, Tết đứng yên", () => {
  const s = L.schedule(D.weeks, [{ from: "ctx", weeks: 1 }]);
  assert.equal(byId(s, "w2").start, "2027-01-04");
  assert.equal(byId(s, "ctx").start, "2027-01-18");
  assert.equal(byId(s, "w6").start, "2027-02-15", "nhảy qua Tết");
  assert.equal(byId(s, "w7").start, "2027-02-22");
  assert.equal(byId(s, "tet").start, "2027-02-08");
  assert.equal(byId(s, "m1").start, "2027-03-01");
  assert.equal(new Set(s.map((w) => w.start)).size, s.length, "không tuần nào đè nhau");
  assert.equal(at("2027-01-12", [{ from: "ctx", weeks: 1 }]).status, "gap");
});

test("dời lịch: dời nhiều tuần qua Tết không chồng nhau", () => {
  for (let n = 1; n <= 8; n++) {
    const s = L.schedule(D.weeks, [{ from: "w1", weeks: n }]);
    assert.equal(new Set(s.map((w) => w.start)).size, s.length, "n=" + n);
  }
});

test("dời lịch: hoàn tác được, không cho đè tuần trước hoặc Tết", () => {
  const later = L.tryShift(D.weeks, [], "ctx", 2);
  assert.ok(later.ok);
  const back = L.tryShift(D.weeks, later.shifts, "ctx", -2);
  assert.ok(back.ok);
  assert.deepEqual(L.schedule(D.weeks, back.shifts).map((w) => w.start), base().map((w) => w.start));
  assert.equal(L.tryShift(D.weeks, [], "ctx", -1).ok, false);
  assert.equal(L.tryShift(D.weeks, [], "w7", -1).ok, false);
  for (const bad of [0, 1.5, 53, NaN]) assert.equal(L.tryShift(D.weeks, [], "w1", bad).ok, false);
  assert.equal(L.tryShift(D.weeks, [], "tet", 1).ok, false);
});

test("qua cửa: thiếu bất kỳ điều kiện nào đều không qua", () => {
  assert.ok(L.isPassed(passed, w1));
  for (const [k, v] of [["preAt", undefined], ["pre", " "], ["post", "  \n"], ["good", undefined], ["evidence", ""], ["taught", false], ["taught", "true"], ["answers", undefined]]) {
    assert.equal(L.isPassed({ ...passed, [k]: v }, w1), false, k);
  }
  for (const q of ["q1", "q2"]) for (const patch of [{ post: "" }, { good: false }]) {
    assert.equal(L.isPassed(L.withAnswer(passed, q, patch), w1), false, q);
  }
  assert.equal(L.isPassed(undefined, w1), false);
});

test("báo đúng câu nào còn thiếu, câu nào chưa đủ ý", () => {
  const p = L.withAnswer(L.withAnswer(passed, "q1", { post: "" }), "gate", { good: false });
  assert.deepEqual(L.missingForPass(p, w1), ["câu trả lời cuối tuần (câu 1)", "tự chấm đủ ý (câu 3)"]);
});

test("tuần đã mở theo bản một câu: giữ câu trả lời cũ ở câu 3, vẫn qua cửa được", () => {
  const old = { preAt: "2026-12-28", pre: "câu cũ" };
  assert.equal(L.answerOf(old, "gate").pre, "câu cũ");
  let p = { ...old, evidence: "c", taught: true };
  for (const q of ["q1", "q2", "gate"]) p = L.withAnswer(p, q, { post: "b", good: true });
  assert.equal(p.pre, "câu cũ");
  assert.ok(L.isPassed(p, w1));
});

test("nội dung: tuần nào cũng có mục tiêu, kế hoạch và 3 câu hỏi có ý cần có", () => {
  for (const w of D.weeks.filter((x) => x.type !== "break")) {
    assert.ok(w.goal && w.deliverable && w.outcomes.length > 1 && w.sessions.length === 4, w.id);
    if (w.type !== "learn") continue;
    const qs = L.questionsOf(w);
    assert.deepEqual(qs.map((q) => q.level), ["Hiểu", "Áp dụng", "Tình huống"], w.id);
    assert.ok(qs.every((q) => q.text && q.ok.length >= 2), w.id);
    assert.ok(w.courses.length && w.courses.every((c) => c.url && c.lessons.length && c.minutes > 0), w.id);
    assert.ok(w.how.every((x) => x.learn && x.self), w.id);
    assert.equal(w.accounts.length, w.sessions.length, w.id);
    assert.ok(w.accounts.every(Boolean), w.id);
    assert.equal(w.how.length, w.outcomes.length, w.id);
    assert.ok(w.topics.length >= 5 && w.links.every((l) => l.url.startsWith("https://")), w.id);
  }
});

test("đủ 30 mục của exam guide, không có mã lạ", () => {
  const used = new Set(D.weeks.flatMap((w) => (w.topics || []).flatMap((t) => t[2] || [])));
  assert.equal(Object.keys(D.examTopics).length, 30);
  assert.deepEqual([...used].sort(), Object.keys(D.examTopics).sort());
});

test("trạng thái mục thi: chưa học, đang học, qua cửa; mục học ở hai tuần cần qua cả hai", () => {
  const st = (progress, id) => L.topicStatus(D.weeks, progress, id).status;
  assert.equal(st({}, "4.2"), "todo");
  assert.equal(st({ w1: { preAt: "2026-12-28" } }, "4.2"), "learning");
  assert.equal(st({ w1: passed }, "4.2"), "done");
  assert.deepEqual(L.topicStatus(D.weeks, {}, "4.1").weeks.map((w) => w.id), ["w1", "w2"]);
  assert.equal(st({ w1: passed }, "4.1"), "learning");
  assert.equal(st({ w1: passed, w2: passed }, "4.1"), "done");
  const claude = D.exams.find((e) => e.id === "claude");
  for (const id of Object.keys(D.examTopics)) assert.ok(claude.domains.some((d) => id.startsWith(d.no + ".")), id);
});

test("nhịp học và cảnh báo tuần trước", () => {
  const s = base();
  assert.equal(L.overdueWeeks(s, {}, "2027-01-03").length, 0);
  assert.equal(L.overdueWeeks(s, {}, "2027-01-04").length, 1);
  assert.equal(L.overdueWeeks(s, { w1: passed }, "2027-01-04").length, 0);
  assert.equal(L.overdueWeeks(s, {}, "2027-02-14").length, 6, "Tết không tính");
  assert.deepEqual(L.unpassedBefore(s, { w1: passed }, "ctx").map((w) => w.id), ["w2"]);
  assert.equal(L.nextWeek(s, { w1: passed }).id, "w2");
});

test("sẵn sàng thi: hai lần gần nhất theo ngày đều từ 80", () => {
  const m = (date, score) => ({ date, score });
  assert.equal(L.isReady([m("2027-03-01", 95)]), false);
  assert.equal(L.isReady([m("2027-03-01", 80), m("2027-03-02", 80)]), true);
  assert.equal(L.isReady([m("2027-03-01", 90), m("2027-03-02", 79.9)]), false);
  assert.equal(L.isReady([m("2027-03-05", 50), m("2027-03-01", 90), m("2027-03-02", 90)]), false);
  assert.equal(L.isReady([m("2027-03-01", 10), m("2027-03-01", 90), m("2027-03-01", 90)]), true);
});

test("kỳ thi gần nhất: tạm tính theo tuần thi, ưu tiên ngày đã đặt, bỏ qua kỳ đang hoãn", () => {
  const s = base();
  const a = L.nearestExam(D.exams, s, {}, "2027-02-28");
  assert.deepEqual([a.exam.id, a.date, a.days, a.estimated], ["claude", "2027-03-01", 1, true]);
  assert.equal(L.nearestExam(D.exams, s, {}, "2027-03-07").days, 0, "còn trong tuần thi");
  assert.equal(L.nearestExam(D.exams, s, {}, "2027-03-08"), null);
  assert.equal(L.nearestExam(D.exams, s, { claude: "2027-03-05" }, "2027-03-02").days, 3);
  assert.equal(L.nearestExam(D.exams, s, { aws: "2027-05-28" }, "2027-03-08"), null);
});

test("dữ liệu của lộ trình cũ vẫn đọc được và được giữ", () => {
  const old = L.emptyState();
  old.progress = { w3: passed, c1: { done: true }, a8: { done: true } };
  old.shifts = [{ from: "c1", weeks: 1 }];
  old.mocks.aws = [{ date: "2027-05-01", score: 90, note: "" }];
  old.examDates.aws = "2027-05-28";
  old.tasks.cloud = true;
  const back = L.validateState(JSON.parse(JSON.stringify(old)), D);
  assert.deepEqual(back.progress, old.progress);
  assert.deepEqual(back.mocks.aws, old.mocks.aws);
  assert.equal(back.examDates.aws, "2027-05-28");
  assert.deepEqual(L.schedule(D.weeks, back.shifts).map((w) => w.start), base().map((w) => w.start));
});

test("nhắc sao lưu sau hơn 7 ngày", () => {
  const s = L.emptyState();
  s.firstChangeAt = "2027-01-01";
  assert.equal(L.needsBackup(s, "2027-03-01"), false, "chưa có dữ liệu");
  s.progress.w1 = passed;
  assert.equal(L.needsBackup(s, "2027-01-08"), false);
  assert.equal(L.needsBackup(s, "2027-01-09"), true);
  s.lastExportAt = "2027-01-09";
  assert.equal(L.needsBackup(s, "2027-01-10"), false);
});

test("xuất rồi nhập lại giữ nguyên dữ liệu", () => {
  const s = L.emptyState();
  s.progress.w1 = { ...passed, post: "<img src=x onerror=alert(1)>\nxuống dòng" };
  s.progress.m1 = { done: true };
  s.shifts = [{ from: "w2", weeks: 1 }];
  s.mocks.claude = [{ date: "2027-03-22", score: 82.5, note: "lần 1" }];
  s.examDates.aws = "2027-05-28";
  s.tasks.project = true;
  s.firstChangeAt = "2027-01-01";
  const back = L.parseImport(L.exportText(s, "2027-03-23"), D);
  assert.deepEqual(back, { ...s, lastExportAt: "2027-03-23" });
});

test("nhập: từ chối file hỏng, sai phiên bản, sai kiểu", () => {
  const wrap = (patch) => JSON.stringify({ app: "ai-roadmap", data: { ...L.emptyState(), ...patch } });
  const bad = [
    "không phải json", "null", "[]", "{}",
    JSON.stringify({ app: "khac", data: L.emptyState() }),
    wrap({ schemaVersion: 2 }),
    wrap({ progress: [] }),
    wrap({ progress: { zz: {} } }),
    wrap({ progress: { w1: { post: 5 } } }),
    wrap({ progress: { w1: { taught: "yes" } } }),
    wrap({ progress: { w1: { answers: [] } } }),
    wrap({ progress: { w1: { answers: { q1: { post: 5 } } } } }),
    wrap({ shifts: [{ from: "w1", weeks: 1e9 }] }),
    wrap({ mocks: { claude: [{ date: "2027-02-30", score: 90 }] } }),
    wrap({ mocks: { claude: [{ date: "2027-03-01", score: 101 }] } }),
    wrap({ examDates: { aws: "mai" } })
  ];
  for (const text of bad) assert.throws(() => L.parseImport(text, D), Error, text);
});
