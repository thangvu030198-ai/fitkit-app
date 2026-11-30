/* 26/11/2026 (G1) — Sao chép buổi tập: tờ chọn ngày, xác nhận ghi đè, "Chép từ ngày khác" ở ngày nghỉ, Hoàn tác, số buổi/tuần, lối tắt trong Đổi ngày tập */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Sao chép buổi tập — giao diện: chọn nhiều ngày, ghi đè có xác nhận, ngày nghỉ, hoàn tác, số buổi/tuần",
  area: "plan-tools.js, app.js (màn sửa giáo án)",
  async define(t){
    const app = await t.app();
    const setup = ()=> app.run(`(()=>{
      const mk = (t, ids)=> ({ title: t, intensity: "Vừa", duration: 50, items: ids.map(id=> ({ uid: id + "_u", exerciseId: id, custom: null, sets: 3, reps: "8-10", restSec: 90, clipId: null })) });
      const R = ()=> ({ title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] });
      state.plans.ui = { id: "ui", name: "4 buổi test", builtin: false, days: { T2: mk("Thân trên <b>A</b>", ["benchpress","bentoverrow"]), T3: mk("Thân dưới A", ["squat","legpress"]), T4: R(), T5: mk("Thân trên B", ["overheadpress","pullup"]), T6: R(), T7: mk("Thân dưới B", ["deadlift","lunges"]), CN: R() } };
      state.activePlanId = "ui"; window.__done = 0; })()`);
    const html = ()=> app.lastHtml("sheet-content");
    const bars = ()=> app.evj(`document.body.children.filter(c=> /fk-copy-undo/.test(c.className || "")).map(c=> c.innerHTML)`);
    const count = ()=> app.evj(`FKDays.trainingDays(state.plans.ui)`).length;

    t.test("CUI-01: tờ 'Sao chép buổi tập' — 7 ngày, ngày nguồn khoá, ngày nghỉ ghi 'Nghỉ', ngày có buổi hiện tên; nút khoá tới khi chọn; tên buổi được escape", ()=>{
      setup(); app.run(`FKDays.openCopy(state.plans.ui, "T2", ()=>{ __done++; })`);
      const h = html();
      assert.match(h, /Sao chép buổi tập/); assert.equal((h.match(/data-copy-day="/g) || []).length, 7);
      assert.match(h, /data-copy-day="T2"[^>]*disabled/); assert.match(h, /Buổi nguồn/);
      assert.match(h, /data-copy-day="T4"[\s\S]*?<b>Nghỉ<\/b>/); assert.match(h, /Thân dưới A[\s\S]*?đang có buổi/);
      assert.match(h, /id="fk-copy-go"[^>]*disabled/); assert.match(h, /id="fk-copy-name"[^>]*value="Thân trên &lt;b&gt;A&lt;\/b&gt;"/);
      assert.ok(!/<b>A<\/b>/.test(h), "không chèn HTML thô từ tên buổi");
    });
    t.test("CUI-02: chọn NHIỀU ngày trống → 'Sao chép sang 2 ngày' → chép ngay (không hỏi), lưu, 4 → 6 buổi/tuần, có thanh Hoàn tác", ()=>{
      setup(); app.run(`FKDays.openCopy(state.plans.ui, "T2", ()=>{ __done++; })`);
      app.run(`FKDays._copyCtl.toggle("T4"); FKDays._copyCtl.toggle("T6"); FKDays._copyCtl.toggle("T2")`);
      assert.deepEqual(app.evj(`FKDays._copyCtl.sel.sort()`), ["T4", "T6"], "ngày nguồn không chọn được");
      const h = html(); assert.match(h, /Sao chép sang 2 ngày/); assert.match(h, /Sẽ thêm buổi mới/); assert.ok(!/id="fk-copy-go"[^>]*disabled/.test(h));
      app.run(`FKDays._copyCtl.submit()`);
      assert.equal(count(), 6); assert.equal(app.ev(`state.plans.ui.days.T6.title`), "Thân trên <b>A</b>");
      assert.equal(app.ev(`__done`), 1, "màn đang mở được vẽ lại");
      const saved = JSON.parse(app.ev(`localStorage.getItem("fitkit_state_v1")`));
      assert.equal(saved.plans.ui.days.T4.items.length, 2, "đã lưu (đồng bộ như mọi lần sửa giáo án)");
      const b = bars(); assert.equal(b.length, 1); assert.match(b[0], /Đã chép sang T4 · T6 · 6 buổi\/tuần/); assert.match(b[0], /Hoàn tác/);
      assert.match(app.ev(`renderPlanListHTML()`), /6 buổi\/tuần/);
    });
    t.test("CUI-03: chọn ngày ĐANG CÓ buổi → cảnh báo 'sẽ thay thế' + bước xác nhận; Quay lại giữ lựa chọn; Thay thế → ghi đè; Hoàn tác trả buổi cũ", ()=>{
      setup(); app.run(`FKDays.openCopy(state.plans.ui, "T2", ()=>{ __done++; })`);
      app.run(`FKDays._copyCtl.toggle("T3"); FKDays._copyCtl.setName("Thân trên C")`);
      let h = html(); assert.match(h, /Sẽ thay thế buổi này/); assert.match(h, /Thứ 3 đang có buổi — bản sao sẽ thay thế/);
      app.run(`FKDays._copyCtl.submit()`);
      assert.equal(app.ev(`FKDays._copyCtl.step`), "confirm"); assert.equal(app.ev(`state.plans.ui.days.T3.title`), "Thân dưới A", "chưa ghi gì khi chưa xác nhận");
      h = html(); assert.match(h, /Thay thế 1 buổi đang có\?/); assert.match(h, /Thân dưới A/); assert.match(h, /id="fk-copy-yes"/); assert.match(h, /id="fk-copy-back"/);
      app.ev(`document.getElementById("fk-copy-back").click()`);
      assert.equal(app.ev(`FKDays._copyCtl.step`), "pick"); assert.deepEqual(app.evj(`FKDays._copyCtl.sel`), ["T3"]);
      app.run(`FKDays._copyCtl.submit()`); app.ev(`document.getElementById("fk-copy-yes").click()`);
      assert.equal(app.ev(`state.plans.ui.days.T3.title`), "Thân trên C"); assert.equal(count(), 4, "thay thế không đổi số buổi");
      assert.match(bars().pop(), /thay 1 buổi/);
      assert.equal(app.ev(`FKDays.undoLast()`), true);
      assert.equal(app.ev(`state.plans.ui.days.T3.title`), "Thân dưới A"); assert.deepEqual(app.evj(`state.plans.ui.days.T3.items.map(i=> i.uid)`), ["squat_u", "legpress_u"]);
      assert.equal(JSON.parse(app.ev(`localStorage.getItem("fitkit_state_v1")`)).plans.ui.days.T3.title, "Thân dưới A", "hoàn tác cũng được lưu");
      assert.equal(app.ev(`FKDays.undoLast()`), false);
    });
    t.test("CUI-04: ngày nghỉ — tờ 'Chép từ ngày khác' liệt kê 4 buổi trong tuần; chọn 1 buổi → ngày nghỉ thành buổi tập, 4 → 5 buổi/tuần", ()=>{
      setup(); app.run(`FKDays.openCopyFrom(state.plans.ui, "CN", ()=>{ __done++; })`);
      const h = html(); assert.match(h, /Chép từ ngày khác/); assert.match(h, /Chủ nhật/);
      assert.deepEqual((h.match(/data-copy-from="[^"]+"/g) || []).map(x=> x.slice(16, -1)), ["T2", "T3", "T5", "T7"]);
      app.run(`FKDays._fromCtl.pick("T7")`);
      assert.equal(app.ev(`state.plans.ui.days.CN.title`), "Thân dưới B"); assert.equal(count(), 5);
      assert.deepEqual(app.evj(`state.plans.ui.days.CN.items.map(i=> i.exerciseId)`), ["deadlift", "lunges"]);
      assert.notEqual(app.ev(`state.plans.ui.days.CN.items[0].uid`), "deadlift_u");
      assert.match(app.ev(`renderPlanListHTML()`), /5 buổi\/tuần/);
      assert.equal(app.ev(`FKDays.undoLast()`), true); assert.equal(count(), 4); assert.equal(app.ev(`state.plans.ui.days.CN.items.length`), 0);
    });
    t.test("CUI-05: màn sửa giáo án — ngày có bài có nút 'Sao chép buổi này sang ngày khác', ngày nghỉ có 'Chép từ ngày khác'; giáo án chưa có buổi nào thì không hiện", ()=>{
      setup();
      const mount = (day)=> app.evj(`(()=>{ const card = document.createElement("div"), hint = document.createElement("p"); const out = [];
        hint.insertAdjacentElement = (pos, el)=>{ out.push(el.className + "|" + el.innerHTML); };
        const _a = card.appendChild.bind(card); card.appendChild = el=>{ out.push(el.className + "|" + el.innerHTML); return _a(el); };
        const box = { querySelector: s=> s === ".card" ? card : s === ".empty-hint" ? hint : null };
        FKDays.mountCopy(state.plans.ui, ${JSON.stringify(day)}, box); return out; })()`);
      let o = mount("T2"); assert.equal(o.length, 1); assert.match(o[0], /fk-copy-btn\|.*Sao chép buổi này sang ngày khác/);
      o = mount("T4"); assert.equal(o.length, 1); assert.match(o[0], /fk-copy-from\|.*Chép từ ngày khác/);
      app.run(`FKDays.KEYS.forEach(k=>{ state.plans.ui.days[k].items = []; })`);
      assert.equal(mount("T4").length, 0);
    });
    t.test("CUI-06: tờ 'Đổi ngày tập' có lối tắt 'Lặp lại buổi này vào ngày khác' trên mỗi buổi, hành vi dời lịch cũ giữ nguyên", ()=>{
      setup(); app.run(`FKDays.open(state.plans.ui)`);
      const h = html();
      assert.deepEqual((h.match(/data-days-copy="[^"]+"/g) || []).map(x=> x.slice(16, -1)), ["T2", "T3", "T5", "T7"]);
      assert.match(h, /Lặp lại buổi này vào ngày khác/); assert.match(h, /fk-days-save/); assert.match(h, /data-days-set="0:T3"/); assert.match(h, /Tiến 1 ngày/);
      assert.equal(app.ev(`FKDays.shift(state.plans.ui, 1)`), 4); assert.equal(app.evj(`FKDays.trainingDays(state.plans.ui)`).join(","), "T3,T4,T6,CN");
    });
    t.test("CUI-07: chép buổi của HÔM NAY-khác sang hôm nay → màn Tập / lịch tuần đọc ngay buổi mới (suy ra từ giáo án, không lưu số buổi riêng)", ()=>{
      setup(); const k = app.ev(`todayDayKey()`);
      app.run(`(()=>{ const p = state.plans.ui, k = todayDayKey(); if(k !== "T2") p.days[k] = { title: "Nghỉ ngơi", intensity: "Nghỉ", duration: 0, items: [] }; })()`);
      if(k !== "T2"){ app.run(`FKDays.commitCopy(state.plans.ui, "T2", [todayDayKey()], {})`);
        assert.equal(app.ev(`getActivePlan().days[todayDayKey()].items.length`), 2); }
      assert.equal(app.ev(`Object.values(getActivePlan().days).filter(d=> d.items.length).length`), app.evj(`FKDays.trainingDays(state.plans.ui)`).length);
    });
  }
};
