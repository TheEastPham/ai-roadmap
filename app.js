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
    try { localStorage.setItem(KEY, JSON.stringify(state)); storageError = ""; return true; }
    catch (e) { storageError = "Không lưu được (bộ nhớ đầy hoặc bị chặn). Hãy xuất file sao lưu ngay."; renderBanners(); return false; }
  }
  const progress = (id) => state.progress[id] || {};
  function update(id, patch) {
    state.progress[id] = Object.assign({}, state.progress[id], patch);
    save();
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
  const sched = () => L.schedule(D.weeks, state.shifts);
  const num = (w) => (w.type === "learn" ? "Tuần " + w.no : "Tuần " + short(w.start));

  function badge(week) {
    const p = progress(week.id);
    if (L.isComplete(week, p)) return h("span", { class: "badge ok" }, week.type === "learn" ? "Qua cửa" : "Đã xong");
    if (L.diffDays(week.end, today()) > 0) return h("span", { class: "badge warn" }, "Trễ");
    if (p.preAt || p.preDraft) return h("span", { class: "badge" }, "Đang học");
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
        st.notes.map((n) => h("p", { class: "muted" }, n)),
        st.id === 4 ? [h("p", null, D.afterCerts.intro), list(D.afterCerts.directions), h("h3", null, "Nhịp duy trì"), list(D.afterCerts.rhythm)] : null,
        h("ul", { class: "weeks" }, weeks.slice().sort((a, b) => L.dayNum(a.start) - L.dayNum(b.start)).map((w) =>
          w.type === "break"
            ? h("li", { class: "break" }, `${w.title} (${range(w)}). ${w.note}`)
            : h("li", null, h("a", { href: "#week/" + w.id, class: pos.week && pos.week.id === w.id && pos.status === "week" ? "current" : null },
                h("span", null, `${short(w.start)} · ${w.type === "learn" ? num(w) + ": " : ""}${w.title}`), badge(w)))))
      ));
    }
    return out;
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

  function learnBody(w) {
    const p = progress(w.id);
    const question = [h("h2", null, "Câu hỏi qua cửa"), h("p", { id: "gate" }, w.gate),
      w.proposedGate ? h("p", { class: "muted" }, "Câu hỏi do Claude đề xuất, không có trong roadmap gốc. Sửa trong data.js nếu muốn.") : null];
    if (!p.preAt) {
      const area = h("textarea", { id: "pre", value: p.preDraft || "", oninput: () => {
        update(w.id, { preDraft: area.value });
        btn.disabled = !area.value.trim();
      } });
      const btn = h("button", { type: "button", class: "primary", id: "unlock", disabled: !(p.preDraft || "").trim(), onclick: () => {
        if (!area.value.trim()) return;
        update(w.id, { pre: area.value, preAt: today(), preDraft: "" });
        render(true);
      } }, "Lưu và mở nội dung");
      return [card(...question,
        h("label", { for: "pre" }, "Câu trả lời đầu tuần (chưa đọc gì)"), area,
        h("p", { class: "muted" }, "Sau khi lưu sẽ không sửa được, để so sánh cuối tuần cho trung thực."),
        h("div", { class: "row" }, btn)),
        h("p", { class: "muted" }, "Nội dung, chương DDIA và bài thực hành đang ẩn.")];
    }

    const status = h("div", { id: "status", role: "status" });
    const postView = h("div", { class: "text" });
    const refresh = () => {
      const cur = progress(w.id), missing = L.missingForPass(cur);
      postView.textContent = (cur.post || "").trim() ? cur.post : "Chưa trả lời.";
      status.replaceChildren(missing.length
        ? h("p", null, h("span", { class: "badge warn" }, "Chưa qua cửa"), " Còn thiếu: " + missing.join(", ") + ".")
        : h("p", null, h("span", { class: "badge ok" }, "Qua cửa")));
    };
    const field = (key, label, hint) => {
      const area = h("textarea", { id: key, value: p[key] || "", placeholder: hint, oninput: () => { update(w.id, { [key]: area.value }); refresh(); } });
      return [h("label", { for: key }, label), area];
    };
    const out = [
      card(h("h2", null, "Nội dung"), h("p", null, w.content),
        h("h3", null, "Miền thi"), h("p", null, w.examDomain),
        h("h3", null, "Đọc"), h("p", null, w.read),
        h("h3", null, "Bài thực hành"), h("p", null, w.practice)),
      card(h("h2", null, "6 giờ trong tuần"), h("ol", null, D.method.steps.map((x) => h("li", null, h("strong", null, x.time + ": "), x.text))),
        D.method.notes.map((n) => h("p", { class: "muted" }, n))),
      card(...question, field("post", "Câu trả lời cuối tuần", "Trả lời lại, không nhìn tài liệu"),
        h("h3", null, "So sánh"),
        h("div", { class: "compare" },
          h("div", null, h("strong", null, "Đầu tuần"), h("p", { class: "muted" }, fmt(p.preAt)), h("div", { class: "text", id: "pre-view" }, p.pre || "")),
          h("div", null, h("strong", null, "Cuối tuần"), postView))),
      card(h("h2", null, "Qua cửa"),
        field("evidence", "Bằng chứng thực hành (link hoặc ghi chú)", "Link repo, ảnh chụp, số liệu…"),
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
      card(h("h2", null, "Việc trong tuần"), h("p", null, w.practice),
        h("label", { class: "check" },
          h("input", { type: "checkbox", id: "done", checked: progress(w.id).done, onchange: (e) => { update(w.id, { done: e.target.checked }); render(true); } }),
          h("span", null, "Đã xong tuần này"))),
      card(h("h2", null, exam.name),
        L.isReady(state.mocks[exam.id]) ? h("p", null, h("span", { class: "badge ok" }, "Sẵn sàng thi")) : null,
        h("a", { class: "btn", href: "#certs" }, "Thông tin thi và điểm thi thử"))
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
  function viewCerts() {
    const s = sched();
    const out = [h("h1", null, "Chứng chỉ"), h("p", { class: "muted" }, D.meta.mockNote)];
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
        mocks.push({ date: day.value, score: v, note: note.value });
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
        h("h3", null, "Tỷ trọng từng miền"),
        h("table", null, h("tbody", null, e.domains.map((d) => h("tr", null, h("td", null, d.name), h("td", null, d.weight + "%"))))),
        h("h3", null, "Nguồn"), h("div", { class: "links" }, e.sources.map(link)),
        h("label", { for: dateInput.id }, "Ngày thi của bạn"), dateInput,
        x.estimated ? h("p", { class: "muted" }, estimate) : null,
        !x.estimated && x.week && L.diffDays(x.week.start, x.date) < 0
          ? h("p", { class: "note" }, `Lịch ôn đã vượt ngày thi: tuần “${x.week.title}” bắt đầu ${fmt(x.week.start)}.`) : null,
        h("h3", null, "Điểm thi thử"),
        rows.length ? h("table", null, h("tbody", null, rows.map(({ m, i }) => h("tr", null,
          h("td", null, fmt(m.date) + " · " + m.score + "%", m.note ? h("div", { class: "muted text" }, m.note) : null),
          h("td", null, h("button", { type: "button", class: "danger", "aria-label": `Xóa điểm ${m.score}% ngày ${fmt(m.date)}`, onclick: () => {
            if (!confirm("Xóa lần thi thử này?")) return;
            mocks.splice(i, 1); save(); render(true);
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
      card(h("h2", null, "Sao lưu"),
        h("p", { class: "muted" }, "Dữ liệu chỉ nằm trong trình duyệt này. Lần xuất gần nhất: " + (state.lastExportAt ? fmt(state.lastExportAt) : "chưa có") + "."),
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
})();
