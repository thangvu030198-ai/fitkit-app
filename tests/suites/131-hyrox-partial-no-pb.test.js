/* 23/11/2026 (H3) — Kết thúc sớm (partial:true) KHÔNG bao giờ tạo PB tổng; trạm đã làm xong vẫn tính PB trạm */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — race kết thúc sớm: lưu là buổi dở, không tính PB tổng",
  area: "hyrox/hyrox-core.js, hyrox/hyrox-race-core.js, hyrox/hyrox-race.js",
  async define(t){
    const app = await t.app(); await toHyrox(app);
    await app.ev(`FKHyrox.loadRace().then(function(){ return 1; })`); await app.settle(10);
    t.test("HP-01: dừng ở trạm 3 → partial:true, legsDone 5, tổng = giờ thật; không racePB; PB trạm 1–2 + pace vẫn ghi", ()=>{
      const r = app.evj(`(function(){ var C = FKHyroxRaceCore, s = C.create({}), t = 1795400000000; C.start(s, t);
        for(var i = 1; i <= 2; i++){ t += 300000; C.completeLeg(s, t); t += 30000; C.arriveStation(s, t); t += 240000; C.completeLeg(s, t); }
        t += 310000; C.completeLeg(s, t); t += 50000; C.finishEarly(s, t);
        var res = C.buildResult(s), x = FKHyroxRace._saveResult(res), ss = state.sessions[state.sessions.length - 1];
        return { res:{ partial:res.partial, legs:res.legsDone, total:res.totalSec, n:res.splits.length }, x:x, ss:{ partial:ss.partial, title:ss.title, rp:ss.race.partial, legs:ss.race.legsDone }, h: FKHyrox.store(), sum: FKHyrox.lastRaceSummary,
          html: FKHyroxRace._html.summary(res, x), log: FKTP.store().log.slice(-1)[0].title, rec: FKHyroxHome.recordsHTML() }; })()`);
      assert.deepEqual(r.res, { partial:true, legs:5, total: 2 * 570 + 310 + 50, n:7 });
      assert.equal(r.x.newTotal, false); assert.equal(r.sum.newPB.total, false);
      assert.equal(r.h.racePB, undefined, "buổi dở không tạo PB tổng");
      assert.deepEqual(Object.keys(r.h.stationPB).sort(), ["skierg", "sled_push"]); assert.equal(r.h.runPaceSec, 303);
      assert.equal(r.ss.partial, true); assert.equal(r.ss.rp, true); assert.equal(r.ss.legs, 5); assert.match(r.ss.title, /kết thúc sớm/); assert.match(r.log, /kết thúc sớm/);
      assert.match(r.html, /Đã lưu buổi dở/); assert.match(r.html, /xong 5\/16 chặng/); assert.match(r.html, /không tính kỷ lục/); assert.ok(!/PB mới/.test(r.html));
      assert.match(r.rec, /<small>dở<\/small>/);
    });
    t.test("HP-02: kết quả gắn partial:true dù có đủ 16 split (dữ liệu lạ) vẫn không thành PB tổng; bản đủ sau đó mới là PB", ()=>{
      const r = app.evj(`(function(){ var C = FKHyroxRaceCore, mk = function(){ var s = C.create({}), t = 1795400000000; C.start(s, t); for(var i = 0; i < 8; i++){ t += 200000; C.completeLeg(s, t); t += 100000; C.completeLeg(s, t); } return C.buildResult(s); };
        var a = mk(); a.partial = true; FKHyrox.saveRaceResult(a); var p1 = FKHyrox.store().racePB, s1 = FKHyrox.lastRaceSummary.newPB.total;
        var b = mk(); FKHyrox.saveRaceResult(b); return { p1:p1, s1:s1, p2: FKHyrox.store().racePB, s2: FKHyrox.lastRaceSummary.newPB.total, prev: FKHyrox.lastRaceSummary.prevTotalSec }; })()`);
      assert.equal(r.p1, undefined); assert.equal(r.s1, false);
      assert.equal(r.p2, 2400); assert.equal(r.s2, true); assert.equal(r.prev, 0, "'lần trước' không lấy buổi dở");
    });
    t.test("HP-03: saveRaceResult không ném lỗi với dữ liệu thiếu / hỏng; method lạ được làm sạch", ()=>{
      const r = app.evj(`(function(){ var ids = [FKHyrox.saveRaceResult(null), FKHyrox.saveRaceResult({ splits:"x", method:"<b>!" }), FKHyrox.saveRaceResult({ totalSec:-5, splits:[{ type:"station", idx:99, sec:"abc", entered:"zz" }, null] })];
        var s = state.sessions.slice(-3); return { ids: ids.map(function(i){ return typeof i; }), m: s.map(function(x){ return x.race.method; }), sp: s[2].race.splits }; })()`);
      assert.deepEqual(r.ids, ["string", "string", "string"]); assert.deepEqual(r.m, ["manual", "b", "manual"]);
      assert.equal(r.sp.length, 1); assert.equal(r.sp[0].sec, 0); assert.equal(r.sp[0].entered, undefined); assert.equal(r.sp[0].key, undefined);
    });
  }
};
