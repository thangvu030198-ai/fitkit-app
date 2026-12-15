/* 13/12/2026 (DEL1, web v122) — app Flutter cho VUỐT XOÁ buổi trong Nhật ký tập. syncMerge (cloud.js) HỢP các ngày / mục theo id của
   2 bên → buổi đã xoá có thể "sống lại" từ bản cũ của máy khác / web. Thiết kế: khoá MỚI tuỳ chọn state.deletedSessions (bia mộ theo id
   mục trainingPro.log) — web v122: (1) normalizeState → fkApplyDeletedSessions gỡ lại buổi + phần CHẮC CHẮN thuộc buổi (setHist /
   cardioLog theo mã buổi, workoutLog / finishedDates chỉ khi bia mộ ghi rõ), (2) syncMerge gộp bia mộ theo từng id (mốc mới hơn thắng).
   Kịch bản dùng chung với golden của app Flutter: tests/lib/del1-fixture.js. */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const F = require("../lib/del1-fixture");
const read = f=> fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
const J = JSON.stringify;
const sleep = ms=> new Promise(r=> setTimeout(r, ms));
module.exports = {
  name: "DEL1 — buổi tập đã xoá (bia mộ deletedSessions) không sống lại sau đồng bộ; gộp bia mộ theo id",
  area: "app.js (fkApplyDeletedSessions trong normalizeState), cloud.js (syncMerge → mergeTombs), sw.js v122",
  async define(t){
    const app = await t.app(); app.setNow("2026-12-13T09:00");
    const purge = s=> app.evj(`(function(){ var s = ${J(s)}; var ch = fkApplyDeletedSessions(s); return { ch: ch, s: s }; })()`);
    t.test("DEL1-01: không có bia mộ / bia mộ đã khôi phục → state y nguyên (từng byte); khoá lạ giữ nguyên", ()=>{
      for(const name of ["none", "restored"]){
        const c = F.CASES.find(x=> x.name === name), s = F.withTombs(c), r = purge(s);
        assert.equal(r.ch, false, name); assert.equal(J(r.s), J(s), name + ": không đổi byte nào");
      }
      const r = purge(F.withTombs(F.CASES.find(x=> x.name === "dayOnly")));
      assert.deepEqual(r.s.zLa, { giu: "khoá lạ phải còn" });
    });
    t.test("DEL1-02: buổi duy nhất trong ngày → gỡ log, setHist / cardioLog đúng mã buổi, workoutLog (đúng finishedAt) + finishedDates; chạy lại không đổi", ()=>{
      const r = purge(F.withTombs(F.CASES.find(x=> x.name === "dayOnly")));
      assert.equal(r.ch, true);
      assert.deepEqual(r.s.trainingPro.log.map(e=> e.id), ["tpA", "tpB", "run_1"]);
      assert.deepEqual(r.s.setHist.bench.list.map(e=> e.date), ["2026-12-10"]);
      assert.deepEqual(r.s.cardioLog.tread.list.map(e=> e.date), ["2026-12-10"]);
      assert.equal(r.s.workoutLog["2026-12-11"], undefined); assert.deepEqual(r.s.finishedDates, ["2026-12-10", "2026-12-12"]);
      assert.ok(r.s.deletedSessions.tpC, "bia mộ còn nguyên (để gỡ lại khi bản cũ quay về)");
      const again = purge(r.s); assert.equal(again.ch, false); assert.equal(J(again.s), J(r.s));
    });
    t.test("DEL1-03: 2 buổi cùng ngày → chỉ gỡ PHẦN của buổi xoá (parts), tính lại 1RM / tạ / khối lượng / kiểu tập; workoutLog ngày đó giữ", ()=>{
      const r = purge(F.withTombs(F.CASES.find(x=> x.name === "partOfTwo")));
      const b = r.s.setHist.bench.list[0];
      assert.equal(b.parts, undefined); assert.equal(b.sid, "sB");
      assert.deepEqual(b.sets, [{ kg: 60, reps: 10, L: { kg: 30, reps: 10 }, R: { kg: 30, reps: 9 } }]);
      assert.equal(b.e1rm, 40); assert.equal(b.top, 60); assert.equal(b.vol, 570); assert.equal(b.mode, "uni");
      assert.deepEqual(r.s.setHist.squat.list.map(e=> e.date), ["2026-12-03"], "bài chỉ có ở buổi xoá → mục ngày đó gỡ");
      const c = r.s.cardioLog.tread.list.find(e=> e.date === "2026-12-10");
      assert.equal(c.parts, undefined); assert.equal(c.sid, "sB"); assert.equal(c.min, 12); assert.equal(c.km, 1.5);
      assert.ok(r.s.workoutLog["2026-12-10"]); assert.ok(r.s.finishedDates.includes("2026-12-10"));
    });
    t.test("DEL1-04: xoá cả 2 buổi cùng ngày / buổi chạy GPS (sessions + log); bia mộ không khớp finishedAt hay thiếu mã buổi → KHÔNG đoán, giữ dữ liệu", ()=>{
      const both = purge(F.withTombs(F.CASES.find(x=> x.name === "bothSameDay"))).s;
      assert.deepEqual(both.setHist.bench.list.map(e=> e.date), ["2026-12-11"]);
      assert.equal(both.workoutLog["2026-12-10"], undefined); assert.ok(!both.finishedDates.includes("2026-12-10"));
      const run = purge(F.withTombs(F.CASES.find(x=> x.name === "run"))).s;
      assert.deepEqual(run.sessions.map(e=> e.id), ["hxw_9"]); assert.ok(!run.trainingPro.log.some(e=> e.id === "run_1"));
      assert.equal(run.workoutLog["2026-12-12"], undefined); assert.ok(!run.finishedDates.includes("2026-12-12"));
      const wl = purge(F.withTombs(F.CASES.find(x=> x.name === "wlChanged"))).s;
      assert.ok(wl.workoutLog["2026-12-11"], "workoutLog đã đổi (buổi mới sau khi xoá) → giữ"); assert.ok(wl.finishedDates.includes("2026-12-11"));
      const ns = purge(F.withTombs(F.CASES.find(x=> x.name === "noSid"))).s;
      assert.ok(!ns.trainingPro.log.some(e=> e.id === "tpC")); assert.equal(ns.setHist.bench.list.length, 2, "không có mã buổi → không gỡ setHist");
      const bad = purge(F.withTombs(F.CASES.find(x=> x.name === "corrupt"))).s;
      assert.ok(bad.trainingPro.log.some(e=> e.id === "tpC"), "bia mộ hỏng (không phải đối tượng) bỏ qua");
      assert.ok(!bad.trainingPro.log.some(e=> e.id === "tpA"), "thiếu at → coi như đã xoá (an toàn: không bao giờ hiện buổi người dùng đã xoá)");
    });
    t.test("DEL1-05: syncMerge gộp bia mộ theo TỪNG id (mốc max(at, r) mới hơn thắng, bất kể bên gốc); khoá khác gộp như cũ", ()=>{
      const m = {}; F.MERGES.forEach(c=>{ m[c.name] = app.evj(`cloud.sync.merge(${J(c.l)}, ${J(c.r)}, ${c.la}, ${c.ra})`); });
      assert.deepEqual(m.baseLocal.deletedSessions, { a: { at: 10, d: "2026-12-01" }, b: { at: 10, d: "2026-12-02", r: 20 }, c: { at: 30, d: "2026-12-03" } });
      assert.deepEqual(m.baseRemote.deletedSessions.b, { at: 10, d: "2026-12-02", r: 20 }, "khôi phục ở máy cũ hơn vẫn thắng bia mộ cũ");
      assert.deepEqual(m.reDelete.deletedSessions.b, { at: 40, d: "2026-12-02" }, "xoá lại sau khi khôi phục thắng");
      assert.deepEqual(m.oneSide.deletedSessions, { q: { at: 1, d: "2026-12-05" } });
      assert.equal("deletedSessions" in m.neither, false, "không bên nào có → không thêm khoá");
      assert.deepEqual(m.neither.a, { y: 2, x: 1 });
      assert.match(read("cloud.js"), /A\.deletedSessions = mergeTombs\(/);
      assert.match(read("app.js"), /fkApplyDeletedSessions\(s\);   \/\/ DEL1/);
    });
    t.test("DEL1-06: 2 thiết bị qua máy chủ — app xoá (bia mộ) rồi web cũ còn buổi + có thay đổi → GỘP: buổi KHÔNG sống lại ở cả hai phía", async ()=>{
      const st0 = Object.assign(F.base(), { authDone: true });
      const W = await t.app({ state: st0 });       // web (máy B) — còn buổi tpC
      W.setNow("2026-12-13T08:00");
      await W.ev(`cloud.signUp("del1@x.vn", "matkhau1", "Del")`); await W.ev(`cloud.consent.record({ terms:true, age:true, health:true }, "s")`);
      await sleep(30); await W.ev("cloud.sync.syncNow()");
      const A = await t.app({ state: false });        // "app" (máy A) — kéo bản cloud rồi xoá tpC như app Flutter làm
      const copy = (from, to)=> ["fitkit_cloud_demo_v1", "fitkit_cloud_demo_state_v1"].forEach(k=>{ const v = from.localStorage.getItem(k); if(v != null) to.localStorage.setItem(k, v); });
      copy(W, A); A.setNow("2026-12-13T08:10");
      await A.ev(`cloud.signIn("del1@x.vn", "matkhau1")`); await A.ev("cloud.consent.load()"); await A.ev("cloud.sync.syncNow()");
      assert.ok(A.ev(`state.trainingPro.log.some(function(e){ return e.id === "tpC"; })`));
      A.setNow("2026-12-13T08:20");
      A.run(`state.deletedSessions = { tpC: { at: Date.now(), d: "2026-12-11", sid: "sC", wl: 2000, fd: 1 } }; fkApplyDeletedSessions(state); saveState();`);
      assert.equal(A.ev(`state.trainingPro.log.some(function(e){ return e.id === "tpC"; })`), false);
      /* web B (chưa biết) ghi thêm nước TRƯỚC khi A đẩy → B mới hơn làm gốc khi gộp */
      W.setNow("2026-12-13T08:25"); W.run(`state.waterLog["2026-12-13"] = 1.2; saveState();`); await W.ev("cloud.sync.flush()");
      copy(W, A); A.setNow("2026-12-13T08:30");
      assert.equal(await A.ev("cloud.sync.syncNow()"), "merged");
      assert.equal(A.ev(`state.trainingPro.log.some(function(e){ return e.id === "tpC"; })`), false, "A: không sống lại dù bản B (gốc) còn buổi");
      assert.equal(A.ev(`state.waterLog["2026-12-13"]`), 1.2, "thay đổi khác của B vẫn được gộp");
      assert.equal(A.ev(`state.finishedDates.indexOf("2026-12-11")`), -1);
      const srv = JSON.parse(Object.values(JSON.parse(A.localStorage.getItem("fitkit_cloud_demo_state_v1")))[0].json);
      assert.ok(srv.deletedSessions && srv.deletedSessions.tpC, "bia mộ đã lên cloud"); assert.ok(!srv.trainingPro.log.some(e=> e.id === "tpC"), "bản cloud sau gộp đã sạch");
      copy(A, W); W.setNow("2026-12-13T08:40");
      assert.equal(await W.ev("cloud.sync.syncNow()"), "pulled");
      assert.equal(W.ev(`state.trainingPro.log.some(function(e){ return e.id === "tpC"; })`), false, "web: nhận bản mới — không còn buổi");
      assert.equal(W.ev(`state.setHist.bench.list.some(function(x){ return x.date === "2026-12-11"; })`), false);
      /* web mở lại (loadState) với bản lưu cũ còn buổi + bia mộ → vẫn gỡ */
      const old = F.withTombs(F.CASES.find(x=> x.name === "dayOnly"));
      const R = await t.app({ state: old });
      assert.equal(R.ev(`state.trainingPro.log.some(function(e){ return e.id === "tpC"; })`), false);
      assert.equal(R.ev(`!!(state.deletedSessions && state.deletedSessions.tpC) && state.zLa.giu === "khoá lạ phải còn"`), true, "bia mộ + khoá lạ giữ qua loadState");
    });
    t.test("DEL1-07: sw.js ≥ v122 (= v120 + DEL1, không gồm L2; v123 = FIX-MAC10)", ()=>{
      const sw = read("sw.js");
      assert.match(sw, /const CACHE = "fitkit-v12[2-9]";/);
    });
  },
};
