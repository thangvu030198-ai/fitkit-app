/* FIX-MAC13 (web v126) — kịch bản chung web + app Flutter: LUẬT 70%. Buổi Gym / Hyrox tập DỞ chỉ được tính (chuỗi ngày, số buổi tuần,
   XP, huy hiệu, lịch tuần) khi đạt ÍT NHẤT 70% (done·10 ≥ total·7); dưới 70% chỉ lưu Nhật ký. Buổi Gym TRƯỚC RULE70_FROM (17/12/2026 = ngày phát hành v126)
   giữ cách tính cũ (≥ 1 bài) để người dùng cũ không bị trừ. Lưu bằng HÀM THẬT (FKHyrox.saveWorkoutResult / saveRaceResult, app.js
   updateFinishedDates) hoặc ghi đúng dữ liệu web cũ (finishedDates khi đó đòi đủ mọi bài) rồi đọc mọi nơi đếm.
   App Flutter sinh golden từ chính hàm web qua tệp này: tools/gen_golden_fixm13.js → app/test/golden/web_golden_fixm13.json. */
"use strict";
const NOW = "2026-12-18T09:00";   // thứ Sáu
const T = d=> new Date(d).getTime();
const DKS = ["CN","T2","T3","T4","T5","T6","T7"];
/* giáo án Gym p13: mỗi ngày 6 bài, uid "<dk>-u1".."<dk>-u6" */
/* "g": buổi Gym [g, ngày, số bài xong, ghi finishedDates: "upd" = app.js updateFinishedDates thật (luật mới) | "old" = luật cũ (đủ 6/6 mới ghi)]
   "w": buổi tập Hyrox 3D [w, sessionId, tên, lúc bắt đầu, giây, partial, workSteps, splits]
   "r": mô phỏng race [r, lúc bắt đầu, giây, partial, legsDone] */
