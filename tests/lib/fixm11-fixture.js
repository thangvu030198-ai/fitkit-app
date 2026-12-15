/* FIX-MAC11 (web v124) — kịch bản chung web + app Flutter: huy hiệu / XP chỉ tính buổi HỢP LỆ. Buổi Hyrox "kết thúc sớm" (partial — lưu
   giữa chừng, gồm AMRAP lưu sớm 37 s ở mac11) không được tặng "Bước chân đầu tiên" (+50 XP) / không tính buổi, cùng luật
   hyrox-p0.js doneMap + schedule.js autoDoneCount (v123). Lưu bằng HÀM THẬT FKHyrox.saveWorkoutResult / saveRaceResult (đúng dữ liệu
   web ghi: state.sessions + finishedDates + nhật ký buổi) rồi chấm bằng FKAch.evaluate.
   App Flutter sinh golden từ chính hàm web qua tệp này: tools/gen_golden_fixm11.js → app/test/golden/web_golden_fixm11.json. */
"use strict";
const NOW = "2026-12-15T09:00";   // thứ Ba
const T = d=> new Date(d).getTime();
/* kết quả buổi tập 3D tối giản (giống buildResult của lõi): AMRAP dừng ở 37 s → partial */
const wk = (sid, name, at, sec, partial)=> ({ sessionId: sid, name, startedAt: T(at), totalSec: sec, partial, finishedAt: T(at) + sec * 1000,
  workSteps: 4, stepsDone: partial ? 1 : 4, steps: 4, amrap: { rounds: partial ? 0 : 5, blocks: 4 },
  splits: [{ type: "exercise", key: "burpee", name: "Burpee", sec: Math.min(sec, 37), target: { reps: 10 }, round: 1, rounds: 1, amrapRounds: partial ? 0 : 5 }] });
const race = (at, sec, partial)=> ({ startedAt: T(at), totalSec: sec, partial, legsDone: 1, finishedAt: T(at) + sec * 1000, splits: [{ type: "run", idx: 1, sec, targetSec: 300 }] });
/* mỗi kịch bản: chuỗi thao tác lưu [loại, ...] — "w" buổi tập, "r" thi thử, "g" buổi Gym đủ bài (nhật ký + finishedDates như app.js) */
const SCEN = [
  { id: "amrap-early", note: "AMRAP 20 lưu sớm 37 s (mac11 D) — chưa có buổi nào khác", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-15T08:00", 37, true]] },
  { id: "amrap-full", note: "AMRAP 20 tập đủ 20 phút", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-15T08:00", 1200, false]] },
  { id: "race-early", note: "thi thử kết thúc sớm sau 60 s", ops: [["r", "2026-12-15T08:00", 60, true]] },
  { id: "early-then-full", note: "cùng ngày: AMRAP lưu sớm rồi tập đủ một buổi khác → 1 buổi", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-15T07:00", 37, true], ["w", "sk-intro-a", "Làm quen trạm A", "2026-12-15T08:00", 1800, false]] },
  { id: "early-old-full-new", note: "buổi dở hôm trước, buổi đủ hôm nay → huy hiệu đầu tiên tính ngày hôm nay", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-13T08:00", 37, true], ["w", "sk-intro-a", "Làm quen trạm A", "2026-12-15T08:00", 1800, false]] },
  { id: "early-plus-gym", note: "Hyrox lưu sớm + buổi Gym đủ bài cùng ngày → 1 buổi (Gym)", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-14T07:00", 37, true], ["g", "2026-12-14"]] },
];
const J = JSON.stringify;
function setup(app, sc){
  app.setNow(NOW);
  app.run(`(()=>{ state.sessions = []; state.workoutLog = {}; state.finishedDates = []; state.trainingPro = { log: [] };
    state.achievements = { earned: {}, quick: [], firstSeen: "2026-12-01" }; state.setHist = {}; state.setLog = {};
    const W = ${J(SCEN.find(x=> x.id === sc.id) ? sc.ops : [])}, wk = ${wk.toString()}, race = ${race.toString()}, T = ${T.toString()};
    W.forEach(o=>{
      if(o[0] === "w") FKHyrox.saveWorkoutResult(wk(o[1], o[2], o[3], o[4], o[5]));
      else if(o[0] === "r") FKHyrox.saveRaceResult(race(o[1], o[2], o[3]));
      else if(o[0] === "g"){ const fin = T(o[1] + "T18:00"); state.workoutLog[o[1]] = { dayKey: "T2", completedExerciseIds: ["a", "b"], finishedAt: fin };
        if(!state.finishedDates.includes(o[1])) state.finishedDates.push(o[1]);
        FKTP.store().log.push({ id: "tpg" + fin, sid: "tpg" + fin, date: o[1], dayKey: "T2", planId: "p1", title: "Thân trên", completed: 2, total: 2, volume: 2400, startedAt: fin - 3600000, endedAt: fin, dur: 3600, exercises: [] }); }
    }); })()`);
}
/* dữ liệu đếm (để app chạy lại trên CÙNG dữ liệu) + kết quả chấm của web */
function dump(app){
  return app.evj(`(()=>{ const st = { sessions: state.sessions, finishedDates: state.finishedDates, workoutLog: state.workoutLog, trainingPro: { log: FKTP.store().log },
      achievements: state.achievements, setHist: state.setHist || {}, setLog: state.setLog || {} };
    return JSON.parse(JSON.stringify(st)); })()`);
}
function read(app){
  return app.evj(`(()=>{ const ev = FKAch.evaluate(state, new Date()), s1 = ev.badges.find(b=> b.id === "s1");
    return { s1: !!s1.earned, s1At: s1.at || null, sessions: ev.stats.sessions, xp: ev.xp.total,
      sessDates: ev.ctx.series.filter(x=> x.sess).map(x=> x.d), early: FKAch.partialOnlyDates ? [...FKAch.partialOnlyDates(state)].sort() : null }; })()`);
}
module.exports = { NOW, SCEN, setup, dump, read };
