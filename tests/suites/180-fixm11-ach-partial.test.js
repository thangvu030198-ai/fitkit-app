/* 15/12/2026 (FIX-MAC11, web v124) — huy hiệu "Bước chân đầu tiên" (+50 XP) từng được tặng cho buổi AMRAP "kết thúc sớm" 37 s: hyrox-core.js
   lưu buổi dở vẫn thêm ngày vào finishedDates + nhật ký buổi completed > 0, achievements.js buildCtx đếm cả hai. Nay MỘT luật
   (isCountedSession — giống hyrox-p0.js doneMap / schedule.js autoDoneCount / app Flutter counted_session.dart): buổi dở không tính buổi,
   không tính huy hiệu / XP. Không đổi dữ liệu ghi. Kịch bản dùng chung với app Flutter: tests/lib/fixm11-fixture.js. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const F = require("../lib/fixm11-fixture");
module.exports = {
  name: "FIX-MAC11 — huy hiệu / XP chỉ tính buổi hợp lệ (buổi Hyrox kết thúc sớm không tính)",
  area: "achievements.js (buildCtx, isCountedSession), hyrox/hyrox-core.js (dữ liệu lưu)",
  async define(t){
    const app = await t.app(); app.setNow(F.NOW);
    await toHyrox(app);
    const R = {}, D = {};
    F.SCEN.forEach(sc=>{ F.setup(app, sc); D[sc.id] = F.dump(app); R[sc.id] = F.read(app); });
    t.test("FM11-01: AMRAP lưu sớm 37 s → KHÔNG có huy hiệu buổi đầu tiên, 0 buổi, 0 XP từ buổi (dữ liệu web vẫn ghi như cũ)", ()=>{
      const d = D["amrap-early"];
      assert.equal(d.sessions.length, 1); assert.equal(d.sessions[0].partial, true);
      assert.deepEqual(d.finishedDates, ["2026-12-15"]);   // định dạng / cách ghi không đổi
      assert.ok(Number(d.trainingPro.log[0].completed) > 0);
      assert.equal(R["amrap-early"].s1, false);
      assert.equal(R["amrap-early"].sessions, 0);
      assert.deepEqual(R["amrap-early"].sessDates, []);
      assert.deepEqual(R["amrap-early"].early, ["2026-12-15"]);
    });
    t.test("FM11-02: tập đủ → huy hiệu buổi đầu tiên hôm nay, 1 buổi; XP lớn hơn kịch bản lưu sớm", ()=>{
      assert.equal(R["amrap-full"].s1, true); assert.equal(R["amrap-full"].s1At, "2026-12-15");
      assert.equal(R["amrap-full"].sessions, 1);
      assert.ok(R["amrap-full"].xp > R["amrap-early"].xp);
    });
    t.test("FM11-03: thi thử kết thúc sớm → không tính", ()=>{
      assert.equal(R["race-early"].s1, false); assert.equal(R["race-early"].sessions, 0);
    });
    t.test("FM11-04: lưu sớm rồi tập đủ cùng ngày → 1 buổi; buổi dở hôm trước + đủ hôm nay → huy hiệu tính hôm nay", ()=>{
      assert.equal(R["early-then-full"].sessions, 1); assert.deepEqual(R["early-then-full"].early, []);
      assert.equal(R["early-old-full-new"].s1At, "2026-12-15"); assert.deepEqual(R["early-old-full-new"].sessDates, ["2026-12-15"]);
    });
    t.test("FM11-05: Hyrox lưu sớm + Gym đủ bài cùng ngày → ngày đó vẫn là 1 buổi (Gym)", ()=>{
      assert.equal(R["early-plus-gym"].sessions, 1); assert.deepEqual(R["early-plus-gym"].sessDates, ["2026-12-14"]);
    });
    t.test("FM11-06: một luật isCountedSession / isCountedLog; mã nguồn; sw.js v124", ()=>{
      const A = app.ctx.FKAch;
      assert.equal(A.isCountedSession({ sport: "hyrox", partial: true }), false);
      assert.equal(A.isCountedSession({ sport: "hyrox", title: "Mô phỏng race (kết thúc sớm)" }), false);
      assert.equal(A.isCountedSession({ sport: "hyrox", partial: false, title: "AMRAP 20" }), true);
      assert.equal(A.isCountedLog({ id: "x", title: "AMRAP 20 (kết thúc sớm)", completed: 1 }, {}), false);
      assert.equal(A.isCountedLog({ id: "w1", title: "AMRAP 20", completed: 1 }, { w1: { partial: true } }), false);
      assert.equal(A.isCountedLog({ id: "g", title: "Thân trên", completed: 3 }, {}), true);
      assert.match(read("achievements.js"), /if\(!isCountedLog\(e, byId\)\) return;/);
      assert.match(read("sw.js"), /const CACHE = "fitkit-v12[4-9]";/);
    });
  },
};
