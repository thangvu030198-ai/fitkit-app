/* v115 (08/12/2026) — QA v114 lỗi TRUNG BÌNH: giữ "GIỮ ĐỂ XONG KHỐI" > ~0,75 s → khối xong khi ngón tay còn trên nút → màn nghỉ hiện "BỎ QUA NGHỈ" ĐÚNG
   chỗ ngón tay → lúc thả, click rơi vào nút mới → mất phần nghỉ (bước 6 → 8). Thi thử cũng vậy ("TỚI TRẠM" bị bấm luôn, chỉ chặn 0,7 s theo đồng hồ).
   Sửa: FKHyrox.holdGuard() — giữ xong thì nuốt lần thả + click kế tiếp (pha capture của document, mọi nút) và khoá nút mới TAP_LOCK_MS = 400 ms sau khi thả;
   dùng ở MỌI nút giữ-để-xong (hyrox-workout.js + hyrox-race.js). Playwright (chuột thật): trước "Bước 3/11" sau khi thả · sau "Nghỉ · bước 2/11". */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "QA v114 #3 — chặn \"bấm xuyên\" sau nút GIỮ ĐỂ XONG (buổi tập + thi thử)",
  area: "hyrox/hyrox-core.js (holdGuard), hyrox/hyrox-workout.js + hyrox-race.js (bindHold)",
  async define(t){
    const mk = async ()=>{ const app = await t.app(); await toHyrox(app);
      app.run(`var __t = 1000, __L = {}; var __doc = { addEventListener: function(t, f, c){ (__L[t] = __L[t] || []).push(f); }, removeEventListener: function(t, f){ var a = __L[t] || []; var i = a.indexOf(f); if(i >= 0) a.splice(i, 1); } };
        var __fire = function(t){ var ev = { type: t, prevented: false, stopped: false, preventDefault: function(){ this.prevented = true; }, stopPropagation: function(){ this.stopped = true; }, stopImmediatePropagation: function(){} }; (__L[t] || []).slice().forEach(function(f){ f(ev); }); return ev; };
        var G1 = FKHyrox.holdGuard({ now: function(){ return __t; }, doc: __doc });`);
      return app; };

    t.test("HG-01: giữ xong → nút mới bị khoá tới khi thả; lần thả + click kế tiếp bị NUỐT (không bấm 'BỎ QUA NGHỈ'), khoá thêm 400 ms rồi bấm bình thường", async ()=>{
      const app = await mk();
      assert.equal(app.ev(`FKHyrox.TAP_LOCK_MS`), 400);
      assert.equal(app.ev(`G1.blocked()`), false);
      app.run(`G1.fired()`);
      assert.equal(app.ev(`G1.blocked()`), true, "ngón tay còn trên nút");
      app.run(`__t = 1900`);                                     // giữ thêm 0,9 s (QA: > 0,75 s)
      assert.equal(app.ev(`G1.blocked()`), true, "chưa thả → vẫn khoá (bản cũ chỉ chặn 600–700 ms tính từ lúc xong)");
      app.run(`__fire("pointerup")`);
      const c = app.evj(`(function(){ var e = __fire("click"); return { p: e.prevented, s: e.stopped }; })()`);
      assert.deepEqual(c, { p: true, s: true }, "click do lần thả sinh ra bị nuốt");
      assert.equal(app.ev(`G1.blocked()`), true, "khoá 400 ms sau khi thả");
      app.run(`__t = 1900 + 401`);
      assert.equal(app.ev(`G1.blocked()`), false, "chạm lần sau (chủ ý) bấm được");
      const c2 = app.evj(`(function(){ var e = __fire("click"); return { p: e.prevented }; })()`);
      assert.equal(c2.p, false);
      assert.equal(app.ev(`G1.stats().swallowed`), 1);
    });

    t.test("HG-02: bàn phím (giữ Space) cũng vậy — keyup kết thúc lần giữ; mất con trỏ (không có lần thả) → tự mở sau 8 s", async ()=>{
      const app = await mk();
      app.run(`G1.fired(); __fire("keyup")`);
      assert.equal(app.ev(`G1.blocked()`), true);
      assert.equal(app.evj(`__fire("click").prevented`), true, "Space thả trên nút mới sinh click → nuốt");
      assert.match(read("hyrox/hyrox-core.js"), /tSafe = setTimeout\(released, 8000\);/);
    });

    t.test("HG-03: mọi nút giữ-để-xong dùng chung bộ chặn — buổi tập (GIỮ ĐỂ XONG KHỐI → BỎ QUA NGHỈ) và thi thử (GIỮ ĐỂ XONG 1 KM → TỚI TRẠM)", ()=>{
      for(const f of ["hyrox/hyrox-workout.js", "hyrox/hyrox-race.js"]){
        const s = read(f);
        assert.match(s, /var guard = btn\._hxGuard \|\| \(btn\._hxGuard = /, f + ": một bộ chặn / nút");
        assert.match(s, /if \(guard && guard\.blocked\(\)\) return;\n      active = true;/, f + ": nút bị khoá không bắt đầu giữ mới");
        assert.ok((s.match(/if \(guard\) guard\.fired\(\);/g) || []).length >= 2, f + ": giữ xong (kể cả khi khối đã tự chuyển) → nuốt lần thả");
      }
      assert.match(read("hyrox/hyrox-workout.js"), /function tap\(\) \{ if \(btn\.getAttribute\("data-mode"\) === "tap" && !\(guard && guard\.blocked\(\)\) &&/);
      const r = read("hyrox/hyrox-race.js");
      assert.ok((r.match(/!\(guard && guard\.blocked\(\)\) && perfNow\(\) - firedAt > 700\) arrive\(\)/g) || []).length === 2, "thi thử: chạm + phím đều qua bộ chặn");
    });
  }
};
