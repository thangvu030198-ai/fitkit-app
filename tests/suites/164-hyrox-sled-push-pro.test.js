/* 07/12/2026 (pha X, v114) — Chủ app: "Động tác đẩy xe trượt đang sai tư thế, phải giống trong ảnh (giải HYROX). Tham khảo tài liệu để thành chuyên gia
   Hyrox từ tư thế, cách thở, giáo án… sửa lại cho đúng."
   - Work_SledPush dựng lại bằng IK (scripts/x/x_sled.py): thân đổ ~30° so với sàn, tay nắm THẤP trên 2 cọc (≈ 0,74–0,76 m), khuỷu ~90°, chân sau duỗi,
     nửa trước bàn chân (gót không chạm), bước ngắn 90 bước/phút; root motion đều (không trượt chân); xe đặt lại để tâm nắm nằm trên trục cọc.
   - Đẩy máy chạy tắt điện có clip RIÊNG Work_TreadPush (tay vịn đứng của máy, bước = 1 chu kỳ vạch băng tải → div 2).
   - Nội dung chuyên môn: kỹ thuật đúng / lỗi thường gặp / thở cho 8 trạm + chạy + roxzone; giáo án 8 & 12 tuần có tuần GIẢM TẢI. */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
const ROOT = path.join(__dirname, "..", "..");
function glbJson(f){ const b = fs.readFileSync(path.join(ROOT, f)); const L = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + L).toString("utf8")); }
const POLE_LOCAL_Z = 0.4209;   // trục 2 cọc gần người trong hệ node Sled_Push (glTF z), x = ±0,2825
module.exports = {
  name: "Hyrox X — đẩy xe trượt đúng kỹ thuật thi đấu + nội dung chuyên môn (kỹ thuật, lỗi, thở, giảm tải)",
  area: "hyrox/run3d/*.glb + hyrox_run.json + hyrox-run3d.js, hyrox/hyrox-exercises.js, hyrox/hyrox-home.js, hyrox/hyrox-plans.js, hyrox/media",
  async define(t){
    const J = JSON.parse(read("hyrox/run3d/hyrox_run.json"));

    t.test("XS-01: clip mới trong hxa (41 khung = 1,333 s, nam + nữ) + root motion đều + tay nắm THẤP trên trục cọc xe", ()=>{
      for(const g of ["m", "f"]){ const hx = glbJson("hyrox/run3d/athlete_" + g + ".glb").scenes[0].extras.hxa;
        for(const c of ["Work_SledPush", "Work_TreadPush"]){ const k = hx.clips.find(x=> x.n === c); assert.ok(k, g + ":" + c); assert.equal(k.k, 41); assert.equal(Math.round(k.dt * 30), 1); } }
      for(const c of ["Work_SledPush", "Work_TreadPush"]) assert.deepEqual(J.athlete.clips[c], { frames: 41, duration_s: 1.3333, key_hz: 30 });
      for(const G of ["M", "F"]){
        const r = J.root_motion.Work_SledPush[G], d = r.dist; assert.equal(r.frames, 41); assert.equal(d.length, 41);
        assert.ok(r.total_m > 0.55 && r.total_m < 0.8, "quãng 1 chu kỳ (2 bước ngắn) " + r.total_m);
        const steps = d.slice(1).map((x, i)=> x - d[i]); assert.ok(Math.max(...steps) - Math.min(...steps) < 2e-4, "tốc độ xe đều — không giật thế giới");
        const gp = J.grips.Work_SledPush[G]; assert.equal(gp.L.length, 41); assert.equal(gp.R.length, 41);
        for(const p of gp.L.concat(gp.R)){ assert.ok(p[1] > 0.65 && p[1] < 0.8, "tay nắm thấp (ngang hông) " + p[1]); assert.ok(Math.abs(Math.abs(p[0]) - 0.2825) < 1e-3, "tay trên cọc x = ±0,2825"); }
        const off = J.sled_push.offset[G]; assert.ok(Math.abs(off[2] + POLE_LOCAL_Z - gp.L[0][2]) < 1e-3, "tâm nắm trên trục cọc (z)");
        assert.equal(J.sled_push.grip[G].L[1], gp.L[0][1]);
      }
      const st = J.stations.find(s=> s.id === 2); assert.equal(st.clip_frames, 41); assert.equal(st.clip_duration_s, 1.3333);
      assert.ok(st.move.avg_speed_mps.M > 0.4 && st.move.avg_speed_mps.M < 0.7);
    });

    t.test("XS-02: số đo tư thế (clips_x) — thân 20–40° so với sàn, khuỷu ~90°, gối trước ~90–100° lúc đặt chân, chân sau ≥ 150° lúc rời đất, trượt chân ≈ 0", ()=>{
      for(const G of ["M", "F"]){ const x = J.clips_x.Work_SledPush[G];
        assert.ok(x.torso_deg[0] >= 20 && x.torso_deg[1] <= 40, "góc thân " + x.torso_deg); assert.ok(x.elbow[0] >= 78 && x.elbow[1] <= 100, "khuỷu " + x.elbow);
        assert.ok(x.knee_td[0] >= 85 && x.knee_td[0] <= 105, "gối trước " + x.knee_td); assert.ok(x.knee_to[0] >= 150 && x.knee_to[0] < 178, "chân sau duỗi " + x.knee_to);
        assert.ok(x.slip_mm_per_frame <= 0.05, "trượt chân " + x.slip_mm_per_frame); assert.ok(x.cadence_spm >= 85 && x.cadence_spm <= 110, "bước ngắn, nhanh");
        const tr = J.clips_x.Work_TreadPush[G]; assert.ok(tr.torso_deg[0] >= 30 && tr.torso_deg[1] <= 50); assert.ok(tr.knee_to[0] >= 150); }
    });

    t.test("XS-03: đạo cụ + engine — Prop_SledPush_M/F 41 khoá (đồng bộ clip), máy chạy dùng clip riêng Work_TreadPush (div 2 = đúng bước vạch băng tải)", ()=>{
      const P = glbJson("hyrox/run3d/props_move.glb");
      for(const G of ["M", "F"]){ const a = P.animations.find(x=> x.name === "Prop_SledPush_" + G); assert.ok(a, G);
        const s = a.samplers[a.channels[0].sampler], inp = P.accessors[s.input]; assert.equal(inp.count, 41); assert.ok(Math.abs(inp.max[0] - 1.3333) < 1e-3); }
      const eng = read("hyrox/run3d/hyrox-run3d.js");
      assert.match(eng, /treadmill_push: \{ kind: 'exercise', clip: \['Work_TreadPush', 'Work_SledPush', 'Idle'\][^\n]*belt: \{ node: 'PX_TM_Belt', rm: 'Work_TreadPush', div: 2 \}/);
      assert.match(eng, /sled_shake: 0\.3,/, "rung xe nhẹ — tay nắm cứng trên cọc");
      const A = J.activities.treadmill_push; assert.equal(A.clip, "Work_TreadPush"); assert.equal(A.belt.div, 2);
      for(const G of ["M", "F"]){ const tot = J.root_motion.Work_TreadPush[G].total_m; assert.ok(Math.abs(tot / 2 - A.belt.period_m[G]) < 1e-3); assert.ok(Math.abs(A.belt.period_m[G] - { M: 0.2583, F: 0.2398 }[G]) < 1e-3, "bước vạch băng tải không đổi (mesh box_props giữ nguyên)"); }
    });

    t.test("XS-04: media đẩy xe + đẩy máy chạy (nam/nữ) dựng lại theo quy cách pha M", ()=>{
      for(const k of ["sled_push", "treadmill_push"]) for(const g of ["m", "f"]){
        const b = path.join(ROOT, "hyrox/media/" + k + "_" + g);
        assert.ok(fs.statSync(b + ".mp4").size <= 400 * 1024, k + g + " mp4"); assert.ok(fs.statSync(b + ".webp").size <= 40 * 1024); assert.ok(fs.statSync(b + "_s.webp").size <= 8 * 1024); }
    });

    t.test("XS-05: kho bài — 8 trạm có Kỹ thuật đúng / Lỗi thường gặp / Thở; chạy + roxzone có nhịp thở & pacing; hướng dẫn đẩy xe đúng (tay thấp, nửa trước bàn chân)", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const r = app.evj(`(()=>{ const E = FKHyroxEx; return { st: E.LIST.filter(x=> x.cat === "station").map(x=> ({ id:x.id, how:(x.how||[]).length, mis:(x.mistakes||[]).length, br:!!x.breath })),
        run: ["hx-run-1k", "hx-roxzone", "hx-run-comp"].map(id=> !!E.byId(id).breath), push: E.byId("hx-sled-push").guide, pushHow: E.byId("hx-sled-push").how.join(" "), B: E.BREATH }; })()`);
      assert.equal(r.st.length, 8);
      for(const s of r.st){ assert.ok(s.how >= 3, s.id + " how"); assert.ok(s.mis >= 3, s.id + " lỗi"); assert.ok(s.br, s.id + " thở"); }
      assert.deepEqual(r.run, [true, true, true]);
      assert.match(r.push, /THẤP/); assert.match(r.push, /nửa trước bàn chân/); assert.match(r.push, /30–45°/); assert.ok(!/khoảng 45°, lưng phẳng/.test(r.push), "bỏ hướng dẫn cũ 'thân nghiêng khoảng 45°'");
      assert.match(r.pushHow, /90°/); assert.match(r.B.run, /3 bước hít – 2 bước thở/);
      /* v115 (Q4e): các mục chuyên môn dựng ở MỘT nơi (FKHyroxEx.proSectionsHTML) — kho bài (hyrox-home) + ex-guide dùng chung */
      const home = read("hyrox/hyrox-home.js") + read("hyrox/hyrox-exercises.js"); assert.match(home, /<h5>Lỗi thường gặp<\/h5>/); assert.match(home, /<h5>Thở<\/h5>/);
      assert.match(read("hyrox/hyrox-home.js"), /FKHyroxEx\.proSectionsHTML\(ex\)/);
      const ss = read("hyrox/hyrox-sessions.js"); assert.ok(!/tay duỗi"\]/.test(ss) && !/thân nghiêng 45°, đạp bằng mũi chân/.test(ss), "mẹo buổi tập cập nhật kỹ thuật đẩy xe");
    });

    t.test("XS-06: giáo án — tuần GIẢM TẢI (8 tuần: tuần 5; 12 tuần: tuần 4, 8) nhẹ hơn tuần trước ≥ 30 %; mô phỏng đủ cách ngày đua 3 tuần; taper 1 tuần", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const r = app.evj(`(()=>{ const P = FKHyroxPlans, out = {}; for(const id of ["hx-8w", "hx-12w"]){ const t = P.tplOf(id); out[id] = t.phases.map((ph, i)=>{ const w = P.weekDef(t, i + 1); let min = 0, ids = [];
        Object.values(w.days).forEach(d=>{ min += d.duration || 0; if(d.sid) ids.push(d.sid); }); return { ph: w.phase, min, ids }; }); } return out; })()`);
      const W8 = r["hx-8w"], W12 = r["hx-12w"];
      assert.equal(W8[4].ph, "Giảm tải"); assert.ok(W8[4].min <= 0.7 * W8[3].min, `8 tuần: tuần 5 ${W8[4].min} phút vs tuần 4 ${W8[3].min}`); assert.ok(W8[4].ids.includes("t-5k"), "kiểm tra 5 km trong tuần giảm tải");
      for(const w of [4, 8]){ assert.equal(W12[w - 1].ph, "Giảm tải"); assert.ok(W12[w - 1].min <= 0.7 * W12[w - 2].min, `12 tuần: tuần ${w}`); }
      assert.ok(W12[8].ids.includes("sim-full"), "mô phỏng đủ tuần 9 (cách tuần đua 3 tuần)"); assert.equal(W12[11].ph, "Taper"); assert.equal(W8[7].ph, "Taper");
      assert.match(app.ev(`FKHyroxP0.phaseLong("Giảm tải")`), /Giảm tải/);
    });
  }
};
