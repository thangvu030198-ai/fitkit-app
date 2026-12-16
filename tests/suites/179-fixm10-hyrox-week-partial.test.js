/* 15/12/2026 (FIX-MAC10, web v123) — thẻ "Lịch tuần" của giáo án Hyrox (hyrox-p0.js doneMap) từng tính buổi DỞ là đã tập: AMRAP 20 lưu
   sớm sau 12 giây (partial — "Kết thúc sớm") đánh ✓ buổi T3 "Làm quen trạm A" của giáo án, trong khi lịch tuần chung (schedule.js
   autoDoneCount) không tính → "Lịch tuần 1/3" lệch "Hyrox 0/…". Nay MỘT luật: buổi Hyrox dở không bao giờ tính đã tập (cả hai nơi).
   Kịch bản dùng chung với app Flutter: tests/lib/fixm10-fixture.js. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
const F = require("../lib/fixm10-fixture");
module.exports = {
  name: "FIX-MAC10 — Lịch tuần Hyrox: buổi dở (kết thúc sớm / AMRAP lưu sớm) không tính đã tập, khớp lịch tuần chung",
  area: "hyrox/hyrox-p0.js (doneMap), schedule.js (autoDoneCount)",
  async define(t){
    const app = await t.app(); app.setNow(F.NOW);
    await toHyrox(app);
    const R = {};
    F.SCEN.forEach(sc=>{ F.setup(app, sc); R[sc.id] = F.read(app); });
    const T3 = id=> R[id].list.find(d=> d.k === "T3");
    t.test("FM10-01: AMRAP 20 lưu sớm hôm nay → T3 của giáo án KHÔNG ✓, 0 buổi xong; lịch tuần chung cũng 0", ()=>{
      assert.equal(T3("amrap-early").sid, "sk-intro-a");
      assert.equal(T3("amrap-early").done, false);
      assert.equal(R["amrap-early"].doneN, 0);
      assert.equal(R["amrap-early"].autoToday.hyrox, 0);
    });
    t.test("FM10-02: tập ĐỦ một buổi khác hôm nay (thay thế) → vẫn tính cho hôm nay (như trước) — hai nơi cùng 1", ()=>{
      assert.equal(T3("amrap-full").done, true);
      assert.equal(T3("amrap-full").doneSrc, "auto");
      assert.equal(R["amrap-full"].doneN, 1);
      assert.equal(R["amrap-full"].autoToday.hyrox, 1);
    });
    t.test("FM10-03: đúng buổi giáo án nhưng kết thúc sớm → chưa xong; tập đủ → xong", ()=>{
      assert.equal(T3("plan-early").done, false); assert.equal(R["plan-early"].doneN, 0);
      assert.equal(T3("plan-full").done, true); assert.equal(R["plan-full"].doneN, 1);
    });
    t.test("FM10-04: tập bù T2 hôm nay + AMRAP lưu sớm → chỉ T2 ✓ (khớp id buổi), T3 không bị buổi dở đánh xong", ()=>{
      const L = R.makeup.list;
      assert.equal(L.find(d=> d.k === "T2").done, true);
      assert.equal(L.find(d=> d.k === "T3").done, false);
      assert.equal(R.makeup.doneN, 1);
    });
    t.test("FM10-05: thi thử kết thúc sớm → không ✓ ngày nào", ()=>{
      assert.equal(R["race-early"].doneN, 0);
      assert.deepEqual(R["race-early"].list.filter(d=> d.done).map(d=> d.k), []);
    });
    t.test("FM10-06: mã nguồn — doneMap bỏ buổi partial; sw.js ≥ v123", ()=>{
      /* v126 (FIX-MAC13): buổi dở tính khi đạt ≥ 70% — doneMap qua hxCounted (FKAch.isCountedSession), không còn đọc thẳng s.partial */
      assert.match(read("hyrox/hyrox-p0.js"), /s\.sport !== "hyrox" \|\| (s\.partial \|\| !inWeek\(s\.date\)|!inWeek\(s\.date\) \|\| !hxCounted\(s\))/);
      assert.match(read("sw.js"), /const CACHE = "fitkit-v12[3-9]";/);
    });
  },
};
