/* v115 (08/12/2026) — QA v114 lỗi THẤP (a): tuần Hyrox không thống nhất — tiêu đề "TUẦN 1/8" nhưng "Lịch tuần này" ghi "TUẦN 0/8"; "0/3 buổi" thành "1/4"
   sau khi tick; thiết lập ghi "8 tuần" nhưng "còn 12 tuần" tới ngày đua không giải thích.
   Gốc: (1) finishSetup đặt plan.hx.week = 0 rồi sync(true) — sync bỏ qua khi còn buổi Gym dở → tuần 0 ở lại (Lịch tuần đọc số đã lưu, tiêu đề tính lại);
   (2) ngày trước ngày bắt đầu giáo án "vào" x/y khi được tick; (3) ngày đua xa hơn độ dài giáo án → giữ tuần 1 không ghi rõ.
   Sửa: FKHyroxPlans.weekOf/weekLabel = MỘT nguồn (tiêu đề, Lịch tuần, thiết lập, AI); TUẦN CHUẨN BỊ khi ngày đua xa; thiết lập dựng giáo án ngay (sync(true, true));
   ngày trước ngày bắt đầu cố định ngoài x/y (không ô tick). */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "QA v114 #4a — tuần Hyrox một nguồn (tuần chuẩn bị khi ngày đua xa hơn giáo án) + x/y buổi ổn định",
  area: "hyrox/hyrox-plans.js (weekOf, weekLabel, tagline, sync), hyrox/hyrox-p0.js (weekInfo, finishSetup), hyrox/hyrox-p0-ui.js (headHTML, dayCardHTML, drawDone), hyrox/hyrox-core.js (aiContext)",
  async define(t){
    t.test("WK-01: thiết lập như QA (AIA 6/3/2027 từ 08/12/2026, chưa biết 5 km, 4 buổi) khi CÒN buổi Gym dở → không còn tuần 0; tiêu đề = Lịch tuần = 'tuần chuẩn bị'", async ()=>{
      const app = await t.app(); app.setNow("2026-12-08T09:00"); await toHyrox(app);
      app.run(`(function(){ var p = getActivePlan(); var k = Object.keys(p.days).find(function(k){ return p.days[k].items && p.days[k].items.length; }); session = { dayKey: k, idx: 0, items: [], isToday: true, date: todayStr(), sid: "qa", startedAt: Date.now(), completed: [], paused: true }; })()`);
      const r = app.evj(`(function(){ var r = FKHyroxP0.finishSetup({ raceName:"AIA HYROX Hà Nội", raceDate:"2027-03-06", division:"open", gender:"male", runUnknown:true, daysPerWeek:4 });
        var W = FKHyroxP0.weekInfo(r.plan), o = FKHyroxPlans.weekOf(r.plan); return { tpl: r.tplId, hxWeek: r.plan.hx.week, w: W.week, ws: W.weeks, prep: W.prep, start: W.startMon, label: W.weekLabel, tag: r.plan.tagline, o: o, ai: FKHyrox.aiContext() }; })()`);
      app.run(`session = null`);
      assert.equal(r.tpl, "hx-8w");
      assert.equal(r.hxWeek, 1, "giáo án đã dựng lại (không còn tuần 0)");
      assert.deepEqual([r.w, r.ws, r.prep, r.start], [1, 8, 5, "2027-01-11"], "còn 12 tuần, giáo án 8 tuần → 5 tuần chuẩn bị, tuần 1 bắt đầu 11/01/2027");
      assert.equal(r.label, "Tuần chuẩn bị · còn 5 tuần tới tuần 1/8");
      assert.match(r.tag, /TUẦN CHUẨN BỊ · CÒN 5 TUẦN TỚI TUẦN 1\/8/);
      assert.ok(!/TUẦN 0\//.test(r.tag) && !/TUẦN 1\/8 ·/.test(r.tag.replace("TỚI TUẦN 1/8", "")), "tiêu đề không ghi tuần khác Lịch tuần");
      assert.match(r.ai, /tuần chuẩn bị · còn 5 tuần tới tuần 1\/8/, "Trợ lý AI cùng nguồn");
      app.setNow(null);
    });

    t.test("WK-02: màn kết thiết lập + Lịch tuần GIẢI THÍCH tuần chuẩn bị; khi còn đúng số tuần → 'Tuần 1/8'", async ()=>{
      const app = await t.app(); app.setNow("2026-12-08T09:00"); await toHyrox(app);
      app.run(`FKHyroxP0.finishSetup({ raceDate:"2027-03-06", runUnknown:true, daysPerWeek:4 })`);
      assert.match(app.ev(`FKHyroxP0UI.weekHTML()`), /Tuần chuẩn bị · còn 5 tuần tới tuần 1\/8 · Giai đoạn Nền/);
      app.run(`FKHyrox.setProfile({ raceDate:"2027-01-29" }); FKHyroxPlans.sync(true)`);   // tuần đua = tuần 8 → tuần này là tuần 1
      assert.match(app.ev(`FKHyroxP0UI.weekHTML()`), /Tuần 1\/8 · Giai đoạn Nền/);
      const src = require("fs").readFileSync(require("path").join(__dirname, "..", "..", "hyrox/hyrox-p0-ui.js"), "utf8");
      assert.match(src, /Giáo án dài \$\{W\.weeks\} tuần, còn \$\{left\} tuần tới ngày đua → \$\{W\.prep\} tuần chuẩn bị trước/);
      assert.match(src, /W && W\.prep \? "Bắt đầu tuần chuẩn bị" : "Bắt đầu tuần 1"/);
      app.setNow(null);
    });

    t.test("WK-03: x/y buổi tuần này KHÔNG đổi mẫu số khi tick — ngày trước ngày bắt đầu nằm ngoài x/y, không có ô tick (trước: '0/3' → '1/4')", async ()=>{
      const app = await t.app(); app.setNow("2026-12-08T09:00"); await toHyrox(app);
      app.run(`FKHyroxP0.finishSetup({ raceDate:"2027-03-06", runUnknown:true, daysPerWeek:4 })`);
      const a = app.evj(`(function(){ var W = FKHyroxP0.weekInfo(); return { n: W.doneN + "/" + W.planN, t2: W.days.T2.preStart, html: FKHyroxP0UI.weekFullHTML() }; })()`);
      assert.equal(a.n, "0/3"); assert.equal(a.t2, true, "T2 07/12 trước ngày bắt đầu 08/12");
      assert.ok(!/data-hxw-tick="T2"/.test(a.html), "T2 không có ô tick"); assert.ok(a.html.includes("Trước ngày bắt đầu"));
      const b = app.evj(`(function(){ FKHyroxP0.setDone(getActivePlan(), "T2", true); var W = FKHyroxP0.weekInfo(); return W.doneN + "/" + W.planN; })()`);
      assert.equal(b, "0/3", "đánh dấu ngày trước bắt đầu (qua API) không làm nhảy mẫu số");
      const c = app.evj(`(function(){ FKHyroxP0.setDone(getActivePlan(), "T3", true); var W = FKHyroxP0.weekInfo(); return W.doneN + "/" + W.planN; })()`);
      assert.equal(c, "1/3");
      app.setNow(null);
    });
  }
};
