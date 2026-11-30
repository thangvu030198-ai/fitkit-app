/* 26/11/2026 (G1) — Sao chép buổi tập sang ngày khác (plan-tools.js · FKDays.copy): sao chép SÂU, bản sao độc lập, ghi đè + hoàn tác */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Sao chép buổi tập: sao chép sâu, bản sao độc lập, ghi đè + hoàn tác",
  area: "plan-tools.js",
  async define(t){
    const app = await t.app();
    const setup = ()=> app.run(`(()=>{
      const it = (id, o)=> Object.assign({ uid: id + "_u", exerciseId: id, custom: null, sets: 3, reps: "8-10", restSec: 90, clipId: null }, o || {});
      const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
      state.plans.cp = { id: "cp", name: "Upper/Lower test", builtin: false, days: {
        T2: { title: "Thân trên A", intensity: "Cao", duration: 65, note: "ghi chú buổi", items: [
          it("benchpress", { side: "both", equip: "barbell" }), it("bentoverrow", { scheme: "topback" }),
          { uid: "cus_u", exerciseId: null, custom: { name: "Đẩy vai máy Smith", muscle: "Vai", equipment: "Máy Smith", guide: "hd", exDbId: "Smith_Press" }, sets: 4, reps: "10-12 mỗi tay", restSec: 75, clipId: 7, side: "uni", note: "chậm 3 giây" },
          it("inclinewalk", { sets: 1, reps: "30 phút", restSec: 0, cm: { inc: 10, spd: 5, min: 30 } }) ] },
        T3: R(), T4: { title: "Thân dưới A", intensity: "Cao", duration: 60, items: [it("squat"), it("legpress")] }, T5: R(), T6: R(), T7: R(), CN: R() } };
      state.trainingPro = state.trainingPro || {}; state.trainingPro.links = state.trainingPro.links || {}; state.trainingPro.amrapItems = state.trainingPro.amrapItems || {};
      state.trainingPro.links.cp = { T2: ["benchpress_u>bentoverrow_u"], T4: ["squat_u>legpress_u"] };
      state.trainingPro.amrapItems["bentoverrow_u"] = true; })()`);
    const day = k=> app.evj(`state.plans.cp.days.${k}`);
    const strip = d=> Object.assign({}, d, { items: d.items.map(i=> Object.assign({}, i, { uid: "" })) });

    t.test("COPY-01: chép T2 → T6 — đủ tên, cường độ, thời lượng, ghi chú, mọi trường của bài (custom, một bên, dụng cụ, mục tiêu cardio, video), thứ tự; uid MỚI", ()=>{
      setup();
      const r = app.evj(`(()=>{ const r = FKDays.copy(state.plans.cp, "T2", ["T6"]); return { ok: r.ok, copied: r.copied, replaced: r.replaced }; })()`);
      assert.deepEqual(r, { ok: true, copied: ["T6"], replaced: [] });
      const a = day("T2"), b = day("T6");
      assert.deepEqual(strip(b), strip(a), "nội dung bản sao giống hệt bản gốc (trừ uid)");
      assert.equal(b.title, "Thân trên A"); assert.equal(b.items.length, 4);
      const ua = a.items.map(i=> i.uid), ub = b.items.map(i=> i.uid);
      assert.equal(new Set(ua.concat(ub)).size, 8, "8 uid khác nhau");
      assert.ok(ub[0].startsWith("benchpress_"), "uid bài lõi giữ tiền tố mã bài như app vẫn tạo");
      assert.deepEqual(a.items.map(i=> i.uid), ["benchpress_u", "bentoverrow_u", "cus_u", "inclinewalk_u"], "bản gốc không đổi");
    });
    t.test("COPY-02: bản sao ĐỘC LẬP — sửa bài / custom / xoá bài ở bản sao không đụng bản gốc (và ngược lại)", ()=>{
      setup(); app.run(`FKDays.copy(state.plans.cp, "T2", ["T6"])`);
      app.run(`(()=>{ const d = state.plans.cp.days.T6; d.title = "Thân trên B"; d.items[0].sets = 5; d.items[2].custom.name = "Đổi tên"; d.items[3].cm.inc = 15; d.items.pop(); state.plans.cp.days.T2.items[1].reps = "5"; })()`);
      const a = day("T2"), b = day("T6");
      assert.equal(a.title, "Thân trên A"); assert.equal(a.items[0].sets, 3); assert.equal(a.items[2].custom.name, "Đẩy vai máy Smith"); assert.equal(a.items[3].cm.inc, 10); assert.equal(a.items.length, 4);
      assert.equal(b.items[1].reps, "8-10", "sửa bản gốc không đổi bản sao");
    });
    t.test("COPY-03: siêu hiệp + hiệp cuối AMRAP đi theo bản sao bằng uid mới; lịch sử 'lần trước' dùng chung theo MÃ BÀI", ()=>{
      setup(); app.run(`FKDays.copy(state.plans.cp, "T2", ["T6"])`);
      const b = day("T6"), L = app.evj(`state.trainingPro.links.cp`);
      assert.deepEqual(L.T2, ["benchpress_u>bentoverrow_u"], "nối của bản gốc giữ nguyên");
      assert.deepEqual(L.T6, [b.items[0].uid + ">" + b.items[1].uid]);
      assert.equal(app.ev(`state.trainingPro.amrapItems[${JSON.stringify(b.items[1].uid)}]`), true);
      assert.equal(app.ev(`state.trainingPro.amrapItems["bentoverrow_u"]`), true);
      assert.equal(app.ev(`exKey(state.plans.cp.days.T6.items[0]) === exKey(state.plans.cp.days.T2.items[0]) && exKey(state.plans.cp.days.T6.items[2]) === exKey(state.plans.cp.days.T2.items[2])`), true);
    });
    t.test("COPY-04: nhiều ngày đích + đặt tên bản sao; ngày nguồn / ngày lạ / ngày nghỉ làm nguồn bị từ chối", ()=>{
      setup();
      const r = app.evj(`(()=>{ const r = FKDays.copy(state.plans.cp, "T2", ["T5", "T2", "XX", "CN", "T5"], { title: "  Thân trên B  " }); return { ok: r.ok, copied: r.copied }; })()`);
      assert.deepEqual(r, { ok: true, copied: ["T5", "CN"] });
      assert.equal(day("T5").title, "Thân trên B"); assert.equal(day("CN").title, "Thân trên B"); assert.equal(day("T2").title, "Thân trên A");
      assert.notEqual(day("T5").items[0].uid, day("CN").items[0].uid, "mỗi bản sao có uid riêng");
      assert.equal(app.evj(`FKDays.trainingDays(state.plans.cp)`).join(","), "T2,T4,T5,CN");
      assert.equal(app.ev(`FKDays.copy(state.plans.cp, "T3", ["T6"]).ok`), false, "ngày nghỉ không làm nguồn được");
      assert.equal(app.ev(`FKDays.copy(state.plans.cp, "T2", ["T2"]).ok`), false);
      assert.equal(app.ev(`FKDays.copy(state.plans.cp, "T2", []).ok`), false);
      assert.equal(day("T6").items.length, 0);
    });
    t.test("COPY-05: ghi đè ngày đang có buổi → replaced; Hoàn tác trả đúng buổi cũ + nối cũ, dọn AMRAP của bản sao; hoàn tác 2 lần không làm gì", ()=>{
      setup(); const before = day("T4"), rest = day("T6");
      const r = app.evj(`(()=>{ window.__r = FKDays.copy(state.plans.cp, "T2", ["T4", "T6"]); return { replaced: __r.replaced, copied: __r.copied }; })()`);
      assert.deepEqual(r, { replaced: ["T4"], copied: ["T4", "T6"] });
      assert.equal(day("T4").title, "Thân trên A"); assert.equal(app.evj(`state.trainingPro.links.cp.T4`).length, 1);
      assert.ok(!/squat_u/.test(JSON.stringify(app.evj(`state.trainingPro.links.cp.T4`))), "nối của buổi cũ không dính sang bản sao");
      const newUid = day("T4").items[1].uid; assert.equal(app.ev(`state.trainingPro.amrapItems[${JSON.stringify(newUid)}]`), true);
      assert.equal(app.ev(`__r.undo()`), true);
      assert.deepEqual(day("T4"), before, "buổi cũ trở lại nguyên vẹn (kể cả uid)"); assert.deepEqual(day("T6"), rest);
      assert.deepEqual(app.evj(`state.trainingPro.links.cp`), { T2: ["benchpress_u>bentoverrow_u"], T4: ["squat_u>legpress_u"] });
      assert.equal(app.ev(`${JSON.stringify(newUid)} in state.trainingPro.amrapItems`), false);
      assert.equal(app.ev(`__r.undo()`), false);
      assert.equal(app.evj(`FKDays.trainingDays(state.plans.cp)`).join(","), "T2,T4");
    });
    t.test("COPY-06: buổi nguồn không nối siêu hiệp chép đè lên ngày có nối → ngày đích không còn nối cũ; dữ liệu vẫn là JSON thuần", ()=>{
      setup(); app.run(`window.__r = FKDays.copy(state.plans.cp, "T4", ["T2"])`);
      assert.deepEqual(app.evj(`Object.keys(state.trainingPro.links.cp).sort()`), ["T2", "T4"]);
      assert.ok(!/benchpress_u/.test(JSON.stringify(app.evj(`state.trainingPro.links.cp.T2`))));
      assert.equal(app.ev(`JSON.stringify(JSON.parse(JSON.stringify(state.plans.cp))) === JSON.stringify(state.plans.cp)`), true);
      assert.equal(app.ev(`FKDays.KEYS.every(k=> Array.isArray(state.plans.cp.days[k].items))`), true);
    });
  }
};
