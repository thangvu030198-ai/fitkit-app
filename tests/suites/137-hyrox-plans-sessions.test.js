/* 24/11/2026 (T2) — 3 giáo án mẫu Hyrox trỏ tới buổi trong KHO BUỔI TẬP; "Bắt đầu buổi tập" của ngày Hyrox mở màn chơi 3D, Gym giữ nguyên */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — giáo án trỏ đúng buổi trong kho; Bắt đầu buổi tập → màn chơi 3D",
  area: "hyrox/hyrox-plans.js, hyrox/hyrox-core.js (renderSessionStep), hyrox/hyrox-home.js",
  async define(t){
    t.test("HP-01: mọi ngày tập của 3 giáo án (mọi tuần) trỏ tới một buổi CÓ THẬT trong kho (trừ ngày đua → Mô phỏng race); tên ngày = tên buổi", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const r = app.evj(`(function(){ var bad = [], used = {}, days = 0;
        FKHyroxPlans.TPLS.forEach(function(t){ for(var w = 1; w <= t.weeks; w++){ var D = FKHyroxPlans.weekDef(t, w).days;
          Object.keys(D).forEach(function(k){ var d = D[k]; if(!d.ex.length) return; days++;
            if(/NGÀY ĐUA/.test(d.title)){ if(t.id !== "hx-8w" && t.id !== "hx-12w" || w !== t.weeks) bad.push(t.id + w + k + ":race"); return; }
            var x = d.sid && FKHyroxSessions.byId(d.sid); if(!x) bad.push(t.id + ":" + w + ":" + k); else { used[d.sid] = 1; if(d.title !== x.name || !(d.duration > 0)) bad.push(t.id + w + k + ":title"); } }); } });
        return { bad: bad, used: Object.keys(used), days: days }; })()`);
      assert.deepEqual(r.bad, []); assert.ok(r.days > 80); assert.ok(r.used.length >= 25, "giáo án dùng " + r.used.length + " buổi khác nhau");
    });
    t.test("HP-02: căn mốc theo nghiên cứu — 5 km tuần 1 + giữa giáo án, nửa race ở giai đoạn chuyên biệt, race đủ cách ngày thi 3 tuần (12 tuần), taper giảm tải; tuần mô phỏng T7 = race đủ", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const sid = (tpl, w, k)=> app.ev(`(FKHyroxPlans.weekDef(FKHyroxPlans.TPLS.find(t=> t.id === ${JSON.stringify(tpl)}), ${w}).days.${k}.sid || "")`);
      assert.equal(sid("hx-8w", 1, "T5"), "t-5k"); assert.equal(sid("hx-8w", 5, "T5"), "t-5k"); assert.equal(sid("hx-12w", 4, "T6"), "t-5k"); assert.equal(sid("hx-12w", 8, "T6"), "t-1k");   // X (07/12): kiểm tra rơi vào tuần giảm tải 4 và 8 của 12 tuần
      assert.match(sid("hx-8w", 6, "T7") + sid("hx-8w", 7, "T7"), /sim-half-a/); assert.match(sid("hx-8w", 6, "T7") + sid("hx-8w", 7, "T7"), /sim-half-b/);
      assert.equal(sid("hx-12w", 9, "T7"), "sim-full");
      assert.deepEqual(["T2", "T3", "T5"].map(k=> sid("hx-8w", 8, k)), ["th-shake", "tp-light", "th-openers"]);
      assert.equal(sid("hx-sim-week", 1, "T7"), "sim-full"); assert.equal(sid("hx-sim-week", 1, "CN"), "rc-walk");
      assert.notEqual(sid("hx-8w", 3, "T7"), sid("hx-8w", 4, "T7"), "tuần cùng giai đoạn không lặp y hệt");
    });
    t.test("HP-03: giáo án THẬT trong state.plans có hxSession + chữ ký; giáo án cũ (trước T2) tự dựng lại một lần (hx.v = 2)", async ()=>{
      const app = await t.app(); app.setNow("2026-11-24T09:00"); await toHyrox(app);
      const r = app.evj(`(function(){ var p = getActivePlan(); return { v: p.hx.v, t3: p.days.T3.hxSession, sig: p.days.T3.hxSig === FKHyroxPlans.sigOf(p.days.T3.items), of: FKHyroxPlans.sessionOfDay(p, "T3"), rest: FKHyroxPlans.sessionOfDay(p, "T4") }; })()`);
      assert.equal(r.v, 2); assert.equal(r.t3, "sk-intro-a"); assert.equal(r.sig, true); assert.equal(r.of, "sk-intro-a"); assert.equal(r.rest, null);
      const old = app.evj(`(function(){ var p = getActivePlan(); delete p.hx.v; Object.keys(p.days).forEach(function(k){ delete p.days[k].hxSession; delete p.days[k].hxSig; }); var ch = FKHyroxPlans.sync(); return { ch: ch, v: p.hx.v, t3: p.days.T3.hxSession }; })()`);
      assert.deepEqual(old, { ch:true, v:2, t3:"sk-intro-a" });
      assert.equal(app.ev(`(getActivePlan().days.T3.items.push(FKHyrox.makeItem("hx-slam")), FKHyroxPlans.sessionOfDay(getActivePlan(), "T3"))`), null, "người dùng tự sửa ngày → không còn là buổi kho");
      app.setNow(null);
    });
    t.test("HP-04: 'Bắt đầu buổi tập' (startSession, qua mọi lớp bọc) ở ngày trỏ tới buổi kho → nạp lười màn chơi + mở giới thiệu buổi, KHÔNG tạo buổi Gym; ngày tự sửa → màn tập Gym như cũ", async ()=>{
      const app = await t.app(); app.setNow("2026-11-24T09:00"); const { log } = await toHyrox(app);
      app.ev(`state.selectedDay = "T3"; startSession("T3")`); await app.settle(20);
      assert.deepEqual(log.slice(-4), ["hyrox/hyrox-race.css", "hyrox/hyrox-workout.css", "hyrox/hyrox-workout-core.js", "hyrox/hyrox-workout.js"]);
      assert.deepEqual(app.loadErrors, []);
      const r = app.evj(`({ s: typeof session === "undefined" ? "u" : session, open: FKHyroxWorkout.isOpen(), active: FKHyroxWorkout.isActive(), snap: localStorage.getItem("fk_active_session_v1") })`);
      assert.equal(r.s, null, "không có buổi Gym"); assert.equal(r.open, true); assert.equal(r.active, false, "đang ở màn giới thiệu, chưa bắt đầu");
      assert.equal(r.snap, null);
      app.ev(`FKHyroxWorkout.close()`);
      app.ev(`(function(){ var d = getActivePlan().days.T3; d.items = d.items.slice(0, 2); })(); startSession("T3")`); await app.settle(5);
      assert.equal(app.ev(`!!session && !!session.items && session.items.length`), 2, "ngày tự sửa → buổi Gym");
      assert.equal(app.ev(`FKHyroxWorkout.isOpen()`), false);
      app.setNow(null);
    });
    t.test("HP-05: thẻ Buổi hôm nay (màn Tập luyện) có nhóm + dải chặng + chú thích 3D; Gym (Fitness) giữ nguyên — không có nội dung buổi tập Hyrox", async ()=>{
      const app = await t.app(); app.setNow("2026-11-24T09:00"); await toHyrox(app);
      app.ev(`state.selectedDay = "T3"; goto("workout"); renderWorkoutScreen()`);
      assert.deepEqual(app.loadErrors, []); assert.equal(app.ev(`FKHyroxPlans.sessionOfDay(getActivePlan(), state.selectedDay)`), "sk-intro-a");
      const html = app.ev(`FKHyroxSessions.cardHTML(FKHyroxSessions.byId("sk-intro-a"))`);
      assert.match(html, /Kỹ năng trạm/); assert.match(html, /hxs-strip/); assert.match(html, /Làm quen trạm A/);
      await app.ev(`FKSport.set("fitness")`);
      app.ev(`goto("workout"); renderWorkoutScreen()`);
      assert.ok(!/hxs-|Kho buổi tập/.test(app.lastHtml("today-card") || ""));
      assert.equal(app.ev(`renderSessionStep.__hx === true`), true, "hàm bọc chỉ chạy khi Hyrox bật — ở Fitness gọi thẳng hàm gốc");
      app.setNow(null);
    });
  }
};