const S = (n, extra)=> Array.from({ length: n }, (_, i)=> Object.assign({ type: "exercise", key: "burpee", name: "Burpee", sec: 60, target: { reps: 10 }, round: i + 1, rounds: n }, extra || {}));
const AM = (sec, cut)=> [Object.assign({ type: "run", key: "run", name: "Chạy", sec, target: { m: 400 }, round: 1, rounds: 1, amrapRounds: 3 }, cut ? { cut: true } : {})];
const SCEN = [
  { id: "gym-1of6", note: "Gym 1/6 bài (mac13 A) → không tính ở đâu cả, vẫn lưu Nhật ký", ops: [["g", "2026-12-17", 1, "upd"]] },
  { id: "gym-4of6", note: "Gym 4/6 = 66,7% → không tính", ops: [["g", "2026-12-17", 4, "upd"]] },
  { id: "gym-5of6", note: "Gym 5/6 = 83% → tính (finishedDates ghi bằng updateFinishedDates mới)", ops: [["g", "2026-12-17", 5, "upd"]] },
  { id: "gym-6of6", note: "Gym đủ 6/6 → tính", ops: [["g", "2026-12-17", 6, "upd"]] },
  { id: "gym-old-1of6", note: "Gym 1/6 ngày 10/12 (trước luật) → giữ cách tính cũ: vẫn tính (không trừ XP)", ops: [["g", "2026-12-10", 1, "old"]] },
  { id: "gym-old-5of6", note: "Gym 5/6 ngày 11/12, finishedDates cũ chưa ghi (luật cũ đòi 6/6) → cộng bù vào chuỗi", ops: [["g", "2026-12-11", 5, "old"]] },
  { id: "gym-1216-1of6", note: "Gym 1/6 ngày 16/12 (web v125 lúc chờ phát hành, ngày cuối TRƯỚC RULE70_FROM 17/12) → giữ cách tính cũ: vẫn tính", ops: [["g", "2026-12-16", 1, "old"]] },
  { id: "amrap-75", note: "AMRAP 20 kết thúc sớm ở 15:00 (75%) → tính, vẫn ghi (kết thúc sớm)", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-17T08:00", 900, true, 1, AM(900, true)]] },
  { id: "amrap-50", note: "AMRAP 20 kết thúc sớm ở 10:00 (50%) → không tính", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-17T08:00", 600, true, 1, AM(600, true)]] },
  { id: "amrap-unknown", note: "AMRAP không có trong kho (không tra được thời lượng) 15:00 → không tính", ops: [["w", "custom-amrap", "AMRAP tự soạn", "2026-12-17T08:00", 900, true, 1, AM(900, true)]] },
  { id: "steps-7of10", note: "buổi 10 bước tập, xong 7 (bước 8 dở theo mét) → 70% → tính", ops: [["w", "sk-intro-a", "Làm quen trạm A", "2026-12-17T08:00", 1500, true, 10, S(7).concat(S(1, { target: { m: 500 }, cut: true }))]] },
  { id: "steps-6of10", note: "buổi 10 bước tập, xong 6 + 1 bước nghỉ → 60% → không tính (bước nghỉ không đếm)", ops: [["w", "sk-intro-a", "Làm quen trạm A", "2026-12-17T08:00", 1400, true, 10, S(6).concat([{ type: "rest", key: "rest", name: "Nghỉ", sec: 60, target: { sec: 60 }, round: 1, rounds: 1 }])]] },
  { id: "timed-cut-80", note: "10 bước, xong 6 + bước theo giây dở ở 80% (48/60 s) → 7/10 → tính", ops: [["w", "sk-intro-a", "Làm quen trạm A", "2026-12-17T08:00", 1400, true, 10, S(6).concat(S(1, { target: { sec: 60 }, sec: 48, cut: true }))]] },
  { id: "race-12", note: "mô phỏng race kết thúc sớm sau 12/16 chặng → tính", ops: [["r", "2026-12-17T08:00", 3000, true, 12]] },
  { id: "race-11", note: "mô phỏng race kết thúc sớm sau 11/16 chặng → không tính", ops: [["r", "2026-12-17T08:00", 2800, true, 11]] },
  { id: "early-plus-gym16", note: "AMRAP lưu sớm 37 s + Gym 1/6 cùng ngày (mac13 A, ghi chú countedFinDates) → ngày KHÔNG tính", ops: [["w", "en-amrap-20", "AMRAP 20", "2026-12-17T07:00", 37, true, 1, AM(37, true)], ["g", "2026-12-17", 1, "upd"]] },
  { id: "hx-full-plus-gym16", note: "Hyrox trọn + Gym 1/6 cùng ngày → ngày vẫn tính (Gym 1/6 không gỡ ngày khỏi finishedDates), 1 buổi", ops: [["w", "sk-intro-a", "Làm quen trạm A", "2026-12-17T07:00", 1800, false, 4, S(4)], ["g", "2026-12-17", 1, "upd"]] },
];
const J = JSON.stringify;
function setup(app, sc){
  app.setNow(NOW);
  app.run(`(()=>{ state.sessions = []; state.workoutLog = {}; state.finishedDates = []; state.trainingPro = { log: [] }; FKTP.store().log = state.trainingPro.log;
    state.achievements = { earned: {}, quick: [], firstSeen: "2026-12-01" }; state.setHist = {}; state.setLog = {};
    const DKS = ${J(DKS)}, days = {};
    DKS.forEach(dk=>{ days[dk] = { title: "Toàn thân " + dk, intensity: "Vừa", duration: 45, items: [1,2,3,4,5,6].map(i=> ({ uid: dk + "-u" + i, exerciseId: "squat", sets: 3, reps: "10", rest: 60 })) }; });
    state.plans = state.plans || {}; state.plans.p13 = { id: "p13", name: "Gym 6 bài", sport: "gym", days }; state.activePlanId = "p13";
    const W = ${J(SCEN.find(x=> x.id === sc.id) ? sc.ops : [])}, T = ${T.toString()};
    W.forEach(o=>{
      if(o[0] === "w") FKHyrox.saveWorkoutResult({ sessionId: o[1], name: o[2], startedAt: T(o[3]), totalSec: o[4], partial: o[5], finishedAt: T(o[3]) + o[4] * 1000,
        workSteps: o[6], stepsDone: o[7].filter(x=> !x.cut).length, steps: o[7].length, splits: o[7], amrap: o[7].some(x=> x.amrapRounds != null) ? { rounds: 3, blocks: 3 } : null });
      else if(o[0] === "r") FKHyrox.saveRaceResult({ startedAt: T(o[1]), totalSec: o[2], partial: o[3], legsDone: o[4], finishedAt: T(o[1]) + o[2] * 1000,
        splits: Array.from({ length: o[4] }, (_, i)=> ({ type: i % 2 ? "station" : "run", idx: Math.floor(i / 2) + 1, sec: 180, targetSec: 240 })) });
      else if(o[0] === "g"){
        const d = o[1], dk = DKS[new Date(d + "T12:00").getDay()], fin = T(d + "T18:00"), ids = [1,2,3,4,5,6].slice(0, o[2]).map(i=> dk + "-u" + i);
        const prev = state.workoutLog[d];
        state.workoutLog[d] = Object.assign({ dayKey: dk, completedExerciseIds: ids, finishedAt: fin }, prev && prev.earlier ? { earlier: prev.earlier } : {});
        FKTP.store().log.push({ id: "tpg" + fin, sid: "s" + fin, date: d, dayKey: dk, planId: "p13", planName: "Gym 6 bài", title: "Toàn thân " + dk,
          completed: o[2], total: 6, volume: 1000 * o[2], sets: 3 * o[2], reps: 30 * o[2], startedAt: fin - 2400000, endedAt: fin, dur: 2400, exercises: [] });
        if(o[3] === "upd") updateFinishedDates(d);
        else if(o[3] === "old" && o[2] >= 6 && !state.finishedDates.includes(d)) state.finishedDates.push(d);
      }
    });
    state.finishedDates.sort(); })()`);
}
/* dữ liệu đếm (để app chạy lại trên CÙNG dữ liệu) */
function dump(app){
  return app.evj(`(()=>{ const st = { sessions: state.sessions, finishedDates: state.finishedDates, workoutLog: state.workoutLog, trainingPro: { log: FKTP.store().log },
      achievements: state.achievements, setHist: state.setHist || {}, setLog: state.setLog || {}, plans: { p13: state.plans.p13 }, activePlanId: state.activePlanId };
    return JSON.parse(JSON.stringify(st)); })()`);
}
/* kết quả chấm của web ở MỌI nơi đếm */
function read(app){
  return app.evj(`(()=>{ const A = FKAch, ev = A.evaluate(state, new Date()), s1 = ev.badges.find(b=> b.id === "s1"), byId = {};
    (state.sessions || []).forEach(x=>{ if(x && x.id) byId[x.id] = x; });
    const days = ["2026-12-10", "2026-12-11", "2026-12-17"];
    return { fin: A.countedFinDates(state).slice().sort(), rawFin: state.finishedDates.slice().sort(),
      logs: A.countedLogs(state).map(e=> String(e.id)).sort(),
      counted: (state.sessions || []).map(x=> A.isCountedSession(x)),   // ≤ v125 có hàm nhưng luật cũ
      prog: A.sessionProgress ? (state.sessions || []).map(x=> A.sessionProgress(x)) : null,   // null = cây cũ (≤ v125)
      gymDays: A.gymCountedDates ? A.gymCountedDates(state) : null,
      s1: !!s1.earned, sessions: ev.stats.sessions, xp: ev.xp.total, sessDates: ev.ctx.series.filter(x=> x.sess).map(x=> x.d),
      tipsStreak: FKTips.build(new Date()).streak,
      month: FKTP.monthStats(FKTP.store().log, "2026-12").count,
      sched: days.map(d=> FKSched.autoDoneCount ? FKSched.autoDoneCount(d) : null) }; })()`);
}
module.exports = { NOW, SCEN, setup, dump, read };
