/* FIX-MAC10 (web v123) — kịch bản chung web + app Flutter: buổi Hyrox dở (partial — "Kết thúc sớm", AMRAP lưu sớm) KHÔNG tính đã tập
   ở thẻ "Lịch tuần" của giáo án Hyrox (hyrox-p0.js doneMap) — cùng luật với lịch tuần chung (schedule.js autoDoneCount).
   App Flutter sinh golden từ chính hàm web qua tệp này: tools/gen_golden_fixm10.js → app/test/golden/web_golden_fixm10.json. */
"use strict";
const NOW = "2026-12-15T09:00";   // thứ Ba (T3) — giáo án hx-8w bắt đầu thứ Hai 14/12: T2 th-z2 · T3 sk-intro-a · T5 t-5k · T7 sk-intro-b
const START = "2026-12-14";
/* mỗi kịch bản: danh sách buổi Hyrox đã lưu (state.sessions) — [kind, sessionId, date, partial] */
const SCEN = [
  { id: "amrap-early", note: "AMRAP 20 (buổi kho, không có trong giáo án) lưu sớm hôm nay — mac10/35", sess: [["hyrox-workout", "en-amrap-20", "2026-12-15", true]] },
  { id: "amrap-full", note: "AMRAP 20 tập đủ hôm nay — buổi thay thế: tính cho ngày hôm nay (khớp theo ngày)", sess: [["hyrox-workout", "en-amrap-20", "2026-12-15", false]] },
  { id: "plan-early", note: "đúng buổi của giáo án nhưng kết thúc sớm", sess: [["hyrox-workout", "sk-intro-a", "2026-12-15", true]] },
  { id: "plan-full", note: "đúng buổi của giáo án, tập đủ", sess: [["hyrox-workout", "sk-intro-a", "2026-12-15", false]] },
  { id: "makeup", note: "tập bù buổi T2 (th-z2) vào hôm nay + AMRAP lưu sớm", sess: [["hyrox-workout", "th-z2", "2026-12-15", false], ["hyrox-workout", "en-amrap-20", "2026-12-15", true]] },
  { id: "race-early", note: "thi thử kết thúc sớm", sess: [["hyrox-race", "", "2026-12-15", true]] },
];
const J = JSON.stringify;
/* dựng state của kịch bản trong app web đã ở bộ môn Hyrox */
function setup(app, sc){
  app.setNow(NOW);
  app.run(`(()=>{ state.hyrox = { v:1 }; state.sessions = []; state.workoutLog = {}; state.finishedDates = []; state.trainingPro = { log: [] };
    Object.keys(state.plans).forEach(k=>{ if(state.plans[k].sport === "hyrox") delete state.plans[k]; });
    const p = FKHyroxPlans.use("hx-8w", null); p.startedAt = ${J(START)}; FKHyroxPlans.sync(true, true);
    ${J(sc.sess)}.forEach(([kind, sid, d, partial], i)=> state.sessions.push(kind === "hyrox-race"
      ? { id: "r" + i, sport: "hyrox", kind, date: d, partial, race: { partial, splits: [] } }
      : { id: "w" + i, sport: "hyrox", kind, date: d, sessionId: sid, partial, workout: { sessionId: sid, partial } })); })()`);
}
function read(app){
  return app.evj(`(()=>{ const W = FKHyroxP0.weekInfo(); return { planN: W.planN, doneN: W.doneN,
    list: W.list.map(d=> ({ k: d.k, sid: d.sid, done: d.done, doneSrc: d.doneSrc, missed: d.missed })),
    autoToday: FKSched.autoDoneCount(${J(NOW.slice(0, 10))}) }; })()`);
}
module.exports = { NOW, START, SCEN, setup, read };
