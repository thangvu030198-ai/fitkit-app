/* 24/11/2026 (T5) — Bài thay thế khi không có máy: mọi trạm / máy khó có (SkiErg, chèo, xe trượt đẩy + kéo, Air bike, máy chạy) có ≥ 2 bài thay thế
   đúng kỹ thuật (3–4 ý) + quy đổi ước lượng; màn chi tiết bài trạm có mục "Không có máy? Thay bằng"; hồ sơ Hyrox lưu "Dụng cụ có ở phòng tập" */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — bài thay thế khi không có máy (T5): ≥ 2 bài / máy, kỹ thuật + quy đổi, mục chi tiết bài, hồ sơ dụng cụ",
  area: "hyrox/hyrox-exercises.js, hyrox/hyrox-home.js, hyrox/hyrox-core.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-11-24T09:00");
    await toHyrox(app);
    t.test("AL-01: SkiErg / chèo / đẩy xe / kéo xe / Air bike / máy chạy: ≥ 2 bài thay thế KHÔNG cần máy đó; mỗi bài có tên Việt (Anh), 3–4 ý kỹ thuật, khoá bài trong kho buổi, quy đổi ghi ≈", ()=>{
      const r = app.evj(`(function(){ var E = FKHyroxEx, S = FKHyroxSessions, out = {};
        ["skierg","row","sled_push","sled_pull","bike","treadmill_push"].forEach(function(k){ out[k] = E.alternativesFor(k).map(function(a){ var x = a.ex;
          return { id:x.id, name:x.name, how:(x.how||[]).length, key:x.key, inEx: x.key === "run" || !!S.EX[x.key], conv:a.conv, need: S.NEED[x.key] || null }; }); });
        return { out: out, st: E.LIST.filter(function(x){ return x.st; }).map(function(x){ return [x.st, (x.alternatives || []).length]; }), cats: E.CATS.map(function(c){ return c.id; }) }; })()`);
      for(const k of Object.keys(r.out)){
        const L = r.out[k].filter(a=> a.need !== ({ skierg:"skierg", row:"rower", sled_push:"sled", sled_pull:"sled", bike:"air_bike", treadmill_push:"treadmill" })[k]);
        assert.ok(L.length >= 2, k + ": " + L.length + " bài thay thế");
        for(const a of r.out[k]){ assert.match(a.name, /^.+ \(.+\)$/, a.id); assert.ok(a.how >= 3 && a.how <= 4, a.id + " how " + a.how); assert.ok(a.inEx, a.id + " khoá " + a.key); assert.match(a.conv, /≈/, a.id); }
      }
      for(const [st, n] of r.st) if(["skierg","row","sled_push","sled_pull"].includes(st)) assert.ok(n >= 2, st);
      assert.ok(r.cats.includes("alt"));
      assert.deepEqual(r.out.skierg.map(a=> a.key), ["slam_ball", "band_ski_pull", "straight_arm_pulldown", "lat_pulldown"]);
    });
    t.test("AL-02: màn chi tiết bài trạm (thừa hưởng màn Gym) có mục \"Không có máy? Thay bằng\" + quy đổi; bài thay thế có mục \"Kỹ thuật đúng\" + \"Thay cho\"", ()=>{
      const h = app.ev(`FKHyroxHome.detailHTML("hx-skierg")`);
      for(const re of [/Không có máy\? Thay bằng/, /Ném bóng slam \(Medicine Ball Slam\)/, /Kéo dây chun kiểu ski \(Band Ski Pull\)/, /1000 m SkiErg/, /ước lượng/, /openLibDetail\('hx:hx-alt-slam'\)/]) assert.match(h, re);
      for(const id of ["hx-row", "hx-sled-push", "hx-sled-pull"]) assert.match(app.ev(`FKHyroxHome.detailHTML("${id}")`), /Không có máy\? Thay bằng/, id);
      const a = app.ev(`FKHyroxHome.detailHTML("hx-alt-band-ski")`);
      assert.match(a, /Kỹ thuật đúng/); assert.match(a, /Thay cho \(quy đổi ước lượng\)/); assert.match(a, /SkiErg/);
    });
    t.test("AL-03: hồ sơ Hyrox \"Dụng cụ có ở phòng tập\": mặc định có đủ; setProfile({equip}) lưu máy KHÔNG có, bật lại thì xoá", ()=>{
      assert.deepEqual(app.evj(`FKHyrox.getProfile().equip`), { skierg:true, rower:true, sled:true, air_bike:true, treadmill:true, wallball:true, sandbag:true });
      app.ev(`FKHyrox.setProfile({ equip:{ skierg:false, sled:false } })`);
      const e = app.evj(`FKHyrox.getProfile().equip`); assert.equal(e.skierg, false); assert.equal(e.sled, false); assert.equal(e.rower, true);
      assert.deepEqual(app.evj(`state.hyrox.profile.equip`), { skierg:false, sled:false });
      app.ev(`FKHyrox.setProfile({ equip:{ skierg:true, sled:true } })`);
      assert.equal(app.ev(`state.hyrox.profile.equip === undefined`), true);
    });
  }
};
