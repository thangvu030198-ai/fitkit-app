/* 23/11/2026 — Hyrox race: hoàn tác + khôi phục sau khi tắt app (localStorage fk_hyrox_race_v1) */
"use strict";
const { assert } = require("../lib/framework");
const C = require("../../hyrox/hyrox-race-core.js");
const T0 = 1795400000000;
function mem(){ const m = {}; return { getItem:k=> k in m ? m[k] : null, setItem(k, v){ m[k] = String(v); }, removeItem(k){ delete m[k]; }, _m:m }; }
module.exports = {
  name: "Hyrox race: hoàn tác và khôi phục",
  area: "hyrox/hyrox-race-core.js",
  async define(t){
    t.test("HXU-01: hoàn tác 'xong km' trong vài giây → quay lại km đó, đồng hồ chạy tiếp như chưa bấm", ()=>{
      const s = C.create({}); C.start(s, T0);
      C.completeLeg(s, T0 + 200000);
      assert.equal(s.phase, "station"); assert.ok(C.canUndo(s, T0 + 203000));
      assert.ok(C.undo(s, T0 + 203000));
      assert.equal(s.phase, "run"); assert.equal(s.leg, 0); assert.equal(s.splits.length, 0);
      assert.equal(C.legMs(s, T0 + 203000), 203000);
      assert.equal(C.completeLeg(s, T0 + 310000).sec, 310);
    });
    t.test("HXU-02: quá hạn hoàn tác → không hoàn tác được", ()=>{
      const s = C.create({}); C.start(s, T0); C.completeLeg(s, T0 + 200000);
      assert.equal(C.undo(s, T0 + 200000 + C.UNDO_MS + 1), false);
      assert.equal(s.phase, "station"); assert.equal(s.undo, null);
    });
    t.test("HXU-03: hoàn tác 'xong trạm' giữ nguyên roxzone và giờ trạm", ()=>{
      const s = C.create({}); C.start(s, T0); C.completeLeg(s, T0 + 300000); C.arriveStation(s, T0 + 330000);
      C.completeLeg(s, T0 + 500000); assert.equal(s.phase, "run"); assert.equal(s.leg, 2);
      assert.ok(C.undo(s, T0 + 502000));
      assert.equal(s.phase, "station"); assert.equal(s.stationPhase, "work"); assert.equal(s.leg, 1);
      assert.equal(C.workMs(s, T0 + 502000), 172000); assert.equal(C.roxMs(s, T0 + 502000), 30000);
      assert.equal(s.splits.length, 1);
    });
    t.test("HXU-04: lưu → 'tắt app' 10 phút → khôi phục: thời gian tính theo mốc Date.now()", ()=>{
      const st = mem(), s = C.create({ division:"pro", gender:"female", targetSec:4800 });
      C.setMethod(s, "laps", { lapLenM: 250 }); C.start(s, T0); C.completeLeg(s, T0 + 290000); C.arriveStation(s, T0 + 320000);
      C.setStationValue(s, 400);
      assert.ok(C.save(st, s, T0 + 330000));
      assert.ok(st.getItem(C.KEY));
      const r = C.load(st, T0 + 930000);
      assert.ok(r); assert.equal(r.phase, "station"); assert.equal(r.leg, 1); assert.equal(r.method, "laps"); assert.equal(r.lapLenM, 250);
      assert.equal(r.division, "pro"); assert.equal(r.values[1], 400);
      assert.equal(C.totalMs(r, T0 + 930000), 930000); assert.equal(C.workMs(r, T0 + 930000), 610000);
      assert.equal(C.completeLeg(r, T0 + 940000).sec, 620);
    });
    t.test("HXU-05: hết hạn 20 giờ / JSON hỏng / chưa bắt đầu → không khôi phục và tự dọn key", ()=>{
      const st = mem(), s = C.create({}); C.start(s, T0); C.save(st, s, T0 + 1000);
      assert.equal(C.load(st, T0 + C.EXPIRE_MS + 1), null); assert.equal(st.getItem(C.KEY), null);
      st.setItem(C.KEY, "{hỏng"); assert.equal(C.load(st, T0), null); assert.equal(st.getItem(C.KEY), null);
      assert.equal(C.restore(JSON.stringify(C.create({})), T0), null);
      assert.equal(C.EXPIRE_MS, 20 * 3600 * 1000); assert.equal(C.KEY, "fk_hyrox_race_v1");
    });
    t.test("HXU-06: buổi đã xong / đã bỏ thì không còn trong kho", ()=>{
      const st = mem(), s = C.create({}); C.start(s, T0); C.save(st, s, T0 + 1);
      C.finishEarly(s, T0 + 5000); C.save(st, s, T0 + 5000);
      assert.equal(st.getItem(C.KEY), null);
    });
    t.test("HXU-07: khôi phục khi đang tạm dừng → vẫn đứng giờ", ()=>{
      const st = mem(), s = C.create({}); C.start(s, T0); C.pause(s, T0 + 50000); C.save(st, s, T0 + 50000);
      const r = C.load(st, T0 + 3600000);
      assert.equal(r.paused, true); assert.equal(C.totalMs(r, T0 + 3600000), 50000);
      C.resume(r, T0 + 3600000); assert.equal(C.totalMs(r, T0 + 3610000), 60000);
    });
  }
};
