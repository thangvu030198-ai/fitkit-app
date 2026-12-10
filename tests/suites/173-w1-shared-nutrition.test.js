/* 09/12/2026 (W1) — Hyrox và Fitness DÙNG CHUNG Dinh dưỡng: MỘT nguồn dữ liệu (state.foodLog / waterLog / profile mục tiêu), MỘT màn (#screen-nutrition),
   lối vào từ trang chủ Hyrox; mục tiêu calo / macro trong ngày tính năng lượng buổi Gym + Hyrox (schedule.js dayEnergy / dayTargets) */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "W1 — Dinh dưỡng dùng chung Gym + Hyrox: một nguồn dữ liệu, lối vào từ Hyrox, mục tiêu ngày theo buổi tập cả hai môn",
  area: "schedule.js (dayEnergy, dayTargets, nutriCardHTML, decorateNutrition), nutrition.js, hyrox/hyrox-home.js, hyrox/hyrox.css",
  async define(t){
    t.test("NU-01: một nguồn — món ghi ở Fitness hiện ở Hyrox (và ngược lại), cùng state.foodLog / waterLog; Hyrox không tạo khoá dinh dưỡng riêng; bottom nav 'Dinh dưỡng' ở Hyrox mở ĐÚNG #screen-nutrition", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00");
      const keys0 = app.evj(`Object.keys(state).filter(function(k){ return /food|water|nutri|meal/i.test(k); }).sort()`);
      app.ev(`(function(){ var L = getDayFoodLog(); L.breakfast.push({ name:"Phở bò", kcal:450, protein:25, carbs:60, fat:12, grams:500 }); state.waterLog[todayStr()] = 0.75; saveState(); })()`);
      await toHyrox(app);
      assert.match(app.ev(`FKSched.nutriCardHTML()`), /450/, "Hyrox thấy món ghi bên Gym");
      app.ev(`(function(){ var L = getDayFoodLog(); L.lunch.push({ name:"Cơm gà", kcal:650, protein:40, carbs:80, fat:15, grams:400 }); saveState(); })()`);
      app.ev(`goto("nutrition")`);
      assert.ok(app.ev(`document.getElementById("screen-nutrition").classList.contains("active")`), "Hyrox → màn Dinh dưỡng của app");
      await app.ev(`FKSport.set("fitness")`); await app.settle(10);
      assert.equal(app.ev(`Object.values(getDayFoodLog()).reduce(function(a, l){ return a + l.reduce(function(b, i){ return b + i.kcal; }, 0); }, 0)`), 1100, "Gym thấy món ghi bên Hyrox");
      assert.equal(app.ev(`state.waterLog[todayStr()]`), 0.75);
      const keys1 = app.evj(`Object.keys(state).filter(function(k){ return /food|water|nutri|meal/i.test(k); }).sort()`);
      assert.deepEqual(keys1, keys0, "không nhân bản dữ liệu dinh dưỡng");
      assert.ok(!/foodLog|waterLog/.test(read("hyrox/hyrox-core.js") + read("hyrox/hyrox-home.js")), "mã Hyrox không có kho dinh dưỡng riêng");
      app.setNow(null);
    });
    t.test("NU-02: trang chủ Hyrox có thẻ 'Dinh dưỡng hôm nay' (kcal / mục tiêu ngày, đạm – tinh bột – béo, nước) + 'Mở Dinh dưỡng' → goto('nutrition'); chế độ Ẩn số calo → chỉ số bữa đã ghi", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      const h = app.ev(`FKSched.nutriCardHTML()`);
      for(const w of ["Dinh dưỡng hôm nay", "Mở Dinh dưỡng", "Đạm", "Tinh bột", "Béo", "Nước", "cùng nhật ký với Gym"]) assert.ok(h.includes(w), w);
      app.ev(`goto("home"); FKSched._act("nutri")`);
      assert.ok(app.ev(`document.getElementById("screen-nutrition").classList.contains("active")`));
      app.ev(`nuSetHideKcal(true)`);
      const h2 = app.ev(`FKSched.nutriCardHTML()`);
      assert.ok(/bữa đã ghi/.test(h2) && !/kcal/.test(h2), "ẩn số calo: không hiện kcal");
      app.ev(`nuSetHideKcal(false)`);
      app.setNow(null);
    });
    t.test("NU-03: mục tiêu ngày = nền + (năng lượng buổi Gym + Hyrox hôm nay − trung bình/ngày của tuần); chênh vào tinh bột; đạm, béo giữ; ±500; tắt điều chỉnh → nền; tổng tuần ≈ không đổi", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      app.ev(`FKSched.setFollow("hyrox", ""); FKSched.put("T4", "pm", { sport:"hyrox", ref:"session", sid:"cr-4x1k" })`);
      const T = app.evj(`FKSched.dayTargets("2026-12-09")`), p = app.evj(`({ k: state.profile.goalKcal, p: state.profile.protein, c: state.profile.carbs, f: state.profile.fat })`);
      assert.deepEqual(T.energy.items.map(x=> [x.slot, x.sport]), [["am", "gym"], ["pm", "hyrox"]], "Gym sáng + Hyrox chiều");
      assert.equal(T.energy.total, T.energy.items.reduce((a, x)=> a + x.kcal, 0));
      assert.ok(T.energy.items[1].kcal > T.energy.items[0].kcal, "buổi Hyrox cường độ cao tốn hơn buổi Gym phục hồi");
      assert.equal(T.base, p.k); assert.equal(T.kcal, p.k + T.adj); assert.equal(T.protein, p.p); assert.equal(T.fat, p.f);
      assert.equal(T.carbs, p.c + Math.round(T.adj / 4)); assert.ok(Math.abs(T.adj) <= 500);
      assert.equal(T.adj, Math.max(-500, Math.min(500, Math.round((T.energy.total - T.energy.avg) / 10) * 10)));
      assert.ok(T.adj > 0, "ngày 2 buổi > trung bình tuần → ăn thêm");
      const sum = app.ev(`(function(){ var s = 0, m = FKSched.mondayOf("2026-12-09"); for(var i = 0; i < 7; i++) s += FKSched.dayEnergy(FKSched.addDays(m, i)).adj; return s; })()`);
      assert.ok(Math.abs(sum) <= 100, "tổng điều chỉnh cả tuần ≈ 0 (làm tròn): " + sum);
      app.ev(`FKSched.setAdjust(false)`);
      assert.deepEqual(app.evj(`(function(){ var T = FKSched.dayTargets("2026-12-09"); return [T.adj, T.kcal]; })()`), [0, p.k]);
      app.ev(`FKSched.setAdjust(true)`);
      /* màn Dinh dưỡng được bọc (chỉ thêm thẻ + cập nhật số mục tiêu), Gym và Hyrox dùng CÙNG hàm */
      app.ev(`goto("nutrition"); renderNutritionScreen()`);
      assert.equal(app.ev(`typeof FKSched.decorateNutrition`), "function");
      app.setNow(null);
    });
    t.test("NU-04: năng lượng buổi = (MET − 1) × cân nặng × thời lượng (không tính lại BMR); Hyrox > Gym cùng thời lượng/cường độ; ngày nghỉ = 0", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      const r = app.evj(`(function(){ var w = state.profile.weight; var a = FKSched.info({ sport:"hyrox", ref:"session", sid:"th-z2" }); return { w: w, min: a.min, int: a.int, k: a.kcal }; })()`);
      assert.equal(r.int, "Nhẹ"); assert.equal(r.k, Math.round((6 - 1) * r.w * r.min / 60 / 10) * 10);
      assert.equal(app.ev(`FKSched.dayEnergy("2026-12-13").total`), 0, "Chủ nhật không có buổi");
    });
  }
};
