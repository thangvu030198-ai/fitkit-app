/* 23/11/2026 (H3) — GHÉP H1 + H2 với MODULE THẬT: chọn Hyrox → nạp động module race → chạy đủ 16 chặng (máy trạng thái thật)
   → lưu qua FKHyrox.saveRaceResult → thấy ở lịch sử / PB / trang chủ / nhật ký → về Fitness mọi thứ như cũ. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
/* chạy đủ race bằng máy trạng thái thật; trả kết quả buildResult. step = giây mỗi km; có nhập nhanh ở trạm 2, bỏ "tới trạm" ở trạm 3 */
const RUN_FULL = (runSec, stSec)=> `(function(){ var C = FKHyroxRaceCore, s = C.create(Object.assign(FKHyrox.getProfile(), { planId: FKHyrox.store().planId })), t = 1795400000000; C.start(s, t);
  for(var i = 1; i <= 8; i++){ t += ${runSec} * 1000; C.completeLeg(s, t); if(i !== 3){ t += 30000; C.arriveStation(s, t); } if(i === 2) C.setStationValue(s, 4); t += ${stSec} * 1000; C.completeLeg(s, t); }
  return C.buildResult(s); })()`;
module.exports = {
  name: "Hyrox — ghép đầu-cuối: Mô phỏng race (module thật) → lưu → lịch sử / PB / trang chủ → về Fitness",
  area: "hyrox/hyrox-core.js, hyrox/hyrox-race.js, hyrox/hyrox-race-core.js, hyrox/hyrox-home.js, sport-picker.js",
  async define(t){
    const app = await t.app();
    const gymPlan = app.ev(`state.activePlanId`);
    const { log } = await toHyrox(app);
    t.test("HI-01: bấm Mô phỏng race → nạp đúng 3 file race (css, core, ui) THẬT, không lỗi; mở màn = sheet toàn màn hình của app trong #app-shell", async ()=>{
      const ok = await app.ev(`FKHyrox.openRace(null)`); await app.settle(10);
      assert.equal(ok, true); assert.deepEqual(app.loadErrors, []);
      assert.deepEqual(log.slice(-3), ["hyrox/hyrox-race.css", "hyrox/hyrox-race-core.js", "hyrox/hyrox-race.js"]);
      assert.equal(app.ev(`typeof FKHyroxRaceCore.completeLeg + typeof FKHyroxRace.open`), "functionfunction");
      const cls = app.ev(`document.getElementById("fkHyroxRace").className`);
      assert.match(cls, /sheet-backdrop/); assert.match(cls, /hr-root/);
      const st = app.evj(`(function(){ var s = FKHyroxRace._state(); return { d:s.division, g:s.gender, t:s.targetSec, ph:s.phase }; })()`);
      assert.deepEqual(st, { d:"open", g:"male", t:5400, ph:"setup" });
    });
    t.test("HI-02: nút Back (fkHandleBack) — màn race xử lý trước: ở bước chọn cách đo thì đóng màn; chuỗi bọc không vòng lặp khi mở lại nhiều lần", async ()=>{
      assert.equal(app.ev(`fkHandleBack()`), true);
      assert.equal(app.ev(`FKHyroxRace.isOpen()`), false);
      for(let i = 0; i < 3; i++){ app.ev(`FKHyroxRace.open({})`); assert.equal(app.ev(`fkHandleBack()`), true); }
      assert.equal(app.ev(`FKHyroxRace.isOpen()`), false);
      assert.equal(typeof app.ev(`fkHandleBack()`), "boolean", "đóng rồi → trả về hành vi gốc của app, không ném lỗi");
    });
    t.test("HI-03: đủ 16 chặng → lưu vào state.sessions (sport hyrox, kind hyrox-race), split giữ key / nameVi / entered / est, method 'manual'", ()=>{
      const r = app.evj(`(function(){ var res = ${RUN_FULL(300, 240)}; var x = FKHyroxRace._saveResult(res); var s = state.sessions[state.sessions.length - 1];
        return { x:x, n: state.sessions.length, sport:s.sport, kind:s.kind, total:s.totalSec, partial:s.partial, method:s.race.method, splits:s.race.splits, planId:s.planId, hxPlan: FKHyrox.store().planId, fin: state.finishedDates.indexOf(s.date) >= 0 }; })()`);
      assert.equal(r.x.savedTo, "history"); assert.equal(r.x.id, app.ev(`state.sessions[state.sessions.length - 1].id`));
      assert.equal(r.sport, "hyrox"); assert.equal(r.kind, "hyrox-race"); assert.equal(r.partial, false); assert.equal(r.fin, true);
      assert.equal(r.method, "manual", "máy chạy bộ không nhập tốc độ = bấm tay");
      assert.equal(r.planId, r.hxPlan);
      assert.equal(r.splits.length, 24); assert.equal(r.total, 8 * 300 + 7 * 270 + 240);
      const st2 = r.splits.find(s=> s.type === "station" && s.idx === 2), st5 = r.splits.find(s=> s.type === "station" && s.idx === 5), rox3 = r.splits.find(s=> s.type === "roxzone" && s.idx === 3), rox1 = r.splits.find(s=> s.type === "roxzone" && s.idx === 1);
      assert.equal(st2.key, "sled_push"); assert.equal(st2.nameVi, "Đẩy xe trượt"); assert.equal(st2.entered, 4); assert.equal(st2.enteredUnit, "lượt");
      assert.equal(st5.key, "row"); assert.equal(st5.entered, undefined);
      assert.equal(rox3.est, true, "không chạm 'tới trạm' → roxzone ước lượng"); assert.equal(rox1.est, undefined); assert.equal(rox1.sec, 30);
    });
    t.test("HI-04: PB tổng + PB 8 trạm + pace cập nhật; tổng kết báo PB mới; trang chủ, Kỷ lục và nhật ký buổi tập thấy kết quả", ()=>{
      const r = app.evj(`({ h: FKHyrox.store(), sum: FKHyrox.lastRaceSummary, mid: FKHyroxHome.midHTML(), top: FKHyroxHome.topHTML(), rec: FKHyroxHome.recordsHTML(),
        log: (function(){ var L = FKTP.store().log, e = L[L.length - 1]; return { sport:e.sport, title:e.title, planName:e.planName, dur:e.dur, id:e.id }; })(), in: fkLogInSport(FKTP.store().log[FKTP.store().log.length - 1]) })`);
      assert.equal(r.h.racePB, 4530); assert.equal(Object.keys(r.h.stationPB).length, 8); assert.equal(r.h.stationPB.row, 240); assert.equal(r.h.runPaceSec, 300);
      assert.equal(r.sum.newPB.total, true); assert.equal(r.sum.newPB.stations.length, 8); assert.equal(r.sum.prevTotalSec, 0);
      assert.equal((r.mid.match(/hx-cell has/g) || []).length, 8); assert.match(r.mid, /5:00 \/km/);
      assert.match(r.top, /1:15:30/); assert.match(r.rec, /1:15:30/); assert.match(r.rec, /Các lần mô phỏng race/);
      assert.equal(r.log.sport, "hyrox"); assert.match(r.log.title, /Mô phỏng race · Open Nam/); assert.equal(r.log.planName, "Hyrox"); assert.equal(r.log.dur, 4530); assert.equal(r.in, true);
    });
    t.test("HI-05: lần 2 chậm hơn → không PB tổng, 'lần trước' đúng; lần 3 nhanh hơn → PB mới", ()=>{
      const a = app.evj(`(function(){ FKHyroxRace._saveResult(${RUN_FULL(320, 250)}); return { s: FKHyrox.lastRaceSummary, pb: FKHyrox.store().racePB }; })()`);
      assert.equal(a.s.newPB.total, false); assert.equal(a.s.prevTotalSec, 4530); assert.equal(a.pb, 4530); assert.deepEqual(a.s.newPB.stations, []);
      const b = app.evj(`(function(){ var x = FKHyroxRace._saveResult(${RUN_FULL(290, 230)}); return { x:x, pb: FKHyrox.store().racePB }; })()`);
      assert.equal(b.x.newTotal, true); assert.equal(b.x.prevTotalSec, 4530); assert.equal(b.pb, 8 * 290 + 7 * 260 + 230);
    });
    t.test("HI-06: buổi race dở trong localStorage → khởi động ở Hyrox tự nạp module và hỏi khôi phục; Back ở hộp hỏi = đóng, buổi dở còn nguyên", async ()=>{
      app.ev(`(function(){ var C = FKHyroxRaceCore, s = C.create({}); C.start(s, Date.now() - 400000); C.completeLeg(s, Date.now() - 90000); C.save(localStorage, s, Date.now()); })()`);
      assert.ok(app.ev(`localStorage.getItem("fk_hyrox_race_v1")`));
      assert.equal(app.ev(`FKHyroxRace.resumeIfAny()`), true);
      assert.equal(app.ev(`FKHyroxRace.isActive()`), true);
      assert.equal(app.ev(`FKHyroxRace._state().leg`), 1);
      assert.equal(app.ev(`fkHandleBack()`), true);
      assert.equal(app.ev(`FKHyroxRace.isOpen()`), false);
      assert.ok(app.ev(`localStorage.getItem("fk_hyrox_race_v1")`), "buổi dở chưa bị xoá");
      app.ev(`localStorage.removeItem("fk_hyrox_race_v1")`);
    });
    t.test("HI-07: về Fitness — giáo án Gym trở lại, thẻ Hyrox biến mất, buổi race KHÔNG lẫn vào số liệu Gym, dữ liệu Hyrox còn nguyên", async ()=>{
      await app.ev(`FKSport.set("fitness")`); await app.settle(10);
      assert.equal(app.ev(`state.activePlanId`), gymPlan);
      assert.equal(app.ev(`document.documentElement.getAttribute("data-hx-on")`), null);
      assert.equal(app.ev(`FKHyrox.active()`), false);
      const r = app.evj(`({ n: state.sessions.filter(function(s){ return s.sport === "hyrox"; }).length, pb: state.hyrox.racePB, inGym: FKTP.store().log.filter(function(e){ return e.sport === "hyrox" && fkLogInSport(e); }).length, sport: fkSportNow() })`);
      assert.equal(r.n, 3); assert.equal(r.pb, 4370); assert.equal(r.inGym, 0, "nhật ký Fitness không hiện buổi Hyrox"); assert.notEqual(r.sport, "hyrox");
    });
  }
};
