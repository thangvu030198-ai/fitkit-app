/* 23/11/2026 — Hyrox race: đo 1 km ngoài trời bằng GPS (giả lập toạ độ) */
"use strict";
const { assert, approx } = require("../lib/framework");
const C = require("../../hyrox/hyrox-race-core.js");
const T0 = 1795400000000;
const LAT = 21.0285, LON = 105.8542, M_LAT = 1 / 111195;       // 1 m theo vĩ độ
const fix = (m, sec, acc, dLon)=> ({ lat: LAT + m * M_LAT, lon: LON + (dLon || 0), acc: acc == null ? 6 : acc, t: T0 + sec * 1000 });
module.exports = {
  name: "Hyrox race: GPS ngoài trời",
  area: "hyrox/hyrox-race-core.js",
  async define(t){
    t.test("HXG-01: haversine đúng trong sai số nhỏ", ()=>{
      approx(C.haversine({ lat:LAT, lon:LON }, { lat:LAT + 1000 * M_LAT, lon:LON }), 1000, 1);
    });
    t.test("HXG-02: chạy thẳng 3,3 m/s → cộng dồn; đủ 1000 m tự xong chặng", ()=>{
      const s = C.create({}); C.setMethod(s, "outdoor"); C.start(s, T0);
      let done = null, sec = 0;
      for(let m = 0; m <= 1010 && !done; m += 10){ sec = m / 3.3; const r = C.addGps(s, fix(m, sec), T0 + sec * 1000); if(r.done) done = r; }
      assert.ok(done, "phải tự xong"); assert.equal(done.info.auto, "gps"); assert.equal(s.phase, "station");
      approx(done.info.sec, 1000 / 3.3, 4);
      assert.equal(C.addGps(s, fix(1500, sec + 5), T0 + (sec + 5) * 1000).reason, "idle", "ở trạm không cộng quãng");
    });
    t.test("HXG-03: lọc nhiễu — bỏ điểm sai số lớn, rung tại chỗ, cú nhảy toạ độ", ()=>{
      const s = C.create({}); C.setMethod(s, "outdoor"); C.start(s, T0);
      assert.equal(C.addGps(s, fix(0, 0, 80), T0).reason, "accuracy");
      assert.equal(C.addGps(s, fix(0, 1), T0 + 1000).reason, "first");
      assert.equal(C.addGps(s, fix(2, 2), T0 + 2000).reason, "jitter");
      assert.equal(C.addGps(s, fix(3, 3, 25), T0 + 3000).reason, "jitter");
      assert.equal(C.addGps(s, fix(400, 4), T0 + 4000).reason, "jump");
      assert.equal(s.gpsM, 0);
      const r = C.addGps(s, fix(12, 5), T0 + 5000); assert.equal(r.reason, "ok"); approx(s.gpsM, 12, 0.2);
      assert.equal(C.runProgress(s, T0 + 5000).est, false);
    });
    t.test("HXG-04: tạm dừng rồi đi chỗ khác → không cộng quãng lúc dừng", ()=>{
      const s = C.create({}); C.setMethod(s, "outdoor"); C.start(s, T0);
      C.addGps(s, fix(0, 0), T0); C.addGps(s, fix(30, 10), T0 + 10000);
      C.pause(s, T0 + 11000);
      assert.equal(C.addGps(s, fix(60, 20), T0 + 20000).reason, "paused");
      C.resume(s, T0 + 60000);
      assert.equal(C.addGps(s, fix(200, 61), T0 + 61000).reason, "first");
      C.addGps(s, fix(230, 70), T0 + 70000);
      approx(s.gpsM, 60, 0.5);
    });
    t.test("HXG-05: GPS yếu vẫn xong được bằng nút giữ (dự phòng)", ()=>{
      const s = C.create({}); C.setMethod(s, "outdoor"); C.start(s, T0);
      C.addGps(s, fix(0, 0, 90), T0);
      const i = C.completeLeg(s, T0 + 320000); assert.equal(i.sec, 320); assert.equal(i.auto, null);
    });
  }
};
