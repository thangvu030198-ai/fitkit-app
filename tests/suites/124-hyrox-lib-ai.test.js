/* 23/11/2026 — Hyrox: kho bài dùng màn của Gym (thư viện + chi tiết), nút YouTube theo tên tiếng Anh, ngữ cảnh Hyrox cho Trợ lý AI */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — kho bài trên màn Thư viện của Gym, chi tiết bài, ngữ cảnh AI",
  area: "hyrox/hyrox-home.js (FKHyroxLib), library.js, ai-coach.js",
  async define(t){
    t.test("HL-01: màn Thư viện ở Hyrox = kho bài Hyrox (8 trạm · chạy · bổ trợ · sức mạnh từ kho Gym), cùng thẻ hàng của Gym", async ()=>{
      const app = await t.app(); await toHyrox(app);
      await app.ev(`renderExLib()`);
      const h = app.lastHtml("exlib-content");
      assert.match(h, /id="hx-lib-q"/); assert.equal((h.match(/data-hx-cat=/g) || []).length, 6);   // T5: + nhóm "Không có máy"
      assert.ok((h.match(/class="list-item exlib-row"/g) || []).length >= 40);
      for(const w of ["SkiErg", "Sled Push", "Sled Pull", "Burpee Broad Jump", "Rowing", "Farmers Carry", "Sandbag Lunges", "Wall Balls", "Compromised Running", "Bài chuẩn Fitness", "152 kg"]) assert.ok(h.includes(w), w);
      assert.ok(h.indexOf("SkiErg (SkiErg)") < h.indexOf("Sled Push") && h.indexOf("Sandbag Lunges") < h.indexOf("Wall Balls"), "trạm theo thứ tự race");
      const keys = app.evj(`libItems(null).map(x=> x.key)`);
      assert.ok(keys.includes("hx:hx-row") && keys.includes("fk:squat")); assert.ok(!keys.some(k=> /^db:/.test(k)), "không kéo 800+ bài thư viện mở vào kho Hyrox");
      app.ev(`FKHyroxLib.cat = "run"; FKHyroxLib.q = ""; FKHyroxLib.refresh()`);
      assert.ok(app.evj(`FKHyroxLib.list().map(x=> x.hx.cat)`).every(c=> c === "run"));
      app.ev(`FKHyroxLib.cat = "all"; FKHyroxLib.q = "day xe"`);
      assert.deepEqual(app.evj(`FKHyroxLib.list().map(x=> x.id)`), ["hx-sled-push"], "tìm không dấu");
      app.ev(`FKHyroxLib.q = ""`);
    });
    t.test("HL-02: bấm bài → màn chi tiết của Gym (3 tab) với chuẩn thi đấu, mức tạ theo hạng, bài thay thế, nút YouTube tìm theo tên tiếng Anh", async ()=>{
      const app = await t.app(); await toHyrox(app);
      app.ev(`FKHyrox.setProfile({ division:"pro", gender:"male" }); openLibDetail("hx:hx-sled-pull")`);
      const h = app.lastHtml("sheet-content");
      assert.match(h, /Kéo xe trượt \(Sled Pull\)/); assert.match(h, /data-ld-tab="guide"/); assert.match(h, /data-ld-tab="ana"/); assert.match(h, /data-ld-tab="hist"/);
      assert.match(h, /Chuẩn thi đấu &amp; lỗi bị phạt|Chuẩn thi đấu & lỗi bị phạt/); assert.match(h, /CẤM ngồi hay quỳ/); assert.match(h, /153 kg/); assert.match(h, /Hạng Pro Nam/);
      assert.match(h, /Phòng tập thiếu dụng cụ|Không có máy\? Thay bằng/);   // T5: bài trạm có máy → mục "Không có máy? Thay bằng" assert.match(h, /id="ld-add"/);
      const yt = /data-yt="([^"]+)"/.exec(h);
      assert.ok(yt, "có nút YouTube"); assert.match(decodeURIComponent(yt[1].replace(/&amp;/g, "&")), /search_query=Sled Pull proper form/);
      assert.ok(!/youtube\.com\/(watch|embed)/.test(h), "chỉ là link tìm kiếm, không bịa ID");
      // bài sức mạnh tham chiếu → đúng màn chi tiết của Gym
      app.ev(`openLibDetail("fk:squat")`);
      assert.match(app.lastHtml("sheet-content"), /Back Squat/);
      // lịch sử m / thời gian / kg của bài Hyrox
      app.ev(`FKHyrox.recordRows(FKHyrox.makeItem("hx-sled-pull"), {}, [{ hx:{ m:"50", t:"3:40", kg:"153" } }], "2026-11-20"); openLibDetail("hx:hx-sled-pull")`);
      const h2 = app.lastHtml("sheet-content");
      assert.match(h2, /50 m · 153 kg · 3:40/); assert.match(h2, /20\/11/);
    });
    t.test("HL-03: thêm bài Hyrox vào giáo án → mục giáo án có custom.hxId + mức tạ theo hạng; đổi lại Fitness → thư viện Gym như cũ", async ()=>{
      const app = await t.app(); await toHyrox(app);
      app.ev(`openAddToPlan("hx:hx-farmers")`);
      assert.match(app.lastHtml("sheet-content"), /Thêm vào ngày nào/);
      const it = app.evj(`FKHyrox.makeItem("hx-farmers")`);
      assert.equal(it.custom.hxId, "hx-farmers"); assert.match(it.custom.equipment, /2 × 24 kg/); assert.equal(it.reps, "200 m"); assert.equal(it.exerciseId, null);
      assert.equal(app.ev(`getExerciseMeta(${JSON.stringify(it)}).name`), "Xách tạ đi bộ (Farmers Carry)");
      app.ev(`closeSheet()`);
      await app.ev(`FKSport.set("fitness")`);
      const keys = app.evj(`libItems(null).map(x=> x.key)`);
      assert.ok(!keys.some(k=> /^hx:/.test(k))); assert.ok(keys.length >= 60);
      assert.equal(app.lastHtml("exlib-content"), "", "khung kho Hyrox được dọn để Thư viện Gym dựng lại");
    });
    t.test("HL-04: Trợ lý AI — đang ở Hyrox thì hồ sơ gửi đi có ngữ cảnh Hyrox (hạng, ngày đua, PB trạm, giáo án); ở Fitness thì không", async ()=>{
      const src = read("ai-coach.js");
      assert.match(src, /FKHyrox\.active\(\)[^\n]*aiContext/);
      const app = await t.app(); await toHyrox(app);
      app.ev(`FKHyrox.setProfile({ division:"open", gender:"female", raceDate:"2027-03-06", targetSec: 6000 }); Object.assign(FKHyrox.store(), { runPaceSec: 330, stationPB:{ row: 300 } })`);
      const c = app.ev(`FKHyrox.aiContext()`);
      for(const w of ["BỘ MÔN ĐANG TẬP: HYROX", "Open Nữ", "102 kg", "2027-03-06", "1:40:00", "5:30/km", "Chèo thuyền 5:00", "8 tuần — lần đầu về đích", "chưa kết nối đồng hồ"]) assert.ok(c.includes(w), w);
      assert.ok(c.length < 1200, "ngữ cảnh gọn");
      assert.equal(app.ev(`FKHyrox.active()`), true);
      await app.ev(`FKSport.set("fitness")`);
      assert.equal(app.ev(`FKHyrox.active()`), false, "ở Fitness ai-coach.js không ghép ngữ cảnh Hyrox");
    });
  }
};
