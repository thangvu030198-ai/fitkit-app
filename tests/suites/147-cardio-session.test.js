/* 26/11/2026 (G1) — Bài máy chạy bộ trong BUỔI TẬP: 3 ô nhập từng hiệp, lưu + "Lần trước", tổng kết / nhật ký, không cộng vào khối lượng tạ,
   không gợi ý tăng tạ, thanh hiệp đáy, khôi phục buổi dở (fk_active_session_v1) giữ 3 giá trị. Bài tạ không đổi hành vi. */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Cardio máy chạy bộ trong buổi tập: 3 ô nhập, lưu + lần trước + tổng kết, không cộng khối lượng, khôi phục buổi dở",
  area: "app.js (renderSessionStep), cardio-machine.js, session-focus.js, training-pro.js, session-review.js",
  async define(t){
    const app = await t.app();
    const plan = `(()=>{ const k = todayDayKey(), p = getActivePlan(); const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
      Object.keys(p.days).forEach(d=>{ p.days[d] = R(); });
      p.days[k] = { title: "Tạ + đi bộ dốc", intensity: "Vừa", duration: 70, items: [
        { uid: "iw_1", exerciseId: "inclinewalk", custom: null, sets: 2, reps: "60 phút", restSec: 0, clipId: null },
        { uid: "bp_1", exerciseId: "benchpress", custom: null, sets: 2, reps: "8-10", restSec: 60, clipId: null }] };
      state.setLog = state.setLog || {}; delete state.setLog.inclinewalk; delete state.setLog.benchpress; delete state.cardioLog; if(state.setHist) delete state.setHist.benchpress; return k; })()`;
    const start = ()=> app.run(`(()=>{ session = null; startSession(todayDayKey()); const go = document.getElementById("mk-go"); if(go && go.click && !session) go.click(); if(session) session.startedAt = Date.now() - 20 * 60000; })()`);
    const html = ()=> app.lastHtml("sheet-content");
    let snap = null, st = null;

    t.test("CS-01: màn tập đi bộ dốc — hàng hiệp có 3 ô Dốc % · Km/h · Phút điền sẵn 12 · 4,8 · 60 (bàn phím số thập phân), không còn 'Mục tiêu: 60 phút'", ()=>{
      app.run(plan); start();
      assert.ok(app.ev(`!!session`), "đã vào buổi tập");
      const h = html();
      assert.match(h, /<div class="set-head"><span>Hiệp<\/span><span>Dốc %<\/span><span>Km\/h<\/span><span>Phút<\/span><span><\/span><\/div>/);
      assert.equal((h.match(/data-cm-f="/g) || []).length, 6, "2 hiệp × 3 ô");
      assert.match(h, /inputmode="decimal"[^>]*data-cm-f="inc" data-cm-i="0" value="12"/); assert.match(h, /data-cm-f="spd" data-cm-i="0" value="4,8"/); assert.match(h, /data-cm-f="min" data-cm-i="1" value="60"/);
      assert.match(h, /aria-label="Độ dốc \(%\) hiệp 1"/); assert.match(h, /aria-label="Tốc độ \(km\/h\) hiệp 1"/); assert.match(h, /aria-label="Thời gian \(phút\) hiệp 2"/);
      assert.ok(!/Mục tiêu<\/span>/.test(h)); assert.match(h, /data-done="0"/, "vẫn có nút ✓ xong hiệp");
      assert.match(h, /Quãng đường ước tính: ≈ 9,6 km trong 120 phút/); assert.match(h, /3 dặm\/giờ \(≈ 4,8 km\/h\)/);
      assert.ok(!/data-tool="warm"/.test(h) && !/set-up/.test(h), "không có công cụ tạ / gợi ý tăng tạ");
      assert.deepEqual(app.evj(`session.sets.iw_1.map(r=> r.cm)`), [{ inc: "12", spd: "4,8", min: "60" }, { inc: "12", spd: "4,8", min: "60" }]);
    });
    t.test("CS-02: buổi dở — bản chụp fk_active_session_v1 giữ 3 giá trị đã sửa; mở lại app → hàng hiệp hiện đúng số, hiệp ✓ còn nguyên", async ()=>{
      app.run(`(()=>{ const r = session.sets.iw_1; r[0].cm = { inc: "10", spd: "5,2", min: "40" }; r[0].done = true; r[1].cm.min = "15"; fkSessSnapshot(); saveState(); })()`);
      snap = app.ev(`localStorage.getItem("fk_active_session_v1")`); st = app.ev(`localStorage.getItem("fitkit_state_v1")`);
      assert.ok(/"cm":\{"inc":"10","spd":"5,2","min":"40"\}/.test(snap), "bản chụp có trường cm (JSON)");
      const app2 = await t.app({ storage: { fitkit_state_v1: st, fk_active_session_v1: snap, fk_sport: "fitness" } });
      await new Promise(r=> setTimeout(r, 1700));
      assert.ok(app2.ev(`!!session`), "session được khôi phục");
      assert.deepEqual(app2.evj(`session.sets.iw_1.map(r=> [r.cm.inc, r.cm.spd, r.cm.min, !!r.done])`), [["10", "5,2", "40", true], ["12", "4,8", "15", false]]);
      app2.ev(`document.getElementById("rs-go").click()`);
      const h = app2.lastHtml("sheet-content");
      assert.match(h, /data-cm-f="inc" data-cm-i="0" value="10"/); assert.match(h, /data-cm-f="spd" data-cm-i="0" value="5,2"/); assert.match(h, /data-cm-f="min" data-cm-i="1" value="15"/);
      assert.match(h, /class="set-row done cm" data-set="0"/);
      app2.dispose();
    });
    t.test("CS-03: xong bài → nhật ký hiệp có incline / speed / min (kg 0, reps 0 — tương thích ngược), lịch sử cardio riêng, KHÔNG vào setHist / 1RM", ()=>{
      app.run(`session.sets.iw_1[1].done = true; document.getElementById("btn-session-done").click()`);
      const log = app.evj(`state.setLog.inclinewalk`);
      assert.deepEqual(log.sets.map(s=> [s.kg, s.reps, s.incline, s.speed, s.min]), [[0, 0, 10, 5.2, 40], [0, 0, 12, 4.8, 15]]);
      assert.equal(log.fails, 0); assert.ok(!("mode" in log));
      assert.equal(app.ev(`!!(state.setHist && state.setHist.inclinewalk)`), false, "bài cardio không vào bảng kỷ lục tạ");
      const c = app.evj(`state.cardioLog.inclinewalk.list[0]`);
      assert.equal(c.sets.length, 2); assert.equal(c.min, 55); assert.equal(c.km, 4.67);
      assert.equal(app.ev(`session.idx`), 1, "sang bài tiếp");
    });
    t.test("CS-04: bài tạ ngay sau đó KHÔNG đổi — ô kg × lần, RPE, công cụ; khối lượng buổi chỉ tính tạ (đi bộ dốc = 0 kg)", ()=>{
      const h = html();
      assert.match(h, /data-kg="0"/); assert.match(h, /data-reps="0"/); assert.ok(!/data-cm-f/.test(h)); assert.match(h, /data-tool="warm"/);
      app.run(`(()=>{ const r = session.sets.bp_1; r[0].kg = 50; r[0].reps = 10; r[0].done = true; r[1].kg = 50; r[1].reps = 8; r[1].done = true;
        const b = document.getElementById("btn-session-done"); b._listeners.click = b._listeners.click.slice(-1);   /* DOM giả giữ listener của lần vẽ trước → chỉ giữ cái mới nhất như trình duyệt thật */
        b.click(); })()`);
      assert.equal(app.ev(`session`), null, "buổi kết thúc");
      const e = app.evj(`state.trainingPro.log[state.trainingPro.log.length - 1]`);
      assert.equal(e.volume, 900, "50×10 + 50×8 — không cộng gì từ bài cardio");
      const cm = e.exercises.find(x=> x.key === "inclinewalk"), bp = e.exercises.find(x=> x.key === "benchpress");
      assert.equal(cm.vol, 0); assert.equal(cm.timed, true); assert.deepEqual(cm.cm, { kind: "treadmill", sets: [{ incline: 10, speed: 5.2, min: 40 }, { incline: 12, speed: 4.8, min: 15 }], min: 55, km: 4.67 });
      assert.equal(bp.vol, 900); assert.ok(!("cm" in bp)); assert.equal(e.sets, 4); assert.equal(e.reps, 18, "số lần chỉ đếm bài tạ");
      assert.deepEqual(app.evj(`state.setHist.benchpress.list.slice(-1)[0].sets.map(s=> [s.kg, s.reps])`), [[50, 10], [50, 8]]);
    });
    t.test("CS-05: tổng kết buổi + chi tiết nhật ký hiện '10 % · 5,2 km/h · 40 phút' và quãng đường ≈ 4,67 km thay cho '0 kg' / 'Bài tính giờ'", ()=>{
      const h = html();
      assert.match(h, /Hoàn thành buổi tập/); assert.match(h, /10 % · 5,2 km\/h · 40 phút \| 12 % · 4,8 km\/h · 15 phút/); assert.match(h, /≈ 4,67 km/);
      assert.match(h, /Tổng khối lượng: <b>900 kg<\/b>/);
      const id = app.ev(`state.trainingPro.log[state.trainingPro.log.length - 1].id`);
      app.run(`FKReview.openLogDetail(${JSON.stringify(id)})`);
      const d = html();
      assert.match(d, /2 hiệp · 55 phút · ≈ 4,67 km/); /* G2: chi tiết nhật ký nay là 3 ô sửa được cho từng hiệp (test 150) */
      assert.match(d, /data-cm-e="inc" data-cm-k="0" value="10"/); assert.match(d, /data-cm-e="spd" data-cm-k="0" value="5,2"/); assert.match(d, /data-cm-e="min" data-cm-k="1" value="15"/);
      assert.ok(!/Bài tính giờ/.test(d)); assert.match(d, /data-kg="0"/, "bài tạ vẫn sửa được kg × lần");
    });
    t.test("CS-06: buổi sau — 'Lần trước (dd/mm): 10 % · 5,2 km/h · 40 phút | …' + điền sẵn theo lần trước; không sinh gợi ý tăng tạ", ()=>{
      start();
      const h = html();
      assert.match(h, /Lần trước \(\d\d\/\d\d\): 10 % · 5,2 km\/h · 40 phút \| 12 % · 4,8 km\/h · 15 phút/);
      assert.match(h, /data-cm-f="inc" data-cm-i="0" value="10"/); assert.match(h, /data-cm-f="spd" data-cm-i="0" value="5,2"/); assert.match(h, /data-cm-f="min" data-cm-i="1" value="15"/);
      assert.ok(!/class="set-up/.test(h) && !/tự tăng/.test(h), "không có gợi ý tăng tạ vô nghĩa");
      assert.deepEqual(app.evj(`progressionFor(session.items[0], getExerciseMeta(session.items[0]), state.setLog.inclinewalk, true, 2)`), { delta: 0 });
      assert.equal(app.ev(`FKCardio.lastTxt(fkSessLast("inclinewalk", session.items[0])).indexOf("Lần trước")`), 0);
    });
    t.test("CS-07: thanh hiệp đáy — 3 bộ −/+ DỐC % · KM/H · PHÚT thay cho kg × lần; −/+ đổi đúng ô + phát input/change; XONG HIỆP bấm ✓ của hàng", ()=>{
      app.run(`(()=>{
        const inp = (v)=>{ const el = document.createElement("input"); el.value = v; el.ev = []; const d = el.dispatchEvent.bind(el); el.dispatchEvent = e=>{ el.ev.push(e.type); return d(e); }; return el; };
        const row = (v)=>{ const r = document.createElement("div"); r.classList.add("set-row"); const chk = document.createElement("button"); chk.clicks = 0; chk.click = ()=>{ chk.clicks++; r.classList.toggle("done"); };
          const m = { "[data-done]": chk }; Object.keys(v).forEach(f=>{ m['[data-cm-f="' + f + '"]'] = inp(v[f]); }); m["[data-cm-f]"] = m['[data-cm-f="inc"]'];
          r.querySelector = sel=> m[sel] || null; r.m = m; return r; };
        window.__R = [row({ inc: "12", spd: "4,8", min: "30" }), row({ inc: "12", spd: "4,8", min: "30" })]; })()`);
      const C = `({ list: window.__R, i: 0, row: window.__R[0] })`;
      const act = (attrs)=> app.run(`(()=>{ const at = ${JSON.stringify(attrs)}; const b = document.createElement("button"); b.getAttribute = n=> n in at ? at[n] : null; b.hasAttribute = n=> n in at; b.dataset = { sf: at["data-sf"] }; FKFocus.act(b, ${C}); })()`);
      const val = f=> app.ev(`window.__R[0].m['[data-cm-f="${f}"]'].value`);
      assert.equal(app.ev(`FKFocus.isCm(window.__R[0])`), true); assert.equal(app.ev(`FKFocus.isHx(window.__R[0])`), false);
      const h = app.ev(`FKFocus.barHTML(${C})`);
      assert.match(h, /Hiệp 1\/2/); assert.match(h, /XONG HIỆP 1<small>12 % · 4,8 km\/h · 30 phút<\/small>/);
      assert.match(h, /<small>DỐC %<\/small>/); assert.match(h, /<small>KM\/H<\/small>/); assert.match(h, /<small>PHÚT<\/small>/);
      assert.match(h, /data-sf="cm:inc:\+"/); assert.match(h, /data-sf="cm:spd:-"/); assert.match(h, /data-sf="cm:min:\+"/); assert.match(h, /data-sf-cmfocus="spd"/);
      assert.ok(!/>KG /.test(h) && !/>LẦN</.test(h) && !/– lần/.test(h), "không còn kg × lần");
      assert.match(h, /Lần trước 10 % · 5,2 km\/h · 40 phút/, "đầu thanh nhắc lần trước của đúng hiệp");
      act({ "data-sf": "cm:inc:+" }); assert.equal(val("inc"), "12,5");
      act({ "data-sf": "cm:spd:-" }); assert.equal(val("spd"), "4,7"); act({ "data-sf": "cm:spd:+" }); act({ "data-sf": "cm:spd:+" }); assert.equal(val("spd"), "4,9");
      act({ "data-sf": "cm:min:+" }); assert.equal(val("min"), "35"); act({ "data-sf": "cm:min:-" }); act({ "data-sf": "cm:min:-" }); assert.equal(val("min"), "25");
      assert.deepEqual(app.evj(`window.__R[0].m['[data-cm-f="inc"]'].ev`), ["input", "change"]);
      act({ "data-sf-done": "" }); assert.equal(app.ev(`window.__R[0].m["[data-done]"].clicks`), 1);
    });
    t.test("CS-08: gõ tay ở hàng hiệp — kẹp giá trị, dấu phẩy, tự điền xuống hiệp sau chưa sửa; 'Buổi hôm nay' hiện 3 giá trị", ()=>{
      const r = app.evj(`(()=>{
        const mk = (k, i, v)=>{ const el = document.createElement("input"); el.dataset = { cmF: k, cmI: String(i) }; el.value = v; return el; };
        const rows = [{ cm: { inc: "12", spd: "4,8", min: "30" } }, { cm: { inc: "12", spd: "4,8", min: "30" } }, { cm: { inc: "12", spd: "4,8", min: "30" }, done: true }];
        const els = []; rows.forEach((r, i)=> ["inc", "spd", "min"].forEach(k=> els.push(mk(k, i, r.cm[k]))));
        const qa = document.querySelectorAll, q = document.querySelector;
        document.querySelectorAll = s=> /data-cm-f/.test(s) ? els : qa.call(document, s);
        document.querySelector = s=>{ const m = /data-cm-f="(\\w+)"\\]\\[data-cm-i="(\\d)"/.exec(s); return m ? els.find(e=> e.dataset.cmF === m[1] && e.dataset.cmI === m[2]) : /#cm-est/.test(s) ? null : q.call(document, s); };
        try{ FKCardio.bindSetRows({ exerciseId: "inclinewalk" }, rows);
          const set = (k, i, v)=>{ const el = els.find(e=> e.dataset.cmF === k && e.dataset.cmI === String(i)); el.value = v; el.dispatchEvent({ type: "input" }); el.dispatchEvent({ type: "change" }); return el.value; };
          const a = set("spd", 0, "5.55"), b = set("inc", 0, "99"), c = set("min", 1, "abc");
          return { a, b, c, rows: rows.map(r=> [r.cm.inc, r.cm.spd, r.cm.min]) };
        } finally { document.querySelectorAll = qa; document.querySelector = q; } })()`);
      assert.equal(r.a, "5,6"); assert.equal(r.b, "40"); assert.equal(r.c, "");
      assert.deepEqual(r.rows, [["40", "5,6", "30"], ["40", "5,6", ""], ["12", "4,8", "30"]], "hiệp 2 nhận theo hiệp 1; hiệp đã ✓ không bị đổi");
      app.run(`session.sets.iw_1[0].done = true; FKReview.openToday()`);
      assert.match(html(), /10 % · 5,2 km\/h · 40 phút/);
      app.run(`session = null; fkSessClear(); closeSheet()`);
    });
  }
};
