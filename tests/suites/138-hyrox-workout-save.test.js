/* 24/11/2026 (T2) — Lưu buổi tập 3D vào lịch sử chung (sport:"hyrox", kind:"hyrox-workout") qua FKHyrox.saveWorkoutResult;
   PB trạm + pace từ bài kiểm tra → dự đoán thời gian thi; kỷ lục riêng từng buổi; chia sẻ nhãn Hyrox */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
/* chạy hết một buổi trong kho bằng lõi thật; goalSec = giây mỗi khối theo quãng/reps */
const PLAY = (id, goalSec, extra)=> `(function(){ var C = FKHyroxWorkoutCore, S = FKHyroxSessions, x = S.byId(${JSON.stringify(id)}), p = FKHyrox.getProfile();
  var s = C.create(x, { division:p.division, gender:p.gender, fill: S.filler(p.division, p.gender) }), t = 1795400000000; C.begin(s, t, 0);
  for(var g = 0; g < 500 && s.phase === "live"; g++){ var st = C.cur(s);
    if(st.mode === "goal"){ t += ${goalSec} * 1000; C.complete(s, t); }
    else if(st.mode === "amrap"){ for(var k = 0; k < ${extra || 0}; k++){ C.complete(s, t + (k + 1) * 1000); } t += st.dur * 1000; C.tick(s, t); }
    else { t += st.dur * 1000; C.tick(s, t); } }
  return C.buildResult(s); })()`;
