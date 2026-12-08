/* 24/11/2026 (T4) — Ánh xạ khoá bài → hoạt động 3D: mọi khối có clip, bài có tạ dùng clip CÓ dụng cụ (không rơi về 'rest' hay squat tay không),
   engine (hyrox-run3d.js) có đủ khoá, athlete_m/f.glb có clip, box_props.glb có clip đạo cụ nam + nữ */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
const ROOT = path.join(__dirname, "..", "..");
function glbJson(f){ const b = fs.readFileSync(path.join(ROOT, f)); const L = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + L).toString("utf8")); }
function athClips(f){ const j = glbJson(f), ex = j.scenes && j.scenes[j.scene || 0].extras; return (j.animations || []).map(x=> x.name).concat(ex && ex.hxa ? ex.hxa.clips.map(c=> c.n) : []); }   // K: hoạt ảnh nhân vật nằm trong khối gọn hxa (scenes[0].extras.hxa), không còn animations glTF
const BODYWEIGHT = ["rest", "air_squat", "walk", "jumping_jack", "push_up", "plank", "run"];
module.exports = {
  name: "Hyrox — ánh xạ khoá bài → hoạt động 3D (T4): không khoá nào rơi về nghỉ / squat tay không khi có tạ",
  area: "hyrox/hyrox-sessions.js, hyrox/run3d/hyrox-run3d.js, hyrox/run3d/*.glb",
  async define(t){
    const app = await t.app();
    await toHyrox(app);
    const eng = read("hyrox/run3d/hyrox-run3d.js");
    const acts = (()=>{ const s = eng.slice(eng.indexOf("const ACTS = {"), eng.indexOf("const ACT_ALIAS")); return [...s.matchAll(/^\s+([a-z_]+):\s*\{\s*kind:/gm)].map(m=> m[1]).concat([...s.matchAll(/\b([a-z_]+): \{ kind: 'station'/g)].map(m=> m[1])); })();
    t.test("AM-01: engine t6.0 (N) có các khoá T4 (back_squat, goblet_squat, deadlift, kb_swing, air_bike, dead_hang, hanging_knee_raise) + 8 trạm; front_squat/bike/hang là bí danh", ()=>{
      assert.match(eng, /const VERSION = 't6\.[0123]'/);   // S (07/12): t6.1 — chỉ đổi kết xuất · X (07/12): t6.2 — Work_SledPush dựng lại + Work_TreadPush
      for(const k of ["back_squat", "goblet_squat", "deadlift", "kb_swing", "air_bike", "dead_hang", "hanging_knee_raise", "plank", "skierg", "wall_ball", "sandbag_lunge", "farmers_carry"]) assert.ok(acts.includes(k), k);
      for(const re of [/front_squat: 'back_squat'/, /bike: 'air_bike'/, /hang: 'dead_hang'/]) assert.match(eng, re);
    });
    t.test("AM-02: mọi khối của 40 buổi (trừ nghỉ) có anim ≠ null, ≠ 'rest', và là khoá engine hỗ trợ", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, out = [];
        S.LIST.forEach(function(x){ x.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(b.type === "rest") return; var e = S.exInfo(b.key); out.push([x.id, b.key, e ? e.anim : null, !!b.load]); }); }); });
        return out; })()`);
      assert.ok(r.length > 100);
      const bad = r.filter(([, , a])=> !a || a === "rest" || !acts.includes(a));
      assert.deepEqual(bad, []);
    });
    t.test("AM-03: khối có tạ (load) KHÔNG dùng hoạt động tay không; danh mục: squat đòn/goblet/deadlift/swing/treo xà/xe đạp gió có clip riêng có đạo cụ", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, out = [];
        S.LIST.forEach(function(x){ x.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(b.load) out.push([x.id, b.key, S.exInfo(b.key).anim]); }); }); });
        var m = {}; ["back_squat","goblet_squat","deadlift","kb_swing","dead_hang","bike","thruster","lunge","slam_ball","goblet_carry"].forEach(function(k){ m[k] = S.exInfo(k).anim; });
        return { loaded: out, m: m }; })()`);
      assert.deepEqual(r.loaded.filter(([, , a])=> BODYWEIGHT.includes(a)), []);
      assert.deepEqual(r.m, { back_squat:"back_squat", goblet_squat:"goblet_squat", deadlift:"deadlift", kb_swing:"kb_swing", dead_hang:"dead_hang", bike:"air_bike",
        thruster:"db_thruster", lunge:"sandbag_lunge", slam_ball:"slam_ball", goblet_carry:"goblet_carry" });   // T5: slam_ball có clip riêng (bóng slam) · N: thruster 2 tạ đơn + ôm tạ đi bộ có clip riêng
      for(const k of ["back_squat", "goblet_squat", "deadlift", "kb_swing", "air_bike", "dead_hang", "hanging_knee_raise"]) assert.match(eng, new RegExp("\\b" + k + ": \\{ kind: 'exercise', clip: \\[[^\\]]+\\][^}]*prop: 'Work_"), k + " có đạo cụ");
    });
    t.test("AM-04: athlete_m/f.glb có đủ clip mới; box_props.glb có Prop_<Clip>_M và _F cho 7 bài + node đạo cụ; hyrox_run.json version t5 + activities", ()=>{
      const clips = ["Work_Plank", "Work_BackSquat", "Work_GobletSquat", "Work_Deadlift", "Work_KBSwing", "Work_AirBike", "Work_Hang", "Work_HangKneeRaise"];
      for(const g of ["m", "f"]){ const a = athClips("hyrox/run3d/athlete_" + g + ".glb"); for(const c of clips) assert.ok(a.includes(c), g + ":" + c); }
      const P = glbJson("hyrox/run3d/box_props.glb"), an = P.animations.map(x=> x.name), nodes = P.nodes.map(n=> n.name);
      for(const c of clips.slice(1)) for(const g of ["M", "F"]) assert.ok(an.includes("Prop_" + c + "_" + g), c + g);
      for(const n of ["PX_Barbell", "PX_KB", "PX_Rig", "PX_AB_Frame", "PX_AB_Fan", "PX_AB_Handle_L", "PX_AB_Pedal_R"]) assert.ok(nodes.includes(n), n);
      const J = JSON.parse(read("hyrox/run3d/hyrox_run.json"));
      assert.equal(J.version, "t6"); for(const k of ["back_squat", "deadlift", "air_bike", "dead_hang"]) assert.equal(J.activities[k].kind, "exercise");
      for(const f of ["hyrox/hyrox-race.js", "hyrox/hyrox-workout.js", "media/hyrox/run/viewer.html"].filter(f=> !/^media\//.test(f) || fs.existsSync(path.join(ROOT, f)))) assert.match(read(f), /hyrox-run3d\.js\?v=t6\.[0123]/, f);   // S: t6.1 · X: t6.2
    });
    /* 05/12/2026 (pha N) — 4 bài cuối còn mượn clip (thruster tạ đơn → bóng, ôm tạ → xách tạ, đẩy máy chạy → xe trượt, kéo cáp → xe trượt) nay có clip + đạo cụ RIÊNG */
    t.test("AM-05 (N): db_thruster / goblet_carry / treadmill_push / cable_hand_over_hand — khoá engine + bí danh, clip nhân vật, đạo cụ nam + nữ, root motion, ánh xạ app; KHÔNG còn bài Hyrox nào thiếu clip 3D", ()=>{
      for(const k of ["db_thruster", "goblet_carry", "treadmill_push", "cable_hand_over_hand"]){ assert.ok(acts.includes(k), k); assert.match(eng, new RegExp("\\b" + k + ": \\{ kind: 'exercise', clip: \\[[^\\]]+\\][^}]*prop: 'Work_"), k + " có đạo cụ"); }
      for(const re of [/thruster: 'db_thruster'/, /cable_pull: 'cable_hand_over_hand'/, /treadmill_push: \{[^\n]*lift: 0\.16[^\n]*belt: \{ node: 'PX_TM_Belt', rm: 'Work_TreadPush', div: 2/, /goblet_carry: \{[^\n]*rm: 'Work_GobletCarry'/]) assert.match(eng, re);
      for(const g of ["m", "f"]){ const a = athClips("hyrox/run3d/athlete_" + g + ".glb"); for(const c of ["Work_DBThruster", "Work_GobletCarry", "Work_SledPush", "Work_SledPull", "Work_TreadPush"]) assert.ok(a.includes(c), g + ":" + c); assert.equal(a.length, 33, "30 clip K + 2 clip N + Work_TreadPush (X)"); }
      const P = glbJson("hyrox/run3d/box_props.glb"), an = P.animations.map(x=> x.name), nodes = P.nodes.map(n=> n.name);
      for(const c of ["Work_DBThruster", "Work_GobletCarry", "Work_Treadmill", "Work_CableHOH"]) for(const g of ["M", "F"]) assert.ok(an.includes("Prop_" + c + "_" + g), c + g);
      for(const n of ["PX_DB_L", "PX_DB_R", "PX_KB", "PX_TM_Frame", "PX_TM_Belt", "PX_CableMid", "PX_HRope_A", "PX_HRope_E", "PX_RopeCoil"]) assert.ok(nodes.includes(n), n);
      const J = JSON.parse(read("hyrox/run3d/hyrox_run.json"));
      for(const g of ["M", "F"]){ assert.ok(J.root_motion.Work_GobletCarry[g].total_m > 1, "root motion ôm tạ " + g); assert.equal(J.props.hold.Work_DBThruster[g].PX_DB_L.bone, "hand_l"); assert.equal(J.props.hold.Work_DBThruster[g].PX_DB_R.m.length, 16); }
      for(const k of ["db_thruster", "goblet_carry", "treadmill_push", "cable_hand_over_hand"]) assert.equal(J.activities[k].kind, "exercise", k);
      /* dung lượng nhân vật tăng tối thiểu: 2 clip mới ≤ 20 KB mỗi giới (2 bài còn lại dùng lại clip đẩy / kéo xe) */
      for(const g of ["m", "f"]) assert.ok(fs.statSync(path.join(ROOT, "hyrox/run3d/athlete_" + g + ".glb")).size <= 440 * 1024, "athlete_" + g + " quá nặng");
      const m = app.evj(`(function(){ var S = FKHyroxSessions, o = {}; ["thruster","goblet_carry","treadmill_push","cable_pull"].forEach(function(k){ o[k] = S.exInfo(k).anim; }); return o; })()`);
      assert.deepEqual(m, { thruster:"db_thruster", goblet_carry:"goblet_carry", treadmill_push:"treadmill_push", cable_pull:"cable_hand_over_hand" });
      /* mọi khoá bài (EX + 8 trạm) → hoạt động engine có thật; mọi bài kho Hyrox có 3D riêng hoặc ngoại lệ có ảnh đúng bài (không còn "chưa có clip") */
      const all = app.evj(`Object.keys(FKHyroxSessions.EX).map(function(k){ return [k, FKHyroxSessions.EX[k].anim]; })`);
      assert.deepEqual(all.filter(([, a])=> !a || !acts.includes(a)), []);
      assert.deepEqual(app.evj(`Object.keys(FKHyroxEx.NO3D).filter(function(id){ return /Chưa có clip/.test(FKHyroxEx.NO3D[id].why); })`), []);
    });
  }
};
