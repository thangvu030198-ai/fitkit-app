/* 23/11/2026 — Bộ môn Hyrox (docs/HYROX-INTEGRATION.md §1): chuyển bộ môn + nạp lười. Người chỉ tập Fitness không nạp file hyrox/ nào. */
"use strict";
const { assert } = require("../lib/framework");
const { read, hookLoader, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — chuyển bộ môn & nạp lười (sport-picker.js, hyrox/)",
  area: "sport-picker.js, hyrox/hyrox-core.js, index.html, sw.js",
  async define(t){
    t.test("HX-01: Hyrox đã mở trong màn chọn bộ môn; Running / Cycling vẫn 'coming soon'", async ()=>{
      const app = await t.app();
      const S = app.evj(`FKSport.SPORTS.map(s=> ({ id:s.id, ready:s.ready }))`);
      assert.deepEqual(S, [{ id:"fitness", ready:true }, { id:"hyrox", ready:true }, { id:"run", ready:false }, { id:"cycle", ready:false }]);
      assert.equal(await app.ev(`FKSport.set("run")`), false, "bộ môn chưa mở không chọn được");
      assert.equal(app.ev(`FKSport.current()`), "fitness");
    });
    t.test("HX-02: khởi động ở Fitness — không nạp gì của Hyrox, index.html không tham chiếu thư mục hyrox/", async ()=>{
      const app = await t.app({ storage:{ fk_sport:"fitness" } });
      const log = hookLoader(app);
      await app.settle(50);
      assert.deepEqual(log, []);
      assert.equal(app.ev(`typeof FKHyrox`), "undefined");
      assert.equal(app.ev(`typeof FKHyroxEx`), "undefined");
      assert.ok(!/hyrox\//.test(read("index.html").replace(/<!--[\s\S]*?-->/g, "")), "index.html không nạp file hyrox/");
      assert.ok(!app.order.some(f=> /hyrox/.test(f)));
      assert.equal(app.ev(`document.documentElement.getAttribute("data-sport")`) || null, null);
      assert.equal(app.ev(`state.hyrox === undefined`), true, "không tạo state.hyrox cho người chỉ tập Fitness");
    });
    t.test("HX-03: chọn Hyrox → nạp hyrox.css + 5 file JS đúng thứ tự, đổi giáo án đang dùng sang giáo án Hyrox, nhớ giáo án Fitness", async ()=>{
      const app = await t.app();
      const gymPlan = app.ev(`state.activePlanId`);
      const { log, ok } = await toHyrox(app);
      assert.equal(ok, true);
      assert.deepEqual(log, ["hyrox/hyrox.css", "hyrox/hyrox-core.js", "hyrox/hyrox-exercises.js", "hyrox/hyrox-sessions.js", "hyrox/hyrox-plans.js", "hyrox/hyrox-p0.js", "hyrox/hyrox-p0-ui.js", "hyrox/hyrox-home.js"]);   // T2 24/11: + kho buổi tập · P0 01/12: + hyrox-p0 (dự đoán dải, lịch tuần, xếp lại, đề xuất AI, thiết lập)
      assert.ok(!log.some(f=> /race/.test(f)), "module race chỉ nạp khi bấm Mô phỏng race");
      assert.equal(app.ev(`FKHyrox.active()`), true);
      assert.equal(app.ev(`document.documentElement.getAttribute("data-hx-on")`), "1");
      const p = app.evj(`({ sport:getActivePlan().sport, name:getActivePlan().name, gym: state.hyrox.gymPlanId, hx: getActivePlan().hx })`);
      assert.equal(p.sport, "hyrox"); assert.equal(p.gym, gymPlan); assert.equal(p.hx.tpl, "hx-8w"); assert.equal(p.hx.week, 1);
      assert.doesNotThrow(()=> JSON.parse(app.ev(`JSON.stringify(state)`)), "state là JSON");
      // nạp lại lần 2 không chèn file thêm
      await app.ev(`FKSport.set("hyrox")`);
      assert.equal(log.length, 8);   // P0 01/12: + hyrox-p0.js, hyrox-p0-ui.js
    });
    t.test("HX-04: đổi lại Fitness → giáo án Fitness cũ, trang chủ không còn thẻ Hyrox, các hàm bọc gọi thẳng hàm gốc", async ()=>{
      const app = await t.app();
      const gymPlan = app.ev(`state.activePlanId`);
      app.ev(`goto("home")`);
      const before = app.lastHtml("home-content");
      await toHyrox(app);
      const hxPlan = app.ev(`state.activePlanId`);
      assert.ok(/Mô phỏng race/.test(app.ev(`FKHyroxHome.midHTML()`)));
      await app.ev(`FKSport.set("fitness")`);
      assert.equal(app.ev(`state.activePlanId`), gymPlan);
      assert.equal(app.ev(`state.hyrox.planId`), hxPlan);
      assert.equal(app.ev(`FKHyrox.active()`), false);
      assert.equal(app.ev(`document.documentElement.getAttribute("data-hx-on")`) || null, null);
      app.ev(`goto("home")`);
      const after = app.lastHtml("home-content");
      assert.ok(!/hx-|Mô phỏng race/.test(after), "trang chủ Fitness không có nội dung Hyrox");
      assert.equal(after.replace(/\d{2}:\d{2}/g, ""), before.replace(/\d{2}:\d{2}/g, ""), "trang chủ Fitness y như trước khi vào Hyrox");
      assert.ok(!/Hyrox/.test(app.ev(`renderPlanListHTML()`)), "danh sách giáo án Fitness không lẫn giáo án Hyrox");
      // quay lại Hyrox: dùng lại đúng giáo án Hyrox cũ, không tạo thêm
      const n = app.ev(`Object.keys(state.plans).length`);
      await app.ev(`FKSport.set("hyrox")`);
      assert.equal(app.ev(`state.activePlanId`), hxPlan); assert.equal(app.ev(`Object.keys(state.plans).length`), n);
    });
    t.test("HX-05: không tải được file Hyrox → báo lỗi gọn, ở lại Fitness; Fitness mở với giáo án Hyrox đang 'active' thì tự trả giáo án Fitness", async ()=>{
      const app = await t.app();
      hookLoader(app, { fail:/hyrox-plans/ });
      const ok = await app.ev(`FKSport.set("hyrox")`);
      assert.equal(ok, false); assert.equal(app.ev(`FKSport.current()`), "fitness");
      assert.equal(app.ev(`document.documentElement.getAttribute("data-sport")`) || null, null);
      // dữ liệu từ máy khác: activePlanId đang trỏ giáo án Hyrox nhưng bộ môn là Fitness
      const app2 = await t.app();
      await toHyrox(app2);
      const st = app2.ev(`JSON.stringify(state)`);
      const gym = app2.ev(`state.hyrox.gymPlanId`);
      const app3 = await t.app({ storage:{ fitkit_state_v1: st, fk_sport:"fitness" } });
      assert.equal(app3.ev(`state.activePlanId`), gym);
      assert.equal(app3.ev(`typeof FKHyrox`), "undefined");
    });
    t.test("HX-06: khởi động với fk_sport = hyrox → tự nạp và bật Hyrox; sw.js v99 có đủ file hyrox + 3 file race", async ()=>{
      const sw = read("sw.js");
      assert.match(sw, /const CACHE = "fitkit-v(\d+)"/); assert.ok(Number(/fitkit-v(\d+)/.exec(sw)[1]) >= 99);
      for(const f of ["hyrox.css", "hyrox-core.js", "hyrox-exercises.js", "hyrox-plans.js", "hyrox-home.js", "hyrox-race-core.js", "hyrox-race.js", "hyrox-race.css"]) assert.ok(sw.includes(`"./hyrox/${f}"`), "sw.js thiếu hyrox/" + f);
      const app = await t.app({ storage:{ fk_sport:"hyrox" } });
      assert.equal(app.ev(`FKSport.current()`), "hyrox");
      assert.equal(app.ev(`document.documentElement.getAttribute("data-sport")`), "hyrox", "đánh dấu ngay để không nháy trang chủ Fitness");
      hookLoader(app); app.ev(`FKSport._reset()`); await app.ev(`FKSport.apply()`); await app.settle(20);
      assert.equal(app.ev(`FKHyrox.active()`), true);
      const src = ["hyrox/hyrox-core.js", "hyrox/hyrox-home.js", "hyrox/hyrox-plans.js", "sport-picker.js"].map(read).join("\n");
      assert.ok(!/setInterval\s*\(/.test(src), "không có setInterval nền trong mã Hyrox / sport-picker");
      assert.ok(!/(window|document|G|D)\.addEventListener\(/.test(read("hyrox/hyrox-core.js") + read("hyrox/hyrox-home.js") + read("hyrox/hyrox-plans.js")), "không gắn listener toàn cục");
    });
  }
};
