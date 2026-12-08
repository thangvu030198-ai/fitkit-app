/* v115 (08/12/2026) — QA v114 lỗi CAO: người mới "Dùng ngay, không cần tài khoản" → onboarding + sàng lọc → màn "Kế hoạch … đã sẵn sàng" (z 105, nền inert)
   → bảng chọn bộ môn tự mở → chọn Hyrox → "Vào Hyrox" → tờ thiết lập Hyrox (sheet z 40) mở NẰM DƯỚI màn kế hoạch, cả hai inert = kẹt màn hình.
   Sửa: chọn Hyrox = rời màn kế hoạch Fitness đúng luồng (fkPlanReadyLeave) rồi thiết lập mở trên cùng; thiết lập tự mở CHỜ khi còn lớp phủ toàn màn;
   sheet mở khi lớp phủ còn hiện thì nổi lên trên (fk-sheet-top) và không inert; bảng chọn bộ môn cũng inert nền như mọi hộp thoại. Chọn Fitness giữ màn kế hoạch. */
"use strict";
const { assert } = require("../lib/framework");
const { read, hookLoader } = require("../lib/hyrox-helper");
module.exports = {
  name: "QA v114 #1 — chọn Hyrox ngay sau onboarding không kẹt dưới màn \"Kế hoạch đã sẵn sàng\" (lớp phủ + inert nhất quán)",
  area: "app.js (fkPlanReadyOpen/Leave, fkOverlayBusy, openSheet fk-sheet-top), sport-picker.js (go, inert), hyrox/hyrox-p0-ui.js (autoSetup chờ lớp phủ), style.css",
  async define(t){
    const fresh = async ()=>{ const app = await t.app(); app.ev(`state.onboarded = true; saveState()`); hookLoader(app); return app; };

    t.test("OH-01: chọn Hyrox trên bảng chọn bộ môn khi màn kế hoạch đang mở → màn kế hoạch đóng (đúng luồng \"Xem Trang chủ trước\"), vào Hyrox, về Trang chủ", async ()=>{
      const app = await fresh();
      app.ev(`showPlanReady()`);
      assert.equal(app.ev(`fkPlanReadyOpen()`), true, "màn kế hoạch đang mở");
      app.ev(`FKSport.open()`);
      assert.equal(app.ev(`FKSport._choose("hyrox")`), true);
      await app.settle(30);
      assert.equal(app.ev(`fkPlanReadyOpen()`), false, "màn kế hoạch phải đóng khi chọn Hyrox");
      assert.equal(app.ev(`document.getElementById("ob-ready").hidden`), true);
      assert.equal(app.ev(`FKSport.current()`), "hyrox");
      assert.equal(app.ev(`!!(window.FKHyrox && FKHyrox.active())`), true, "Hyrox đã bật");
      assert.equal(app.ev(`!!$("#screen-home.active")`), true, "về Trang chủ (afterFirstOnboarding)");
      assert.equal(app.ev(`FKSport.isOpen()`), false, "bảng chọn đã đóng");
    });

    t.test("OH-02: chọn Fitness → màn kế hoạch (đúng bộ môn) GIỮ NGUYÊN và dùng được", async ()=>{
      const app = await fresh();
      app.ev(`showPlanReady(); FKSport.open(); FKSport._choose("fitness")`);
      await app.settle(10);
      assert.equal(app.ev(`fkPlanReadyOpen()`), true);
      assert.equal(app.ev(`FKSport.current()`), "fitness");
    });

    t.test("OH-03: thiết lập Hyrox tự mở CHỜ khi còn lớp phủ toàn màn (màn kế hoạch / bảng chọn bộ môn / sheet khác), hết lớp phủ thì được mở", async ()=>{
      const app = await fresh();
      await app.ev(`FKSport.set("hyrox")`); await app.settle(20);
      app.ev(`FKSport.open()`);
      assert.equal(app.ev(`fkOverlayBusy()`), "sport", "bảng chọn bộ môn đang mở");
      assert.equal(app.ev(`FKHyroxP0UI._setupBlocked()`), true);
      app.ev(`FKSport.close()`);
      app.ev(`showPlanReady()`);
      assert.equal(app.ev(`fkOverlayBusy()`), "ob-ready");
      assert.equal(app.ev(`FKHyroxP0UI._setupBlocked()`), true, "màn kế hoạch đang mở → chưa mở thiết lập");
      app.ev(`hidePlanReady()`);
      assert.equal(app.ev(`fkOverlayBusy()`), "");
      assert.equal(app.ev(`FKHyroxP0UI._setupBlocked()`), false);
      const src = read("hyrox/hyrox-p0-ui.js");
      assert.match(src, /if\(setupBlocked\(\)\)\{ if\(\+\+tries < 75\) autoT = setTimeout\(tick, 800\); return; \}/, "chờ + thử lại thay vì mở chồng / bỏ hẳn");
    });

    t.test("OH-04: sheet mở khi màn kế hoạch còn hiện → nổi trên (fk-sheet-top, z 125 > 105) và KHÔNG inert; đóng sheet → trả lại inert cho màn kế hoạch", async ()=>{
      const app = await fresh();
      app.ev(`showPlanReady(); var bd = document.getElementById("sheet-backdrop"); bd.setAttribute("inert", ""); _obReadyInert.push(bd);`);   // DOM giả không có cây cha → đặt tay như trình duyệt
      app.ev(`openSheet("<h3>Thiết lập Hyrox</h3>")`);
      assert.equal(app.ev(`document.getElementById("sheet-backdrop").hasAttribute("inert")`), false, "sheet không được inert");
      assert.equal(app.ev(`document.getElementById("sheet-backdrop").classList.contains("fk-sheet-top")`), true);
      app.ev(`closeSheet()`);
      assert.equal(app.ev(`document.getElementById("sheet-backdrop").classList.contains("fk-sheet-top")`), false);
      assert.equal(app.ev(`document.getElementById("sheet-backdrop").hasAttribute("inert")`), true, "màn kế hoạch còn mở → nền (gồm sheet) inert lại");
      assert.match(read("style.css"), /\.sheet-backdrop\.fk-sheet-top\{ z-index:125; \}/);
      assert.match(read("style.css"), /\.ob-ready\{ position:absolute; inset:0; z-index:105;/);
    });

    t.test("OH-05: bảng chọn bộ môn là hộp thoại toàn màn — inert nền khi mở, trả lại khi đóng; màn kế hoạch không inert bảng chọn", ()=>{
      const sp = read("sport-picker.js"), app = read("app.js");
      assert.match(sp, /inertSet = \[\];\n  try\{ \[\.\.\.host\.children\]\.forEach\(n=>\{ if\(n === el \|\| n\.id === "toast"/);
      assert.match(sp, /inertSet\.forEach\(n=>\{ try\{ n\.removeAttribute\("inert"\); \}catch\(e\)\{\} \}\); inertSet = \[\];/);
      assert.match(sp, /if\(s\.id !== "fitness"\)\{ try\{ if\(typeof G\.fkPlanReadyLeave === "function"\) G\.fkPlanReadyLeave\("sport:" \+ s\.id\); \}catch\(e\)\{\} \}/);
      assert.match(app, /n\.id === "fk-sport" \|\| !n\.setAttribute/, "màn kế hoạch không inert bảng chọn bộ môn đang mở");
    });
  }
};
