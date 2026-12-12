/* 01/12/2026 (P0) — ghép: nạp lười (Fitness 0 byte), SW (HX_ASSETS, không đổi CACHE / HYROX_LIVE), giao diện theo token, không đụng Cloud Functions, đủ nhanh */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox P0 — ghép: nạp lười, service worker, token theme, Gym không đổi, hiệu năng",
  area: "sport-picker.js, sw.js, hyrox/hyrox.css, hyrox/hyrox-p0*.js, ai-coach.js",
  async define(t){
    t.test("PI-01: Fitness khởi động KHÔNG nạp file P0 (FKHyroxP0 không tồn tại); chọn Hyrox → nạp hyrox-p0.js + hyrox-p0-ui.js trước hyrox-home.js", async ()=>{
      const app = await t.app();
      assert.equal(app.ev(`typeof FKHyroxP0`), "undefined"); assert.equal(app.ev(`typeof FKHyroxP0UI`), "undefined");
      const { log } = await toHyrox(app);
      const i = f=> log.indexOf(f);
      assert.ok(i("hyrox/hyrox-plans.js") < i("hyrox/hyrox-p0.js") && i("hyrox/hyrox-p0.js") < i("hyrox/hyrox-p0-ui.js") && i("hyrox/hyrox-p0-ui.js") < i("hyrox/hyrox-home.js"));
      assert.deepEqual(app.loadErrors, []);
    });
    t.test("PI-02: sw.js — 2 file mới trong HX_ASSETS (không trong ASSETS), CACHE giữ fitkit-v110 (M 01/12: v111 — gói Gym bổ sung ảnh 3D); sport-picker HYROX_LIVE giữ true (repo làm việc)", ()=>{
      const sw = read("sw.js"), A = sw.slice(sw.indexOf("const ASSETS"), sw.indexOf("];", sw.indexOf("const ASSETS"))), HX = sw.slice(sw.indexOf("const HX_ASSETS"), sw.indexOf("];", sw.indexOf("const HX_ASSETS")));
      for(const f of ["./hyrox/hyrox-p0.js", "./hyrox/hyrox-p0-ui.js"]){ assert.ok(HX.includes(f), f); assert.ok(!A.includes(f), "không ở ASSETS: " + f); }
      assert.match(sw, /const CACHE = "fitkit-v1(1[0-9]|2[0-9])";/   /* UI-D2 12/12: v120 = v118 + sửa 3 lỗi chi tiết buổi Hyrox (live); v121 dành cho L2 */);   /* v115: sửa lỗi QA */   /* R 07/12: v112 = phát hành Hyrox · S 07/12: v113 = sửa nhiễu 3D + video YouTube */   // P0 không tăng CACHE; pha M (gói Gym v111) tăng lên v111
      assert.match(read("sport-picker.js"), /const HYROX_LIVE = true;/);
    });
    t.test("PI-03: giao diện P0 dùng lớp + token của app — không mã hex / rgb cứng trong khối P0 của hyrox.css; không tiền tố .hs-; không style màu nội tuyến", ()=>{
      const css = read("hyrox/hyrox.css"), p0 = css.slice(css.indexOf("P0 (01/12/2026)")).replace(/\/\*[\s\S]*?\*\//g, "");
      assert.deepEqual(p0.match(/#[0-9a-fA-F]{3,8}\b/g) || [], []);
      assert.deepEqual((p0.match(/rgba?\([^)]*\)/g) || []).filter(x=> !/^rgba?\(var\(--[\w-]+\)/.test(x)), []);
      assert.ok(!/\.hs-[a-z]/.test(p0));
      const ui = read("hyrox/hyrox-p0-ui.js");
      assert.ok(!/style="[^"]*(color|background)\s*:/.test(ui));
      for(const c of ["btn btn-primary", "btn btn-outline", "sheet-header", "icon-btn", "hero-eyebrow", "stat-box", "list-item", "pill", "small-note", "card-title", "nu-undo"]) assert.ok(ui.includes(c), c);
    });
    t.test("PI-04: Gym không đổi — ở Fitness, trang chủ / Tập luyện không có lịch tuần Hyrox, Trợ lý AI dùng gợi ý cũ", async ()=>{
      const app = await t.app(); await toHyrox(app); await app.ev(`FKSport.set("fitness")`);
      app.ev(`goto("home"); renderHomeScreen(); goto("workout"); renderWorkoutScreen()`);
      assert.ok(!/hxw-|hx-miss|hxb/.test(app.lastHtml("home-content")));
      assert.equal(app.ev(`FKCoach.suggest()[0]`), "Lập lịch tập 4 buổi/tuần tăng cơ");
      await app.ev(`FKSport.set("hyrox")`); assert.match(app.ev(`FKCoach.suggest()[0]`), /Gối hơi đau/);
    });
    t.test("PI-05: đủ nhanh — band() + weekInfo() + reshuffle() < 15 ms / lần (vm, trung bình 30 lần)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-05T09:00"); await toHyrox(app);
      app.ev(`getActivePlan().startedAt = "2026-11-30"`);
      const ms = app.ev(`(function(){ var t0 = Date.now ? performance.now() : 0; for(var i = 0; i < 30; i++){ FKHyroxP0.band(); FKHyroxP0.weekInfo(); FKHyroxP0.reshuffle(getActivePlan()); } return (performance.now() - t0) / 30; })()`);
      assert.ok(ms < 15, "trung bình " + ms.toFixed(2) + " ms");
      app.setNow(null);
    });
  }
};
