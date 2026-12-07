/* 23/11/2026 — Hyrox race: Đồng hồ / nhịp tim = "Sắp ra mắt" (không nút kết nối giả) + cửa vào FKHyroxRace */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const read = f=> fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
const C = require("../../hyrox/hyrox-race-core.js");
module.exports = {
  name: "Hyrox race: khoá đồng hồ (sắp ra mắt) và cửa vào màn race",
  area: "hyrox/hyrox-race.js",
  async define(t){
    const app = await t.app({ scripts: ["hyrox/hyrox-race-core.js", "hyrox/hyrox-race.js"], state: false });
    t.test("HXW-01: chọn 'Đồng hồ' bị từ chối (coming_soon), giữ nguyên cách đo cũ — cả trước và giữa race", ()=>{
      const s = C.create({}); C.setMethod(s, "laps");
      assert.deepEqual(C.setMethod(s, "watch"), { ok:false, reason:"coming_soon" }); assert.equal(s.method, "laps");
      C.start(s, 1795400000000);
      assert.equal(C.setMethod(s, "watch", {}, 1795400005000).ok, false); assert.equal(s.method, "laps");
      assert.equal(C.METHODS.watch.locked, true);
      assert.deepEqual(C.METHOD_ORDER, ["watch", "outdoor", "treadmill", "laps"]);
    });
    t.test("HXW-02: buổi lưu với method 'watch' (dữ liệu lạ) khi khôi phục bị đổi về cách bấm tay", ()=>{
      const s = C.create({}); C.start(s, 1795400000000); s.method = "watch";
      assert.equal(C.restore(JSON.stringify(s), 1795400001000).method, "treadmill");
    });
    t.test("HXW-03: module nạp sạch, có cửa vào open / resumeIfAny / isActive", ()=>{
      assert.deepEqual(app.loadErrors, []);
      assert.equal(app.ev(`typeof FKHyroxRace.open + typeof FKHyroxRace.resumeIfAny + typeof FKHyroxRace.isActive`), "functionfunctionfunction");
      assert.equal(app.ev(`FKHyroxRace.isActive()`), false);
      assert.equal(app.ev(`FKHyroxRace.resumeIfAny()`), false, "không có buổi dở → không mở gì");
    });
    t.test("HXW-04: thẻ Đồng hồ ở màn chọn cách đo: nhãn 'Sắp ra mắt', không nút/chữ 'Kết nối'", ()=>{
      const html = app.ev(`FKHyroxRace._html.setup(FKHyroxRaceCore.create({}))`);
      const card = html.slice(html.indexOf('is-soon'), html.indexOf('data-method="outdoor"'));
      assert.ok(/Đồng hồ/.test(card) && /Sắp ra mắt/.test(card) && /aria-disabled="true"/.test(card));
      assert.ok(!/<button/.test(card), "không có nút trong thẻ đồng hồ");
      assert.ok(!/kết nối/i.test(html), "không còn chữ 'Kết nối' ở màn chọn");
      assert.ok(!/data-method="watch"/.test(html));
      assert.ok(/MÔ PHỎNG RACE · OPEN NAM/.test(html) && /Hôm nay bạn chạy ở đâu\?/.test(html) && /Bắt đầu/.test(html));   // H3: chữ theo cách viết của app Gym
    });
    t.test("HXW-05: dòng Nhịp tim ở màn đang chạy: 'Sắp ra mắt', không bấm được", ()=>{
      const html = app.ev(`(function(){ var s = FKHyroxRaceCore.create({}); FKHyroxRaceCore.start(s, Date.now()); return FKHyroxRace._html.runBody(s); })()`);
      const i = html.indexOf("Nhịp tim"); assert.ok(i > 0);
      const seg = html.slice(i, i + 120);
      assert.ok(/Sắp ra mắt/.test(seg) && !/<button|<a |data-act/.test(seg));
      assert.ok(!/kết nối/i.test(html));
      assert.ok(/trạm 01/.test(html) && /SkiErg · 1000 m/.test(html));
    });
    t.test("HXW-06: mã nguồn UI — không tên/logo thương hiệu, không hẹn giờ > 1000 ms, 3D nạp lười", ()=>{
      const js = read("hyrox/hyrox-race.js"), css = read("hyrox/hyrox-race.css");
      assert.ok(!/official|chính thức/i.test(js + css));
      const big = (js.match(/setTimeout\([^;]*?,\s*(\d+)\)/g) || []).filter(x=> +x.match(/(\d+)\)$/)[1] > 1000);
      assert.deepEqual(big, []);
      assert.ok(/import\(runBase\(\) \+ "hyrox-run3d\.js/.test(js), "engine 3D chỉ nạp bằng import() động");
      assert.ok(!/<script[^>]+three/.test(js));
      assert.ok(/wakeLock/.test(js) && /navigator\.vibrate/.test(js) && /watchPosition/.test(js));
    });
    t.test("HXW-07: tổng kết có bảng 8 km + 8 trạm + roxzone, so mục tiêu và lần trước", ()=>{
      const html = app.ev(`(function(){ var C = FKHyroxRaceCore, s = C.create({}), t = 1795400000000; C.start(s, t);
        for(var i=0;i<8;i++){ t+=300000; C.completeLeg(s,t); t+=30000; C.arriveStation(s,t); t+=240000; C.completeLeg(s,t); }
        return FKHyroxRace._html.summary(C.buildResult(s), { prevTotalSec: 4700, newTotal: true, newStations:["row"], savedTo:"history" }); })()`);
      assert.ok(/1:16:00/.test(html) && /Nhanh hơn 14:00 phút so với mục tiêu 1:30:00/.test(html));
      assert.ok(/Lần trước 1:18:20/.test(html) && /PB mới/.test(html));
      assert.equal((html.match(/class="hr-row"/g) || []).length, 8);
      assert.ok(/Roxzone/.test(html) && /Wall Balls/.test(html) && /Đã lưu vào lịch sử Hyrox/.test(html));
    });
    t.test("HXW-08: không có FKHyrox → tự lưu tạm vào localStorage, lần sau so được với lần trước", ()=>{
      const r = app.evj(`(function(){ var C = FKHyroxRaceCore; function one(dt){ var s = C.create({}), t = 1795400000000 + dt; C.start(s, t);
        for(var i=0;i<8;i++){ t+=300000 - dt/100; C.completeLeg(s,t); t+=240000; C.completeLeg(s,t); } return FKHyroxRace._saveResult(C.buildResult(s)); }
        var a = one(0), b = one(100000); return { a:a, b:b, n: JSON.parse(localStorage.getItem("fk_hyrox_race_results_v1")).length }; })()`);
      assert.equal(r.a.savedTo, "local"); assert.equal(r.a.prevTotalSec, 0); assert.equal(r.n, 2);
      assert.equal(r.b.prevTotalSec, 4320); assert.equal(r.b.newTotal, true);
    });
  }
};
