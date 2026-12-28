"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../data.js");
const L = require("../logic.js");

const base = () => L.schedule(D.weeks, []);
const at = (day, shifts = []) => L.currentPosition(L.schedule(D.weeks, shifts), day);
const byId = (s, id) => s.find((w) => w.id === id);
const passed = { preAt: "2026-12-28", pre: "a", post: "b", evidence: "c", taught: true };

test("dữ liệu: ngày đều là thứ Hai, không trùng, tỷ trọng đủ 100%", () => {
  for (const w of D.weeks) assert.equal(new Date(w.start + "T00:00:00Z").getUTCDay(), 1, w.id);
  assert.equal(new Set(D.weeks.map((w) => w.id)).size, D.weeks.length);
  for (const e of D.exams) assert.equal(e.domains.reduce((n, d) => n + d.weight, 0), 100, e.id);
  assert.deepEqual(base().map((w) => w.start), D.weeks.map((w) => w.start));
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
  assert.ok(L.isPassed(passed));
  for (const [k, v] of [["preAt", undefined], ["post", "  \n"], ["evidence", ""], ["taught", false], ["taught", "true"]]) {
    assert.equal(L.isPassed({ ...passed, [k]: v }), false, k);
  }
  assert.equal(L.isPassed(undefined), false);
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
    wrap({ shifts: [{ from: "w1", weeks: 1e9 }] }),
    wrap({ mocks: { claude: [{ date: "2027-02-30", score: 90 }] } }),
    wrap({ mocks: { claude: [{ date: "2027-03-01", score: 101 }] } }),
    wrap({ examDates: { aws: "mai" } })
  ];
  for (const text of bad) assert.throws(() => L.parseImport(text, D), Error, text);
});
