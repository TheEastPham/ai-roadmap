"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../data.js");
const L = require("../logic.js");
const S = require("../sync.js");

const make = (patch) => ({ ...L.emptyState(), ...patch });
const copy = (x) => JSON.parse(JSON.stringify(x));

// Máy chủ giả: mỗi người một bản, có rev như bản thật.
function server() {
  const docs = {};
  return {
    docs, down: false, saves: 0, beforeSave: null,
    async load(uid) { if (this.down) throw new Error("offline"); return docs[uid] ? { ...docs[uid] } : null; },
    async save(uid, rev, text) {
      if (this.down) throw new Error("offline");
      if (this.beforeSave) { const f = this.beforeSave; this.beforeSave = null; f(); }
      if ((docs[uid] ? docs[uid].rev : 0) !== rev) throw Object.assign(new Error("stale"), { code: "stale" });
      docs[uid] = { rev: rev + 1, text }; this.saves++;
      return rev + 1;
    }
  };
}
function machine(backend, state) {
  const m = { state: state || L.emptyState(), meta: null };
  m.sync = S.create({
    backend, data: D, getState: () => copy(m.state), applyState: (s) => { m.state = copy(s); },
    readMeta: () => m.meta, writeMeta: (x) => { m.meta = x && copy(x); }, onStatus: () => {}
  });
  return m;
}
const week = (id, p) => make({ progress: { [id]: p } });

test("máy mới đăng nhập thì nhận đủ tiến độ của máy cũ", async () => {
  const srv = server();
  const a = machine(srv, make({ progress: { w1: { pre: "x", preAt: "2026-12-28" } }, tasks: { time: true } }));
  await a.sync.signedIn("u");
  const b = machine(srv);
  await b.sync.signedIn("u");
  assert.equal(S.canon(b.state), S.canon(a.state));
  assert.equal(b.sync.status.kind, "ok");
  assert.equal(srv.saves, 1);
});

test("mỗi người một vùng riêng", async () => {
  const srv = server();
  await machine(srv, week("w1", { pre: "của a" })).sync.signedIn("a");
  const b = machine(srv);
  await b.sync.signedIn("b");
  assert.deepEqual(b.state.progress, {});
});

test("hai máy sửa hai ô khác nhau thì gộp, không hỏi", async () => {
  const srv = server();
  const a = machine(srv, week("w1", { pre: "x" })), b = machine(srv);
  await a.sync.signedIn("u"); await b.sync.signedIn("u");
  a.state.progress.w1.evidence = "link";
  b.state.progress.w1.post = "cuối tuần";
  await a.sync.sync(); await b.sync.sync(); await a.sync.sync();
  assert.deepEqual(a.state.progress.w1, { pre: "x", evidence: "link", post: "cuối tuần" });
  assert.equal(S.canon(a.state), S.canon(b.state));
});

test("hai máy sửa cùng một ô thì hỏi, không tự ghi đè", async () => {
  for (const [choice, want] of [["local", "bản b"], ["remote", "bản a"]]) {
    const srv = server();
    const a = machine(srv, week("w1", { post: "gốc" })), b = machine(srv);
    await a.sync.signedIn("u"); await b.sync.signedIn("u");
    a.state.progress.w1.post = "bản a"; b.state.progress.w1.post = "bản b";
    await a.sync.sync();
    const before = srv.docs.u.text;
    await b.sync.sync();
    assert.equal(b.sync.status.kind, "conflict");
    assert.deepEqual(b.sync.status.paths, [["progress", "w1", "post"]]);
    assert.equal(b.state.progress.w1.post, "bản b");
    assert.equal(srv.docs.u.text, before);
    await b.sync.resolve(choice); await a.sync.sync();
    assert.equal(b.state.progress.w1.post, want);
    assert.equal(a.state.progress.w1.post, want);
  }
});

test("xóa ở một máy thì máy kia cũng mất; điểm thi thử thêm ở hai máy giữ cả hai", async () => {
  const srv = server();
  const m = (score) => ({ date: "2027-02-22", score, note: "" });
  const a = machine(srv, make({ tasks: { time: true }, mocks: { claude: [m(50), m(60)], aws: [] } })), b = machine(srv);
  await a.sync.signedIn("u"); await b.sync.signedIn("u");
  delete a.state.tasks.time;
  a.state.mocks.claude = [m(60), m(70)];
  b.state.mocks.claude.push(m(80));
  await a.sync.sync(); await b.sync.sync(); await a.sync.sync();
  assert.deepEqual(b.state.tasks, {});
  assert.deepEqual(a.state.mocks.claude.map((x) => x.score).sort(), [60, 70, 80]);
  assert.equal(S.canon(a.state), S.canon(b.state));
});

test("mất mạng: giữ bản trên máy, có mạng lại thì đồng bộ", async () => {
  const srv = server();
  const a = machine(srv, week("w1", { pre: "x" }));
  srv.down = true;
  await a.sync.signedIn("u");
  assert.equal(a.sync.status.kind, "error");
  assert.equal(a.state.progress.w1.pre, "x");
  srv.down = false;
  await a.sync.sync();
  assert.equal(a.sync.status.kind, "ok");
  assert.equal(JSON.parse(srv.docs.u.text).progress.w1.pre, "x");
});

test("máy khác ghi chen vào, hoặc gõ thêm trong lúc chờ: không mất phần nào", async () => {
  const srv = server();
  const a = machine(srv, week("w1", { pre: "x" })), b = machine(srv);
  await a.sync.signedIn("u"); await b.sync.signedIn("u");
  a.state.progress.w1.evidence = "a";
  srv.beforeSave = () => {
    const s = JSON.parse(srv.docs.u.text); s.progress.w1.post = "chen";
    srv.docs.u = { rev: srv.docs.u.rev + 1, text: JSON.stringify(s) };
    a.state.progress.w2 = { pre: "gõ thêm" };
  };
  await a.sync.sync();
  assert.deepEqual(a.state.progress, { w1: { pre: "x", evidence: "a", post: "chen" }, w2: { pre: "gõ thêm" } });
  assert.equal(S.canon(JSON.parse(srv.docs.u.text)), S.canon(a.state));
});

test("bản trên mạng hỏng thì không ghi đè", async () => {
  const srv = server();
  srv.docs.u = { rev: 3, text: "{\"schemaVersion\":99}" };
  const a = machine(srv, week("w1", { pre: "x" }));
  await a.sync.signedIn("u");
  assert.equal(a.sync.status.kind, "error");
  assert.equal(srv.docs.u.rev, 3);
});

test("đổi sang tài khoản khác thì hỏi trước khi gộp; đăng xuất thì ngừng", async () => {
  const srv = server();
  const a = machine(srv, week("w1", { pre: "của u" }));
  await a.sync.signedIn("u");
  a.sync.signedOut();
  a.state.progress.w1.pre = "sửa khi đăng xuất";
  await a.sync.sync();
  assert.equal(srv.saves, 1);
  await a.sync.signedIn("khac");
  assert.equal(a.sync.status.kind, "account");
  assert.equal(srv.docs.khac, undefined);
  await a.sync.adopt();
  assert.equal(JSON.parse(srv.docs.khac.text).progress.w1.pre, "sửa khi đăng xuất");
});
