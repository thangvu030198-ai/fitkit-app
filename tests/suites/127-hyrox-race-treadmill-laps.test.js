/* 23/11/2026 — Hyrox race: tự chuyển chặng theo tốc độ máy chạy bộ + đếm vòng */
"use strict";
const { assert, approx } = require("../lib/framework");
const C = require("../../hyrox/hyrox-race-core.js");
const T0 = 1795400000000;
module.exports = {
  name: "Hyrox race: máy chạy bộ (tự chuyển chặng) và đếm vòng",
  area: "hyrox/hyrox-race-core.js",
  async define(t){
    t.test("HXT-01: 12,0 km/h → 1 km = 5:00; đủ thời gian thì tick() tự xong chặng đúng mốc", ()=>{
      assert.equal(C.treadmillSecPerKm(12), 300);
      const s = C.create({}); C.setMethod(s, "treadmill", { treadmillKmh: "12,0" }); assert.equal(s.treadmillKmh, 12);
      C.start(s, T0);
      assert.equal(C.tick(s, T0 + 299000), null);
      approx(C.runProgress(s, T0 + 150000).m, 500, 0.01); assert.equal(C.runProgress(s, T0 + 150000).est, false);
      const i = C.tick(s, T0 + 300250);
      assert.equal(i.type, "run"); assert.equal(i.sec, 300); assert.equal(i.auto, "treadmill");
      assert.equal(s.phase, "station"); assert.equal(C.roxMs(s, T0 + 300250), 250);
    });
    t.test("HXT-02: app ở nền quá mốc → mở lại vẫn chốt km đúng 5:00, roxzone tính từ mốc đó", ()=>{
      const s = C.create({}); C.setMethod(s, "treadmill", { treadmillKmh: 12 }); C.start(s, T0);
      const r = C.restore(C.serialize(s, T0 + 100000), T0 + 420000);
      const i = C.tick(r, T0 + 420000);
      assert.equal(i.sec, 300); assert.equal(C.roxMs(r, T0 + 420000), 120000);
      assert.equal(C.tick(r, T0 + 421000), null, "trạm không tự chuyển");
    });
    t.test("HXT-03: không nhập tốc độ → không tự chuyển; tiến độ là ƯỚC LƯỢNG và không chạm 1000 m", ()=>{
      const s = C.create({}); C.start(s, T0);
      assert.equal(C.tick(s, T0 + 3600000), null); assert.equal(s.phase, "run");
      const p = C.runProgress(s, T0 + 3600000); assert.equal(p.est, true); assert.ok(p.m <= 990);
      assert.equal(C.buildResult(s).method, "manual");
    });
    t.test("HXT-04: tạm dừng thì mốc tự chuyển lùi theo; hoàn tác lần tự chuyển thì không tự xong lại", ()=>{
      const s = C.create({}); C.setMethod(s, "treadmill", { treadmillKmh: 10 }); C.start(s, T0);
      C.pause(s, T0 + 100000); assert.equal(C.tick(s, T0 + 900000), null);
      C.resume(s, T0 + 900000);
      assert.equal(C.tick(s, T0 + 900000 + 259000), null);
      assert.equal(C.tick(s, T0 + 900000 + 260500).sec, 360);
      assert.ok(C.undo(s, T0 + 900000 + 262000));
      assert.equal(s.phase, "run"); assert.equal(C.tick(s, T0 + 900000 + 263000), null);
      assert.equal(C.completeLeg(s, T0 + 900000 + 280000).sec, 380);
      assert.equal(s.autoOff, false);
    });
    t.test("HXT-05: giới hạn tốc độ hợp lý (3–25 km/h), nhập rỗng = tắt", ()=>{
      const s = C.create({});
      assert.equal(C.setTreadmillSpeed(s, 99), 25); assert.equal(C.setTreadmillSpeed(s, 1), 3); assert.equal(C.setTreadmillSpeed(s, ""), 0); assert.equal(C.setTreadmillSpeed(s, "abc"), 0);
    });
    t.test("HXL-01: đếm vòng 200 m → 5 lần chạm thì xong 1 km", ()=>{
      const s = C.create({}); C.setMethod(s, "laps", { lapLenM: 200 }); C.start(s, T0);
      assert.equal(C.lapsNeeded(s), 5);
      for(let i = 1; i <= 4; i++){ const r = C.tapLap(s, T0 + i * 60000); assert.equal(r.done, false); assert.equal(r.laps, i); }
      assert.equal(C.runProgress(s, T0 + 250000).m, 800);
      const r = C.tapLap(s, T0 + 305000);
      assert.equal(r.done, true); assert.equal(r.info.sec, 305); assert.equal(r.info.auto, "laps"); assert.equal(s.phase, "station");
      assert.equal(C.tapLap(s, T0 + 306000), null, "đang ở trạm thì chạm vòng không có tác dụng");
    });
    t.test("HXL-02: vòng lẻ 333 m → cần 4 vòng; km sau đếm lại từ 0; bỏ bớt 1 vòng bấm nhầm", ()=>{
      const s = C.create({}); C.setMethod(s, "laps", { lapLenM: 333 }); C.start(s, T0);
      assert.equal(C.lapsNeeded(s), 4);
      C.tapLap(s, T0 + 1000); C.tapLap(s, T0 + 2000); assert.ok(C.undoLap(s)); assert.equal(s.laps, 1);
      C.tapLap(s, T0 + 3000); C.tapLap(s, T0 + 4000); assert.equal(C.tapLap(s, T0 + 5000).done, true);
      C.completeLeg(s, T0 + 60000);
      assert.equal(s.phase, "run"); assert.equal(s.laps, 0); assert.equal(C.runProgress(s, T0 + 61000).m, 0);
      assert.equal(C.setLapLen(s, 5), 20); assert.equal(C.setLapLen(s, ""), 200);
    });
    t.test("HXL-03: đổi cách đo giữa chặng giữ số mét đã có", ()=>{
      const s = C.create({}); C.setMethod(s, "laps", { lapLenM: 200 }); C.start(s, T0);
      C.tapLap(s, T0 + 60000); C.tapLap(s, T0 + 120000);
      assert.equal(C.setMethod(s, "treadmill", { treadmillKmh: 12 }, T0 + 120000).ok, true);
      assert.equal(s.carryM, 400);
      approx(C.runProgress(s, T0 + 150000).m, 500, 0.01);
      assert.equal(C.tick(s, T0 + 120000 + 179000), null);
      assert.equal(C.tick(s, T0 + 120000 + 180100).sec, 300);
    });
  }
};