module.exports = {
  name: "Hyrox — lưu buổi tập 3D: lịch sử, PB từ bài kiểm tra, dự đoán, kỷ lục buổi, chia sẻ",
  area: "hyrox/hyrox-core.js (saveWorkoutResult, shareWorkout), training-pro.js (thẻ chia sẻ)",
  async define(t){
    const app = await t.app();
    await toHyrox(app);
    app.run(read("hyrox/hyrox-workout-core.js"), "hyrox/hyrox-workout-core.js");
    t.test("HW-01: lưu vào state.sessions (sport hyrox, kind hyrox-workout) + ngày tập + nhật ký buổi tập (lọc theo bộ môn); JSON thuần", ()=>{
      const r = app.evj(`(function(){ var res = ${PLAY("cr-4x1k", 300)}, id = FKHyrox.saveWorkoutResult(res), s = state.sessions[state.sessions.length - 1], L = FKTP.store().log, e = L[L.length - 1];
        return { id:id, sid:s.id, sport:s.sport, kind:s.kind, total:s.totalSec, w:s.workout.splits.length, sessionId:s.sessionId, fin: state.finishedDates.indexOf(s.date) >= 0,
          log:{ sport:e.sport, kind:e.kind, title:e.title, planName:e.planName, dur:e.dur, hx:e.hx, total:e.total, completed:e.completed }, in: fkLogInSport(e), sum: FKHyrox.lastWorkoutSummary }; })()`);
      assert.equal(r.id, r.sid); assert.equal(r.sport, "hyrox"); assert.equal(r.kind, "hyrox-workout"); assert.equal(r.sessionId, "cr-4x1k");
      assert.equal(r.total, 2400); assert.equal(r.w, 8); assert.equal(r.fin, true);
      assert.equal(r.log.sport, "hyrox"); assert.equal(r.log.kind, "hyrox-workout"); assert.equal(r.log.planName, "Hyrox"); assert.match(r.log.title, /Chạy sau trạm/);
      assert.deepEqual(r.log.hx, { run:1200, station:1200, km:4, rounds:0 }); assert.equal(r.log.total, 8); assert.equal(r.log.completed, 8); assert.equal(r.in, true);
      assert.equal(r.sum.count, 0); assert.equal(r.sum.newBest, false, "lần đầu không gọi là kỷ lục");
      assert.doesNotThrow(()=> JSON.parse(app.ev(`JSON.stringify(state)`)));
    });
    t.test("HW-02: chạy sau trạm có 4 × 1 km → pace 1 km cập nhật; trạm ĐỦ cự ly thi (row 1000 m, farmers 200 m, lunge 100 m, BBJ 80 m) → PB trạm", ()=>{
      const h = app.evj(`FKHyrox.store()`);
      assert.equal(h.runPaceSec, 300);
      for(const k of ["row", "farmers_carry", "sandbag_lunge", "burpee_broad_jump"]) assert.equal(h.stationPB[k], 300, k);
      assert.equal(h.stationPB.wall_ball, undefined, "trạm không có trong buổi → không có PB");
    });
    t.test("HW-03: lần 2 nhanh hơn → 'kỷ lục buổi'; so lần trước đúng; buổi dở (partial) không tính kỷ lục", ()=>{
      const a = app.evj(`(function(){ FKHyrox.saveWorkoutResult(${PLAY("cr-4x1k", 280)}); return FKHyrox.lastWorkoutSummary; })()`);
      assert.equal(a.newBest, true); assert.equal(a.prevSec, 2400); assert.equal(a.bestSec, 2400); assert.equal(a.count, 1);
      const b = app.evj(`(function(){ var r = ${PLAY("cr-4x1k", 200)}; r.partial = true; FKHyrox.saveWorkoutResult(r); return { s: FKHyrox.lastWorkoutSummary, title: state.sessions[state.sessions.length - 1].title }; })()`);
      assert.equal(b.s.newBest, false); assert.match(b.title, /kết thúc sớm/);
      assert.equal(app.ev(`FKHyrox.store().stationPB.row`), 200, "buổi dở vẫn nhận PB trạm cho split làm ĐỦ cự ly (không bị cắt ngang)");
    });
    t.test("HW-04: BÀI KIỂM TRA → PB trạm + pace → dự đoán thời gian thi xuất hiện (cần pace + ≥ 4 PB); kiểm tra 1 km / 5 km cập nhật pace", ()=>{
      const r = app.evj(`(function(){ var out = {};
        FKHyrox.saveWorkoutResult(${PLAY("t-ski", 250)}); out.ski = FKHyrox.lastWorkoutSummary;
        FKHyrox.saveWorkoutResult(${PLAY("t-wb", 330)}); out.wb = FKHyrox.lastWorkoutSummary;
        FKHyrox.saveWorkoutResult(${PLAY("t-1k", 270)}); out.k1 = FKHyrox.lastWorkoutSummary; out.pace1 = FKHyrox.store().runPaceSec;
        FKHyrox.saveWorkoutResult(${PLAY("t-5k", 1500)}); out.pace5 = FKHyrox.store().runPaceSec;
        out.pb = FKHyrox.getProfile().stationPB; out.pred = FKHyrox.predict(); out.log = FKTP.store().log.slice(-4).map(function(e){ return e.prs; }); return out; })()`);
      assert.deepEqual(r.ski.newPB.stations, ["skierg"]); assert.equal(r.pb.skierg, 250); assert.equal(r.pb.wall_ball, 330);
      assert.ok(r.wb.predictAfter > 0, "đủ pace + ≥ 4 PB → có dự đoán");
      assert.equal(r.k1.newPB.run, true); assert.equal(r.pace1, 270); assert.equal(r.pace5, 300, "5 km 25:00 → 5:00/km");
      assert.ok(r.pred.sec > 0); assert.ok(r.log[0].some(p=> /PB trạm mới/.test(p.text)));
    });
    t.test("HW-05: AMRAP lưu số vòng; lần sau nhiều vòng hơn → kỷ lục buổi", ()=>{
      const a = app.evj(`(function(){ FKHyrox.saveWorkoutResult(${PLAY("en-amrap-20", 60, 15)}); var s = state.sessions[state.sessions.length - 1]; return { am: s.workout.amrap, sum: FKHyrox.lastWorkoutSummary, hx: FKTP.store().log.slice(-1)[0].hx }; })()`);
      assert.deepEqual(a.am, { rounds:5, blocks:0 }); assert.equal(a.hx.rounds, 5);
      const b = app.evj(`(function(){ FKHyrox.saveWorkoutResult(${PLAY("en-amrap-20", 60, 19)}); return FKHyrox.lastWorkoutSummary; })()`);
      assert.equal(b.newBest, true); assert.equal(b.prevRounds, 5);
    });
    t.test("HW-06: chia sẻ = thẻ tổng kết sẵn có (training-pro) có nhãn Hyrox + ô số liệu buổi tập; không có thẻ → câu chữ có #Hyrox; dữ liệu bẩn không vỡ", ()=>{
      const r = app.evj(`(function(){ var id = state.sessions[state.sessions.length - 1].id, got = null, o = FKTP.openShareCard; FKTP.openShareCard = function(e){ got = { sport:e.sport, kind:e.kind, planName:e.planName, hx:e.hx }; };
        var how = FKHyrox.shareWorkout(id); FKTP.openShareCard = o; return { how:how, got:got, label: FKTP.shareSportLabel(got), txt: FKHyrox.workoutShareText({ name:"Test", totalSec:600, division:"open", gender:"male", amrap:{ rounds:6 } }) }; })()`);
      assert.equal(r.how, "card"); assert.equal(r.got.sport, "hyrox"); assert.equal(r.got.kind, "hyrox-workout"); assert.match(r.label, /Hyrox/);
      assert.match(r.txt, /#Hyrox/); assert.match(r.txt, /6 vòng AMRAP/);
      assert.match(read("training-pro.js"), /sum\.kind === "hyrox-workout" && sum\.hx/);
      assert.doesNotThrow(()=> app.ev(`FKHyrox.saveWorkoutResult({ splits:[null, 5, { type:"<b>", sec:"x", target:"y" }], totalSec:"abc", name:"<script>" })`));
      assert.ok(!/<script>/.test(app.ev(`state.sessions[state.sessions.length - 1].title`)));
    });
  }
};
