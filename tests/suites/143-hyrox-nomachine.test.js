/* 24/11/2026 (T5) — Chế độ "Tôi không có máy": nhóm buổi "Không có máy" (≥ 6 buổi, có mô phỏng race), đổi mọi buổi sang bài thay thế
   (không còn khối cần máy, giữ cấu trúc / thời lượng), ánh xạ hoạt động 3D của bài thay thế (engine t3.0, clip + đạo cụ trong glb) */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
const ROOT = path.join(__dirname, "..", "..");
function glbJson(f){ const b = fs.readFileSync(path.join(ROOT, f)); const L = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + L).toString("utf8")); }
function athClips(f){ const j = glbJson(f), ex = j.scenes && j.scenes[j.scene || 0].extras; return (j.animations || []).map(x=> x.name).concat(ex && ex.hxa ? ex.hxa.clips.map(c=> c.n) : []); }   // K: hoạt ảnh nhân vật nằm trong khối gọn hxa (scenes[0].extras.hxa), không còn animations glTF
module.exports = {
  name: "Hyrox — chế độ không có máy (T5): nhóm buổi, đổi khối giữ cấu trúc, ánh xạ 3D bài thay thế",
  area: "hyrox/hyrox-sessions.js, hyrox/hyrox-workout.js, hyrox/run3d/*",
  async define(t){
    const app = await t.app(); app.setNow("2026-11-24T09:00");
    await toHyrox(app);
    const eng = read("hyrox/run3d/hyrox-run3d.js");
    const acts = (()=>{ const s = eng.slice(eng.indexOf("const ACTS = {"), eng.indexOf("const ACT_ALIAS")); return [...s.matchAll(/^\s+([a-z_]+):\s*\{\s*kind:/gm)].map(m=> m[1]).concat([...s.matchAll(/\b([a-z_]+): \{ kind: 'station'/g)].map(m=> m[1])); })();
    t.test("NM-01: nhóm \"Không có máy\" ≥ 6 buổi đầy đủ, KHÔNG khối nào cần máy, có buổi mô phỏng race; validate() sạch", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, L = S.LIST.filter(function(x){ return x.group === "nomach"; });
        return { n: L.length, need: L.map(function(x){ return [x.id, S.needsOf(x)]; }).filter(function(z){ return z[1].length; }), sim: L.filter(function(x){ return /Mô phỏng/.test(x.name); }).map(function(x){ return x.id; }),
          bad: S.validate(), full: L.every(function(x){ return x.goal.length > 40 && x.warm.length && x.cool.length && x.parts.length; }) }; })()`);
      assert.ok(r.n >= 6, "số buổi " + r.n); assert.deepEqual(r.need, []); assert.ok(r.sim.length >= 1); assert.deepEqual(r.bad, []); assert.ok(r.full);
    });
    t.test("NM-02: adapt(buổi, không có máy) cho MỌI buổi: không còn khối cần máy; số phần / số khối / kiểu phần / số vòng giữ nguyên; thời lượng ước trong 0,55–1,6 lần", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, NO = S.NONE(), out = [];
        S.LIST.forEach(function(x){ var a = S.adapt(x, NO).x, left = [];
          a.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(S.NEED[b.key]) left.push(b.key); }); });
          var same = a.parts.length === x.parts.length && a.parts.every(function(p, i){ return p.kind === x.parts[i].kind && (p.rounds || 0) === (x.parts[i].rounds || 0) && p.blocks.length === x.parts[i].blocks.length; });
          var e0 = S.estimateSec(x), e1 = S.estimateSec(a); out.push([x.id, left, same, Math.round(e1 / Math.max(1, e0) * 100) / 100]); });
        return out; })()`);
      assert.ok(r.length >= 46);
      assert.deepEqual(r.filter(z=> z[1].length), []); assert.deepEqual(r.filter(z=> !z[2]).map(z=> z[0]), []);
      assert.deepEqual(r.filter(z=> z[3] < 0.55 || z[3] > 1.6), []);
      const s = app.evj(`(function(){ var S = FKHyroxSessions, a = S.adapt(S.byId("sim-q1"), { skierg:false, sled:false }); return { n: a.swaps.length, keys: a.x.parts[0].blocks.map(function(b){ return b.key; }), note: a.x.parts[0].blocks[1].note }; })()`);
      assert.equal(s.n, 2); assert.deepEqual(s.keys, ["run", "slam_ball", "run", "plate_push"]); assert.match(s.note, /thay SkiErg 1 km/);
      assert.equal(app.ev(`FKHyroxSessions.adapt(FKHyroxSessions.byId("sim-q1"), {}).swaps.length`), 0, "có đủ máy → không đổi");
    });
    t.test("NM-03: màn giới thiệu buổi có \"Tôi không có máy\" + chip dụng cụ; bật → lưu hồ sơ, khối hiện \"thay …\", Bắt đầu chạy bản đã đổi (không còn SkiErg)", async ()=>{
      await app.ev(`FKHyrox.openWorkout("sim-q1")`); await app.settle(5);
      const IN = `FKHyroxWorkout._html.intro(FKHyroxWorkout._x(), { division:"open", gender:"male" })`;
      let h = app.ev(IN);
      assert.match(h, /Tôi không có máy/); assert.match(h, /Dụng cụ có ở phòng tập/); assert.match(h, /data-act="equip" data-k="skierg"/);
      app.ev(`FKHyroxWorkout._act("nomach")`);
      assert.deepEqual(app.evj(`[FKHyrox.getProfile().equip.skierg, FKHyrox.getProfile().equip.sled]`), [false, false]);
      h = app.ev(IN); assert.match(h, /Đã đổi 2 khối sang bài thay thế/); assert.match(h, /hw-swap/); assert.match(h, /Ném bóng slam/); assert.match(h, /Đẩy đĩa tạ trên khăn/);
      app.ev(`FKHyroxWorkout._act("start")`);
      const keys = app.evj(`FKHyroxWorkout._state().steps.map(function(s){ return s.key; })`);
      assert.ok(!keys.includes("skierg") && !keys.includes("sled_push"), keys.join(","));
      assert.deepEqual(app.evj(`FKHyroxWorkout._state().steps.filter(function(s){ return s.key === "slam_ball"; }).map(function(s){ return s.anim; })`), ["slam_ball"]);
      app.ev(`FKHyroxWorkout._act("pause")`); app.ev(`(function(){ var S = FKHyroxWorkout._state(); if(S) FKHyroxWorkoutCore.clear(localStorage); })(); FKHyroxWorkout.close()`);
      app.ev(`FKHyrox.setProfile({ equip:{ skierg:true, sled:true } })`);
    });
    t.test("NM-04: ánh xạ 3D: mọi khối (buổi gốc + bản không máy) có anim là khoá engine ≠ rest; bài thay thế dùng clip đúng dụng cụ; glb có clip + đạo cụ nam/nữ; root motion đẩy đĩa", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, NO = S.NONE(), out = [];
        S.LIST.forEach(function(x){ [x, S.adapt(x, NO).x].forEach(function(y){ y.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(b.type === "rest") return; var e = S.exInfo(b.key); out.push([y.id, b.key, e ? e.anim : null]); }); }); }); });
        var m = {}; ["slam_ball","band_ski_pull","straight_arm_pulldown","lat_pulldown","db_row","plate_push"].forEach(function(k){ m[k] = S.exInfo(k).anim; }); return { out: out, m: m }; })()`);
      assert.deepEqual(r.out.filter(([, , a])=> !a || a === "rest" || !acts.includes(a)), []);
      assert.deepEqual(r.m, { slam_ball:"slam_ball", band_ski_pull:"band_ski_pull", straight_arm_pulldown:"straight_arm_pulldown", lat_pulldown:"straight_arm_pulldown", db_row:"db_bent_over_row", plate_push:"plate_push" });
      for(const k of ["slam_ball", "band_ski_pull", "straight_arm_pulldown", "db_bent_over_row", "plate_push"]) assert.match(eng, new RegExp("\\b" + k + ": \\{ kind: 'exercise', clip: \\[[^\\]]+\\][^}]*prop: 'Work_"), k);
      assert.match(eng, /plate_push: \{[^}]*rm: 'Work_PlatePush'/);
      const clips = ["Work_SlamBall", "Work_BandSki", "Work_SAPulldown", "Work_DBRow", "Work_PlatePush", "Work_SkiErg"];
      for(const g of ["m", "f"]){ const a = athClips("hyrox/run3d/athlete_" + g + ".glb"); for(const c of clips) assert.ok(a.includes(c), g + ":" + c); }
      const P = glbJson("hyrox/run3d/box_props.glb"), an = P.animations.map(x=> x.name);
      for(const c of clips.slice(0, 5)) for(const g of ["M", "F"]) assert.ok(an.includes("Prop_" + c + "_" + g), c + g);
      const J = JSON.parse(read("hyrox/run3d/hyrox_run.json"));
      assert.ok(J.root_motion.Work_PlatePush.M.total_m > 0.5); assert.equal(J.activities.plate_push.root_motion, "Work_PlatePush");
      assert.deepEqual(J.stations[0].athlete_offset.M, [0, 0.053, -0.05]);
      assert.match(read("sw.js"), /const CACHE = "fitkit-v(?:10[3-9]|1[1-9][0-9])"/);
    });
  }
};
