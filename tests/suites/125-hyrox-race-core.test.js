/* 23/11/2026 — Hyrox: máy trạng thái mô phỏng race (hyrox/hyrox-race-core.js) — 16 chặng, mục tiêu, kết quả */
"use strict";
const { assert } = require("../lib/framework");
const C = require("../../hyrox/hyrox-race-core.js");
const T0 = 1795400000000;
function runAll(s, t){
  for(let i = 1; i <= 8; i++){
    t += 300000; assert.equal(C.completeLeg(s, t).type, "run");
    t += 40000; assert.ok(C.arriveStation(s, t));
    t += 240000; assert.equal(C.completeLeg(s, t).type, "station");
  }
  return t;
}
module.exports = {
  name: "Hyrox race: máy trạng thái 16 chặng",
  area: "hyrox/hyrox-race-core.js",
  async define(t){
    t.test("HXR-01: mặc định Open Nam 1:30:00; mục tiêu chặng cộng lại đúng targetSec", ()=>{
      const s = C.create({});
      assert.equal(s.division, "open"); assert.equal(s.gender, "male"); assert.equal(s.targetSec, 5400); assert.equal(s.phase, "setup");
      for(const T of [3600, 5400, 6111, 9000]){
        const g = C.targets(T);
        assert.equal(g.run*8 + g.rox*8 + g.stations.reduce((a,b)=>a+b, 0), T);
        assert.equal(g.stations.length, 8);
      }
      assert.equal(C.divisionLabel("pro", "female"), "PRO NỮ");
    });
    t.test("HXR-02: 8 × (chạy 1 km → roxzone → trạm) = 16 chặng, rồi done", ()=>{
      const s = C.create({ division:"open", gender:"male", targetSec:5400 });
      assert.ok(C.start(s, T0)); assert.equal(s.phase, "run"); assert.equal(s.leg, 0);
      const end = runAll(s, T0);
      assert.equal(s.phase, "done"); assert.equal(s.leg, 16);
      assert.equal(s.splits.filter(p=>p.type==="run").length, 8);
      assert.equal(s.splits.filter(p=>p.type==="station").length, 8);
      assert.equal(s.splits.filter(p=>p.type==="roxzone").length, 8);
      assert.equal(C.totalMs(s, end + 999999), 8 * 580000, "xong rồi thì đồng hồ đứng");
      assert.equal(C.completeLeg(s, end + 5000), null);
    });
    t.test("HXR-03: kết quả đúng dạng mục 8 (saveRaceResult), tổng = cộng các split", ()=>{
      const s = C.create({ division:"pro", gender:"female", targetSec:4800, planId:"hx-sim-week" });
      C.start(s, T0); runAll(s, T0);
      const r = C.buildResult(s);
      assert.equal(r.startedAt, T0); assert.equal(r.totalSec, 8 * 580); assert.equal(r.division, "pro"); assert.equal(r.gender, "female");
      assert.equal(r.targetSec, 4800); assert.equal(r.planId, "hx-sim-week"); assert.equal(r.method, "manual"); assert.equal(r.partial, false);
      assert.equal(r.splits.length, 24);
      const row = r.splits.find(p=> p.type === "station" && p.idx === 5);
      assert.deepEqual([row.key, row.sec, row.value, row.unit], ["row", 240, 1000, "m"]);
      assert.ok(row.targetSec > 0 && row.name);
      const rox = r.splits.find(p=> p.type === "roxzone" && p.idx === 5); assert.equal(rox.sec, 40);
      const sm = C.sums(r.splits); assert.deepEqual(sm, { run:2400, station:1920, roxzone:320 });
      JSON.parse(JSON.stringify(r));
    });
    t.test("HXR-04: roxzone tự đo; không chạm 'tới trạm' → ước lượng, không vượt 1/3 chặng", ()=>{
      const s = C.create({}); C.start(s, T0); C.completeLeg(s, T0 + 300000);
      assert.equal(s.stationPhase, "rox"); assert.equal(C.roxMs(s, T0 + 325000), 25000); assert.equal(C.workMs(s, T0 + 325000), 0);
      C.completeLeg(s, T0 + 300000 + 60000);
      const rox = s.splits.find(p=> p.type === "roxzone"), st = s.splits.find(p=> p.type === "station");
      assert.equal(rox.est, true); assert.equal(rox.sec, 20); assert.equal(st.sec, 40);
    });
    t.test("HXR-05: mức tạ theo hạng (bậc 1/2/3) và ô nhập nhanh kết quả trạm", ()=>{
      assert.equal(C.stationSpec(2, "open", "female").loadKg, 102);
      assert.equal(C.stationSpec(2, "open", "male").loadKg, 152);
      assert.equal(C.stationSpec(2, "pro", "male").loadKg, 202);
      assert.equal(C.stationSpec(6, "pro", "female").loadText, "2 × 24 kg");
      assert.ok(/100 lần/.test(C.stationSpec(8, "open", "male").sub) && /3,00 m/.test(C.stationSpec(8, "open", "male").sub));
      const s = C.create({}); C.start(s, T0); C.completeLeg(s, T0 + 1000);
      assert.equal(C.setStationValue(s, "5000"), 1000); assert.equal(C.setStationValue(s, "170"), 170);
      C.completeLeg(s, T0 + 90000);
      assert.equal(s.splits.find(p=> p.type === "station").entered, 170);
    });
    t.test("HXR-06: tạm dừng không tính giờ; tiếp tục chạy đúng", ()=>{
      const s = C.create({}); C.start(s, T0);
      assert.ok(C.pause(s, T0 + 60000));
      assert.equal(C.totalMs(s, T0 + 500000), 60000); assert.equal(C.completeLeg(s, T0 + 70000), null);
      assert.ok(C.resume(s, T0 + 160000));
      assert.equal(C.totalMs(s, T0 + 200000), 100000); assert.equal(C.legMs(s, T0 + 200000), 100000);
      const i = C.completeLeg(s, T0 + 400000); assert.equal(i.sec, 300);
    });
    t.test("HXR-07: kết thúc sớm → partial, không tính là về đích", ()=>{
      const s = C.create({}); C.start(s, T0); C.completeLeg(s, T0 + 300000);
      assert.ok(C.finishEarly(s, T0 + 360000));
      const r = C.buildResult(s); assert.equal(r.partial, true); assert.equal(r.legsDone, 1); assert.equal(r.totalSec, 360); assert.equal(C.isActive(s), false);
    });
  }
};
