/* 26/11/2026 (G2) — SỬA NHẬT KÝ cho hiệp cardio (session-review.js openLogDetail / FKReview.editCardio): chi tiết buổi đã lưu hiện 3 ô
   độ dốc % · km/h · phút cho từng hiệp; lưu → cập nhật tổng kết buổi (phút / km ước tính), "lần trước" (setLog), lịch sử + kỷ lục cardio
   (state.cardioLog, dòng kỷ lục của buổi); không đụng hiệp tạ / khối lượng; nhật ký cũ thiếu trường không lỗi. */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
module.exports = {
  name: "Sửa nhật ký hiệp cardio: 3 ô trong chi tiết buổi, lưu cập nhật tổng kết + lần trước + lịch sử/kỷ lục cardio, không ảnh hưởng hiệp tạ",
  area: "session-review.js (openLogDetail, editCardio), cardio-machine.js (amend, best, prsAt)",
  async define(t){
    const app = await t.app();
    const html = ()=> app.lastHtml("sheet-content");
    const E = `state.trainingPro.log[state.trainingPro.log.length - 1]`;
    const edit = (vals, i)=> app.evj(`FKReview.editCardio(${E}, ${i == null ? `${E}.exercises.findIndex(x=> x.key === "inclinewalk")` : i}, ${JSON.stringify(vals)})`);
    let today = "", yest = "";

    t.test("LE-01: dựng dữ liệu — hôm qua 40 phút × 6 km/h (4 km); hôm nay tập đi bộ dốc 12 · 4,8 · 30 + đẩy ngực qua màn tập thật", ()=>{
      today = app.ev(`todayStr()`);
      yest = app.ev(`(()=>{ const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); })()`);
      app.run(`(()=>{ const k = todayDayKey(), p = getActivePlan(); const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
        Object.keys(p.days).forEach(d=>{ p.days[d] = R(); });
        p.days[k] = { title: "Tạ + đi bộ dốc", intensity: "Vừa", duration: 60, items: [
          { uid: "iw_1", exerciseId: "inclinewalk", custom: null, sets: 1, reps: "30 phút", restSec: 0, clipId: null },
          { uid: "bp_1", exerciseId: "benchpress", custom: null, sets: 2, reps: "8-10", restSec: 60, clipId: null }] };
        state.setLog = {}; state.setHist = {}; delete state.cardioLog;
        FKCardio.record("inclinewalk", EXERCISES.inclinewalk.name, [{ incline: 10, speed: 6, min: 40 }], ${JSON.stringify(yest)}, "old1", "treadmill");
        session = null; startSession(k); const go = document.getElementById("mk-go"); if(go && go.click && !session) go.click(); session.startedAt = Date.now() - 20 * 60000;
        session.sets.iw_1[0].done = true; document.getElementById("btn-session-done").click();
        const r = session.sets.bp_1; r[0].kg = 50; r[0].reps = 10; r[0].done = true; r[1].kg = 50; r[1].reps = 8; r[1].done = true;
        const b = document.getElementById("btn-session-done"); b._listeners.click = b._listeners.click.slice(-1); b.click(); })()`);
      assert.equal(app.ev(`session`), null);
      const e = app.evj(E);
      assert.equal(e.date, today); assert.equal(e.volume, 900);
      assert.deepEqual(e.exercises.find(x=> x.key === "inclinewalk").cm, { kind: "treadmill", sets: [{ incline: 12, speed: 4.8, min: 30 }], min: 30, km: 2.4 });
      assert.deepEqual(app.evj(`FKCardio.best("inclinewalk")`), { km: 4, kmDate: yest, min: 40, minDate: yest });
      assert.deepEqual(e.prs.filter(p=> /kỷ lục (quãng|thời)/.test(p.text || "")), [], "2,4 km chưa phải kỷ lục");
    });
    t.test("LE-02: chi tiết nhật ký — hiệp cardio có 3 ô sửa (12 · 4,8 · 30, bàn phím thập phân, nhãn đơn vị) + dòng quãng đường; hiệp tạ vẫn ô kg × lần", ()=>{
      app.run(`FKReview.openLogDetail(${E}.id)`);
      const d = html();
      assert.match(d, /1 hiệp · 30 phút · ≈ 2,4 km/);
      assert.match(d, /class="rv-set rv-set-cm"/);
      assert.match(d, /inputmode="decimal"[^>]*data-cm-e="inc" data-cm-k="0" value="12"[^>]*aria-label="Độ dốc \(%\) hiệp 1"><i>%<\/i>/);
      assert.match(d, /data-cm-e="spd" data-cm-k="0" value="4,8"[^>]*><i>km\/h<\/i>/); assert.match(d, /data-cm-e="min" data-cm-k="0" value="30"[^>]*><i>phút<\/i>/);
      assert.match(d, /data-cm-est>Quãng đường ước tính: ≈ 2,4 km trong 30 phút/);
      assert.match(d, /data-kg="0" value="50"/); assert.match(d, /data-rp="1" value="8"/); assert.match(d, /data-rv-save/);
      assert.ok(!/Không có kg × lần để sửa/.test(d));
      const src = fs.readFileSync(path.join(__dirname, "..", "..", "session-review.js"), "utf8");
      assert.ok(/data-cm-e="\$\{f\}"\]\[data-cm-k="\$\{k\}"\]/.test(src) && /cmEdits\.forEach\(\(\[i, vals\]\)=>\{ if\(editCardio\(e, i, vals\)\.changed\) changed\+\+; \}\)/.test(src), "nút Lưu đọc 3 ô rồi gọi editCardio");
    });
    t.test("LE-03: không đổi gì / giá trị sai → không ghi; báo lỗi rõ hiệp nào", ()=>{
      assert.deepEqual(edit([{ inc: "12", spd: "4,8", min: "30" }]), { ok: true, changed: false, err: "" });
      const a = edit([{ inc: "12", spd: "abc", min: "30" }]); assert.equal(a.ok, false); assert.match(a.err, /tốc độ không hợp lệ ở hiệp 1 \(0–30 km\/h\)/);
      const b = edit([{ inc: "55", spd: "4,8", min: "30" }]); assert.match(b.err, /độ dốc không hợp lệ ở hiệp 1 \(0–40 %\)/);
      const c = edit([{ inc: "", spd: "", min: "" }]); assert.match(c.err, /hiệp 1 cần ít nhất tốc độ hoặc thời gian/);
      assert.deepEqual(app.evj(`${E}.exercises.find(x=> x.key === "inclinewalk").cm.sets`), [{ incline: 12, speed: 4.8, min: 30 }], "dữ liệu còn nguyên");
      assert.equal(app.ev(`state.cardioLog.inclinewalk.list.slice(-1)[0].km`), 2.4);
      assert.deepEqual(app.evj(`FKReview.editCardio(${E}, ${E}.exercises.findIndex(x=> x.key === "benchpress"), [{ inc: "1", spd: "2", min: "3" }])`), { ok: false, changed: false, err: "" }, "bài tạ không sửa bằng đường cardio");
    });
    t.test("LE-04: sửa 12 · 6 · 45 → tổng kết buổi 45 phút ≈ 4,5 km, 'lần trước' + lịch sử cardio đổi theo, thành KỶ LỤC quãng đường; hiệp tạ / khối lượng không đổi", ()=>{
      assert.deepEqual(edit([{ inc: "12", spd: "6", min: "45" }]), { ok: true, changed: true, err: "" });
      const e = app.evj(E), x = e.exercises.find(q=> q.key === "inclinewalk"), bp = e.exercises.find(q=> q.key === "benchpress");
      assert.deepEqual(x.cm, { kind: "treadmill", sets: [{ incline: 12, speed: 6, min: 45 }], min: 45, km: 4.5 }); assert.equal(x.vol, 0); assert.equal(x.sets, 1);
      assert.equal(e.volume, 900); assert.equal(bp.vol, 900); assert.deepEqual(bp.best, { kg: 50, reps: 10 });
      assert.deepEqual(app.evj(`state.setLog.inclinewalk.sets`), [{ kg: 0, reps: 0, incline: 12, speed: 6, min: 45 }]);
      assert.deepEqual(app.evj(`state.setHist.benchpress.list.slice(-1)[0].sets.map(s=> [s.kg, s.reps])`), [[50, 10], [50, 8]]);
      const c = app.evj(`state.cardioLog.inclinewalk.list`);
      assert.equal(c.length, 2); assert.deepEqual([c[1].date, c[1].min, c[1].km, c[1].sets], [today, 45, 4.5, [{ incline: 12, speed: 6, min: 45 }]]); assert.equal(c[0].km, 4, "buổi hôm qua không đổi");
      assert.deepEqual(app.evj(`FKCardio.best("inclinewalk")`), { km: 4.5, kmDate: today, min: 45, minDate: today });
      assert.deepEqual(e.prs.filter(p=> /kỷ lục (quãng|thời)/.test(p.text || "")), [{ name: x.name, text: "kỷ lục quãng đường ≈ 4,5 km" }]);
      assert.match(app.ev(`FKCardio.lastTxt(state.setLog.inclinewalk)`), /12 % · 6 km\/h · 45 phút/);
      app.run(`FKReview.openLogDetail(${E}.id)`);
      const d = html(); assert.match(d, /1 hiệp · 45 phút · ≈ 4,5 km/); assert.match(d, /data-cm-e="spd" data-cm-k="0" value="6"/); assert.match(d, /data-cm-e="min" data-cm-k="0" value="45"/);
    });
    t.test("LE-05: sửa xuống 12 · 5 · 42 → hết kỷ lục quãng đường (3,5 km < 4 km) nhưng là kỷ lục thời gian (42 > 40); xuống 20 phút → gỡ dòng kỷ lục, không nhân đôi", ()=>{
      assert.equal(edit([{ inc: "12", spd: "5", min: "42" }]).changed, true);
      let prs = app.evj(`${E}.prs`).filter(p=> /kỷ lục (quãng|thời)/.test(p.text || ""));
      assert.deepEqual(prs.map(p=> p.text), ["kỷ lục thời gian 42 phút"]);
      assert.equal(edit([{ inc: "12", spd: "5", min: "20" }]).changed, true);
      prs = app.evj(`${E}.prs`).filter(p=> /kỷ lục (quãng|thời)/.test(p.text || ""));
      assert.deepEqual(prs, []);
      assert.deepEqual(app.evj(`FKCardio.best("inclinewalk")`), { km: 4, kmDate: yest, min: 40, minDate: yest }, "kỷ lục trở về buổi hôm qua");
      assert.equal(app.ev(`state.cardioLog.inclinewalk.list.slice(-1)[0].km`), 1.67);
      assert.equal(app.ev(`${E}.volume`), 900);
    });
    t.test("LE-06: tương thích ngược — nhật ký CŨ (bài tính giờ không có cm / cm thiếu sets / không có cardioLog / setLog khác ngày) không lỗi", ()=>{
      const r = app.evj(`(()=>{ const T = FKTP.store();
        T.log.push({ id: "old_a", date: "2026-01-05", title: "Cũ", volume: 0, exercises: [{ key: "inclinewalk", name: "Đi bộ dốc", sets: 1, timed: true, vol: 0 }, { key: "x", name: "Cm rỗng", sets: 1, timed: true, cm: { kind: "treadmill", min: 30, km: 2.4 } }] });
        T.log.push({ id: "old_b", date: "2026-01-06", title: "Cũ 2", volume: 0, exercises: [{ key: "c:May chay", name: "Chạy máy", sets: 2, timed: true, vol: 0, cm: { kind: "treadmill", sets: [{ speed: 8, min: 10 }, { speed: 8, min: 10 }], min: 20, km: 2.67 } }] });
        FKReview.openLogDetail("old_a"); const a = document.getElementById("sheet-content").innerHTML;
        const e0 = FKReview.editCardio(T.log.find(x=> x.id === "old_a"), 0, [{ inc: "1", spd: "5", min: "10" }]), e1 = FKReview.editCardio(T.log.find(x=> x.id === "old_a"), 1, [{}]);
        const eb = T.log.find(x=> x.id === "old_b"); const e2 = FKReview.editCardio(eb, 0, [{ inc: "", spd: "8", min: "10" }, { inc: "2", spd: "9", min: "15" }]);
        const out = { a, e0, e1, e2, cm: eb.exercises[0].cm, cl: state.cardioLog["c:May chay"], prs: eb.prs, sl: state.setLog["c:May chay"] || null, n0: FKReview.editCardio(null, 0, []), n1: FKReview.editCardio({ exercises: null }, 3, null) };
        T.log = T.log.filter(x=> x.id !== "old_a" && x.id !== "old_b"); delete state.cardioLog["c:May chay"]; return out; })()`);
      assert.match(r.a, /Không có kg × lần để sửa/); assert.match(r.a, /30 phút · ≈ 2,4 km/); assert.ok(!/data-cm-e/.test(r.a));
      assert.deepEqual([r.e0.ok, r.e1.ok, r.n0.ok, r.n1.ok], [false, false, false, false]);
      assert.deepEqual(r.e2, { ok: true, changed: true, err: "" });
      assert.deepEqual(r.cm, { kind: "treadmill", sets: [{ speed: 8, min: 10 }, { incline: 2, speed: 9, min: 15 }], min: 25, km: 3.58 });
      assert.equal(r.cl.list.length, 1, "chưa có lịch sử cardio → tạo mục cho đúng ngày của buổi"); assert.deepEqual([r.cl.list[0].date, r.cl.list[0].km], ["2026-01-06", 3.58]);
      assert.deepEqual(r.prs, []); assert.equal(r.sl, null);
    });
    t.test("LE-07: hai buổi cùng ngày (parts) — sửa buổi nào chỉ thay phần của buổi đó, tổng ngày tính lại", ()=>{
      const r = app.evj(`(()=>{ delete state.cardioLog.k2;
        FKCardio.record("k2", "Chạy máy", [{ speed: 10, min: 30 }], "2026-02-01", "sA", "treadmill"); FKCardio.record("k2", "Chạy máy", [{ speed: 6, min: 10 }], "2026-02-01", "sB", "treadmill");
        const e = FKCardio.amend("k2", "2026-02-01", "sB", [{ speed: 6, min: 30 }]); const out = { parts: e.parts, sets: e.sets.length, min: e.min, km: e.km, bad: FKCardio.amend("k2", "x", "sB", [{ speed: 1, min: 1 }]), none: FKCardio.amend("k2", "2026-02-01", "sB", []) };
        delete state.cardioLog.k2; return out; })()`);
      assert.deepEqual(r.parts, { sA: [{ speed: 10, min: 30 }], sB: [{ speed: 6, min: 30 }] }); assert.equal(r.sets, 2); assert.equal(r.min, 60); assert.equal(r.km, 8);
      assert.equal(r.bad, null); assert.equal(r.none, null);
    });
  }
};
