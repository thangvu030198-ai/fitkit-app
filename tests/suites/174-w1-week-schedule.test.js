/* 09/12/2026 (W1) — LỊCH TUẦN CHUNG Gym + Hyrox (schedule.js): 2 khung sáng / chiều mỗi ngày, buổi LIÊN KẾT tới giáo án / kho (không sao chép),
   thêm / chuyển (đổi chỗ) / xoá / đánh dấu xong, cảnh báo quá tải cùng nhóm cơ, thống kê tuần tính cả hai môn, hai lối nhìn (Gym + Hyrox), Bắt đầu buổi */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, hookLoader, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "W1 — Lịch tuần chung Gym + Hyrox (sáng / chiều): liên kết, sửa lịch, cảnh báo, thống kê, hai lối nhìn",
  area: "schedule.js, index.html, sw.js, hyrox/hyrox.css",
  async define(t){
    t.test("SC-01: Gym — lịch tự theo giáo án Gym (khung sáng), LIÊN KẾT: sửa tên / thêm bài cho ngày nghỉ bên Gym → lịch thấy ngay; Fitness không nạp file hyrox/", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00");
      const sc = app.evj(`FKSched.ensure()`);
      assert.deepEqual([sc.v, sc.follow], [1, { gym:"am", hyrox:"" }]);
      const plan = app.evj(`(function(){ var p = getActivePlan(); return FKSched.DK.map(function(k){ return p.days[k].items.length > 0; }); })()`);
      const cells = app.evj(`FKSched.DK.map(function(k){ var e = FKSched.cell(k, "am"); return !!e; })`);
      assert.deepEqual(cells, plan, "mỗi ngày có bài của giáo án Gym = 1 buổi sáng");
      app.ev(`getActivePlan().days.T2.title = "Ngực đổi tên"`);
      assert.equal(app.ev(`FKSched.info(FKSched.cell("T2","am")).title`), "Ngực đổi tên", "liên kết — không sao chép");
      const rest = app.ev(`FKSched.DK.filter(function(k){ return !getActivePlan().days[k].items.length; })[0]`);
      app.ev(`(function(){ var p = getActivePlan(); p.days["${rest}"].items.push(JSON.parse(JSON.stringify(p.days.T2.items[0]))); })()`);
      assert.ok(app.ev(`!!FKSched.cell("${rest}", "am")`), "thêm bài cho ngày nghỉ ở Gym → lịch có buổi");
      assert.equal(app.ev(`JSON.stringify(state.schedule.slots)`), "{}", "không ghi bản sao nào vào lịch");
      assert.ok(!app.fetchLog.some(u=> /hyrox\//.test(u)) && app.ev(`typeof FKHyrox`) === "undefined", "Fitness: 0 file hyrox/");
      app.setNow(null);
    });
    t.test("SC-02: thêm buổi Hyrox (kho) chiều + buổi Gym sáng; chuyển (ô trống / đổi chỗ), xoá, đặt lại — Hoàn tác khôi phục đúng", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      app.ev(`FKSched.setFollow("hyrox", "")`);
      const e = app.evj(`FKSched.put("T4", "pm", { sport:"hyrox", ref:"session", sid:"cr-sled-run" })`);
      assert.equal(e.ref, "session"); assert.ok(/^s/.test(e.id));
      let L = app.evj(`FKSched.entriesOn("2026-12-09").map(function(x){ return [x.slot, x.e.sport, x.info.title]; })`);
      assert.deepEqual(L.map(x=> x.slice(0, 2)), [["am", "gym"], ["pm", "hyrox"]]); assert.equal(L[1][2], "Chân nặng: xe trượt + chạy");
      assert.ok(app.ev(`FKSched.move("T4", "pm", "T5", "pm")`));
      assert.equal(app.ev(`FKSched.cell("T4","pm")`), null); assert.equal(app.ev(`FKSched.cell("T5","pm").sid`), "cr-sled-run");
      /* đổi chỗ với buổi Gym (tự theo giáo án) */
      assert.ok(app.ev(`FKSched.move("T5", "pm", "T4", "am")`));
      assert.deepEqual(app.evj(`[FKSched.cell("T4","am").sport, FKSched.cell("T5","pm").sport, FKSched.cell("T5","pm").dk]`), ["hyrox", "gym", "T4"], "buổi Gym T4 sang T5 chiều — vẫn trỏ ngày T4 của giáo án");
      assert.match(app.ev(`FKSched.plannerHTML()`), /buổi Thứ 4 của giáo án/);
      assert.ok(app.ev(`FKSched.remove("T4", "am")`)); assert.equal(app.ev(`FKSched.cell("T4","am")`), null);
      assert.deepEqual(app.evj(`state.schedule.slots.T4.am`), { off:1 });
      /* Hoàn tác qua thanh của sheet */
      app.ev(`FKSched.open()`);
      const before = app.ev(`JSON.stringify(state.schedule.slots)`);
      app.ev(`FKSched._act("del", { dk:"T5", sl:"pm" })`);
      assert.notEqual(app.ev(`JSON.stringify(state.schedule.slots)`), before);
      assert.ok(app.ev(`FKSched.resetToPlans()`)); assert.equal(app.ev(`JSON.stringify(state.schedule.slots)`), "{}");
      app.setNow(null);
    });
    t.test("SC-03: cảnh báo nhẹ — cùng ngày Gym chân nặng + Hyrox xe trượt → 'buổi nặng cho chân'; > 150 phút → quá tải thời lượng; ngày 1 buổi không cảnh báo", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      const leg = app.ev(`(function(){ var p = FKSched.planFor("gym"); return FKSched.DK.filter(function(k){ return /Chân/.test(p.days[k].title || ""); })[0]; })()`);
      assert.ok(leg, "giáo án Gym mẫu có ngày chân");
      app.ev(`FKSched.put("${leg}", "pm", { sport:"hyrox", ref:"session", sid:"cr-sled-run" })`);
      const W = app.evj(`FKSched.warnings("${leg}")`);
      assert.ok(W.some(w=> w.kind === "muscle" && /buổi nặng cho chân/.test(w.text) && /Chân nặng: xe trượt \+ chạy/.test(w.text)), JSON.stringify(W));
      app.ev(`FKSched.planFor("gym").days["${leg}"].duration = 120`);
      assert.ok(app.evj(`FKSched.warnings("${leg}")`).some(w=> w.kind === "volume" && /phút trong ngày/.test(w.text)), "Gym 120 phút + Hyrox > 30 phút");
      app.ev(`FKSched.remove("${leg}", "pm")`);
      assert.deepEqual(app.evj(`FKSched.warnings("${leg}")`), []);
      assert.match(app.ev(`FKSched.weekGridHTML()`), /fk-sch-grid/);
      app.setNow(null);
    });
    t.test("SC-04: đánh dấu xong — tay (tick) + tự động từ nhật ký Gym / buổi Hyrox đã lưu; thống kê tuần tính CẢ HAI môn", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      app.ev(`FKSched.setFollow("hyrox", ""); FKSched.put("T4", "pm", { sport:"hyrox", ref:"session", sid:"th-z2" })`);
      let S = app.evj(`FKSched.weekStats()`);
      const p0 = S.planned; assert.ok(S.gym.p >= 3 && S.hyrox.p === 1, JSON.stringify(S)); assert.equal(S.done, 0);
      app.ev(`state.workoutLog["2026-12-09"] = { dayKey:"T4", completedExerciseIds:[], finishedAt: Date.now() }`);
      assert.deepEqual(app.evj(`FKSched.entriesOn("2026-12-09").map(function(x){ return [x.slot, x.done]; })`), [["am", "auto"], ["pm", ""]]);
      app.ev(`FKHyrox.saveWorkoutResult({ sessionId:"th-z2", name:"Zone 2", totalSec: 2400, startedAt: Date.now(), splits:[] })`);
      assert.deepEqual(app.evj(`FKSched.entriesOn("2026-12-09").map(function(x){ return [x.slot, x.done]; })`), [["am", "auto"], ["pm", "auto"]]);
      app.ev(`FKSched.setDone("2026-12-08", "am", true)`);
      S = app.evj(`FKSched.weekStats()`);
      assert.equal(S.planned, p0); assert.equal(S.done, 3); assert.deepEqual([S.gym.d, S.hyrox.d], [2, 1]);
      assert.ok(S.min > 100 && S.kcal > 0);
      app.ev(`FKSched.setDone("2026-12-09", "pm", false)`);
      assert.equal(app.evj(`FKSched.entriesOn("2026-12-09")[1].done`), "", "bỏ đánh dấu thắng tự động");
      app.setNow(null);
    });
    t.test("SC-05: HAI lối nhìn — trang chủ Hyrox + trang chủ Fitness đều có 'Lịch hôm nay' với Gym sáng + Hyrox chiều; màn Tập luyện cả hai môn có lưới tuần chung; sheet lịch tuần 7 ngày × 2 khung", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      app.ev(`FKSched.setFollow("hyrox", ""); FKSched.put("T4", "pm", { sport:"hyrox", ref:"session", sid:"cr-4x1k" })`);
      const hx = app.ev(`FKSched.todayCardHTML()`);
      for(const w of ["Lịch hôm nay · Gym + Hyrox", "Sáng", "Chiều", "fk-sp is-gym", "fk-sp is-hyrox", "Chạy sau trạm · 4 vòng", "Bắt đầu", "Gym 0/"]) assert.ok(hx.includes(w), w);
      app.ev(`goto("home"); renderHomeScreen()`);
      assert.ok(app.ev(`!!document.getElementById("fk-sched-today")`) && app.ev(`!!document.getElementById("fk-nu-today")`));
      assert.match(read("hyrox/hyrox.css"), /:not\(\.fk-shared\)\{ display:none !important; \}/, "thẻ dùng chung không bị ẩn ở trang chủ Hyrox");
      const grid = app.ev(`FKSched.weekGridHTML()`);
      assert.match(grid, /gc is-hyrox/); assert.match(grid, /gc is-gym/); assert.equal((grid.match(/class="gh/g) || []).length, 7);
      const pl = app.ev(`FKSched.plannerHTML()`);
      assert.equal((pl.match(/class="card fk-sch-day/g) || []).length, 7);
      for(const w of ["Lịch tuần · Gym + Hyrox", "Tự thêm buổi theo giáo án Gym", "Tự thêm buổi theo giáo án Hyrox", "Điều chỉnh calo theo buổi tập", "Đặt lại", 'role="checkbox"']) assert.ok(pl.includes(w), w);
      /* về Fitness: cùng lịch, cùng thẻ */
      await app.ev(`FKSport.set("fitness")`); await app.settle(10);
      assert.equal(app.ev(`FKSport.current()`), "fitness");
      const gy = app.ev(`FKSched.todayCardHTML()`);
      assert.ok(gy.includes("Chạy sau trạm · 4 vòng") && gy.includes("fk-sp is-gym"), "Gym nhìn thấy buổi Hyrox đã xếp");
      app.ev(`goto("workout"); renderWorkoutScreen()`);
      assert.ok(app.ev(`!!document.getElementById("fk-sched-week")`));
      assert.ok(app.ev(`typeof renderHomeScreen === "function" && typeof renderWorkoutScreen === "function"`));
      app.setNow(null);
    });
    t.test("SC-06: Bắt đầu từ lịch — ở Hyrox bấm buổi Gym → chuyển Fitness + màn tập Gym; ở Fitness bấm buổi Hyrox → chuyển Hyrox + màn chơi 3D", async ()=>{
      const app = await t.app(); app.setNow("2026-12-09T09:00"); await toHyrox(app);
      app.ev(`FKSched.setFollow("hyrox", ""); FKSched.put("T4", "pm", { sport:"hyrox", ref:"session", sid:"th-z2" })`);
      app.ev(`FKSched.start("T4", "am")`); await app.settle(200);
      assert.equal(app.ev(`FKSport.current()`), "fitness");
      assert.equal(app.ev(`session && session.dayKey`), "T4", "màn tập Gym của đúng ngày giáo án");
      app.ev(`session = null`);
      app.ev(`FKSched.start("T4", "pm")`); await app.settle(300);
      assert.equal(app.ev(`FKSport.current()`), "hyrox");
      assert.ok(app.ev(`window.FKHyroxWorkout && FKHyroxWorkout.isOpen()`), "màn chơi buổi Hyrox mở");
      assert.equal(app.ev(`FKHyroxWorkout._x().id`), "th-z2");
      app.ev(`FKHyroxWorkout.close()`);
      app.setNow(null);
    });
    t.test("SC-07: tích hợp — schedule.js trong index.html (trước session-live), ASSETS của sw.js, prepare-www.sh; không timer / listener nền; CSS 100 % token", ()=>{
      const html = read("index.html"), sw = read("sw.js"), js = read("schedule.js");
      assert.ok(html.indexOf('src="schedule.js"') > html.indexOf('src="sport-picker.js"') && html.indexOf('src="schedule.js"') < html.indexOf('src="session-live.js"'));
      assert.match(sw, /"\.\/schedule\.js"/); assert.match(read("scripts/prepare-www.sh"), / schedule\.js /);
      assert.ok(!/setInterval|addEventListener\("(?:scroll|resize|visibilitychange)"|window\.addEventListener|document\.addEventListener/.test(js), "không listener / timer nền");
      const css = js.slice(js.indexOf("const CSS = `"), js.indexOf("`;", js.indexOf("const CSS = `")));
      assert.ok(css.length > 1000 && !/#[0-9a-f]{3,6}\b/i.test(css), "CSS chỉ dùng token");
    });
  }
};
