/* 09/12/2026 (W1) — MIGRATION dữ liệu cũ → state.schedule v1 / state.scheduleDone / state.hyrox.(kit, equipPreset, swapPicks):
   chạy 1 lần, idempotent, không đổi khoá cũ, đọc đúng dữ liệu cũ (giờ nhắc, bộ môn), làm sạch dữ liệu hỏng / độc, giữ dữ liệu của bản MỚI hơn,
   đồng bộ cloud (users/{uid}/appState) mang theo khoá mới, bản web cũ (không có schedule.js) không làm mất khoá. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const strip = s=>{ const o = JSON.parse(s); delete o.schedule; delete o.scheduleDone; return o; };
module.exports = {
  name: "W1 — Migration lịch tuần chung + dụng cụ: an toàn, idempotent, tương thích web cũ / Flutter / đồng bộ",
  area: "schedule.js (ensure, seed, migrate, normalize, cleanEntry), hyrox/hyrox-core.js (getProfile), cloud.js (syncPack/syncMerge), docs",
  async define(t){
    t.test("MG-01: dữ liệu cũ (không có schedule) → tạo v1 MỘT lần; mọi khoá cũ giữ nguyên từng byte; gọi lại không đổi gì", async ()=>{
      const app = await t.app({ state:{ reminders:{ master:true, workout:{ T2:{ enabled:true, time:"06:00" } }, meal:{} } } }); app.setNow("2026-12-09T09:00");
      /* app khởi động đã chạy migration (trang chủ gọi ensure) → giả lập lại "bản lưu cũ": gỡ khoá mới rồi chạy lại */
      app.ev(`delete state.schedule; delete state.scheduleDone; FKSched._resetNorm && FKSched._resetNorm()`);
      const before = app.ev(`JSON.stringify(state)`);
      const inp = app.ev(`(function(){ var o = JSON.parse(JSON.stringify(state)); var r = FKSched.migrate(o, "gym"); return JSON.stringify(o) === JSON.stringify(state) && r.v === 1; })()`);
      assert.ok(inp, "migrate() thuần: không sửa đầu vào");
      const sc = app.evj(`FKSched.ensure()`);
      assert.equal(sc.v, 1); assert.deepEqual(sc.follow, { gym:"am", hyrox:"" }); assert.deepEqual(sc.slots, {});
      assert.deepEqual(strip(app.ev(`JSON.stringify(state)`)), strip(before), "không khoá cũ nào đổi");
      const s1 = app.ev(`JSON.stringify(state.schedule)`); app.ev(`FKSched.ensure(); FKSched.ensure()`);
      assert.equal(app.ev(`JSON.stringify(state.schedule)`), s1, "idempotent");
      assert.match(app.ev(`localStorage.getItem("fitkit_state_v1")`), /"schedule":\{"v":1/, "đã lưu xuống máy");
      app.setNow(null);
    });
    t.test("MG-02: suy lịch mặc định từ dữ liệu cũ — nhắc tập ≥ 12:00 → Gym CHIỀU; người dùng Hyrox (fk_sport) → Hyrox vào khung còn lại; người chỉ Hyrox → không tự thêm Gym", async ()=>{
      const pm = await t.app({ state:{ reminders:{ master:true, workout:{ T2:{ enabled:true, time:"18:30" }, T4:{ enabled:true, time:"19:00" }, T6:{ enabled:true, time:"07:00" } }, meal:{} } } });
      assert.deepEqual(pm.evj(`FKSched.ensure().follow`), { gym:"pm", hyrox:"" });
      const pure = pm.evj(`FKSched.seed({ plans: state.plans, activePlanId: state.activePlanId, reminders:{ workout:{} }, workoutLog:{} }, "hyrox")`);
      assert.deepEqual(pure.follow, { gym:"", hyrox:"" }, "chỉ Hyrox, chưa có giáo án Hyrox → không tự thêm gì");
      const hx = await t.app(); hx.setNow("2026-12-09T09:00"); await toHyrox(hx);
      assert.deepEqual(hx.evj(`FKSched.ensure().follow`), { gym:"am", hyrox:"pm" }, "bật Hyrox lần đầu → Hyrox vào chiều");
      hx.ev(`FKSched.setFollow("hyrox", "")`);
      assert.equal(hx.evj(`FKSched.ensure().follow.hyrox`), "", "người dùng tắt → không tự bật lại");
      const only = hx.evj(`FKSched.seed({ plans: state.plans, activePlanId: state.activePlanId, hyrox: state.hyrox, reminders:{}, workoutLog:{}, sessions:[] }, "hyrox")`);
      assert.deepEqual(only.follow, { gym:"", hyrox:"pm" }, "người chỉ tập Hyrox: lịch không chèn ngày Gym");
      hx.setNow(null);
    });
    t.test("MG-03: dữ liệu hỏng / độc (đồng bộ, sao lưu sửa tay) → làm sạch: thứ lạ, ô lạ giữ nguyên cho bản sau, entry sai bị bỏ, chuỗi có thẻ HTML bị cắt; follow trùng khung tách ra; bản v2 (MỚI hơn) không bị hạ cấp", async ()=>{
      const bad = { v:1, follow:{ gym:"am", hyrox:"am" }, slots:{ T2:{ am:{ sport:"gym", ref:"plan", plan:"@gym", dk:"T9" }, pm:{ sport:"hyrox", ref:"session", sid:"<img src=x onerror=alert(1)>", c:{ t:"<b>x</b>", min:99999 } }, eve:{ sport:"gym" } },
        XX:{ am:{ off:1 } }, T3:{ am:{ off:1 }, pm:"rác" }, T5:{ am:{ sport:"gym", ref:"plan", plan:"@gym", dk:"T5", evil:"<script>" } } }, nutri:{ adjust:"có" } };
      const app = await t.app({ state:{ schedule: bad, scheduleDone: "rác" } }); app.setNow("2026-12-09T09:00");
      const sc = app.evj(`FKSched.ensure()`);
      assert.deepEqual(sc.follow, { gym:"am", hyrox:"pm" });
      assert.ok(!("XX" in sc.slots)); assert.ok(!("am" in sc.slots.T2), "dk không hợp lệ → bỏ");
      assert.deepEqual(sc.slots.T2.pm, { id: sc.slots.T2.pm.id, sport:"hyrox", ref:"session", sid:"imgsrcxonerroralert1", c:{ t:"bx/b", min:600, int:"", g:[] } });
      assert.ok(sc.slots.T2.eve, "khung lạ (bản sau có thể thêm 'tối') được giữ nguyên");
      assert.deepEqual(sc.slots.T3, { am:{ off:1 } }); assert.ok(!("evil" in sc.slots.T5.am));
      assert.equal(sc.nutri.adjust, true); assert.deepEqual(app.evj(`state.scheduleDone`), {});
      assert.ok(!/<script|onerror=/.test(app.ev(`FKSched.plannerHTML()`)), "không chèn HTML");
      const v2 = await t.app({ state:{ schedule:{ v:2, follow:{ gym:"pm", hyrox:"am" }, slots:{}, nutri:{ adjust:false }, newField:{ a:1 } } } });
      const s2 = v2.evj(`FKSched.ensure()`);
      assert.equal(s2.v, 2); assert.deepEqual(s2.newField, { a:1 }); assert.equal(s2.nutri.adjust, false);
      app.setNow(null);
    });
    t.test("MG-04: state.hyrox cũ (chỉ equip 7 máy, không kit / equipPreset / swapPicks) đọc đúng: kit mặc định CÓ, hồ sơ suy ra; equip cũ { skierg:false } giữ nguyên", async ()=>{
      const app = await t.app({ state:{ hyrox:{ v:1, profile:{ division:"open", gender:"male", equip:{ skierg:false } }, stationPB:{}, stationPBDate:{}, log:{} } } }); app.setNow("2026-12-09T09:00");
      await toHyrox(app);
      const p = app.evj(`FKHyrox.getProfile()`);
      assert.equal(p.equip.skierg, false); assert.ok(Object.values(p.kit).every(Boolean)); assert.equal(p.equipPreset, "");
      assert.equal(app.ev(`FKHyroxEx.presetOf(FKHyrox.equipMap())`), "custom");
      assert.deepEqual(app.evj(`FKHyrox.swapPicks("sim-q1")`), {});
      assert.deepEqual(app.evj(`state.hyrox.profile.equip`), { skierg:false }, "định dạng lưu cũ không đổi (chỉ khoá false)");
      app.setNow(null);
    });
    t.test("MG-05: tương thích — loadState/normalizeState của app giữ khoá schedule/scheduleDone; đồng bộ cloud (syncPack) mang theo; gộp 2 máy (syncMerge) không mất ngày đã tick; docs có schema cho Flutter", async ()=>{
      const app = await t.app({ state:{ schedule:{ v:1, follow:{ gym:"am", hyrox:"pm" }, slots:{ T2:{ pm:{ id:"s1", sport:"hyrox", ref:"session", sid:"cr-4x1k" } } }, nutri:{ adjust:true } }, scheduleDone:{ "2026-12-08":{ am:1 } } } });
      assert.equal(app.ev(`state.schedule.slots.T2.pm.sid`), "cr-4x1k");
      const n = app.evj(`normalizeState(JSON.parse(JSON.stringify(state)))`);
      assert.deepEqual(n.scheduleDone, { "2026-12-08":{ am:1 } }); assert.equal(n.schedule.slots.T2.pm.sid, "cr-4x1k");
      const cl = read("cloud.js"); const lo = cl.match(/SYNC_LOCAL_ONLY = \[([^\]]*)\]/)[1];
      assert.ok(!/schedule/.test(lo), "lịch đồng bộ qua users/{uid}/appState (không phải khoá chỉ-máy-này)");
      const merged = app.evj(`(function(){ var C = (typeof cloud !== "undefined" ? cloud : window.cloud) || {}; var M = C.sync && C.sync.merge; return M ? M({ scheduleDone:{ "2026-12-08":{ am:1 } } }, { scheduleDone:{ "2026-12-09":{ pm:1 } } }, 1, 2) : null; })()`);
      assert.ok(merged, "cloud.sync.merge"); assert.deepEqual(Object.keys(merged.scheduleDone).sort(), ["2026-12-08", "2026-12-09"], "tick ở 2 máy được hợp (scheduleDone là khoá riêng cấp 1 → gộp theo ngày)");
      const doc = read("docs/HYROX-INTEGRATION.md");
      for(const w of ["## 17.", "state.schedule", "scheduleDone", "follow", "swapPicks", "equipPreset", "Flutter"]) assert.ok(doc.includes(w), "docs: " + w);
    });
  }
};
