/* 01/12/2026 (P0-5) — thiết lập Hyrox trong 60 giây → giáo án đúng (mẫu + căn theo ngày đua + bố cục ngày rảnh + dụng cụ) + dải dự đoán + tuần đầu */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
const CLICK = su=> `FKHyroxP0UI._setupClick({ target:{ closest: function(){ return { dataset:{ su: ${JSON.stringify(su)} } }; } } })`;
module.exports = {
  name: "Hyrox P0-5 — thiết lập 60 giây: 6 bước, Bỏ qua, tạo giáo án đúng, dữ liệu vào state.hyrox",
  area: "hyrox/hyrox-p0.js (layoutFor, templateFor, finishSetup), hyrox/hyrox-p0-ui.js (openSetup, autoSetup), hyrox/hyrox-core.js (getProfile/setProfile)",
  async define(t){
    t.test("PS-01: bố cục ngày — đúng số buổi, trải đều trong ngày rảnh, buổi chạy sau trạm / mô phỏng (stB) vào ngày cuối; mặc định khi không chọn ngày", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      assert.deepEqual(app.evj(`FKHyroxP0.layoutFor(4, ["T2","T3","T5","T7"])`), { T2:"easy", T3:"stA", T5:"tempo", T7:"stB" });
      const l3 = app.evj(`FKHyroxP0.layoutFor(3, ["T2","T3","T4","T5","T6","T7","CN"])`); const I = Object.keys(l3).map(k=> ["T2","T3","T4","T5","T6","T7","CN"].indexOf(k));
      assert.equal(I.length, 3); for(let i = 1; i < 3; i++) assert.ok(I[i] - I[i - 1] >= 2, "trải đều");
      assert.deepEqual(Object.keys(app.evj(`FKHyroxP0.layoutFor(5, [])`)), ["T2","T3","T4","T6","T7"]);
      assert.equal(Object.keys(app.evj(`FKHyroxP0.layoutFor(5, ["T2","T4"])`)).length, 2, "ít ngày rảnh hơn số buổi → xếp theo ngày rảnh");
      assert.equal(app.ev(`FKHyroxP0.templateFor({ raceDate:"2027-03-06", daysPerWeek:5, fiveKSec:1500 })`), "hx-12w");
      assert.equal(app.ev(`FKHyroxP0.templateFor({ raceDate:"2027-01-10", daysPerWeek:5, fiveKSec:1500 })`), "hx-8w", "còn < 9 tuần");
      assert.equal(app.ev(`FKHyroxP0.templateFor({ raceDate:"", daysPerWeek:4, fiveKSec:0 })`), "hx-8w", "chưa biết 5 km → lần đầu về đích");
      app.setNow(null);
    });
    t.test("PS-02: finishSetup — lưu hồ sơ (JSON trong state.hyrox), dựng lại giáo án Hyrox đang dùng theo mẫu + bố cục, căn theo ngày đua", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const pid = app.ev(`getActivePlan().id`);
      const r = app.evj(`(function(){ var r = FKHyroxP0.finishSetup({ raceName:"AIA HYROX Hà Nội", raceDate:"2027-03-06", division:"pro", gender:"female", fiveKSec:1500, daysPerWeek:5, freeDays:["T2","T3","T4","T6","T7","CN"], equip:{ skierg:false }, targetSec:5100 });
        var p = getActivePlan(); return { tpl: r.tplId, same: p.id, hx: p.hx, days: ["T2","T3","T4","T5","T6","T7","CN"].filter(function(k){ return p.days[k].items.length; }), prof: FKHyrox.getProfile(), setup: FKHyrox.store().setup, json: JSON.stringify(state.hyrox).length > 0 }; })()`);
      assert.equal(r.tpl, "hx-12w"); assert.equal(r.same, pid, "dựng lại giáo án Hyrox đang dùng (không tạo thêm)");
      assert.deepEqual(r.days, Object.keys(r.hx.layout)); assert.equal(r.days.length, 5);
      assert.equal(r.hx.align, "race"); assert.equal(r.hx.week, 1); assert.equal(r.hx.weeks, 12);
      assert.deepEqual([r.prof.raceName, r.prof.raceDate, r.prof.division, r.prof.gender, r.prof.fiveKSec, r.prof.daysPerWeek, r.prof.targetSec, r.prof.equip.skierg], ["AIA HYROX Hà Nội", "2027-03-06", "pro", "female", 1500, 5, 5100, false]);
      assert.equal(r.setup.done, true);
      assert.ok(app.ev(`FKHyroxP0.weekInfo().list.some(function(d){ return d.equipSwap; })`), "buổi cần SkiErg → bài thay thế");
      assert.ok(app.ev(`FKHyroxPlans.sessionOfDay(getActivePlan(), "${r.days[0]}")`), "ngày tập vẫn mở màn chơi 3D");
      app.setNow(null);
    });
    t.test("PS-03: chưa biết thời gian chạy → xếp bài kiểm tra 5 km vào buổi chạy gần nhất tuần này; dải dự đoán dùng 5 km tự nhập khi có", async ()=>{
      const app = await t.app(); app.setNow("2026-12-01T09:00"); await toHyrox(app);
      const r = app.evj(`FKHyroxP0.finishSetup({ raceDate:"2027-01-24", division:"open", gender:"male", runUnknown:true, daysPerWeek:4, freeDays:["T2","T3","T5","T7"] })`);
      assert.equal(r.tplId, "hx-8w");
      const sids = app.evj(`FKHyroxP0.weekInfo().list.map(function(d){ return d.sid; })`);
      assert.ok(sids.includes("t-5k"), "có bài kiểm tra 5 km tuần này: " + sids.join(","));
      assert.equal(app.ev(`FKHyroxP0.band().measured.run`), "ref");
      app.ev(`FKHyrox.setProfile({ fiveKSec: 1620 })`); assert.equal(app.ev(`FKHyroxP0.band().measured.run`), "setup");
      app.setNow(null);
    });
    t.test("PS-04: giao diện 6 bước — thanh tiến độ, 1 câu hỏi/bước, Bỏ qua, Quay lại; xong → màn 'giáo án + dải dự đoán + tuần đầu tiên'", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`FKHyroxP0UI.openSetup()`);
      let h = app.lastHtml("sheet-content");
      assert.match(h, /bước 1\/6/); assert.equal((h.match(/<i class="(on)?"><\/i>/g) || []).length, 6); assert.match(h, /Bạn sẽ thi giải nào\?/); assert.match(h, /AIA HYROX Hà Nội/); assert.match(h, /Bỏ qua/);
      app.ev(CLICK("race:hanoi")); app.ev(CLICK("next"));
      assert.match(app.lastHtml("sheet-content"), /Bạn thi hạng nào\?[\s\S]*data-su="div:doubles"/);
      app.ev(CLICK("div:pro")); app.ev(CLICK("gen:female")); app.ev(CLICK("next"));
      assert.match(app.lastHtml("sheet-content"), /Bạn chạy 5 km hết bao lâu\?[\s\S]*Chưa biết/);
      app.ev(CLICK("skip"));
      assert.match(app.lastHtml("sheet-content"), /Mỗi tuần bạn tập mấy buổi\?/);
      app.ev(CLICK("n:3")); ["T2", "T4", "T6"].forEach(d=> app.ev(CLICK("day:" + d))); app.ev(CLICK("next"));
      h = app.lastHtml("sheet-content"); assert.match(h, /Phòng tập của bạn có gì\?/); assert.match(h, /Không có máy nào/);
      app.ev(CLICK("eq:sled")); app.ev(CLICK("back")); assert.match(app.lastHtml("sheet-content"), /bước 4\/6/); app.ev(CLICK("next")); app.ev(CLICK("next"));
      h = app.lastHtml("sheet-content"); assert.match(h, /Mục tiêu thời gian của bạn\?/); assert.match(h, /Thử thách[\s\S]*Thực tế[\s\S]*Thoải mái/); assert.match(h, /Tạo giáo án/);
      app.ev(CLICK("next"));
      h = app.lastHtml("sheet-content");
      for(const w of ["Thiết lập xong", "8 tuần — lần đầu về đích", "AIA HYROX Hà Nội", "06/03/2027", "Dự đoán về đích", "3 buổi/tuần"]) assert.ok(h.includes(w), w);
      /* v115 (Q4a): còn nhiều tuần hơn độ dài giáo án → màn kết GIẢI THÍCH tuần chuẩn bị; không thì "Tuần đầu tiên / Bắt đầu tuần 1" */
      assert.ok((h.includes("Tuần đầu tiên") && h.includes("Bắt đầu tuần 1")) || (h.includes("tuần chuẩn bị trước") && h.includes("Bắt đầu tuần chuẩn bị")), "tuần đầu / tuần chuẩn bị");
      const p = app.evj(`FKHyrox.getProfile()`);
      assert.deepEqual([p.division, p.gender, p.raceDate, p.daysPerWeek, p.equip.sled, p.equip.skierg], ["pro", "female", "2027-03-06", 3, false, true]);
      assert.ok(p.targetSec > 0); assert.deepEqual(Object.keys(app.evj(`getActivePlan().hx.layout`)), ["T2", "T4", "T6"]);
      app.setNow(null);
    });
    t.test("PS-05: lần đầu vào Hyrox tự mở thiết lập (hẹn 1,2 s sau khi trang chủ vẽ); đã có dữ liệu / đã đóng → không tự mở; Đóng = không hỏi lại, vẫn có lối 'Thiết lập lại'", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      assert.equal(app.ev(`FKHyroxP0UI.needsSetup()`), true);
      assert.match(app.ev(`FKHyroxHome.topHTML()`), /Thiết lập Hyrox trong 60 giây[\s\S]*data-hx-act="setup"/);
      app.ev(`FKHyroxP0UI.openSetup()`); app.ev(CLICK("close"));
      assert.equal(app.ev(`FKHyrox.store().setup.dismissed`), true); assert.equal(app.ev(`FKHyroxP0UI.needsSetup()`), false);
      app.ev(`FKHyroxHome.openSettings()`); assert.match(app.lastHtml("sheet-content"), /Thiết lập lại \(60 giây\)/);
      const app2 = await t.app(); app2.setNow("2026-12-03T09:00"); app2.ev(`state.hyrox = { v:1, profile:{ raceDate:"2027-03-06" } }`); await toHyrox(app2);
      assert.equal(app2.ev(`FKHyroxP0UI.needsSetup()`), false, "người dùng Hyrox cũ (đã có ngày đua) không bị bật thiết lập");
      app.setNow(null); app2.setNow(null);
    });
    t.test("PS-06: nhiều phòng tập (gyms.js) — dụng cụ lưu theo phòng đang chọn, đổi phòng là đổi dụng cụ", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`state.gyms = { list:[{ id:"g1", name:"Phòng A" }, { id:"g2", name:"Phòng B" }], active:"g1" }`);
      app.ev(`FKHyrox.setProfile({ equip:{ sled:false } })`);
      assert.equal(app.ev(`FKHyrox.getProfile().equip.sled`), false);
      app.ev(`state.gyms.active = "g2"; FKHyrox.store().gymEquip.g2 = {}`);
      assert.equal(app.ev(`FKHyrox.getProfile().equip.sled`), true, "phòng B có xe trượt");
      app.ev(`state.gyms.active = "g1"`); assert.equal(app.ev(`FKHyrox.getProfile().equip.sled`), false);
      app.setNow(null);
    });
  }
};
