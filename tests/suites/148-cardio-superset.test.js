/* 26/11/2026 (G2) — Bài máy chạy bộ nằm trong SUPERSET / CIRCUIT (training-pro.js renderGroupStep): hàng hiệp của riêng bài đó là 3 ô
   Dốc % · Km/h · Phút (bài tạ cùng nhóm giữ kg × lần), điền sẵn mục tiêu → lần trước → suy từ tên, lưu incline / speed / min, không cộng khối lượng,
   "Lần trước" + tổng kết đúng, khôi phục buổi dở giữ giá trị, dữ liệu cũ thiếu trường không lỗi. */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Cardio máy chạy bộ trong superset/circuit: 3 ô nhập, lưu, lần trước, không cộng khối lượng, khôi phục buổi dở",
  area: "training-pro.js (renderGroupStep), cardio-machine.js",
  async define(t){
    const app = await t.app();
    const plan = (cm)=> `(()=>{ const k = todayDayKey(), p = getActivePlan(); const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
      Object.keys(p.days).forEach(d=>{ p.days[d] = R(); });
      p.days[k] = { title: "Siêu hiệp tạ + đi bộ dốc", intensity: "Vừa", duration: 50, items: [
        { uid: "bp_1", exerciseId: "benchpress", custom: null, sets: 2, reps: "8-10", restSec: 60, clipId: null },
        { uid: "iw_1", exerciseId: "inclinewalk", custom: null, sets: 2, reps: "30 phút", restSec: 0, clipId: null${cm ? `, cm: ${JSON.stringify(cm)}` : ""} }] };
      state.trainingPro = state.trainingPro || {}; const T = FKTP.store(); T.links[p.id] = {}; T.links[p.id][k] = ["bp_1>iw_1"];
      return k; })()`;
    const reset = `(()=>{ state.setLog = state.setLog || {}; delete state.setLog.inclinewalk; delete state.setLog.benchpress; delete state.cardioLog; if(state.setHist){ delete state.setHist.benchpress; delete state.setHist.inclinewalk; } })()`;
    const start = ()=> app.run(`(()=>{ session = null; startSession(todayDayKey()); const go = document.getElementById("mk-go"); if(go && go.click && !session) go.click(); if(session) session.startedAt = Date.now() - 20 * 60000; if(session && session._tp) session._tp.startedAt = Date.now() - 20 * 60000; })()`);
    const html = ()=> app.lastHtml("sheet-content");
    const clickDone = ()=> app.run(`(()=>{ const b = document.getElementById("tp-ss-done"); b._listeners.click = b._listeners.click.slice(-1); b.click(); })()`);
    const sec = (h, k)=>{ const a = h.split('<section class="tp-ss-ex'); return a[k + 1] || ""; };

    t.test("SS-01: màn siêu hiệp — bài đi bộ dốc có 3 ô Dốc % · Km/h · Phút (12 · 4,8 · 30 suy từ tên), bài tạ cùng nhóm vẫn kg × lần", ()=>{
      app.run(reset); app.run(plan()); start();
      assert.ok(app.ev(`!!session`), "đã vào buổi tập");
      const h = html();
      assert.match(h, /Siêu hiệp A/); assert.match(h, /id="tp-ss-done"/);
      const a = sec(h, 0), b = sec(h, 1);
      assert.match(a, /data-tp-kg="0:0"/); assert.match(a, /data-tp-reps="0:1"/); assert.ok(!/data-cm-f/.test(a), "bài tạ không có ô cardio");
      assert.match(a, /<span>Kg<\/span><span>Lần<\/span>/);
      assert.match(b, /^ tp-ss-cm" data-k="1"/);
      assert.match(b, /<div class="set-head"><span>Hiệp<\/span><span>Dốc %<\/span><span>Km\/h<\/span><span>Phút<\/span><span><\/span><\/div>/);
      assert.equal((b.match(/data-cm-f="/g) || []).length, 6, "2 hiệp × 3 ô");
      assert.match(b, /inputmode="decimal"[^>]*data-cm-f="inc" data-cm-i="0" data-cm-x="1" value="12"/); assert.match(b, /data-cm-f="spd" data-cm-i="0" data-cm-x="1" value="4,8"/); assert.match(b, /data-cm-f="min" data-cm-i="1" data-cm-x="1" value="30"/);
      assert.match(b, /aria-label="Độ dốc \(%\) hiệp 1"/); assert.match(b, /aria-label="Thời gian \(phút\) hiệp 2"/);
      assert.ok(!/Mục tiêu<\/span>/.test(b) && !/data-tp-kg/.test(b), "không còn 'Mục tiêu' / ô kg");
      assert.match(b, /data-tp-done="1:0"/, "vẫn có nút ✓ của hiệp"); assert.match(b, /class="set-row[^"]* cm" data-tp-row="1:0"/);
      assert.match(b, /id="cm-est-1"[^>]*>Quãng đường ước tính: ≈ 4,8 km trong 60 phút/); assert.match(b, /3 dặm\/giờ \(≈ 4,8 km\/h\)/);
      assert.deepEqual(app.evj(`session.sets.iw_1.map(r=> r.cm)`), [{ inc: "12", spd: "4,8", min: "30" }, { inc: "12", spd: "4,8", min: "30" }]);
    });
    t.test("SS-02: buổi dở — bản chụp giữ 3 giá trị đã sửa; mở lại app → màn siêu hiệp hiện đúng số, hiệp ✓ còn nguyên", async ()=>{
      app.run(`(()=>{ const r = session.sets.iw_1; r[0].cm = { inc: "8", spd: "5,5", min: "20" }; r[0].done = true; r[1].cm.min = "10"; fkSessSnapshot(); saveState(); })()`);
      const snap = app.ev(`localStorage.getItem("fk_active_session_v1")`), st = app.ev(`localStorage.getItem("fitkit_state_v1")`);
      assert.ok(/"cm":\{"inc":"8","spd":"5,5","min":"20"\}/.test(snap), "bản chụp có trường cm");
      const app2 = await t.app({ storage: { fitkit_state_v1: st, fk_active_session_v1: snap, fk_sport: "fitness" } });
      await new Promise(r=> setTimeout(r, 1700));
      assert.ok(app2.ev(`!!session`), "session được khôi phục");
      app2.ev(`document.getElementById("rs-go").click()`);
      const b = sec(app2.lastHtml("sheet-content"), 1);
      assert.match(b, /data-cm-f="inc" data-cm-i="0" data-cm-x="1" value="8"/); assert.match(b, /data-cm-f="spd" data-cm-i="0" data-cm-x="1" value="5,5"/); assert.match(b, /data-cm-f="min" data-cm-i="1" data-cm-x="1" value="10"/);
      assert.match(b, /class="set-row done[^"]* cm" data-tp-row="1:0"/);
      app2.dispose();
    });
    t.test("SS-03: Xong siêu hiệp → hiệp cardio lưu incline / speed / min (kg 0, reps 0), lịch sử cardio riêng; bài tạ lưu kg × lần; cardio không vào setHist", ()=>{
      app.run(`(()=>{ session.sets.iw_1[1].done = true; const r = session.sets.bp_1; r[0].kg = 50; r[0].reps = 10; r[0].done = true; r[1].kg = 50; r[1].reps = 8; r[1].done = true; })()`);
      clickDone();
      const log = app.evj(`state.setLog.inclinewalk`);
      assert.deepEqual(log.sets.map(s=> [s.kg, s.reps, s.incline, s.speed, s.min]), [[0, 0, 8, 5.5, 20], [0, 0, 12, 4.8, 10]]);
      assert.equal(app.ev(`!!(state.setHist && state.setHist.inclinewalk)`), false);
      const c = app.evj(`state.cardioLog.inclinewalk.list[0]`);
      assert.equal(c.sets.length, 2); assert.equal(c.min, 30); assert.equal(c.km, 2.63);
      assert.deepEqual(app.evj(`state.setLog.benchpress.sets.map(s=> [s.kg, s.reps])`), [[50, 10], [50, 8]]);
    });
    t.test("SS-04: tổng kết — khối lượng buổi chỉ tính tạ (900 kg), bài cardio hiện '8 % · 5,5 km/h · 20 phút | …' + ≈ 2,63 km", ()=>{
      assert.equal(app.ev(`session`), null, "buổi kết thúc");
      const e = app.evj(`state.trainingPro.log[state.trainingPro.log.length - 1]`);
      assert.equal(e.volume, 900); assert.equal(e.reps, 18); assert.equal(e.sets, 4);
      const cm = e.exercises.find(x=> x.key === "inclinewalk");
      assert.equal(cm.vol, 0); assert.deepEqual(cm.cm, { kind: "treadmill", sets: [{ incline: 8, speed: 5.5, min: 20 }, { incline: 12, speed: 4.8, min: 10 }], min: 30, km: 2.63 });
      const h = html();
      assert.match(h, /8 % · 5,5 km\/h · 20 phút \| 12 % · 4,8 km\/h · 10 phút/); assert.match(h, /≈ 2,63 km/); assert.match(h, /Tổng khối lượng: <b>900 kg<\/b>/);
    });
    t.test("SS-05: buổi sau — 'Lần trước (dd/mm): 8 % · 5,5 km/h · 20 phút | …' ở đầu bài cardio + điền sẵn theo lần trước; bài tạ 'Lần trước: 50×10 · 50×8'", ()=>{
      start();
      const h = html(), a = sec(h, 0), b = sec(h, 1);
      assert.match(b, /Lần trước \(\d\d\/\d\d\): 8 % · 5,5 km\/h · 20 phút \| 12 % · 4,8 km\/h · 10 phút/); assert.ok(!/Lần trước: ✓/.test(b));
      assert.match(b, /data-cm-f="inc" data-cm-i="0" data-cm-x="1" value="8"/); assert.match(b, /data-cm-f="min" data-cm-i="1" data-cm-x="1" value="10"/);
      assert.match(a, /Lần trước: 50×10 · 50×8/);
      assert.ok(!/class="set-up/.test(b), "không gợi ý tăng tạ cho bài cardio");
    });
    t.test("SS-06: mục tiêu đặt tay trong giáo án (item.cm) thắng lần trước", ()=>{
      app.run(`session = null; fkSessClear(); closeSheet()`);
      app.run(plan({ inc: 6, spd: 6.5, min: 15 })); start();
      const b = sec(html(), 1);
      assert.match(b, /data-cm-f="inc" data-cm-i="0" data-cm-x="1" value="6"/); assert.match(b, /data-cm-f="spd" data-cm-i="1" data-cm-x="1" value="6,5"/); assert.match(b, /data-cm-f="min" data-cm-i="0" data-cm-x="1" value="15"/);
    });
    t.test("SS-07: tương thích ngược — lần trước là bản ghi CŨ (chỉ kg 0 × reps 0, không có incline/speed/min) → không lỗi, điền theo tên; ghi cả loạt không ✓ vẫn lưu 3 giá trị", ()=>{
      app.run(`session = null; fkSessClear(); closeSheet()`);
      app.run(reset); app.run(plan());
      app.run(`state.setLog.inclinewalk = { date: "2026-01-02", sets: [{ kg: 0, reps: 0 }], reps: "30 phút", fails: 0 }`);
      start();
      const b = sec(html(), 1);
      assert.match(b, /Lần trước: ✓/, "bản ghi cũ hiện như trước"); assert.match(b, /data-cm-f="inc" data-cm-i="0" data-cm-x="1" value="12"/); assert.match(b, /data-cm-f="spd" data-cm-i="1" data-cm-x="1" value="4,8"/);
      app.run(`window.__cf = window.confirm; confirm = ()=> true; window.confirm = confirm;`);
      clickDone();
      app.run(`window.confirm = window.__cf;`);
      assert.deepEqual(app.evj(`state.setLog.inclinewalk.sets.map(s=> [s.kg, s.reps, s.incline, s.speed, s.min])`), [[0, 0, 12, 4.8, 30], [0, 0, 12, 4.8, 30]]);
      assert.equal(app.ev(`state.cardioLog.inclinewalk.list.slice(-1)[0].km`), 4.8);
      app.run(`session = null; fkSessClear(); closeSheet()`);
    });
    t.test("SS-08: gõ tay trong nhóm — ô gắn theo data-cm-x nên chỉ đổi hàng của đúng bài; ước tính ghi vào #cm-est-<k>", ()=>{
      const r = app.evj(`(()=>{
        const mk = (k, i, v)=>{ const el = document.createElement("input"); el.dataset = { cmF: k, cmI: String(i) }; el.value = v; return el; };
        const rows = [{ cm: { inc: "12", spd: "4,8", min: "30" } }, { cm: { inc: "12", spd: "4,8", min: "30" } }];
        const els = []; rows.forEach((r, i)=> ["inc", "spd", "min"].forEach(k=> els.push(mk(k, i, r.cm[k]))));
        const est = document.createElement("p"); const seen = [];
        const qa = document.querySelectorAll, q = document.querySelector;
        document.querySelectorAll = s=>{ seen.push(s); return /data-cm-f\\]\\[data-cm-x="1"\\]/.test(s) ? els : []; };
        document.querySelector = s=>{ seen.push(s); const m = /data-cm-f="(\\w+)"\\]\\[data-cm-i="(\\d)"\\]\\[data-cm-x="1"\\]/.exec(s); return m ? els.find(e=> e.dataset.cmF === m[1] && e.dataset.cmI === m[2]) : /#cm-est-1$/.test(s) ? est : null; };
        try{ FKCardio.bindSetRows({ exerciseId: "inclinewalk" }, rows, 1);
          const el = els.find(e=> e.dataset.cmF === "spd" && e.dataset.cmI === "0"); el.value = "6"; el.dispatchEvent({ type: "input" }); el.dispatchEvent({ type: "change" });
          return { rows: rows.map(r=> [r.cm.inc, r.cm.spd, r.cm.min]), est: est.textContent, seen: seen[0] };
        } finally { document.querySelectorAll = qa; document.querySelector = q; } })()`);
      assert.deepEqual(r.rows, [["12", "6", "30"], ["12", "6", "30"]]);
      assert.match(r.est, /≈ 6 km trong 60 phút/); assert.equal(r.seen, '#sheet-content [data-cm-f][data-cm-x="1"]');
    });
  }
};
