/* 26/11/2026 (G1) — Bài cardio trên máy chạy bộ (cardio-machine.js · FKCardio): nhận diện bài, mục tiêu 12-3-30, định dạng, quãng đường, kỷ lục, đặt mục tiêu trong giáo án */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Cardio máy chạy bộ: nhận diện bài, mục tiêu độ dốc / tốc độ / thời gian, giáo án",
  area: "cardio-machine.js, app.js (sửa bài trong giáo án)",
  async define(t){
    const app = await t.app();
    const kind = o=> app.ev(`FKCardio.kind(${JSON.stringify(o)})`);
    const tg = o=> { const r = app.evj(`FKCardio.target(${JSON.stringify(o)})`); return [r.inc, r.spd, r.min]; };

    t.test("CM-01: nhận diện bằng metadata — đi bộ dốc, chạy máy, đi bộ máy (mã bài / mã thư viện / tên / dụng cụ)", ()=>{
      assert.equal(kind({ exerciseId: "inclinewalk" }), "treadmill");
      assert.equal(kind({ custom: { name: "Đi bộ trên máy (Treadmill)", exDbId: "Walking_Treadmill" } }), "treadmill");
      assert.equal(kind({ custom: { name: "Chạy bộ trên máy", muscle: "Tim mạch", equipment: "Máy" } }), "treadmill");
      assert.equal(kind({ custom: { name: "Jogging", exDbId: "Jogging_Treadmill" } }), "treadmill");
      assert.equal(kind({ custom: { name: "Đi bộ nhanh", muscle: "Tim mạch", equipment: "Máy chạy bộ" } }), "treadmill");
      assert.equal(kind({ custom: { name: "Đi bộ dốc trên máy (cardio nhẹ sau tập)", muscle: "Tim mạch", equipment: "—" } }), "treadmill");
      assert.equal(kind({ custom: { name: "Incline Walk 10%", muscle: "Tuỳ chỉnh" } }), "treadmill");
    });
    t.test("CM-02: KHÔNG nhận nhầm — bài tạ, chạy ngoài trời, đi bộ thường, xe đạp, máy chèo, bài Hyrox", ()=>{
      ["benchpress", "squat", "running", "walking", "zone2", "rowing", "jumprope", "intervalwalk"].forEach(id=> assert.equal(kind({ exerciseId: id }), "", id));
      assert.equal(kind({ custom: { name: "Đạp xe tại chỗ", muscle: "Tim mạch", equipment: "Xe đạp" } }), "");
      assert.equal(kind({ custom: { name: "Elliptical", muscle: "Tim mạch", equipment: "Máy elliptical" } }), "");
      assert.equal(kind({ custom: { name: "Đẩy ngực máy", muscle: "Ngực", equipment: "Máy chạy bộ" } }), "", "dụng cụ ghi nhầm nhưng không phải bài đi / chạy");
      assert.equal(kind({ custom: { name: "Chạy 1 km (Treadmill)", hxId: "run_1k" } }), "", "bài Hyrox giữ luồng riêng");
      assert.equal(kind(null), ""); assert.equal(kind({}), "");
      assert.equal(app.ev(`FKEquip.familyOf({ exerciseId: "inclinewalk" })`), null, "đi bộ dốc không còn bị xếp vào nhóm 'Đẩy ngực dốc lên' (nút Đổi dụng cụ sai)");
      assert.equal(app.ev(`FKEquip.familyOf({ exerciseId: "inclinedb" }).f.id`), "incline", "bài đẩy ngực dốc lên vẫn đổi dụng cụ được");
      assert.ok(app.ev(`FKCardio.KINDS.treadmill.fields.map(f=> f.k).join(",")`) === "inc,spd,min", "khung mở rộng: mỗi loại máy khai báo trường riêng");
    });
    t.test("CM-03: mục tiêu — 12-3-30 → dốc 12 % · 3 dặm/giờ ≈ 4,8 km/h · 30 phút; 'số lần' của giáo án và mục tiêu đặt tay ghi đè", ()=>{
      assert.deepEqual(tg({ exerciseId: "inclinewalk", reps: "30 phút" }), [12, 4.8, 30]);
      assert.deepEqual(tg({ exerciseId: "inclinewalk", reps: "60 phút" }), [12, 4.8, 60], "ảnh chủ app: 1 hiệp × 60 phút");
      assert.deepEqual(tg({ exerciseId: "inclinewalk", reps: "15-20 phút, dốc 6–8% · mỗi tuần +1–2% tới 12%" }), [6, 4.8, 20]);
      assert.deepEqual(tg({ exerciseId: "inclinewalk", reps: "30 phút", cm: { inc: 10, spd: "5,5" } }), [10, 5.5, 30]);
      assert.deepEqual(tg({ custom: { name: "Chạy bộ trên máy (Treadmill)" }, reps: "20 phút · 9 km/h" }), ["", 9, 20]);
      assert.deepEqual(tg({ custom: { name: "Đi bộ trên máy" }, reps: "12" }), ["", "", ""], "không đoán bừa khi không có dữ kiện");
      assert.equal(app.ev(`FKCardio.pattern("Squat 5x5")`), null); assert.equal(app.ev(`FKCardio.pattern("Bài 2026-11-26")`), null);
      const n = app.ev(`FKCardio.noteHTML({ exerciseId: "inclinewalk", reps: "30 phút" }, [])`);
      assert.match(n, /12-3-30 = dốc 12 % · 3 dặm\/giờ \(≈ 4,8 km\/h\) · 30 phút/); assert.match(n, /km\/h/);
    });
    t.test("CM-04: điền sẵn từng hiệp — mục tiêu đặt tay > lần trước (đúng hiệp, thiếu thì hiệp cuối) > suy từ tên", ()=>{
      const last = `{ date: "2026-11-20", sets: [{ kg: 0, reps: 0, incline: 10, speed: 5.2, min: 25 }, { kg: 0, reps: 0, incline: 8, speed: 6, min: 10 }] }`;
      assert.deepEqual(app.evj(`FKCardio.rowDefaults({ exerciseId: "inclinewalk", reps: "30 phút" }, 0, null)`), { inc: "12", spd: "4,8", min: "30" });
      assert.deepEqual(app.evj(`FKCardio.rowDefaults({ exerciseId: "inclinewalk", reps: "30 phút" }, 0, ${last})`), { inc: "10", spd: "5,2", min: "25" });
      assert.deepEqual(app.evj(`FKCardio.rowDefaults({ exerciseId: "inclinewalk", reps: "30 phút" }, 3, ${last})`), { inc: "8", spd: "6", min: "10" });
      assert.deepEqual(app.evj(`FKCardio.rowDefaults({ exerciseId: "inclinewalk", reps: "30 phút", cm: { min: 45 } }, 0, ${last})`), { inc: "10", spd: "5,2", min: "45" });
      assert.deepEqual(app.evj(`FKCardio.rowDefaults({ exerciseId: "inclinewalk", reps: "30 phút" }, 0, { date: "2026-11-20", sets: [{ kg: 0, reps: 0 }] })`), { inc: "12", spd: "4,8", min: "30" }, "bản ghi cũ (chỉ ✓) → về mục tiêu");
    });
    t.test("CM-05: bản ghi + định dạng — '12 % · 4,8 km/h · 30 phút', quãng đường = tốc độ × thời gian, kẹp giá trị, dấu phẩy thập phân", ()=>{
      assert.deepEqual(app.evj(`FKCardio.rowRecord({ kg: "", reps: "", cm: { inc: "12", spd: "4,8", min: "30" } })`), { incline: 12, speed: 4.8, min: 30 });
      assert.deepEqual(app.evj(`FKCardio.rowRecord({ cm: { inc: "", spd: "abc", min: "" } })`), {});
      assert.deepEqual(app.evj(`FKCardio.rowRecord({ cm: { inc: "99", spd: "55", min: "9999" } })`), { incline: 40, speed: 30, min: 600 });
      assert.deepEqual(app.evj(`FKCardio.rowRecord({ cm: { inc: "0", spd: "9.5", min: "20" } })`), { incline: 0, speed: 9.5, min: 20 }, "dốc 0 % vẫn là số liệu thật");
      assert.equal(app.ev(`FKCardio.setTxt({ incline: 12, speed: 4.8, min: 30 })`), "12 % · 4,8 km/h · 30 phút");
      assert.equal(app.ev(`FKCardio.setTxt({ speed: 9, min: 20 })`), "9 km/h · 20 phút");
      assert.equal(app.ev(`FKCardio.setsTxt([{ incline: 12, speed: 4.8, min: 30 }, { incline: 12, speed: 4.8, min: 30 }])`), "2 hiệp · 12 % · 4,8 km/h · 30 phút");
      assert.equal(app.ev(`FKCardio.setsTxt([{ incline: 12, speed: 4.8, min: 30 }, { incline: 10, speed: 5, min: 10 }])`), "12 % · 4,8 km/h · 30 phút | 10 % · 5 km/h · 10 phút"); assert.equal(app.ev(`FKCardio.setTxt({ kg: 0, reps: 0 })`), "");
      assert.equal(app.ev(`FKCardio.dist({ speed: 4.8, min: 30 })`), 2.4); assert.equal(app.ev(`FKCardio.dist({ incline: 12, min: 30 })`), 0);
      assert.deepEqual(app.evj(`FKCardio.sumOf([{ incline: 12, speed: 4.8, min: 30 }, { speed: 9, min: 10 }])`), { min: 40, km: 3.9 });
      assert.equal(app.ev(`FKCardio.sumTxt([{ incline: 12, speed: 4.8, min: 30 }])`), "30 phút · ≈ 2,4 km");
      assert.equal(app.ev(`FKCardio.lastTxt({ date: "2026-11-24", sets: [{ kg: 0, reps: 0, incline: 12, speed: 4.8, min: 30 }] })`), "Lần trước (24/11): 12 % · 4,8 km/h · 30 phút");
      assert.equal(app.ev(`FKCardio.lastTxt({ date: "2026-11-24", sets: [{ kg: 0, reps: 0 }] })`), "", "dữ liệu cũ → để app hiện như trước");
    });
    t.test("CM-06: lịch sử riêng (state.cardioLog) + kỷ lục quãng đường / thời gian; cùng buổi lưu lại không đếm trùng; dữ liệu JSON", ()=>{
      app.run(`delete state.cardioLog`);
      assert.deepEqual(app.evj(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ incline: 12, speed: 4.8, min: 30 }], "2026-11-20", "s1")`), [], "buổi đầu không báo kỷ lục");
      assert.deepEqual(app.evj(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ incline: 12, speed: 4.8, min: 30 }], "2026-11-22", "s2")`), []);
      const pr = app.evj(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ incline: 12, speed: 5, min: 36 }], "2026-11-24", "s3")`);
      assert.equal(pr.length, 1); assert.match(pr[0].text, /kỷ lục quãng đường ≈ 3 km/);
      const pr2 = app.evj(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ incline: 15, speed: 3, min: 45 }], "2026-11-25", "s4")`);
      assert.equal(pr2.length, 1); assert.match(pr2[0].text, /kỷ lục thời gian 45 phút/);
      app.run(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ incline: 15, speed: 3, min: 45 }], "2026-11-25", "s4")`);
      const L = app.evj(`state.cardioLog.inclinewalk`);
      assert.equal(L.list.length, 4); assert.equal(L.list[3].sets.length, 1); assert.equal(L.list[2].km, 3); assert.equal(L.kind, "treadmill");
      assert.deepEqual(app.evj(`FKCardio.record("inclinewalk", "Đi bộ dốc", [{ kg: 0, reps: 0 }], "2026-11-26")`), [], "hiệp không có số → không ghi");
      assert.equal(app.ev(`FKCardio.history("inclinewalk").length`), 4);
      assert.equal(app.ev(`(()=>{ const s = normalizeState(JSON.parse(JSON.stringify(state))); return s.cardioLog.inclinewalk.list.length; })()`), 4, "qua chuẩn hoá / sao lưu vẫn còn");
    });
    t.test("CM-07: sửa bài trong giáo án — bài máy chạy bộ có 3 ô mục tiêu (dốc / tốc độ / thời gian) thay ô 'Số lần'; lưu → item.cm + '45 phút'", ()=>{
      app.run(`(()=>{ const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
        state.plans.cmp = { id: "cmp", name: "Cardio test", builtin: false, days: { T2: { title: "Cardio", intensity: "Vừa", duration: 30, items: [
          { uid: "iw", exerciseId: "inclinewalk", custom: null, sets: 1, reps: "30 phút", restSec: 0, clipId: null }, { uid: "bp", exerciseId: "benchpress", custom: null, sets: 3, reps: "8-10", restSec: 90, clipId: null }] }, T3: R(), T4: R(), T5: R(), T6: R(), T7: R(), CN: R() } };
        plansUI = { mode: "edit", planId: "cmp", day: "T2" }; openPlanItemEditor(state.plans.cmp, "T2", "iw"); })()`);
      let h = app.lastHtml("sheet-content");
      assert.match(h, /id="pie-cm-inc"[^>]*value="12"/); assert.match(h, /id="pie-cm-spd"[^>]*value="4,8"/); assert.match(h, /id="pie-cm-min"[^>]*value="30"/);
      assert.match(h, /Độ dốc \(%\)/); assert.match(h, /Tốc độ \(km\/h\)/); assert.match(h, /Thời gian \(phút\)/); assert.match(h, /inputmode="decimal"/);
      assert.ok(!/id="pie-reps"/.test(h), "không còn ô 'Số lần' cho bài này"); assert.match(h, /id="pie-sets"/);
      app.run(`document.getElementById("pie-sets").value = "2"; document.getElementById("pie-rest").value = "60"; document.getElementById("pie-cm-inc").value = "10"; document.getElementById("pie-cm-spd").value = "5,5"; document.getElementById("pie-cm-min").value = "45"; document.getElementById("pie-save").click()`);
      assert.deepEqual(app.evj(`state.plans.cmp.days.T2.items[0]`), { uid: "iw", exerciseId: "inclinewalk", custom: null, sets: 2, reps: "45 phút", restSec: 60, clipId: null, cm: { inc: 10, spd: 5.5, min: 45 } });
      assert.match(app.ev(`renderPlanEditorHTML(state.plans.cmp)`), /2 hiệp · 10 % · 5,5 km\/h · 45 phút/);
      assert.match(app.ev(`renderPlanEditorHTML(state.plans.cmp)`), /3 hiệp × 8-10/, "bài tạ vẫn 'hiệp × lần'");
    });
    t.test("CM-08: bài tạ trong giáo án KHÔNG đổi — vẫn Số hiệp / Số lần / Nghỉ, không có ô cardio", ()=>{
      app.run(`openPlanItemEditor(state.plans.cmp, "T2", "bp")`);
      const h = app.lastHtml("sheet-content");
      assert.match(h, /id="pie-reps"[^>]*value="8-10"/); assert.ok(!/pie-cm-/.test(h));
      app.run(`document.getElementById("pie-sets").value = "4"; document.getElementById("pie-reps").value = "6-8"; document.getElementById("pie-rest").value = "120"; document.getElementById("pie-save").click()`);
      assert.deepEqual(app.evj(`(()=>{ const i = state.plans.cmp.days.T2.items[1]; return [i.sets, i.reps, i.restSec, "cm" in i]; })()`), [4, "6-8", 120, false]);
    });
  }
};
