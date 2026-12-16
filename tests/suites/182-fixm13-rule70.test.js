/* 16/12/2026 (FIX-MAC13, web v126) — LUẬT 70% (chủ app quyết): buổi Gym / Hyrox tập DỞ chỉ được tính vào chuỗi ngày, số buổi tuần / tháng,
   XP, huy hiệu, lịch tuần khi đạt ÍT NHẤT 70% (so số nguyên done·10 ≥ total·7: 6 bài cần 5, 10 bước cần 7, race 12/16 chặng, AMRAP ≥ 70%
   thời lượng). Dưới 70% chỉ lưu Nhật ký. MỘT luật trong achievements.js (isCountedSession / gymEntryCounted / gymDayCounted /
   countedFinDates / countedLogs) — schedule.js autoDoneCount, hyrox-p0.js doneMap, app.js updateFinishedDates / calcStreak, pt-connect.js,
   cloud-social.js, training-pro.js, ai-coach.js đều gọi hàm chung. Trước v126: Thành tích tính Gym 1/6 (≥ 1 bài) còn Trang chủ đòi 6/6
   (mac13 A — 18, 18b, 27b); Hyrox kết thúc sớm không bao giờ tính. Người dùng cũ: buổi Gym trước RULE70_FROM giữ cách tính cũ (không trừ),
   buổi cũ 70–99% được cộng bù. Không đổi định dạng dữ liệu. Kịch bản dùng chung với app Flutter: tests/lib/fixm13-fixture.js. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const F = require("../lib/fixm13-fixture");
module.exports = {
  name: "FIX-MAC13 — luật 70%: buổi tập dở (Gym + Hyrox) đạt ≥ 70% mới tính chuỗi ngày / số buổi / XP / huy hiệu / lịch tuần",
  area: "achievements.js (meets70, sessionProgress, isCountedSession, gymEntryCounted, countedFinDates, countedLogs), app.js (updateFinishedDates, fkCountedFinDates), schedule.js, hyrox-p0.js, pt-connect.js, cloud-social.js, training-pro.js, ai-coach.js",
  async define(t){
    const app = await t.app(); app.setNow(F.NOW);
    app.run(`state.onboarded = true; saveState();`);
    await toHyrox(app);
    const R = {}, D = {};
    F.SCEN.forEach(sc=>{ F.setup(app, sc); D[sc.id] = F.dump(app); R[sc.id] = F.read(app); });
    const none = r=>{ assert.deepEqual(r.fin, []); assert.deepEqual(r.logs, []); assert.equal(r.s1, false); assert.equal(r.sessions, 0); assert.equal(r.xp, 0); assert.equal(r.month, 0); assert.deepEqual(r.sessDates, []); };
    const one = (r, d)=>{ assert.deepEqual(r.fin, [d]); assert.equal(r.logs.length, 1); assert.equal(r.s1, true); assert.equal(r.sessions, 1); assert.equal(r.month, 1); assert.deepEqual(r.sessDates, [d]); };
    t.test("FM13-01: phép so số nguyên 70% — 6 bài cần 5, 5 cần 4, 4 cần 3, 10 cần 7, race 12/16; không lệch làm tròn", ()=>{
      const A = app.ctx.FKAch;
      assert.equal(typeof A.meets70, "function", "thiếu FKAch.meets70 (cây ≤ v125)");
      assert.deepEqual([6, 5, 4, 10, 16, 3, 1].map(A.need70), [5, 4, 3, 7, 12, 3, 1]);
      assert.equal(A.meets70(5, 6), true); assert.equal(A.meets70(4, 6), false); assert.equal(A.meets70(7, 10), true); assert.equal(A.meets70(69, 99), false);
      assert.equal(A.meets70(0, 0), false); assert.equal(A.meets70(12, 16), true); assert.equal(A.meets70(11, 16), false);
    });
    t.test("FM13-02: Gym 1/6 và 4/6 (mac13 A) → KHÔNG tính ở Thành tích / chuỗi / tháng / lịch tuần; vẫn lưu Nhật ký", ()=>{
      for(const id of ["gym-1of6", "gym-4of6"]){ none(R[id]); assert.equal(R[id].sched[2].gym, 0, id); assert.equal(D[id].trainingPro.log.length, 1, id); assert.ok(D[id].workoutLog["2026-12-17"], id); }
    });
    t.test("FM13-03: Gym 5/6 → tính mọi nơi + updateFinishedDates ghi ngày (trước: đòi 6/6); 6/6 vẫn tính", ()=>{
      for(const id of ["gym-5of6", "gym-6of6"]){ one(R[id], "2026-12-17"); assert.deepEqual(R[id].rawFin, ["2026-12-17"], id); assert.equal(R[id].sched[2].gym, 1, id); assert.equal(R[id].tipsStreak, 1, id); }
    });
    t.test("FM13-04: Hyrox kết thúc sớm — AMRAP 75% / 10 bước xong 7 / bước theo giây dở 80% / race 12 chặng → tính; vẫn partial + '(kết thúc sớm)'", ()=>{
      for(const id of ["amrap-75", "steps-7of10", "timed-cut-80", "race-12"]){
        one(R[id], "2026-12-17"); assert.deepEqual(R[id].counted, [true], id); assert.equal(R[id].sched[2].hyrox, 1, id);
        const s = D[id].sessions[0]; assert.equal(s.partial, true, id); assert.ok(/\(kết thúc sớm\)$/.test(s.title), id);
      }
      assert.deepEqual(R["amrap-75"].prog, [{ done: 1, total: 1 }]); assert.deepEqual(R["race-12"].prog, [{ done: 12, total: 16 }]);
      assert.deepEqual(R["steps-7of10"].prog, [{ done: 7, total: 10 }]); assert.deepEqual(R["timed-cut-80"].prog, [{ done: 7, total: 10 }]);
    });
    t.test("FM13-05: Hyrox dưới 70% — AMRAP 50% / AMRAP không tra được kho / 6 bước + 1 bước nghỉ / race 11 chặng → không tính", ()=>{
      for(const id of ["amrap-50", "amrap-unknown", "steps-6of10", "race-11"]){ none(R[id]); assert.deepEqual(R[id].counted, [false], id); assert.equal(R[id].sched[2].hyrox, 0, id); assert.deepEqual(R[id].rawFin, ["2026-12-17"], id); }
      assert.deepEqual(R["steps-6of10"].prog, [{ done: 6, total: 10 }]);
    });
    t.test("FM13-06: AMRAP lưu sớm + Gym 1/6 cùng ngày → ngày KHÔNG tính (trước: chuỗi 1); Hyrox trọn + Gym 1/6 → 1 ngày, 1 buổi, Gym 1/6 không gỡ ngày", ()=>{
      none(R["early-plus-gym16"]);
      const r = R["hx-full-plus-gym16"]; assert.deepEqual(r.fin, ["2026-12-17"]); assert.deepEqual(r.rawFin, ["2026-12-17"]);
      assert.equal(r.sessions, 1); assert.equal(r.logs.length, 1); assert.equal(r.sched[2].gym, 0); assert.equal(r.sched[2].hyrox, 1);
    });
    t.test("FM13-07: người dùng cũ — Gym 1/6 trước RULE70_FROM vẫn tính (không trừ XP); Gym 5/6 cũ chưa có trong finishedDates được cộng bù vào chuỗi", ()=>{
      assert.equal(app.ctx.FKAch.RULE70_FROM, "2026-12-17");   // = ngày phát hành v126
      one(R["gym-old-1of6"], "2026-12-10"); assert.deepEqual(R["gym-old-1of6"].rawFin, []);
      one(R["gym-old-5of6"], "2026-12-11"); assert.deepEqual(R["gym-old-5of6"].rawFin, []); assert.deepEqual(R["gym-old-5of6"].gymDays, ["2026-12-11"]);
      /* mốc = ngày phát hành v126: Gym 1/6 ngày 16/12 (trên v125 lúc chờ phát hành) vẫn tính như cũ; ngày 17/12 thì không (gym-1of6 ở FM13-02) */
      one(R["gym-1216-1of6"], "2026-12-16"); assert.deepEqual(R["gym-1216-1of6"].gymDays, ["2026-12-16"]);
      /* luật thuần (không giữ cách cũ) — chỉ để so sánh trong phân tích ảnh hưởng */
      app.run(`globalThis.FK_RULE70_FROM = ""`);
      F.setup(app, F.SCEN.find(x=> x.id === "gym-old-1of6")); none(F.read(app));
      app.run(`delete globalThis.FK_RULE70_FROM`);
    });
    t.test("FM13-08: bảng thời lượng AMRAP (HX_AMRAP_SEC) khớp kho hyrox-sessions.js", ()=>{
      const L = app.evj(`FKHyroxSessions.LIST.map(s=> [s.id, (s.parts || []).filter(p=> p.kind === "amrap").map(p=> Math.round(p.minutes * 60))]).filter(x=> x[1].length)`);
      const want = {}; L.forEach(x=> want[x[0]] = x[1][0]);
      assert.deepEqual(app.evj(`FKAch.HX_AMRAP_SEC`), want);
      assert.ok(L.every(x=> x[1].length === 1), "mỗi buổi chỉ 1 khối AMRAP");
    });
    t.test("FM13-09: mọi nơi đếm gọi hàm chung; sw.js v126", ()=>{
      const sch = read("schedule.js"), p0 = read("hyrox/hyrox-p0.js"), a = read("app.js");
      assert.match(sch, /G\.FKAch\.gymEntryCounted\(s, ds, l\)/); assert.match(sch, /ds < G\.FKAch\.rule70From\(\)/); assert.match(sch, /G\.FKAch\.isCountedSession\(x\)/);
      assert.match(p0, /!hxCounted\(s\)/); assert.match(p0, /gymCounted\(d, l\)/);
      assert.match(a, /m70\(done, dayItems\.length\)/); assert.match(a, /FKAch\.withGymDates\(state, fin\)/);
      assert.match(read("pt-connect.js"), /m70\(s\.completed\.length, s\.items\.length\)/);
      assert.match(read("cloud-social.js"), /countedFinDates\(st\)/); assert.match(read("training-pro.js"), /countedLog\(store\(\)\.log\)/); assert.match(read("ai-coach.js"), /countedFinDates\(st\)/);
      assert.match(read("sw.js"), /const CACHE = "fitkit-v126";/);
    });
    app.setNow(null);
  },
};
