/* 23/11/2026 — Hyrox: một kho dữ liệu, mỗi buổi có trường sport; lịch sử / thống kê / PB lọc theo bộ môn (§2) + API nội bộ (§8) */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
const RESULT = `({ startedAt: Date.now() - 5400000, totalSec: 5321, division:"open", gender:"male", method:"treadmill", targetSec: 5400, planId: null,
  splits: Array.from({ length: 8 }).flatMap((_, i)=> [{ type:"run", idx:i+1, name:"Chạy", sec:310+i, targetSec:320, value:1000, unit:"m" }, { type:"roxzone", idx:i+1, name:"Roxzone", sec:40 }, { type:"station", idx:i+1, name:"Trạm", sec:200+i*10, targetSec:240, value:1000, unit:"m" }]) })`;
module.exports = {
  name: "Hyrox — trường sport, lọc lịch sử/thống kê/PB theo bộ môn, API saveRaceResult / getProfile",
  area: "app.js, pt.js, training-pro.js, hyrox/hyrox-core.js",
  async define(t){
    t.test("HF-01: getProfile() luôn đủ khoá, có mặc định; setProfile() chuẩn hoá (mixed chỉ với doubles, mục tiêu trong khoảng)", async ()=>{
      const app = await t.app(); await toHyrox(app);
      assert.deepEqual(app.evj(`FKHyrox.getProfile()`), { division:"open", gender:"male", targetSec:5400, raceDate:"", stationPB:{}, equip:{ skierg:true, rower:true, sled:true, air_bike:true, treadmill:true, wallball:true, sandbag:true }, kit:{ kettlebell:true, dumbbell:true, barbell:true, plate:true, band:true, slamball:true, cable:true, pullbar:true, rope:true }, equipPreset:"", runPaceSec:0, raceName:"", fiveKSec:0, daysPerWeek:0, freeDays:[] });   // T5: + equip (Dụng cụ có ở phòng tập) · W1 09/12: + kit (dụng cụ nhỏ) + equipPreset (hồ sơ dụng cụ) · P0 01/12: + giải, 5 km tự khai, số buổi/tuần, ngày rảnh (thiết lập 60 giây)
      app.ev(`FKHyrox.setProfile({ division:"doubles", gender:"mixed", targetSec: 4800, raceDate:"2027-03-06" })`);
      assert.deepEqual(app.evj(`FKHyrox.getProfile()`), { division:"doubles", gender:"mixed", targetSec:4800, raceDate:"2027-03-06", stationPB:{}, equip:{ skierg:true, rower:true, sled:true, air_bike:true, treadmill:true, wallball:true, sandbag:true }, kit:{ kettlebell:true, dumbbell:true, barbell:true, plate:true, band:true, slamball:true, cable:true, pullbar:true, rope:true }, equipPreset:"", runPaceSec:0, raceName:"", fiveKSec:0, daysPerWeek:0, freeDays:[] });   // T5: + equip (Dụng cụ có ở phòng tập) · W1 09/12: + kit (dụng cụ nhỏ) + equipPreset (hồ sơ dụng cụ) · P0 01/12: + giải, 5 km tự khai, số buổi/tuần, ngày rảnh (thiết lập 60 giây)
      app.ev(`FKHyrox.setProfile({ division:"open", targetSec: 5 })`);
      const p = app.evj(`FKHyrox.getProfile()`);
      assert.equal(p.gender, "male", "mixed không hợp lệ với Open"); assert.equal(p.targetSec, 4800, "mục tiêu vô lý bị bỏ qua");
      assert.equal(app.ev(`FKHyrox.parseTime("4:35")`), 275); assert.equal(app.ev(`FKHyrox.parseTime("1:02:03")`), 3723); assert.equal(app.ev(`FKHyrox.parseTime("abc")`), 0);
      assert.equal(app.ev(`FKHyrox.fmtSec(275)`), "4:35"); assert.equal(app.ev(`FKHyrox.fmtSec(5400, true)`), "1:30:00");
    });
    t.test("HF-02: saveRaceResult() → trả id, lưu buổi sport:'hyrox' vào kho chung, cập nhật PB trạm / pace / PB race; dữ liệu thiếu không ném", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const id = app.ev(`FKHyrox.saveRaceResult(${RESULT})`);
      assert.equal(typeof id, "string"); assert.ok(id.length > 4);
      const s = app.evj(`state.sessions[state.sessions.length - 1]`);
      assert.equal(s.id, id); assert.equal(s.sport, "hyrox"); assert.equal(s.kind, "hyrox-race"); assert.equal(s.totalSec, 5321); assert.equal(s.race.splits.length, 24);
      assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
      const p = app.evj(`FKHyrox.getProfile()`);
      assert.deepEqual(p.stationPB, { skierg:200, sled_push:210, sled_pull:220, burpee_broad_jump:230, row:240, farmers_carry:250, sandbag_lunge:260, wall_ball:270 });
      assert.equal(p.runPaceSec, 314);
      const sum = app.evj(`FKHyrox.lastRaceSummary`);
      assert.equal(sum.id, id); assert.equal(sum.newPB.total, true); assert.equal(sum.newPB.stations.length, 8); assert.equal(sum.prevTotalSec, 0);
      // lần 2 chậm hơn: không phá PB; split thiếu sec bị bỏ qua
      const id2 = app.ev(`FKHyrox.saveRaceResult({ totalSec: 6000, splits:[{ type:"station", idx:1, sec:150 }, { type:"station", idx:2 }, { type:"station", idx:99, sec:5 }, null, "x"] })`);
      assert.notEqual(id2, id);
      const p2 = app.evj(`({ pb: FKHyrox.getProfile().stationPB, race: state.hyrox.racePB, sum: FKHyrox.lastRaceSummary })`);
      assert.equal(p2.pb.skierg, 150); assert.equal(p2.pb.sled_push, 210); assert.equal(p2.race, 5321, "race thiếu chặng không tính PB tổng");
      assert.deepEqual(p2.sum.newPB, { stations:["skierg"], total:false }); assert.equal(p2.sum.prevTotalSec, 5321);
      assert.doesNotThrow(()=> app.ev(`FKHyrox.saveRaceResult()`)); assert.doesNotThrow(()=> app.ev(`FKHyrox.saveRaceResult("rác")`));
      assert.doesNotThrow(()=> JSON.parse(app.ev(`JSON.stringify(state)`)));
      assert.ok(JSON.parse(app.localStorage.getItem("fitkit_state_v1")).sessions.length >= 2, "đã lưu xuống máy");
      assert.match(app.ev(`FKHyroxHome.recordsHTML()`), /1:28:41/);
    });
    t.test("HF-03: lịch sử/thống kê lọc theo bộ môn — buổi Hyrox không tính vào chuỗi/tổng buổi của Fitness và ngược lại; dữ liệu cũ (thiếu sport) = gym", async ()=>{
      const app = await t.app({ state:{ finishedDates:["2026-11-10", "2026-11-12"], workoutLog:{ "2026-11-10":{ dayKey:"T3", completedExerciseIds:["a"], finishedAt: 1 }, "2026-11-12":{ dayKey:"T5", completedExerciseIds:["a"], finishedAt: 2 } } } });
      assert.deepEqual(app.evj(`fkFinDates()`), ["2026-11-10", "2026-11-12"]);
      assert.equal(app.ev(`fkFinDates() === state.finishedDates`), true, "chưa dùng Hyrox → trả nguyên mảng (không tốn việc)");
      await toHyrox(app);
      assert.deepEqual(app.evj(`fkFinDates()`), [], "ở Hyrox: buổi gym cũ không tính");
      app.ev(`state.workoutLog["2026-11-14"] = { dayKey:"T7", completedExerciseIds:["x"], finishedAt: 3, sport:"hyrox" }; state.finishedDates.push("2026-11-14");`);
      app.ev(`FKHyrox.saveRaceResult(Object.assign(${RESULT}, { startedAt: new Date("2026-11-15T08:00").getTime() }))`);
      assert.deepEqual(app.evj(`fkFinDates()`), ["2026-11-14", "2026-11-15"]);
      assert.deepEqual(app.evj(`fkDateSports("2026-11-15")`), ["hyrox"]);
      app.ev(`goto("progress")`);
      assert.match(app.lastHtml("progress-content"), /<div class="num">2<\/div><div class="cap">Buổi đã tập/);
      await app.ev(`FKSport.set("fitness")`);
      assert.deepEqual(app.evj(`fkFinDates()`), ["2026-11-10", "2026-11-12"], "ở Fitness: không tính buổi Hyrox");
      assert.equal(app.ev(`state.finishedDates.length`), 4, "kho dữ liệu vẫn là một");
      app.ev(`goto("progress")`);
      const h = app.lastHtml("progress-content");
      assert.match(h, /<div class="num">2<\/div><div class="cap">Buổi đã tập/); assert.ok(!/Kỷ lục Hyrox/.test(h));
    });
    t.test("HF-04: buổi tập theo giáo án Hyrox → workoutLog có sport:'hyrox'; nhật ký buổi tập lọc theo bộ môn", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const r = app.evj(`(()=>{ const pl = getActivePlan(); const k = todayDayKey(); pl.days[k].items = [FKHyrox.makeItem("hx-skierg")];
        startSession(k); const rows = session.sets[session.items[0].uid]; session.startedAt = Date.now() - 600000;
        return { html: document.getElementById("sheet-content").innerHTML, hx: rows[0].hx }; })()`);
      assert.match(r.html, /data-hx-f="m"/); assert.match(r.html, /data-hx-f="t"/); assert.ok(!/data-kg="0"/.test(r.html), "bài quãng/thời gian không có ô kg × lần");
      assert.equal(r.hx.m, 1000);
      // wall ball "100 lần" cũng là trạm tính giờ: ô số lần / thời gian / kg (bóng theo hạng điền sẵn)
      const wb = app.evj(`(()=>{ const it = FKHyrox.makeItem("hx-wallball"), row = {}; return { timed: FKHyrox.timedItem(it), html: FKHyrox.setRowHTML(it, row, 0), hx: row.hx, slam: FKHyrox.timedItem(FKHyrox.makeItem("hx-slam")) }; })()`);
      assert.equal(wb.timed, true); assert.match(wb.html, /data-hx-f="n"/); assert.match(wb.html, /data-hx-f="kg"/); assert.deepEqual(wb.hx, { n:100, kg:6 });
      assert.equal(wb.slam, false, "bài bổ trợ tính lần × kg dùng ô kg × lần của Gym");
      app.ev(`(()=>{ const rows = session.sets[session.items[0].uid]; rows[0].done = true; rows[0].hx.t = "4:20"; document.getElementById("btn-session-done").click(); })()`);
      await app.settle(30);
      const s = app.evj(`({ log: state.workoutLog[todayStr()], pb: FKHyrox.getProfile().stationPB, fin: fkFinDates(), ex: state.hyrox.log["hx-skierg"], tp: (window.FKTP ? FKTP.store().log : []).map(e=> ({ id:e.id, in: fkLogInSport(e) })) })`);
      assert.equal(s.log.sport, "hyrox"); assert.deepEqual(s.pb, { skierg:260 }); assert.deepEqual(s.fin, [app.ev(`todayStr()`)]);
      assert.deepEqual(s.ex[0].sets, [{ m:1000, sec:260 }]);
      if(s.tp.length) assert.ok(s.tp.every(e=> e.in), "ở Hyrox: nhật ký hiện buổi Hyrox");
      await app.ev(`FKSport.set("fitness")`);
      assert.deepEqual(app.evj(`fkFinDates()`), []);
      if(s.tp.length) assert.ok(app.evj(`FKTP.store().log.map(e=> fkLogInSport(e))`).every(x=> !x), "ở Fitness: không hiện buổi Hyrox");
      assert.equal(app.ev(`fkLogInSport({ id:"cũ", planId:"không-có" })`), true, "buổi cũ không rõ giáo án = gym");
    });
    t.test("HF-05: chạy 1 km ghi thời gian → cập nhật pace 1 km gần nhất; chưa đủ cự ly trạm → không tính PB", async ()=>{
      const app = await t.app(); await toHyrox(app);
      app.ev(`FKHyrox.recordRows(FKHyrox.makeItem("hx-run-1k"), {}, [{ hx:{ m:"1000", t:"5:12" } }], "2026-11-20")`);
      assert.equal(app.ev(`FKHyrox.getProfile().runPaceSec`), 312);
      app.ev(`FKHyrox.recordRows(FKHyrox.makeItem("hx-row"), {}, [{ hx:{ m:"500", t:"2:05" } }], "2026-11-20")`);
      assert.deepEqual(app.evj(`FKHyrox.getProfile().stationPB`), {});
      app.ev(`FKHyrox.recordRows(FKHyrox.makeItem("hx-row"), {}, [{ hx:{ m:"1000", t:"4:40" } }, { hx:{ m:"1000", t:"4:31" } }], "2026-11-21")`);
      assert.deepEqual(app.evj(`FKHyrox.getProfile().stationPB`), { row:271 });
      assert.equal(app.ev(`state.hyrox.log["hx-row"].length`), 2);
      assert.doesNotThrow(()=> app.ev(`FKHyrox.recordRows({ custom:{ name:"Bài thường" } }, {}, [{}])`));
    });
  }
};
