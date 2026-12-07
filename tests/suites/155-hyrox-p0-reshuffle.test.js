/* 01/12/2026 (P0-3) — tự xếp lại tuần khi lỡ buổi (bằng luật, không AI): hyrox/hyrox-p0.js · reshuffle / applyReshuffle / keepMissed
   Ngày giả: Thứ 5 03/12/2026. Giáo án mặc định "8 tuần" tuần 1: T2 Zone 2 (nhẹ) · T3 Làm quen trạm A (Vừa) · T5 Kiểm tra 5 km (Cao) · T7 Làm quen trạm B (Vừa). */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
const DK = ["T2","T3","T4","T5","T6","T7","CN"];
async function setup(t, now){ const app = await t.app(); app.setNow(now || "2026-12-03T09:00"); await toHyrox(app); app.ev(`getActivePlan().startedAt = "2026-11-30"`); return app; }
module.exports = {
  name: "Hyrox P0-3 — lỡ buổi → xếp lại tuần theo luật (ưu tiên, không 2 buổi nặng liền, không vượt số buổi, Taper), áp dụng / hoàn tác",
  area: "hyrox/hyrox-p0.js, hyrox/hyrox-p0-ui.js, hyrox/hyrox-home.js",
  async define(t){
    t.test("PR-01: phát hiện buổi đã qua ngày chưa tập; buổi nhẹ/hồi phục bị lỡ → bỏ; buổi chất lượng → dời vào ngày trống gần nhất, không đụng buổi khác", async ()=>{
      const app = await setup(t);
      assert.deepEqual(app.evj(`FKHyroxP0.weekInfo().missed.map(function(d){ return d.k; })`), ["T2", "T3"]);
      const R = app.evj(`FKHyroxP0.reshuffle(getActivePlan())`);
      assert.deepEqual(R.next, { T5:"t-5k", T6:"sk-intro-a", T7:"sk-intro-b", CN:"" });
      assert.deepEqual(R.dropped.map(x=> [x.k, x.sid]), [["T2", "th-z2"]]); assert.match(R.dropped[0].why, /nhẹ \/ hồi phục/);
      assert.equal(R.changes.find(c=> c.day === "T3").movedTo, "T6");
      app.setNow(null);
    });
    t.test("PR-02: KHÔNG xếp 2 buổi nặng liền nhau (kể cả với buổi nặng giữ nguyên) — chạy sau trạm bị lỡ sang Chủ nhật, không sát Kiểm tra 5 km", async ()=>{
      const app = await setup(t);
      app.ev(`(function(){ var p = getActivePlan(); FKHyroxP0.setDay(p, "T3", "cr-4x1k"); delete p.hx.ovr.note.T3; })()`);
      const R = app.evj(`FKHyroxP0.reshuffle(getActivePlan())`);
      assert.equal(R.next.CN, "cr-4x1k"); assert.equal(R.next.T5, "t-5k");
      const heavy = sid=> app.ev(`FKHyroxP0.heavyOf(${JSON.stringify(sid)})`);
      const seq = ["T5", "T6", "T7", "CN"].map(k=> R.next[k] ? heavy(R.next[k]) : false);
      for(let i = 1; i < seq.length; i++) assert.ok(!(seq[i] && seq[i - 1]), "2 buổi nặng liền nhau ở " + i);
      app.setNow(null);
    });
    t.test("PR-03: không vượt số buổi/tuần; còn ít ngày → giữ buổi ưu tiên cao (kiểm tra > buổi khác), nhường bỏ buổi thấp hơn", async ()=>{
      const app = await setup(t, "2026-12-05T09:00");   // Thứ 7: lỡ T3 + T5
      const R = app.evj(`FKHyroxP0.reshuffle(getActivePlan())`);
      assert.deepEqual(R.slots, ["T7", "CN"]); assert.ok(R.doneN + R.kept <= R.cap);
      assert.ok(Object.values(R.next).includes("t-5k"), "giữ bài kiểm tra 5 km (ưu tiên cao nhất)");
      assert.ok(R.dropped.some(x=> x.sid === "sk-intro-b" || x.sid === "sk-intro-a"));
      app.ev(`FKHyroxP0.setDone(getActivePlan(), "T3", true)`);    // đã tập Thứ 3 (tick tay)
      const R2 = app.evj(`FKHyroxP0.reshuffle(getActivePlan())`);
      assert.ok(!R2.changes.some(c=> c.day === "T3")); assert.ok(R2.doneN + R2.kept <= R2.cap);
      app.setNow(null);
    });
    t.test("PR-04: Áp dụng → giáo án đổi, buổi dời vẫn mở màn chơi 3D (chữ ký), ngày lỡ ghi 'Đã dời sang…', hết băng lỡ buổi; Hoàn tác trả lại y nguyên", async ()=>{
      const app = await setup(t);
      const before = app.ev(`JSON.stringify(getActivePlan().days)`);
      app.ev(`window.__u = FKHyroxP0.applyReshuffle(getActivePlan(), FKHyroxP0.reshuffle(getActivePlan()))`);
      const r = app.evj(`(function(){ var p = getActivePlan(), W = FKHyroxP0.weekInfo(p); return { t6: FKHyroxPlans.sessionOfDay(p, "T6"), note: p.hx.ovr.note, missed: W.missed.length, t3: W.days.T3.rest }; })()`);
      assert.equal(r.t6, "sk-intro-a"); assert.equal(r.missed, 0); assert.equal(r.t3, true);
      assert.equal(r.note.T3, "moved:T6"); assert.equal(r.note.T2, "dropped"); assert.equal(r.note.T6, "from:T3");
      assert.match(app.ev(`FKHyroxP0UI.weekFullHTML()`), /Đã dời sang Thứ 6/);
      app.ev(`FKHyroxPlans.sync()`); assert.equal(app.ev(`FKHyroxPlans.sessionOfDay(getActivePlan(), "T6")`), "sk-intro-a", "đồng bộ tuần giữ thay đổi");
      app.ev(`window.__u()`); assert.equal(app.ev(`JSON.stringify(getActivePlan().days)`), before);
      app.setNow(null);
    });
    t.test("PR-05: tuần Taper — buổi nặng bị lỡ thì bỏ (giữ tuần nhẹ); không đụng ngày đua", async ()=>{
      const app = await setup(t);
      app.ev(`FKHyrox.setProfile({ raceDate:"2026-12-06" }); FKHyroxPlans.sync(true)`);
      assert.equal(app.ev(`getActivePlan().hx.phase`), "Taper");
      app.ev(`(function(){ var p = getActivePlan(); p.startedAt = "2026-11-30"; FKHyroxP0.setDay(p, "T3", "cr-4x1k"); delete p.hx.ovr.note.T3; })()`);
      const R = app.evj(`FKHyroxP0.reshuffle(getActivePlan())`);
      assert.ok(R.dropped.some(x=> x.sid === "cr-4x1k" && /Taper/.test(x.why)));
      assert.ok(!Object.values(R.next).includes("cr-4x1k")); assert.ok(!R.slots.includes("T7"), "ngày đua (T7) không bị xếp");
      app.setNow(null);
    });
    t.test("PR-06: 'Để nguyên' → không hỏi lại tuần này (có Hoàn tác); không có buổi lỡ → không có băng / reshuffle = null", async ()=>{
      const app = await setup(t);
      assert.match(app.ev(`FKHyroxP0UI.missHTML()`), /Bạn lỡ buổi Thứ 2, Thứ 3 — xếp lại tuần\?/);
      app.ev(`window.__u = FKHyroxP0.keepMissed(getActivePlan())`);
      assert.equal(app.ev(`FKHyroxP0UI.missHTML()`), ""); assert.equal(app.ev(`FKHyroxP0.reshuffle(getActivePlan())`), null);
      app.ev(`window.__u()`); assert.notEqual(app.ev(`FKHyroxP0UI.missHTML()`), "");
      app.ev(`getActivePlan().startedAt = "2026-12-03"`); assert.equal(app.ev(`FKHyroxP0UI.missHTML()`), "", "ngày trước khi bắt đầu giáo án không tính là lỡ");
      app.setNow(null);
    });
    t.test("PR-07: giao diện — băng trên trang chủ + màn Tập luyện, sheet xem trước (gạch buổi cũ → buổi mới, luật, Áp dụng / Để nguyên)", async ()=>{
      const app = await setup(t);
      assert.match(app.ev(`FKHyroxHome.midHTML()`), /hx-miss[\s\S]*data-hx-miss="open"[\s\S]*Để nguyên/);
      app.ev(`goto("workout"); renderWorkoutScreen()`);
      assert.match(app.ev(`document.getElementById("hx-week").innerHTML`), /Bạn lỡ buổi/);
      app.ev(`FKHyroxP0UI.openReshuffle()`);
      const h = app.lastHtml("sheet-content");
      for(const w of ["Xếp lại tuần", "<s>Làm quen trạm A + sức mạnh</s>", "Dời sang <b>Thứ 6</b>", "Luật xếp lại", "Không xếp 2 buổi nặng", "Taper", "id=\"hxr-apply\"", "Để nguyên", "≤ 4 buổi/tuần"]) assert.ok(h.includes(w), w);
      app.setNow(null);
    });
  }
};
