/* Giao diện. Mọi chữ đều chèn bằng text node, không dùng innerHTML. */
(function () {
  "use strict";
  const D = window.ROADMAP, L = window.Logic;
  const KEY = "ai-roadmap";
  const THEME_KEY = "ai-roadmap-theme";
  const main = document.getElementById("main");
  const banners = document.getElementById("banners");

  let state = L.emptyState();
  let readOnly = false;   // dữ liệu đã lưu không đọc được: không ghi đè
  let storageError = "";
  let flash = "";
  let renderedDay = "";

  const today = () => L.localISO(new Date());

  /* ---------- lưu trữ ---------- */
  function load() {
    readOnly = false; storageError = "";
    let raw;
    try { raw = localStorage.getItem(KEY); }
    catch (e) { storageError = "Trình duyệt không cho dùng bộ nhớ: dữ liệu sẽ mất khi đóng trang."; return; }
    if (raw === null) { state = L.emptyState(); return; }
    try { state = L.validateState(JSON.parse(raw), D); }
    catch (e) {
      state = L.emptyState(); readOnly = true;
      storageError = "Không đọc được dữ liệu đã lưu (" + e.message + "). Dữ liệu cũ được giữ nguyên, thay đổi mới sẽ không được lưu. Vào mục Dữ liệu để xử lý.";
    }
  }
  function save() {
    if (!state.firstChangeAt) state.firstChangeAt = today();
    if (readOnly) return false;
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageError = ""; changed(); return true; }
    catch (e) { storageError = "Không lưu được (bộ nhớ đầy hoặc bị chặn). Hãy xuất file sao lưu ngay."; renderBanners(); return false; }
  }
  const progress = (id) => state.progress[id] || {};
  function update(id, patch) {
    state.progress[id] = Object.assign({}, state.progress[id], patch);
    save();
  }

  function updateAnswer(id, q, patch) {
    state.progress[id] = L.withAnswer(state.progress[id], q, patch);
    save();
  }

  /* ---------- đồng bộ giữa các máy (cloud.js, sync.js) ---------- */
  const META_KEY = "ai-roadmap-sync";
  const cloud = window.Cloud && window.Cloud.enabled ? window.Cloud : null;
  let user = null, syncStatus = { kind: "off" }, cloudError = "", syncTimer = 0, lastInput = 0;

  const readMeta = () => { try { return JSON.parse(localStorage.getItem(META_KEY)); } catch (e) { return null; } };
  const writeMeta = (m) => { try { if (m) localStorage.setItem(META_KEY, JSON.stringify(m)); else localStorage.removeItem(META_KEY); } catch (e) { /* lần sau so lại từ đầu */ } };

  // Vẽ lại mà không làm mất con trỏ; đang gõ thì chờ gõ xong.
  function refresh() {
    if (Date.now() - lastInput < 3000) { setTimeout(refresh, 1000); return; }
    const el = document.activeElement, id = el && main.contains(el) ? el.id : "";
    render(true);
    const next = id && document.getElementById(id);
    if (next) next.focus({ preventScroll: true });
  }
  const engine = cloud && window.Sync.create({
    backend: cloud, data: D, readMeta, writeMeta,
    getState: () => (readOnly ? null : JSON.parse(JSON.stringify(state))),
    applyState: (s) => {
      state = s;
      try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { storageError = "Không lưu được (bộ nhớ đầy hoặc bị chặn). Hãy xuất file sao lưu ngay."; }
      refresh();
    },
    onStatus: (s) => { const before = syncStatus.kind; syncStatus = s; renderCloud(); if (s.kind !== before && s.kind !== "busy") renderBanners(); }
  });
  function changed() {
    if (!engine || !user) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => engine.sync(), 2000);
  }
  let watching = false;
  async function watchUser() {
    if (watching) return;
    watching = true;
    try {
      await cloud.watch((u) => {
        user = u; cloudError = "";
        if (u) engine.signedIn(u.uid); else engine.signedOut();
        renderCloud(); renderBanners();
      });
    } catch (e) { watching = false; cloudError = "Không kết nối được Firebase. Kiểm tra mạng rồi thử lại."; renderCloud(); }
  }
  async function signIn() {
    cloudError = "";
    try { await watchUser(); await cloud.signIn(); }
    catch (e) {
      const code = (e && e.code) || "";
      cloudError = /popup-closed|cancelled-popup/.test(code) ? "" : code === "auth/popup-blocked" ? "Trình duyệt chặn cửa sổ đăng nhập. Hãy cho phép rồi thử lại."
        : code === "auth/unauthorized-domain" || code === "auth/operation-not-supported-in-this-environment" ? "Địa chỉ này chưa được phép đăng nhập. Hãy mở bản trên web thay vì file trên máy." : "Không đăng nhập được. " + code;
      renderCloud();
    }
  }
  async function signOut(wipe) {
    if (wipe) {
      if (!confirm("Đăng xuất và xóa tiến độ trên máy này?\nBản trên mạng vẫn còn, đăng nhập lại là có.")) return;
      // Đồng bộ lần cuối; chưa lên được mạng thì không xóa.
      await engine.sync();
      if (syncStatus.kind !== "ok" || window.Sync.canon(readMeta().base) !== window.Sync.canon(state)) { cloudError = "Chưa đồng bộ xong nên chưa xóa. Hãy thử lại."; renderCloud(); return; }
    }
    clearTimeout(syncTimer);
    try { await cloud.signOut(); } catch (e) { cloudError = "Không đăng xuất được, hãy thử lại."; renderCloud(); return; }
    if (wipe) {
      state = L.emptyState(); writeMeta(null);
      try { localStorage.removeItem(KEY); } catch (e) { /* bộ nhớ bị chặn */ }
      render(true);
    }
  }
  const SYNC_TEXT = { busy: "Đang đồng bộ…", ok: "Đã đồng bộ ✓", error: "Chưa đồng bộ", conflict: "Cần chọn bản", account: "Khác tài khoản" };
  const syncButton = (text, onclick, cls) => h("button", { type: "button", class: cls || "", onclick }, text);
  function conflictNote() {
    if (syncStatus.kind === "account") return h("div", { class: "note", role: "alert" }, "Tiến độ trên máy này thuộc một tài khoản khác. Bạn muốn làm gì?",
      h("div", { class: "row" }, syncButton("Gộp vào tài khoản này", () => engine.adopt()), syncButton("Đăng xuất", () => signOut(false))));
    if (syncStatus.kind !== "conflict") return null;
    const names = [...new Set(syncStatus.paths.map((x) => {
      const w = x[0] === "progress" && D.weeks.find((y) => y.id === x[1]);
      return w ? w.title : x[0] === "shifts" ? "lịch đã dời" : x[0] === "examDates" ? "ngày thi" : "mục khác";
    }))];
    return h("div", { class: "note", role: "alert" }, "Hai máy cùng sửa một chỗ khác nhau: " + names.join(", ") + ". Giữ bản nào cho những chỗ này? Phần còn lại vẫn được gộp đủ.",
      h("div", { class: "row" }, syncButton("Giữ bản máy này", () => engine.resolve("local")), syncButton("Giữ bản trên mạng", () => engine.resolve("remote"))));
  }
  function cloudCard() {
    if (!cloud) return null;
    return [h("h2", null, "Đồng bộ giữa các máy"),
      user ? [
        h("p", null, h("span", { class: "badge " + (syncStatus.kind === "ok" ? "ok" : syncStatus.kind === "busy" ? "" : "warn") }, SYNC_TEXT[syncStatus.kind] || ""), " " + user.name),
        syncStatus.message ? h("p", { class: "muted" }, syncStatus.message) : null,
        h("div", { class: "row" }, syncButton("Đồng bộ ngay", () => engine.sync()), syncButton("Đăng xuất", () => signOut(false)),
          syncButton("Đăng xuất và xóa trên máy này", () => signOut(true), "danger"))
      ] : [
        h("p", { class: "muted" }, "Đăng nhập để mở máy nào cũng thấy tiến độ của bạn. Người khác không xem hay sửa được. Đừng ghi thông tin công ty vào câu trả lời."),
        syncButton("Đăng nhập bằng Google", signIn, "primary")
      ],
      cloudError ? h("p", { class: "note", role: "alert" }, cloudError) : null];
  }
  function renderCloud() {
    if (!cloud) return;
    const tag = document.getElementById("cloud");
    tag.hidden = false;
    tag.textContent = user ? SYNC_TEXT[syncStatus.kind] || "Đồng bộ" : "Đăng nhập";
    const box = document.getElementById("cloud-card");
    if (box) box.replaceChildren(...[cloudCard()].flat(Infinity).filter(Boolean));
  }

  /* ---------- tiện ích DOM ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v === null || v === undefined) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat(Infinity)) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const card = (...kids) => h("section", { class: "card" }, ...kids);
  const list = (items) => h("ul", null, items.map((i) => h("li", null, i)));
  const fmt = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d}/${m}/${y}`; };
  const short = (iso) => fmt(iso).replace(/\/\d{4}$/, "");
  const range = (w) => `${short(w.start)} – ${fmt(w.end)}`;
  const link = (s) => h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.label);
  // [chữ](link) thành link, *chữ* thành in nghiêng; còn lại là chữ thường.
  const rich = (text) => text.split(/(\[[^\]]+\]\(https:[^)]+\)|\*[^*]+\*)/).map((part) => {
    const m = /^\[([^\]]+)\]\((.+)\)$/.exec(part);
    if (m) return link({ label: m[1], url: m[2] });
    return /^\*.+\*$/.test(part) ? h("em", null, part.slice(1, -1)) : part;
  });
  const sched = () => L.schedule(D.weeks, state.shifts);
  const num = (w) => (w.type === "learn" ? "Tuần " + w.no : "Tuần " + short(w.start));

  function badge(week) {
    const p = progress(week.id);
    if (L.isComplete(week, p)) return h("span", { class: "badge ok" }, week.type === "learn" ? "Qua cửa" : "Đã xong");
    if (L.diffDays(week.end, today()) > 0) return h("span", { class: "badge warn" }, "Trễ");
    if (p.preAt || p.preDraft || p.answers) return h("span", { class: "badge" }, "Đang học");
    return h("span", { class: "badge" }, "Chưa");
  }

  /* ---------- màn Hôm nay ---------- */
  function viewToday() {
    const s = sched(), t = today();
    const pos = L.currentPosition(s, t);
    const late = L.overdueWeeks(s, state.progress, t);
    const next = L.nextWeek(s, state.progress);
    const exam = L.nearestExam(D.exams, s, state.examDates, t);

    let title, sub;
    if (pos.status === "before") { title = `Còn ${pos.days} ngày nữa bắt đầu`; sub = `Bắt đầu ${fmt(pos.week.start)}: ${pos.week.title}`; }
    else if (pos.status === "week") { title = `${num(pos.week)}: ${pos.week.title}`; sub = `Chặng ${pos.week.stageId} · ${range(pos.week)}`; }
    else if (pos.status === "break") { title = pos.week.title; sub = `${range(pos.week)}. ${pos.week.note}`; }
    else if (pos.status === "gap") { title = "Tuần trống (do dời lịch)"; sub = `Tiếp theo: ${pos.week.title}, từ ${fmt(pos.week.start)}`; }
    else { title = "Đã hết lịch học"; sub = `Chặng AWS đang hoãn. Đào sâu: ${D.stages[3].period.toLowerCase()}. ${D.stages[3].exitCondition}.`; }

    const out = [
      h("p", { class: "muted" }, "Hôm nay " + fmt(t)),
      h("h1", null, title),
      h("p", { class: "muted" }, sub),
      h("div", { class: "stats" },
        card(h("div", { class: "muted" }, "Nhịp học"),
          h("div", { class: "big", id: "pace" }, late.length ? `Trễ ${late.length} tuần` : pos.status === "before" ? "Chưa bắt đầu" : "Đúng nhịp")),
        card(h("div", { class: "muted" }, "Kỳ thi gần nhất"),
          exam ? [h("div", { class: "big", id: "exam-days" }, exam.days === 0 ? (exam.estimated ? "Tuần này" : "Hôm nay") : `${exam.days} ngày`),
                  h("div", { class: "muted" }, `${exam.exam.id === "aws" ? "AWS" : "Claude"} · ${fmt(exam.date)}${exam.estimated ? " (tạm tính: đầu tuần thi)" : ""}`)]
               : h("div", { id: "exam-days" }, "Đã qua các ngày thi")))
    ];

    if (next) {
      out.push(card(h("h2", null, "Việc tiếp theo"),
        h("p", { class: "muted" }, `${num(next)} · ${next.title}`),
        h("p", null, L.nextStep(next, progress(next.id))),
        h("div", { class: "row" }, h("a", { class: "btn primary", href: "#week/" + next.id }, "Mở tuần này"))));
    } else {
      out.push(card(h("h2", null, "Đã hoàn thành mọi tuần"), h("p", null, D.afterCerts.intro), list(D.afterCerts.directions)));
    }
    if (pos.status === "after") out.push(card(h("h2", null, "Nhịp duy trì"), list(D.afterCerts.rhythm)));

    if (next && next.type === "learn") out.push(card(h("h2", null, "Thứ tự ưu tiên mỗi tuần"), priorityList()));

    if (!D.firstWeekTasks.every((x) => state.tasks[x.id])) {
      out.push(card(h("h2", null, "Việc làm trong tuần đầu"), D.firstWeekTasks.map((x) =>
        h("label", { class: "check" },
          h("input", { type: "checkbox", checked: state.tasks[x.id], onchange: (e) => {
            if (e.target.checked) state.tasks[x.id] = true; else delete state.tasks[x.id];
            save();
          } }), h("span", null, x.text)))));
    }
    return out;
  }

  const priorityList = () => [h("p", { class: "muted" }, "Thiếu giờ thì cắt từ dưới lên, bắt đầu từ số 4."),
    h("ol", { class: "priority" }, D.method.priority.map((x) => h("li", null, x)))];

  /* ---------- màn Lộ trình ---------- */
  function viewRoadmap() {
    const s = sched();
    const pos = L.currentPosition(s, today());
    const out = [h("h1", null, "Lộ trình"), h("p", { class: "muted" }, D.meta.intro)];
    for (const st of D.stages) {
      const weeks = s.filter((w) => w.stageId === st.id);
      const study = weeks.filter((w) => w.type !== "break");
      const done = study.filter((w) => L.isComplete(w, progress(w.id))).length;
      out.push(card(
        h("h2", null, `Chặng ${st.id}: ${st.title}`),
        h("p", { class: "muted" }, "Theo roadmap: " + st.period),
        state.shifts.length && study.length ? h("p", { class: "muted" }, `Lịch đã dời: ${fmt(study[0].start)} – ${fmt(study[study.length - 1].end)}`) : null,
        h("p", null, "Điều kiện để đi tiếp: " + st.exitCondition),
        st.examId && L.isReady(state.mocks[st.examId]) ? h("p", null, h("span", { class: "badge ok" }, "Sẵn sàng thi")) : null,
        study.length ? h("p", { class: "muted" }, `Đã xong ${done}/${study.length} tuần`) : null,
        !st.notes.length ? null : study.length
          ? h("details", { open: st.id === 2 }, h("summary", null, "Lưu ý của chặng"), list(st.notes))
          : st.notes.map((n) => h("p", { class: "muted" }, n)),
        st.id === 4 ? [h("p", null, D.afterCerts.intro), list(D.afterCerts.directions), h("h3", null, "Nhịp duy trì"), list(D.afterCerts.rhythm)] : null,
        study.length ? h("ol", { class: "path" }, weeks.slice().sort((a, b) => L.dayNum(a.start) - L.dayNum(b.start)).map((w) => {
          const now = pos.status !== "gap" && pos.status !== "before" && pos.week && pos.week.id === w.id;
          return w.type === "break"
            ? h("li", { class: "break" }, h("strong", null, w.title), h("p", { class: "muted" }, `${range(w)}. ${w.note}`))
            : roadmapWeek(w, now);
        })) : null
      ));
    }
    return out;
  }

  const sourceList = (w) => h("div", { class: "sources" },
    h("h3", null, "Khóa học (Claude Academy, miễn phí)"),
    h("ul", null, w.courses.map((c) => h("li", null, h("strong", null, link(c)), ` (khoảng ${c.minutes} phút)`, h("ul", null, c.lessons.map((l) => h("li", null, link(l))))))),
    h("h3", null, "Tài liệu chính thức"),
    h("ul", null, w.links.map((l) => h("li", null, link(l)))),
    w.guidebook || w.read || w.ddia ? h("h3", null, "Sách, đọc thêm nếu còn giờ") : null,
    w.guidebook ? [h("p", null, link(D.guidebook), ": ", h("strong", null, "tr. " + w.guidebook.pages)),
      h("p", null, "Tìm trong sách theo tên mục:"), list(w.guidebook.find), h("p", { class: "muted" }, w.guidebook.why)] : null,
    w.read ? h("p", null, w.read) : null,
    w.ddia ? [h("p", null, `DDIA bản 2 (khoảng ${w.ddia.minutes} phút):`), list(w.ddia.sections), h("p", { class: "muted" }, w.ddia.why)] : null);

  const accountsOf = (w) => [...new Set(w.accounts)].filter((x) => !x.startsWith("Chỉ")).join(" và ");

  function roadmapWeek(w, now) {
    const done = L.isComplete(w, progress(w.id));
    return h("li", { class: (done ? "done " : "") + (now ? "now" : "") },
      h("p", { class: "muted" }, range(w), w.examDomain ? " · " + w.examDomain : "", now ? " · Tuần này" : ""),
      h("div", { class: "head" },
        h("a", { href: "#week/" + w.id }, w.type === "learn" ? `${num(w)}: ${w.title}` : w.title), badge(w)),
      h("p", null, w.goal),
      h("p", { class: "output" }, h("strong", null, "Kết quả: "), w.deliverable),
      w.type === "learn" ? h("p", { class: "account" }, "Tài khoản cần có: ", h("strong", null, accountsOf(w))) : null,
      h("details", { open: now },
        h("summary", null, "Cuối tuần bạn làm được gì"),
        list(w.outcomes),
        w.topics ? h("p", { class: "muted" }, "Chủ đề: " + w.topics.map((x) => x[0]).join(", ") + ".") : null),
      w.courses ? h("details", null, h("summary", null, "Học từ đâu"), sourceList(w)) : null);
  }

  /* ---------- chi tiết tuần ---------- */
  function viewWeek(id) {
    const s = sched();
    const w = s.find((x) => x.id === id && x.type !== "break");
    if (!w) return [h("h1", null, "Không tìm thấy tuần này"), h("a", { href: "#roadmap" }, "Về lộ trình")];
    const before = L.unpassedBefore(s, state.progress, id);
    const out = [
      h("p", null, h("a", { class: "btn", href: "#roadmap" }, "← Lộ trình")),
      h("h1", null, w.type === "learn" ? `${num(w)}: ${w.title}` : w.title),
      h("p", { class: "muted" }, `Chặng ${w.stageId} · ${range(w)}`),
      before.length ? h("div", { class: "note", role: "note" }, "Tuần trước chưa qua cửa: ",
        before.map((b, i) => [i ? ", " : "", h("a", { href: "#week/" + b.id }, num(b))]), ". Bạn vẫn học tiếp được.") : null
    ];
    out.push(...(w.type === "learn" ? learnBody(w) : examBody(w)));
    out.push(shiftCard(w));
    return out;
  }

  const goalCard = (w) => card(h("h2", null, "Mục tiêu"), h("p", null, w.goal),
    h("h3", null, "Cuối tuần bạn làm được"),
    w.how ? h("ul", null, w.outcomes.map((x, i) => h("li", null, x, h("div", { class: "how" },
      h("p", null, h("strong", null, "Học: "), rich(w.how[i].learn)),
      h("p", null, h("strong", null, "Tự làm: "), rich(w.how[i].self)))))) : list(w.outcomes),
    h("h3", null, "Kết quả cần có"), h("p", null, w.deliverable),
    w.type === "learn" ? h("p", { class: "account" }, "Tài khoản cần có: ", h("strong", null, accountsOf(w))) : null);
  const planCard = (w) => card(h("h2", null, "Kế hoạch 6 giờ"),
    h("ul", null, w.sessions.map(([name, text], i) => h("li", null, h("strong", null, name + ": "), text,
      w.accounts ? h("p", { class: "account" }, "Dùng: ", h("strong", null, w.accounts[i])) : null))),
    w.accountNote ? h("p", { class: "output" }, w.accountNote) : null,
    w.type === "learn" ? [h("h3", null, "Thứ tự ưu tiên"), priorityList()] : null,
    w.type === "learn" ? D.method.notes.map((n) => h("p", { class: "muted" }, n)) : null);

  function learnBody(w) {
    const p = progress(w.id);
    const questions = L.questionsOf(w);
    const source = h("p", { class: "muted" }, (w.proposedGate ? "Cả ba câu" : "Câu 1, câu 2") + " và ý cần có do Claude soạn. Sửa trong data.js nếu muốn.");
    const heading = (q, i) => h("h3", null, `Câu ${i + 1} · ${q.level}`);

    if (!p.preAt) {
      const areas = questions.map((q) => h("textarea", { id: "pre-" + q.id, class: "short", "aria-label": q.text, value: L.answerOf(p, q.id).draft || "", oninput: (e) => {
        updateAnswer(w.id, q.id, { draft: e.target.value });
        btn.disabled = !ready();
      } }));
      const ready = () => areas.every((a) => a.value.trim());
      const btn = h("button", { type: "button", class: "primary", id: "unlock", disabled: !ready(), onclick: () => {
        if (!ready()) return;
        questions.forEach((q, i) => updateAnswer(w.id, q.id, { pre: areas[i].value, draft: "" }));
        update(w.id, { preAt: today() });
        render(true);
      } }, "Lưu và mở nội dung");
      return [goalCard(w), card(h("h2", null, "3 câu hỏi qua cửa"),
        h("p", { class: "muted" }, "Trả lời ngắn khi chưa đọc gì. Câu nào chưa biết thì ghi “chưa biết”."),
        questions.map((q, i) => [heading(q, i), h("p", null, q.text), areas[i]]),
        source,
        h("p", { class: "muted" }, "Sau khi lưu sẽ không sửa được, để so sánh cuối tuần cho trung thực."),
        h("div", { class: "row" }, btn)),
        h("p", { class: "muted" }, "Nguồn học, kế hoạch và bài thực hành sẽ hiện sau khi lưu.")];
    }

    const status = h("div", { id: "status", role: "status" });
    const refresh = () => {
      const missing = L.missingForPass(progress(w.id), w);
      status.replaceChildren(missing.length
        ? h("p", null, h("span", { class: "badge warn" }, "Chưa qua cửa"), " Còn thiếu: " + missing.join(", ") + ".")
        : h("p", null, h("span", { class: "badge ok" }, "Qua cửa")));
    };
    const questionView = (q, i) => {
      const a = L.answerOf(p, q.id);
      const grade = h("details", { class: "grade", hidden: !(a.post || "").trim() },
        h("summary", null, "Xem ý cần có và tự chấm"), list(q.ok),
        h("label", { class: "check" },
          h("input", { type: "checkbox", id: "good-" + q.id, checked: a.good, onchange: (e) => { updateAnswer(w.id, q.id, { good: e.target.checked }); refresh(); } }),
          h("span", null, "Câu trả lời của tôi đủ các ý này")));
      return h("div", { class: "question" }, heading(q, i), h("p", null, q.text),
        h("div", { class: "before" }, h("strong", null, "Đầu tuần: "), h("span", { class: "text" }, a.pre || "Không có, câu này được thêm sau khi bạn đã mở tuần.")),
        h("label", { for: "post-" + q.id }, "Câu trả lời cuối tuần"),
        h("textarea", { id: "post-" + q.id, class: "short", value: a.post || "", placeholder: "Trả lời lại, không nhìn tài liệu", oninput: (e) => {
          updateAnswer(w.id, q.id, { post: e.target.value });
          grade.hidden = !e.target.value.trim();
          refresh();
        } }), grade);
    };
    const out = [
      goalCard(w),
      planCard(w),
      card(h("h2", null, "Nguồn học"), sourceList(w)),
      card(h("h2", null, "Nội dung"),
        h("ul", null, w.topics.map(([name, text, codes]) => h("li", null, h("strong", null, name + ": "), text,
          codes ? h("span", { class: "code" }, " Mục thi " + codes.join(", ")) : null))),
        h("p", { class: "muted" }, "Chủ đề không ghi mục thi là nền tảng hoặc phục vụ công việc."),
        h("h3", null, "Miền thi"), h("p", null, w.examDomain),
        h("h3", null, "Bài thực hành"), h("p", null, w.practice)),
      card(h("h2", null, "3 câu hỏi qua cửa"),
        h("p", { class: "muted" }, `Trả lời đầu tuần ngày ${fmt(p.preAt)}.`),
        questions.map(questionView), source),
      card(h("h2", null, "Qua cửa"),
        h("label", { for: "evidence" }, "Bằng chứng thực hành (link hoặc ghi chú)"),
        h("textarea", { id: "evidence", value: p.evidence || "", placeholder: "Link repo, ảnh chụp, số liệu…", oninput: (e) => { update(w.id, { evidence: e.target.value }); refresh(); } }),
        h("label", { class: "check" },
          h("input", { type: "checkbox", id: "taught", checked: p.taught, onchange: (e) => { update(w.id, { taught: e.target.checked }); refresh(); } }),
          h("span", null, "Tôi đã giảng lại cho một người")),
        status)
    ];
    refresh();
    return out;
  }

  function examBody(w) {
    const exam = D.exams.find((e) => e.id === D.stages[w.stageId - 1].examId);
    return [
      goalCard(w), planCard(w),
      card(h("h2", null, "Việc trong tuần"), h("p", null, w.practice),
        h("label", { class: "check" },
          h("input", { type: "checkbox", id: "done", checked: progress(w.id).done, onchange: (e) => { update(w.id, { done: e.target.checked }); render(true); } }),
          h("span", null, "Đã xong tuần này"))),
      card(h("h2", null, exam.name),
        L.isReady(state.mocks[exam.id]) ? h("p", null, h("span", { class: "badge ok" }, "Sẵn sàng thi")) : null,
        h("a", { class: "btn", href: "#certs" }, "30 mục thi, thông tin thi và điểm thi thử"))
    ];
  }

  function shiftCard(w) {
    const input = h("input", { type: "number", id: "shift-n", min: "1", max: "52", value: "1", inputmode: "numeric" });
    const msg = h("p", { role: "alert" });
    const move = (dir) => {
      const n = Number(input.value);
      if (!Number.isInteger(n) || n < 1 || n > 52) { msg.textContent = "Số tuần phải từ 1 đến 52."; return; }
      const res = L.tryShift(D.weeks, state.shifts, w.id, dir * n);
      if (!res.ok) { msg.textContent = res.error; return; }
      if (!confirm(`Dời tuần này và mọi tuần sau ${dir > 0 ? "muộn" : "sớm"} ${n} tuần?`)) return;
      state.shifts = res.shifts; save(); render(true);
    };
    return card(h("h2", null, "Dời lịch từ tuần này"),
      h("p", { class: "muted" }, "Các tuần sau dời theo. Tuần nghỉ Tết và ngày thi đã đặt giữ nguyên."),
      h("label", { for: "shift-n" }, "Số tuần"), input,
      h("div", { class: "row" },
        h("button", { type: "button", id: "later", onclick: () => move(1) }, "Dời muộn hơn"),
        h("button", { type: "button", id: "earlier", onclick: () => move(-1) }, "Dời sớm hơn")),
      msg);
  }

  /* ---------- Chứng chỉ ---------- */
  const STATUS = { done: "✓ Qua cửa", learning: "Đang học", todo: "Chưa học" };

  function examMap(exam) {
    const items = Object.entries(D.examTopics).map(([id, name]) => ({ id, name, ...L.topicStatus(D.weeks, state.progress, id) }));
    const count = (xs, status) => xs.filter((x) => x.status === status).length;
    const max = Math.max(...exam.domains.map((d) => d.weight));
    return card(
      h("h2", null, "30 mục thi Claude"),
      h("p", { class: "big" }, `${count(items, "done")}/${items.length} mục đã qua cửa`),
      h("p", { class: "muted" }, `${count(items, "learning")} mục đang học. Thanh càng dài thì miền đó càng nhiều điểm, phần xanh lá là đã qua cửa. Bấm vào một mục để mở tuần học.`),
      exam.domains.map((d) => {
        const own = items.filter((x) => x.id.startsWith(d.no + "."));
        const bar = h("div", { class: "bar", "aria-hidden": "true" }, h("div"));
        bar.style.width = (d.weight / max) * 100 + "%";
        bar.firstChild.style.width = (count(own, "done") / own.length) * 100 + "%";
        return h("section", { class: "domain" },
          h("div", { class: "domain-head" }, h("h3", null, `${d.no}. ${d.name}`), h("strong", null, d.weight + "%")),
          bar,
          h("p", { class: "muted" }, `${count(own, "done")}/${own.length} mục đã qua cửa`),
          h("div", { class: "tiles" }, own.map((x) => h("a", { class: "tile " + x.status, href: "#week/" + x.weeks[x.weeks.length - 1].id },
            h("span", { class: "tile-no" }, x.id),
            h("span", null, h("strong", null, x.name), h("span", { class: "muted" }, x.weeks.map(num).join(", ") + " · " + STATUS[x.status]))))));
      }));
  }

  function viewCerts() {
    const s = sched();
    const out = [h("h1", null, "Chứng chỉ"), examMap(D.exams.find((e) => e.id === "claude")), h("p", { class: "muted" }, D.meta.mockNote)];
    for (const x of L.examDates(D.exams, s, state.examDates)) {
      const e = x.exam, mocks = state.mocks[e.id];
      const stage = D.stages.find((st) => st.examId === e.id);
      const estimate = x.week ? `Chưa đặt. Tạm tính là đầu tuần thi, ${fmt(x.date)}.` : "Đang hoãn, chưa xếp lịch.";
      const dateInput = h("input", { type: "date", id: "date-" + e.id, value: state.examDates[e.id] || "", onchange: () => {
        if (L.isDate(dateInput.value)) state.examDates[e.id] = dateInput.value; else delete state.examDates[e.id];
        save(); render(true);
      } });
      const day = h("input", { type: "date", id: "mock-date-" + e.id, value: today(), required: true });
      const score = h("input", { type: "number", id: "mock-score-" + e.id, min: "0", max: "100", step: "any", inputmode: "decimal", required: true });
      const note = h("input", { type: "text", id: "mock-note-" + e.id });
      const form = h("form", { onsubmit: (ev) => {
        ev.preventDefault();
        const v = Number(score.value);
        if (!L.isDate(day.value) || score.value === "" || !(v >= 0 && v <= 100)) return;
        state.mocks[e.id].push({ date: day.value, score: v, note: note.value });
        save(); render(true);
      } },
        h("label", { for: day.id }, "Ngày thi thử"), day,
        h("label", { for: score.id }, "Điểm (%)"), score,
        h("label", { for: note.id }, "Ghi chú (tùy chọn)"), note,
        h("div", { class: "row" }, h("button", { type: "submit", class: "primary" }, "Ghi điểm")));

      const rows = mocks.map((m, i) => ({ m, i })).sort((a, b) => L.dayNum(b.m.date) - L.dayNum(a.m.date) || b.i - a.i);
      out.push(card(
        h("h2", null, e.name),
        e.postponed ? h("p", null, h("span", { class: "badge warn" }, "Đang hoãn")) : null,
        h("p", { id: "ready-" + e.id }, L.isReady(mocks)
          ? h("span", { class: "badge ok" }, "Sẵn sàng thi")
          : h("span", { class: "badge" }, "Cần hai lần thi thử gần nhất từ 80%")),
        stage.notes.map((n) => h("p", { class: "muted" }, n)),
        list(e.info),
        h("p", { class: "note" }, e.warning),
        e.id === "claude" ? null : [h("h3", null, "Tỷ trọng từng miền"),
          h("table", null, h("tbody", null, e.domains.map((d) => h("tr", null, h("td", null, d.name), h("td", null, d.weight + "%")))))],
        h("h3", null, "Nguồn"), h("div", { class: "links" }, e.sources.map(link)),
        h("label", { for: dateInput.id }, "Ngày thi của bạn"), dateInput,
        x.estimated ? h("p", { class: "muted" }, estimate) : null,
        !x.estimated && x.week && L.diffDays(x.week.start, x.date) < 0
          ? h("p", { class: "note" }, `Lịch ôn đã vượt ngày thi: tuần “${x.week.title}” bắt đầu ${fmt(x.week.start)}.`) : null,
        h("h3", null, "Điểm thi thử"),
        rows.length ? h("table", null, h("tbody", null, rows.map(({ m }) => h("tr", null,
          h("td", null, fmt(m.date) + " · " + m.score + "%", m.note ? h("div", { class: "muted text" }, m.note) : null),
          h("td", null, h("button", { type: "button", class: "danger", "aria-label": `Xóa điểm ${m.score}% ngày ${fmt(m.date)}`, onclick: () => {
            if (!confirm("Xóa lần thi thử này?")) return;
            const now = state.mocks[e.id], at = now.findIndex((y) => y.date === m.date && y.score === m.score && y.note === m.note);
            if (at >= 0) now.splice(at, 1);
            save(); render(true);
          } }, "Xóa")))))) : h("p", { class: "muted" }, "Chưa có lần thi thử nào."),
        form));
    }
    return out;
  }

  /* ---------- Dữ liệu ---------- */
  function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = h("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function doExport() {
    const t = today();
    if (readOnly) {
      // Xuất nguyên văn dữ liệu không đọc được để không mất.
      try { download(`lotrinh-ai-du-lieu-loi-${t}.json`, localStorage.getItem(KEY) || ""); } catch (e) { flash = "Không đọc được bộ nhớ."; render(true); }
      return;
    }
    download(`lotrinh-ai-${t}.json`, L.exportText(state, t));
    state.lastExportAt = t; save();
    flash = "Đã tạo file sao lưu. Hãy kiểm tra trong thư mục tải về.";
    render(true);
  }
  async function doImport(input) {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    try {
      if (file.size > 2000000) throw new Error("File quá lớn.");
      const next = L.parseImport(await file.text(), D);
      const mocks = Object.values(next.mocks).reduce((n, m) => n + m.length, 0);
      if (!confirm(`File có dữ liệu ${Object.keys(next.progress).length} tuần, ${mocks} lần thi thử.\nGHI ĐÈ toàn bộ dữ liệu hiện tại?`)) return;
      state = next; readOnly = false;
      flash = save() ? "Đã nhập dữ liệu." : "Đã nhập nhưng không lưu được.";
    } catch (e) { flash = "Không nhập được: " + e.message; }
    render(true);
  }
  function viewData() {
    const file = h("input", { type: "file", id: "import", accept: ".json,application/json", onchange: () => doImport(file) });
    return [
      h("h1", null, "Dữ liệu"),
      flash ? h("p", { class: "note", role: "status" }, flash) : null,
      cloud ? h("section", { class: "card", id: "cloud-card" }, cloudCard()) : null,
      card(h("h2", null, "Sao lưu"),
        h("p", { class: "muted" }, (user ? "" : "Dữ liệu chỉ nằm trong trình duyệt này. ") + "Lần xuất gần nhất: " + (state.lastExportAt ? fmt(state.lastExportAt) : "chưa có") + "."),
        h("button", { type: "button", class: "primary", id: "export", onclick: doExport }, "Xuất file JSON")),
      card(h("h2", null, "Khôi phục"),
        h("label", { for: "import" }, "Nhập file JSON (sẽ hỏi lại trước khi ghi đè)"), file),
      state.shifts.length ? card(h("h2", null, "Lịch đã dời"),
        h("button", { type: "button", class: "danger", onclick: () => {
          if (confirm("Đưa lịch về đúng ngày trong roadmap?")) { state.shifts = []; save(); render(true); }
        } }, "Về lịch gốc")) : null,
      card(h("h2", null, "Cách học"), h("p", null, D.method.principle),
        h("h2", null, "Nguồn"), h("p", { class: "muted" }, D.sourcesNote), h("div", { class: "links" }, D.sources.map(link)))
    ];
  }

  /* ---------- khung ---------- */
  function renderBanners() {
    const out = [];
    const ask = conflictNote();
    if (ask) out.push(ask);
    if (storageError) out.push(h("div", { class: "note", role: "alert" }, storageError));
    if (L.needsBackup(state, today())) out.push(h("div", { class: "note" }, "Đã quá 7 ngày chưa sao lưu. ", h("a", { href: "#data" }, "Xuất file")));
    banners.replaceChildren(...out);
  }
  function render(keepScroll) {
    const [name, arg] = location.hash.slice(1).split("/");
    const y = window.scrollY;
    renderedDay = today();
    renderBanners();
    const view = name === "roadmap" ? viewRoadmap() : name === "week" ? viewWeek(arg)
      : name === "certs" ? viewCerts() : name === "data" ? viewData() : viewToday();
    main.replaceChildren(...view.filter(Boolean));
    const tab = name === "week" ? "roadmap" : ["roadmap", "certs", "data"].includes(name) ? name : "today";
    for (const a of document.querySelectorAll("nav a")) {
      if (a.getAttribute("href") === "#" + tab) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    }
    window.scrollTo(0, keepScroll === true ? y : 0);
  }

  const themeButton = document.getElementById("theme");
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const THEMES = { auto: "Giao diện: tự động", light: "Giao diện: sáng", dark: "Giao diện: tối" };
  let theme = "auto";
  try { const t = localStorage.getItem(THEME_KEY); if (Object.hasOwn(THEMES, t)) theme = t; } catch (e) { /* dùng tự động */ }
  function applyTheme() {
    document.documentElement.dataset.theme = theme === "auto" ? (media.matches ? "dark" : "light") : theme;
    themeButton.textContent = THEMES[theme];
  }
  themeButton.addEventListener("click", () => {
    const keys = Object.keys(THEMES);
    theme = keys[(keys.indexOf(theme) + 1) % keys.length];
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* không lưu được thì thôi */ }
    applyTheme();
  });
  media.addEventListener("change", applyTheme);

  document.getElementById("skip").addEventListener("click", (e) => { e.preventDefault(); main.focus(); });
  window.addEventListener("hashchange", () => { flash = ""; render(); main.focus({ preventScroll: true }); });
  // Mở lại app vào ngày khác thì tính lại; tab khác sửa dữ liệu thì đọc lại.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && today() !== renderedDay) render(true); });
  window.addEventListener("storage", (e) => { if (e.key === KEY || e.key === null) { load(); render(true); } });

  applyTheme();
  load();
  render();

  if (cloud) {
    document.addEventListener("input", () => { lastInput = Date.now(); });
    // Quay lại trang hoặc có mạng lại thì lấy phần đã học ở máy khác.
    const pull = () => { if (user && !document.hidden) engine.sync(); };
    window.addEventListener("online", pull);
    window.addEventListener("focus", pull);
    document.addEventListener("visibilitychange", pull);
    setInterval(() => { if (syncStatus.kind === "error") pull(); }, 60000);
    renderCloud();
    // Đã từng đăng nhập ở máy này thì nối lại ngay; mở trang Dữ liệu thì tải sẵn để nút đăng nhập bật được cửa sổ.
    const warm = () => { if (readMeta() || location.hash === "#data") watchUser(); };
    warm();
    window.addEventListener("hashchange", warm);
  }
})();
