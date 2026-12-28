/* Đồng bộ tiến độ giữa các máy. Không đụng tới giao diện hay Firebase, nên test được bằng Node.
   Cách làm: nhớ bản đã đồng bộ lần trước (base), so với bản trên máy và bản trên mạng để biết bên nào đã sửa gì. */
(function (root) {
  "use strict";
  const L = typeof module !== "undefined" && module.exports ? require("./logic.js") : root.Logic;
  const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

  // Chuỗi không phụ thuộc thứ tự khóa, dùng để so sánh.
  function canon(x) {
    if (Array.isArray(x)) return "[" + x.map(canon).join(",") + "]";
    if (isObj(x)) return "{" + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canon(x[k])).join(",") + "}";
    return x === undefined ? "" : JSON.stringify(x);
  }

  // Tách dữ liệu thành từng ô nhỏ nhất, để hai máy sửa hai ô khác nhau thì không đụng nhau. Mảng là một ô.
  function leaves(state) {
    const out = new Map();
    (function walk(node, path) {
      for (const [k, v] of Object.entries(node)) {
        if (isObj(v)) walk(v, path.concat(k)); else if (v !== undefined) out.set(JSON.stringify(path.concat(k)), v);
      }
    })(state, []);
    return out;
  }

  // Điểm thi thử: giữ mọi lần thêm ở cả hai máy, bỏ lần đã xóa ở một trong hai.
  function mergeList(base, local, remote) {
    const count = (list) => { const m = new Map(); for (const x of list) m.set(canon(x), (m.get(canon(x)) || 0) + 1); return m; };
    const b = count(base), l = count(local), r = count(remote), used = new Map();
    return local.concat(remote).filter((x) => {
      const k = canon(x), n = (m) => m.get(k) || 0;
      const want = Math.max(0, n(b) + (n(l) - n(b)) + (n(r) - n(b)));
      const max = n(b) ? want : Math.max(n(l), n(r));
      used.set(k, (used.get(k) || 0) + 1);
      return used.get(k) <= max;
    });
  }

  /* Trả về { state, conflicts }. conflicts là những ô cả hai bên cùng sửa khác nhau;
     prefer ("local" hoặc "remote") quyết định các ô đó, không có prefer thì tạm giữ bản trên máy. */
  function merge(base, local, remote, prefer) {
    const b = leaves(base), l = leaves(local), r = leaves(remote);
    const out = L.emptyState(), conflicts = [];
    for (const key of new Set([...b.keys(), ...l.keys(), ...r.keys()])) {
      const path = JSON.parse(key);
      const [bv, lv, rv] = [b.get(key), l.get(key), r.get(key)];
      let v;
      if (canon(lv) === canon(rv)) v = lv;
      else if (path[0] === "firstChangeAt") v = [lv, rv].filter(Boolean).sort()[0] || null;
      else if (path[0] === "lastExportAt") v = [lv, rv].filter(Boolean).sort().pop() || null;
      else if (canon(lv) === canon(bv)) v = rv;
      else if (canon(rv) === canon(bv)) v = lv;
      else if (path[0] === "mocks") v = mergeList(bv || [], lv || [], rv || []);
      else { conflicts.push(path); v = prefer === "remote" ? rv : lv; }
      if (v === undefined) continue;
      let node = out;
      for (const k of path.slice(0, -1)) node = node[k] || (node[k] = {});
      node[path[path.length - 1]] = v;
    }
    return { state: out, conflicts };
  }

  /* env: { backend: { load(uid), save(uid, rev, text) }, data, getState, applyState, readMeta, writeMeta, onStatus }
     save ghi khi bản trên mạng vẫn ở rev đó và trả về rev mới; nếu máy khác vừa ghi thì ném lỗi có code "stale". */
  function create(env) {
    let uid = null, running = false, again = false;
    let status = { kind: "off" };
    const set = (s) => { status = s; env.onStatus(s); };

    async function once(prefer) {
      const who = uid;
      const saved = env.readMeta();
      const local = env.getState();
      if (!local) return set({ kind: "error", message: "Dữ liệu trên máy đang lỗi nên chưa đồng bộ." });
      if (saved && saved.uid !== who && L.hasData(local)) return set({ kind: "account" });
      const base = saved && saved.uid === who ? saved.base : L.emptyState();

      const remote = await env.backend.load(who);
      if (uid !== who) return;
      let merged = local, rev = 0;
      if (remote) {
        let theirs;
        // Không đọc được bản trên mạng thì dừng, không ghi đè.
        try { theirs = L.validateState(JSON.parse(remote.text), env.data); }
        catch (e) { return set({ kind: "error", message: "Không đọc được bản trên mạng. Hãy tải lại trang để có phiên bản mới nhất." }); }
        const m = merge(base, local, theirs, prefer);
        if (m.conflicts.length && !prefer) return set({ kind: "conflict", paths: m.conflicts });
        merged = m.state; rev = remote.rev;
        if (canon(merged) !== canon(theirs)) rev = await env.backend.save(who, rev, JSON.stringify(merged));
      } else {
        rev = await env.backend.save(who, 0, JSON.stringify(merged));
      }
      if (uid !== who) return;

      // Trong lúc chờ mạng, người dùng có thể đã gõ thêm: giữ phần đó rồi đồng bộ tiếp.
      const current = env.getState();
      if (!current) return set({ kind: "error", message: "Dữ liệu trên máy đang lỗi nên chưa đồng bộ." });
      const final = merge(local, current, merged, "local").state;
      if (canon(final) !== canon(current)) env.applyState(final);
      env.writeMeta({ uid: who, rev, base: merged });
      if (canon(final) !== canon(merged)) again = true;
      set({ kind: "ok" });
    }

    async function sync(prefer) {
      if (!uid) return;
      if (running) { again = true; return; }
      running = true;
      set({ kind: "busy" });
      try {
        for (let i = 0; i < 5; i++) {
          again = false;
          try { await once(prefer); }
          catch (e) { if (e && e.code === "stale") { again = true; continue; } throw e; }
          prefer = undefined;
          if (!again || status.kind !== "ok") break;
        }
        if (status.kind === "busy" && uid) set({ kind: "error", message: "Chưa đồng bộ được, sẽ thử lại." });
      } catch (e) {
        if (uid) set({ kind: "error", message: "Chưa đồng bộ được, sẽ thử lại khi có mạng.", code: e && e.code });
      } finally { running = false; }
      if (again && status.kind === "ok") sync();
    }

    return {
      get status() { return status; },
      sync,
      signedIn(id) { uid = id; again = false; return sync(); },
      signedOut() { uid = null; set({ kind: "off" }); },
      resolve(prefer) { return sync(prefer); },
      // Tiến độ trên máy thuộc tài khoản khác: người dùng đồng ý gộp vào tài khoản này.
      adopt() { env.writeMeta(null); return sync(); }
    };
  }

  const api = { canon, merge, create };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Sync = api;
})(this);
