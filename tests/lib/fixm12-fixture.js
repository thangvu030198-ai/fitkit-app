/* FIX-MAC12 (web v125) — kịch bản chung web + app Flutter: CHUỖI NGÀY / số buổi theo ngày / Tổng kết tháng / khối lượng tuần chỉ tính buổi
   HỢP LỆ (cùng luật Thành tích v124). Dùng lại 6 kịch bản lưu THẬT của fixm11-fixture.js (FKHyrox.saveWorkoutResult / saveRaceResult +
   buổi Gym đủ bài) rồi đọc các nơi đếm. App Flutter sinh golden: tools/gen_golden_fixm12.js → app/test/golden/web_golden_fixm12.json. */
"use strict";
const F11 = require("./fixm11-fixture");
function read(app){
  return app.evj(`(()=>{ const A = FKAch, T = FKTP, w = T.weekRange(0);
    const fin = A.countedFinDates ? A.countedFinDates(state).slice().sort() : null;   // null = cây cũ (≤ v124) chưa có hàm chung
    const logs = A.countedLogs ? A.countedLogs(state, T.store().log).map(e=> String(e.id)).sort() : null;
    return { fin, logs, streak: calcStreak(), tipsStreak: FKTips.build(new Date()).streak,
      month: T.monthStats(T.store().log, "2026-12").count, monthBest: T.monthStats(T.store().log, "2026-12").bestStreak,
      week: T.weekVolume(w.from, w.to).sessions }; })()`);
}
module.exports = { NOW: F11.NOW, SCEN: F11.SCEN, setup: F11.setup, dump: F11.dump, read };
