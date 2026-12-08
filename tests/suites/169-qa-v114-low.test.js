/* v115 (08/12/2026) — QA v114 lỗi THẤP (b–h):
   b. "Chào buổi sáng, Viên" — tên mặc định "Vận Động Viên" bị cắt lấy từ cuối → tên mặc định = "bạn" (fkGreetName / fkCallName).
   c. Màn "Kế hoạch đã sẵn sàng" cắt chữ ô "Năng lượng mỗi ngày", "Tuần đầu tiên" — thẻ trong cột cuộn flex bị co (overflow:hidden → min-height 0).
   d. Giới thiệu buổi "~22 phút" vs thẻ ngoài "~30 phút" → MỘT hàm FKHyroxSessions.minutesOf (cả buổi gồm 10′ khởi động/thả lỏng).
   e. Chi tiết "Đẩy xe trượt" mở từ buổi trong lịch → ex-guide khớp TÊN với bài lõi Gym (mô tả cũ "thân nghiêng khoảng 45°") → nội dung chuyên môn của kho bài Hyrox.
   f. Tìm "Seated Cable Rows" chỉ ra bài một tay → chuẩn hoá số nhiều/biến thể ở cả hai phía.
   g. "Nguồn dữ liệu & bản quyền" (ghi công giọng đọc Piper, Quaternius…) → thêm lối vào ở menu ☰ (Hồ sơ đã có ở thẻ Tài khoản).
   h. "MỚI TẬP" khi chọn "Đã tập 6 tháng – 2 năm": ĐÚNG CHỦ Ý — chỉ tập ≤ 3 buổi/tuần → Full Body 3 buổi (mẫu cấp Mới tập) hợp hơn Upper/Lower 4 buổi; 4+ buổi → mẫu Trung bình. */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "QA v114 #4b–h — lời chào, màn kế hoạch, thời lượng buổi, chi tiết bài Hyrox một nguồn, tìm số nhiều, lối vào bản quyền, cấp giáo án",
  area: "app.js, pt.js, style.css, hyrox/hyrox-sessions.js, hyrox/hyrox-workout.js, ex-guide.js, ex-guide-data.js, templates.js, hyrox/hyrox-exercises.js, exdb-vi.js",
  async define(t){
    t.test("LO-b: tên mặc định 'Vận Động Viên' → chào 'bạn' (không 'Viên'); tên thật → tên gọi (từ cuối); tiêu đề màn kế hoạch 'Kế hoạch của bạn'", async ()=>{
      const app = await t.app();
      assert.equal(app.ev(`fkGreetName({ name:"Vận Động Viên" }, "bạn")`), "bạn");
      assert.equal(app.ev(`fkGreetName({ name:"  vận động viên " }, "bạn")`), "bạn");
      assert.equal(app.ev(`fkGreetName({ name:"Nguyễn Văn An" }, "bạn")`), "An");
      assert.equal(app.ev(`fkGreetName({ name:"Thắng" }, "bạn")`), "Thắng");
      assert.equal(app.ev(`fkCallName({ name:"Vận Động Viên" }, "bạn")`), "bạn");
      app.ev(`state.profile.name = "Vận Động Viên"; state.onboarded = true; renderHomeScreen && renderHomeScreen();`);
      const h = app.ev(`document.getElementById("home-content").innerHTML`);
      assert.ok(!/>Viên</.test(h), "không cắt 'Viên'"); assert.match(h, />bạn</);
      app.ev(`showPlanReady()`);
      assert.match(app.ev(`document.getElementById("ob-ready-body").innerHTML`), /Kế hoạch của bạn đã sẵn sàng/);
    });

    t.test("LO-c: thẻ trong màn kế hoạch không bị co (flex-shrink:0) — hết cắt 'Năng lượng mỗi ngày' / 'Tuần đầu tiên' (Playwright: cao 245/354 px = scrollHeight)", ()=>{
      assert.match(read("style.css"), /\.ob-ready-body > \*\{ flex-shrink:0; \}/);
    });

    t.test("LO-d: MỘT hàm thời lượng — giới thiệu buổi = thẻ ngày = lịch tuần (Làm quen trạm A: ~30 phút)", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const r = app.evj(`(function(){ var x = FKHyroxSessions.byId("sk-intro-a"); return { m: FKHyroxSessions.minutesOf(x), day: FKHyroxPlans.dayOf("sk-intro-a").duration }; })()`);
      assert.equal(r.m, 30); assert.equal(r.day, 30);
      const w = read("hyrox/hyrox-workout.js");
      assert.match(w, /sx\.minutesOf \? sx\.minutesOf\(x, steps\)/, "giới thiệu buổi dùng minutesOf (không còn est/60 riêng)");
      assert.match(w, /Cả buổi · gồm khởi động/);
      assert.match(read("hyrox/hyrox-sessions.js"), /function minutesOf\(x, steps\)\{/);
    });

    t.test("LO-e: chi tiết bài Hyrox từ MỌI lối vào = nội dung chuyên môn kho bài (Kỹ thuật đúng / Lỗi thường gặp / Thở) — kể cả khi chỉ còn tên trùng bài lõi Gym", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const byId = app.ev(`FKGuide.html({ name:"Đẩy xe trượt (Sled Push)", hxId:"hx-sled-push", muscle:"Đùi trước / Mông / Bắp chân" }, "50 m")`);
      const byName = app.ev(`FKGuide.html({ name:"Đẩy xe trượt (Sled Push)", guide:"" }, "50 m")`);
      for(const h of [byId, byName]){
        assert.match(h, /<h5>Kỹ thuật đúng<\/h5>/); assert.match(h, /<h5>Lỗi thường gặp<\/h5>/); assert.match(h, /<h5>Thở<\/h5>/); assert.match(h, /<h5>Chuẩn thi đấu/);
        assert.ok(!/thân nghiêng khoảng 45°/.test(h), "không còn mô tả cũ của bài lõi Gym");
      }
      const it = app.evj(`(function(){ var x = FKHyrox.makeItem("hx-sled-push"); return x.custom.hxId; })()`);
      assert.equal(it, "hx-sled-push");
      assert.match(read("ex-guide.js"), /hxId: item\.custom\.hxId \|\| ""/);
      assert.match(read("hyrox/hyrox-home.js"), /G\.FKHyroxEx\.proSectionsHTML\(ex\)/, "kho bài dùng cùng hàm");
      /* bài lõi Gym "sledpush" (Fitness, khi chưa nạp Hyrox) cũng cập nhật theo chuyên môn mới */
      assert.ok(!/nghiêng khoảng 45°/.test(read("ex-guide-data.js").match(/sledpush:\{[^}]*\}/)[0]));
      assert.ok(!/thân nghiêng ~45°/.test(read("templates.js")));
    });

    t.test("LO-f: tìm kiếm chuẩn hoá số nhiều — 'Seated Cable Rows' đưa bài chuẩn 'Seated Cable Row' lên đầu, trước bài một tay", async ()=>{
      const app = await t.app();
      const r = app.evj(`(function(){ var L = [
          { key:"db:Seated_One-arm_Cable_Pulley_Rows", name:"Kéo cáp ngồi một tay (One-Arm Cable Row)", sub:"Seated One-arm Cable Pulley Rows · Lưng giữa", muscleVi:"Lưng giữa", equip:"Cáp", src:"exdb" },
          { key:"fk:seatedrow", name:"Kéo cáp ngồi (Seated Cable Row)", sub:"Lưng · Cáp", muscleVi:"Lưng", equip:"Cáp", src:"fitkit" } ];
        return exdbVi.rank(L, "Seated Cable Rows", exdbVi.itemKeyOf).map(function(x){ return x.key; }); })()`);
      assert.equal(r[0], "fk:seatedrow", "bài chuẩn lên đầu");
      assert.ok(r.includes("db:Seated_One-arm_Cable_Pulley_Rows"));
      const r2 = app.evj(`exdbVi.rank([{ key:"a", name:"Cuốn tạ (Barbell Curl)", sub:"", muscleVi:"", equip:"", src:"fitkit" }], "barbell curls", exdbVi.itemKeyOf).length`);
      assert.equal(r2, 1, "curls ↔ curl");
      const r3 = app.evj(`exdbVi.rank([{ key:"p", name:"Đẩy ngực (Bench Press)", sub:"", muscleVi:"", equip:"", src:"fitkit" }], "bench presses", exdbVi.itemKeyOf).length`);
      assert.equal(r3, 1, "presses ↔ press");
    });

    t.test("LO-g: lối vào 'Nguồn dữ liệu & bản quyền' ở menu ☰ (mở đúng openCreditsSheet — có ghi công giọng đọc Piper) + Hồ sơ", async ()=>{
      const app = await t.app();
      app.ev(`openMainMenu()`);
      const h = app.ev(`document.getElementById("sheet-content").innerHTML`);
      assert.match(h, /class="btn btn-ghost btn-block te-menu-credits" onclick="closeSheet\(\);setTimeout\(openCreditsSheet,120\);"/);
      assert.match(read("pt.js"), /<div class="link-row" onclick="openCreditsSheet\(\)"/, "Hồ sơ → Tài khoản");
      app.ev(`closeSheet(); openCreditsSheet()`);
      assert.match(app.ev(`document.getElementById("sheet-content").innerHTML`), /Piper|vais1000/);
    });

    t.test("LO-h: 'MỚI TẬP' khi chọn 'Đã tập 6 tháng – 2 năm' là CHỦ Ý khi chỉ tập ≤ 3 buổi/tuần (Full Body 3 buổi); 4 buổi → mẫu Trung bình", async ()=>{
      const app = await t.app();
      const r = app.evj(`[ fkDefaultTemplate({ gender:"female", level:"intermediate", daysPerWeek:3, age:30, equipment:"gym" }, {}).id,
        fkDefaultTemplate({ gender:"female", level:"intermediate", daysPerWeek:4, age:30, equipment:"gym" }, {}).id,
        fkDefaultTemplate({ gender:"male", level:"intermediate", daysPerWeek:4, age:30, equipment:"gym" }, {}).id ]`);
      assert.equal(r[0], "tpl-f-fb", "3 buổi → Full Body nữ 3 buổi (mẫu cấp Mới tập — chủ ý)");
      assert.notEqual(r[1], "tpl-f-fb", "4 buổi → mẫu cấp Trung bình");
      assert.notEqual(r[2], "tpl-m-fb");
      assert.match(read("app.js"), /if\(lv === "intermediate" && days && days <= 3\) lv = "beginner";/);
    });
  }
};
