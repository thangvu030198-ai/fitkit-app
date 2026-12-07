/* 01/12/2026 (P0-1) — dự đoán thời gian về đích DẠNG DẢI + "Vì sao?" (hyrox/hyrox-p0.js · band(), hyrox-p0-ui.js · bandHTML / openWhy) */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const FULL_RACE = `(function(){ var sp = []; for(var i = 1; i <= 8; i++){ sp.push({ type:"run", idx:i, sec:330 }); sp.push({ type:"roxzone", idx:i, sec:40 }); sp.push({ type:"station", idx:i, sec:[260,170,280,300,270,120,300,400][i-1] }); }
  if(!Array.isArray(state.sessions)) state.sessions = []; state.sessions.push({ id:"r1", sport:"hyrox", kind:"hyrox-race", date:"2026-11-28", totalSec:7000, partial:false, race:{ splits: sp } }); })()`;
module.exports = {
  name: "Hyrox P0-1 — dự đoán dạng dải: mô hình minh bạch, dải co hẹp khi thêm dữ liệu, Vì sao?",
  area: "hyrox/hyrox-p0.js, hyrox/hyrox-p0-ui.js, hyrox/hyrox-core.js (predict), hyrox/hyrox-home.js",
  async define(t){
    t.test("PB-01: chưa có số đo → vẫn có dải (mức điển hình theo hạng, ghi 'ước lượng'), độ tin cậy thấp, mỗi phần có nút buổi đo trong kho", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const b = app.evj(`FKHyroxP0.band()`);
      assert.equal(b.conf, "low"); assert.ok(b.good < b.mid && b.mid < b.tough);
      assert.equal(b.mid, 2546 + 276 + 190 + 303 + 338 + 295 + 133 + 322 + 435 + 462, "giữa = chạy 8 km + 8 trạm + Roxzone điển hình Nam Open (báo cáo nghiên cứu)");
      assert.deepEqual(b.parts.map(p=> p.key), ["run", "skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball", "roxzone"]);
      assert.ok(b.parts.every(p=> p.est), "mọi phần là ước lượng");
      const ids = app.evj(`FKHyroxP0.band().parts.map(function(p){ return p.test; })`);
      assert.deepEqual(ids, ["t-5k", "t-ski", "sk-sled", "sk-sled", "t-bbj", "t-row", "t-farmers", "sim-q4", "t-wb", "@race"]);
      assert.ok(ids.filter(x=> x !== "@race").every(id=> app.ev(`!!FKHyroxSessions.byId(${JSON.stringify(id)})`)), "nút mở đúng buổi CÓ trong kho");
      app.setNow(null);
    });
    t.test("PB-02: dải HẸP DẦN khi thêm dữ liệu: 5 km tự nhập → 3 PB → bài kiểm tra 5 km → đủ 8 PB → thi thử đủ 16 chặng; độ tin cậy thấp → vừa → cao", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const w = ()=> app.evj(`(function(){ var b = FKHyroxP0.band(); return [b.width, b.conf, b.measured.run]; })()`);
      const s0 = w();
      app.ev(`FKHyrox.setProfile({ fiveKSec: 1590 })`); const s1 = w();
      app.ev(`Object.assign(FKHyrox.store().stationPB, { wall_ball: 425, row: 280, farmers_carry: 125 })`); const s2 = w();
      app.ev(`FKHyrox.store().fiveKSec = 1560`); const s3 = w();
      app.ev(`Object.assign(FKHyrox.store().stationPB, { skierg: 265, sled_push: 170, sled_pull: 280, burpee_broad_jump: 300, sandbag_lunge: 300 })`); const s4 = w();
      app.ev(FULL_RACE); const s5 = w();
      const W = [s0, s1, s2, s3, s4, s5].map(x=> x[0]);
      for(let i = 1; i < W.length; i++) assert.ok(W[i] < W[i - 1], `bước ${i}: ${W[i]} < ${W[i - 1]}`);
      assert.deepEqual([s0, s1, s2, s3, s4, s5].map(x=> x[1]), ["low", "low", "mid", "mid", "high", "high"]);
      assert.deepEqual([s0, s1, s3, s5].map(x=> x[2]), ["ref", "setup", "test", "race"]);
      assert.ok(W[0] > 2 * W[4], "không có dữ liệu thì dải rộng hơn hẳn: " + W[0] + " vs " + W[4]);
      app.setNow(null);
    });
    t.test("PB-03: công thức đúng như docs — Riegel 5 km→8 km, mệt sau trạm +6 %, PB × 1,05, Roxzone điển hình; ngày tốt / ngày mệt = cộng đầu dưới / trên", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const PB = { skierg:265, sled_push:170, sled_pull:280, burpee_broad_jump:300, row:280, farmers_carry:125, sandbag_lunge:300, wall_ball:425 };
      app.ev(`(function(){ var h = FKHyrox.store(); h.fiveKSec = 1500; Object.assign(h.stationPB, ${JSON.stringify(PB)}); })()`);
      const b = app.evj(`FKHyroxP0.band()`);
      const f8 = 1500 * Math.pow(8 / 5, 1.06);
      const exp = Math.round(f8) + Math.round(f8 * 0.06) + Object.values(PB).reduce((a, v)=> a + Math.round(v * 1.05), 0) + 462;
      assert.equal(b.mid, exp);
      assert.equal(b.good, b.parts.reduce((a, p)=> a + p.good, 0)); assert.equal(b.tough, b.parts.reduce((a, p)=> a + p.tough, 0));
      const fat = b.parts.find(p=> p.key === "fatigue"); assert.ok(fat && /giả định của mô hình/.test(fat.note));
      assert.match(b.parts[0].note, /Riegel/);
      app.setNow(null);
    });
    t.test("PB-04: theo hạng — Nữ Open dùng mức Nữ; Pro / Doubles nhân trung vị hạng ÷ Open; Doubles chia khối lượng trạm (× 0,6)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`FKHyrox.setProfile({ gender:"female" })`);
      assert.equal(app.ev(`FKHyroxP0.band().parts.find(function(p){ return p.key === "wall_ball"; }).mid`), 380);
      app.ev(`FKHyrox.setProfile({ division:"pro", gender:"male" })`);
      assert.equal(app.ev(`FKHyroxP0.band().parts.find(function(p){ return p.key === "wall_ball"; }).mid`), Math.round(435 * 4854 / 5276));
      app.ev(`FKHyrox.setProfile({ division:"doubles", gender:"male" }); FKHyrox.store().stationPB.row = 300`);
      assert.equal(app.ev(`FKHyroxP0.band().parts.find(function(p){ return p.key === "row"; }).mid`), Math.round(300 * 0.6 * 1.05));
      app.setNow(null);
    });
    t.test("PB-05: trang chủ thay ô dự đoán bằng dải (giữa · ngày tốt · ngày mệt · độ tin cậy · so mục tiêu · Vì sao?); sheet Vì sao? liệt kê từng phần + nút mở đúng buổi kiểm tra", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`FKHyrox.setProfile({ targetSec: 6000, fiveKSec: 1590 }); FKHyrox.store().stationPB.row = 280`);
      const top = app.ev(`FKHyroxHome.topHTML()`);
      for(const w of ["Dự đoán về đích", "khả năng cao nhất", "ngày tốt", "ngày mệt", "Độ tin cậy", "Vì sao?", "data-hx-act=\"why\"", "Nhanh hơn mục tiêu", "ước tính", "Mục tiêu 1:40:00"]) assert.ok(top.includes(w), w);
      app.ev(`FKHyroxP0UI.openWhy()`);
      const h = app.lastHtml("sheet-content");
      for(const w of ["Vì sao", "8 km chạy", "Mệt do chạy sau trạm", "SkiErg", "Ném bóng tường", "Roxzone", "Ước lượng", "PB của bạn", "Tổng (giữa)", "Muốn dải hẹp lại", "Riegel", "báo cáo nghiên cứu", "data-why-test=\"t-wb\"", "data-why-race=\"1\"", "không phải kết quả thật"]) assert.ok(h.includes(w), w);
      app.ev(`FKHyrox.openWorkout = function(id, o){ window.__ow = id + "|" + (o && o.from); return Promise.resolve(true); }`);
      app.ev(`(function(){ var b = document.querySelector("#sheet-content [data-why-test]"); })()`);
      app.ev(`FKHyrox.openWorkout("t-wb", { from:"why" })`);
      assert.equal(app.ev(`window.__ow`), "t-wb|why");
      app.setNow(null);
    });
    t.test("PB-06: predict() (tổng kết buổi tập / AI) dùng CÙNG giá trị giữa của dải; xu hướng so với ≥ 7 ngày trước", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      assert.equal(app.ev(`FKHyrox.predict().sec`), 0, "chưa đủ pace + 4 PB → như cũ");
      app.ev(`Object.assign(FKHyrox.store(), { runPaceSec: 318 }); Object.assign(FKHyrox.store().stationPB, { skierg: 268, sled_push: 171, row: 289, wall_ball: 402 })`);
      assert.equal(app.ev(`FKHyrox.predict().sec`), app.ev(`FKHyroxP0.band().mid`));
      app.ev(`FKHyrox.store().predLog = [{ d:"2026-11-19", m: FKHyroxP0.band().mid + 120 }]`);
      const tr = app.evj(`FKHyroxP0.track()`); assert.equal(tr.diff, 120); assert.equal(tr.days, 14);
      assert.match(app.ev(`FKHyroxP0UI.bandHTML()`), /▼ nhanh hơn 2:00 so với 2 tuần trước/);
      app.setNow(null);
    });
    t.test("PB-07: mô hình ghi trong docs (§12.1) + nguồn số liệu là báo cáo nghiên cứu, không bịa thống kê", ()=>{
      const d = read("docs/HYROX-INTEGRATION.md"), src = read("hyrox/hyrox-p0.js");
      assert.match(d, /## 12\. P0/); assert.match(d, /Riegel/); assert.match(d, /1,05/); assert.match(d, /Nghiên cứu chế độ HYROX TapEasy/);
      assert.match(src, /BoxLife 9\/2026/); assert.match(src, /Rox Lyfe/);
      for(const v of ["2546", "462", "435", "380", "5276", "4854"]) assert.ok(src.includes(v), v);
    });
  }
};
