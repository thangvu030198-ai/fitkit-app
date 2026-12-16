/* 16/12/2026 (FIX-MAC12, web v125) — chuỗi ngày vẫn tính buổi Hyrox "kết thúc sớm": chỉ có AMRAP 0:57 lưu sớm mà Trang chủ hiện "1 ngày"
   trong khi Thành tích (v124) ghi chuỗi 0. calcStreak / renderStreak (app.js), dải tuần Trang chủ (pt.js), lời khuyên (coach-tips.js),
   Tổng kết tháng + khối lượng tuần (training-pro.js) đếm thẳng finishedDates / nhật ký buổi. Nay MỘT luật FKAch.countedFinDates /
   countedLogs (cùng isCountedSession của v124 + app Flutter counted_session.dart). Không đổi dữ liệu ghi.
   Kịch bản dùng chung với app Flutter: tests/lib/fixm12-fixture.js (dùng lại fixm11-fixture.js). */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const F = require("../lib/fixm12-fixture");
module.exports = {
  name: "FIX-MAC12 — chuỗi ngày / số buổi tháng / tuần chỉ tính buổi hợp lệ (buổi Hyrox kết thúc sớm không tính)",
  area: "achievements.js (countedFinDates, countedLogs), app.js (calcStreak, renderStreak), pt.js, coach-tips.js, training-pro.js (monthStats, weekVolume)",
  async define(t){
    const app = await t.app(); app.setNow(F.NOW);
    await toHyrox(app);
    const R = {}, D = {};
    F.SCEN.forEach(sc=>{ F.setup(app, sc); D[sc.id] = F.dump(app); R[sc.id] = F.read(app); });
    t.test("FM12-01: chỉ AMRAP lưu sớm → chuỗi 0 (Trang chủ / Tập luyện / lời khuyên), tháng 0 buổi, tuần 0 buổi; dữ liệu ghi giữ nguyên", ()=>{
      assert.deepEqual(D["amrap-early"].finishedDates, ["2026-12-15"]);   // cách ghi không đổi
      const r = R["amrap-early"];
      assert.deepEqual(r.fin, []); assert.deepEqual(r.logs, []);
      assert.equal(r.streak, 0); assert.equal(r.tipsStreak, 0);
      assert.equal(r.month, 0); assert.equal(r.monthBest, 0); assert.equal(r.week, 0);
    });
    t.test("FM12-02: tập đủ → chuỗi 1, tháng 1 buổi, tuần 1 buổi", ()=>{
      const r = R["amrap-full"];
      assert.deepEqual(r.fin, ["2026-12-15"]); assert.equal(r.logs.length, 1);
      assert.equal(r.streak, 1); assert.equal(r.tipsStreak, 1); assert.equal(r.month, 1); assert.equal(r.week, 1);
    });
    t.test("FM12-03: thi thử kết thúc sớm → không tính; lưu sớm + đủ cùng ngày → 1 ngày, 1 buổi (buổi dở không cộng)", ()=>{
      assert.equal(R["race-early"].streak, 0); assert.equal(R["race-early"].month, 0);
      assert.deepEqual(R["early-then-full"].fin, ["2026-12-15"]); assert.equal(R["early-then-full"].month, 1); assert.equal(R["early-then-full"].streak, 1);
      assert.deepEqual(R["early-old-full-new"].fin, ["2026-12-15"]); assert.equal(R["early-old-full-new"].month, 1);
    });
    t.test("FM12-04: Hyrox lưu sớm + Gym đủ bài cùng ngày → ngày vẫn tính (bằng chứng Gym, như Thành tích)", ()=>{
      assert.deepEqual(R["early-plus-gym"].fin, ["2026-12-14"]);
      assert.equal(R["early-plus-gym"].logs.length, 1);
    });
    t.test("FM12-05: một luật FKAch.countedFinDates / countedLogs; mọi nơi đếm chuỗi qua hàm chung; sw.js v125", ()=>{
      const A = app.ctx.FKAch;
      const st = { finishedDates: ["2026-12-10", "2026-12-11"], sessions: [{ id: "h", date: "2026-12-11", partial: true }], workoutLog: {} };
      assert.deepEqual(A.countedFinDates(st), ["2026-12-10"]);
      assert.deepEqual(A.countedFinDates(st, ["2026-12-11"]), []);
      st.workoutLog["2026-12-11"] = { finishedAt: 1, completedExerciseIds: ["a"] };
      assert.deepEqual(A.countedFinDates(st), ["2026-12-10", "2026-12-11"]);
      assert.deepEqual(A.countedLogs({ sessions: [{ id: "h", partial: true }] }, [{ id: "h", title: "AMRAP 20" }, { id: "g", title: "Thân trên" }]).map(e=> e.id), ["g"]);
      assert.match(read("app.js"), /const fin = fkCountedFinDates\(\);\s+\/\/ v125: buổi kết thúc sớm không nối chuỗi/);
      assert.match(read("pt.js"), /fkCountedFinDates\(\)/);
      assert.match(read("coach-tips.js"), /G\.FKAch\.countedFinDates\(st\)/);
      assert.match(read("training-pro.js"), /const L = countedLog\(log\)\.filter/);
      assert.match(read("training-pro.js"), /countedLog\(store\(\)\.log\)\.forEach/);
      assert.match(read("sw.js"), /const CACHE = "fitkit-v12[5-9]";/);
    });
  },
};
