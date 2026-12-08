/* 01/12/2026 (P0-4) — lịch tuần "nhìn một lần là hiểu": nhãn loại buổi, ~phút · khối, tick hoàn thành (tay + tự động), Chơi, tiến độ x/y, giai đoạn */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox P0-4 — lịch tuần: nhãn loại, thời lượng/khối, tick + hoàn tác, đã tập tự động, Chơi, trang chủ + Tập luyện",
  area: "hyrox/hyrox-p0.js (weekInfo, setDone), hyrox/hyrox-p0-ui.js, hyrox/hyrox-plans.js, hyrox/hyrox.css",
  async define(t){
    t.test("PW-01: weekInfo — loại buổi (CHẠY / TRẠM / SỨC MẠNH / MÔ PHỎNG / KIỂM TRA / PHỤC HỒI), ~phút, số khối, giai đoạn, x/y", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const W = app.evj(`(function(){ var W = FKHyroxP0.weekInfo(); return { l: W.list.map(function(d){ return [d.k, d.typeLabel, d.minutes, d.blocks]; }), w: W.week, ws: W.weeks, ph: W.phaseLong, n: W.planN, d: W.doneN, mon: W.mon }; })()`);
      assert.deepEqual(W.l.map(x=> x[1]), ["CHẠY", "TRẠM", "PHỤC HỒI", "KIỂM TRA", "PHỤC HỒI", "TRẠM", "PHỤC HỒI"]);
      assert.deepEqual(W.l[1].slice(2), [30, 14], "Làm quen trạm A: ~30 phút · 14 khối (2+4+2+3×2)");
      assert.equal(W.mon, "2026-11-30"); assert.deepEqual([W.w, W.ws, W.ph], [1, 8, "Nền"]);
      assert.deepEqual([W.n, W.d], [2, 0], "giáo án bắt đầu Thứ 5 → chỉ tính buổi từ ngày bắt đầu");
      const ty = app.evj(`["st-legs","sim-half-a","nm-sim-full","t-wb","rc-walk","th-4x1k","cr-4x1k","nm-strength"].map(FKHyroxP0.typeOf)`);
      assert.deepEqual(ty, ["strength", "sim", "sim", "test", "recovery", "run", "station", "strength"]);
      app.ev(`FKHyrox.setProfile({ raceDate:"2027-03-06" }); FKHyroxPlans.sync(true)`);
      /* v115 (Q4a): ngày đua 06/03/2027 tuần đua cách 13 tuần > giáo án 8 tuần → TUẦN CHUẨN BỊ (ghi rõ còn mấy tuần tới tuần 1) thay cho "Tuần 1/8" không giải thích */
      assert.match(app.ev(`FKHyroxP0UI.weekHTML()`), /Tuần chuẩn bị · còn 6 tuần tới tuần 1\/8 · Giai đoạn Nền/);
      app.ev(`FKHyrox.setProfile({ raceDate:"2027-01-22" }); FKHyroxPlans.sync(true)`);   // còn 7 tuần → tuần 1/8
      assert.match(app.ev(`FKHyroxP0UI.weekHTML()`), /Tuần 1\/8 · Giai đoạn Nền/);
      app.setNow(null);
    });
    t.test("PW-02: thẻ ngày — nhãn có CHỮ, tên buổi, '~30 phút · 14 khối', ô tick (role checkbox) chỉ cho hôm nay / ngày đã qua, nút Chơi cho buổi chưa tập", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const h = app.ev(`FKHyroxP0UI.weekFullHTML()`);
      assert.equal((h.match(/class="hxw-day /g) || []).length, 7);
      for(const w of ["CHẠY", "TRẠM", "KIỂM TRA", "PHỤC HỒI", "Làm quen trạm A + sức mạnh", "~30 phút · 14 khối · Vừa", "Hôm nay", "Lịch tuần này"]) assert.ok(h.includes(w), w);
      /* v115 (Q4a): T2, T3 là ngày TRƯỚC ngày bắt đầu giáo án (Thứ 5) → không thuộc x/y tuần này, không có ô tick (trước: tick làm "0/3" nhảy "1/4") */
      assert.equal((h.match(/role="checkbox"/g) || []).length, 1, "chỉ T5 (hôm nay)");
      assert.ok(h.includes("Trước ngày bắt đầu"));
      assert.equal((h.match(/data-hxw-play=/g) || []).length, 4);
      assert.match(h, /aria-label="Chơi buổi Kiểm tra chạy 5 km"/);
      app.setNow(null);
    });
    t.test("PW-03: tick tay → đã tập (+1 x/y) + thanh Hoàn tác; bỏ tick buổi tự đánh dấu; dọn mốc cũ > 60 ngày", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`FKHyroxP0UI.tickDay("T5")`);
      let W = app.evj(`(function(){ var W = FKHyroxP0.weekInfo(); return [W.days.T5.done, W.days.T5.doneSrc, W.doneN]; })()`);
      assert.deepEqual(W, [true, "manual", 1]);
      assert.match(app.ev(`FKHyroxP0UI._undoEl().innerHTML`), /Đã đánh dấu Thứ 5 · Kiểm tra chạy 5 km là đã tập[\s\S]*Hoàn tác/);
      app.ev(`window.__u = FKHyroxP0.setDone(getActivePlan(), "T5", false)`);
      assert.equal(app.ev(`FKHyroxP0.weekInfo().days.T5.done`), false);
      app.ev(`window.__u()`); assert.equal(app.ev(`FKHyroxP0.weekInfo().days.T5.done`), true, "hoàn tác bỏ tick");
      app.ev(`FKHyrox.store().done["2026-09-01"] = 1; FKHyroxP0.setDone(getActivePlan(), "T5", true)`);
      assert.equal(app.ev(`"2026-09-01" in FKHyrox.store().done`), false);
      app.setNow(null);
    });
    t.test("PW-04: đã tập TỰ ĐỘNG — buổi chơi trong app (khớp id buổi, kể cả tập bù ngày khác) và buổi qua màn tập Gym (nhật ký sport hyrox)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`getActivePlan().startedAt = "2026-11-30"`);
      app.ev(`FKHyrox.saveWorkoutResult({ sessionId:"sk-intro-a", name:"Làm quen trạm A", startedAt: Date.now() - 3600000, totalSec: 1800, splits:[] })`);
      let W = app.evj(`(function(){ var W = FKHyroxP0.weekInfo(); return { t3: W.days.T3.done, t5: W.days.T5.done, miss: W.missed.map(function(d){ return d.k; }) }; })()`);
      assert.deepEqual(W, { t3:true, t5:false, miss:["T2"] }, "tập bù Thứ 3 vào Thứ 5 → Thứ 3 đã tập");
      app.ev(`state.workoutLog["2026-12-01"] = { dayKey:"T2", completedExerciseIds:["x"], finishedAt: 1, sport:"hyrox" }`);
      assert.equal(app.ev(`FKHyroxP0.weekInfo().days.T2.done`), true);
      app.setNow(null);
    });
    t.test("PW-05: trang chủ Hyrox (dải 7 ngày + Hôm nay/Tiếp theo, thay dải tuần Gym) + màn Tập luyện (7 thẻ, trên Kho buổi tập); Fitness: gỡ sạch", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const mid = app.ev(`FKHyroxHome.midHTML()`);
      for(const w of ["Lịch tuần", "hxw-strip", "Đã tập", "Đã lên lịch", "Cả tuần", "data-hxw-play"]) assert.ok(mid.includes(w), w);
      assert.equal((mid.match(/class="hxw-cell /g) || []).length, 7);
      assert.match(read("hyrox/hyrox.css"), /html\[data-hx-on\] #home-content > \.week-strip, html\[data-hx-on\] #home-content > \.week-note\{ display:none !important; \}/);
      app.ev(`goto("workout"); renderWorkoutScreen()`);
      assert.match(app.ev(`document.getElementById("hx-week").innerHTML`), /hxw-day/);
      await app.ev(`FKSport.set("fitness")`);
      app.ev(`FKHyroxP0UI.mountWorkout()`);   // không còn ở Hyrox → không vẽ
      assert.equal(app.ev(`FKHyrox.active()`), false);
      app.setNow(null);
    });
    t.test("PW-06: bấm Chơi → mở màn chơi 3D đúng buổi + ngày; bấm thẻ → chọn ngày ở màn Tập luyện", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`FKHyrox.openWorkout = function(id, o){ window.__ow = [id, o.dayKey, o.from]; return Promise.resolve(true); }`);
      app.ev(`FKHyroxP0UI.onWeekClick({ stopPropagation: function(){}, target:{ closest: function(s){ return /data-hxw-play/.test(s) ? { dataset:{ hxwPlay:"T5" } } : null; } } })`);
      assert.deepEqual(app.evj(`window.__ow`), ["t-5k", "T5", "week"]);
      app.ev(`goto("workout"); FKHyroxP0UI.onWeekClick({ stopPropagation: function(){}, target:{ closest: function(s){ return /data-hxw-day/.test(s) && !/play|tick/.test(s) ? { dataset:{ hxwDay:"T7" } } : null; } } })`);
      assert.equal(app.ev(`state.selectedDay`), "T7");
      app.setNow(null);
    });
  }
};
