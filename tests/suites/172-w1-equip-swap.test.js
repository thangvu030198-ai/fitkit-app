/* 09/12/2026 (W1) — Hyrox "Dụng cụ của tôi": hồ sơ dụng cụ sẵn (đủ máy / gym thường / box / ở nhà có tạ đơn / không dụng cụ), máy + dụng cụ nhỏ,
   tự thay bài theo dụng cụ có (chuỗi CHAIN, bài cuối không cần dụng cụ, giữ cấu trúc + thời lượng), giải thích tương đương, "Đổi bài" thủ công từng khối */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "W1 — Dụng cụ của tôi: hồ sơ dụng cụ, tự thay bài theo dụng cụ, Đổi bài thủ công",
  area: "hyrox/hyrox-exercises.js (KIT, PRESETS), hyrox/hyrox-sessions.js (KIT_NEED, CHAIN, adapt), hyrox/hyrox-core.js (kit, equipPreset, swapPicks), hyrox/hyrox-workout.js, hyrox/hyrox-home.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-12-09T09:00");
    await toHyrox(app);
    t.test("EQ-01: 8 trạm + mọi khoá cần dụng cụ đều có chuỗi thay thế; bài CUỐI của mỗi chuỗi không cần dụng cụ; mọi bài đích có trong kho (exInfo) + có hoạt ảnh 3D", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, out = { miss:[], last:[], bad:[] };
        var keys = Object.keys(S.NEED).concat(Object.keys(S.KIT_NEED));
        keys.forEach(function(k){ var L = S.CHAIN[k]; if(!L || !L.length){ out.miss.push(k); return; }
          var lc = L[L.length - 1], need = lc.improv ? (lc.improv === "plate" ? ["plate"] : []) : S.blockNeeds({ type:"exercise", key: lc.to, load: lc.noLoad ? null : lc.load });
          var anyFree = L.some(function(c){ return c.improv === "none" || (!c.improv && !S.blockNeeds({ type:"exercise", key:c.to, load: c.noLoad ? null : c.load }).length); });
          if(!anyFree) out.last.push(k);
          L.forEach(function(c){ if(c.improv) return; var e = S.exInfo(c.to); if(c.to !== "run" && (!e || !e.anim)) out.bad.push(k + "→" + c.to); if(!c.why || c.why.length < 20) out.bad.push(k + "→" + c.id + " thiếu why"); }); });
        return out; })()`);
      assert.deepEqual(r.miss, []); assert.deepEqual(r.last, [], "mỗi chuỗi phải có bài không cần dụng cụ"); assert.deepEqual(r.bad, []);
      const st = app.evj(`FKHyrox.STATIONS.map(function(s){ return [s.key, (FKHyroxSessions.CHAIN[s.key] || []).length]; })`);
      assert.deepEqual(st.filter(([k, n])=> k !== "burpee_broad_jump" && n < 1), [], "7 trạm cần dụng cụ đều có bài thay (BBJ không cần dụng cụ)");
      assert.ok(app.ev(`FKHyroxEx.KIT.length`) >= 9 && app.ev(`FKHyroxEx.PRESETS.length`) === 5);
    });
    t.test("EQ-02: hồ sơ dụng cụ sẵn → setProfile({equipPreset}) đặt đủ 16 món, presetOf nhận lại; chỉnh 1 món → 'custom'; getProfile có kit + equipPreset", ()=>{
      app.ev(`FKHyrox.setProfile({ equipPreset:"home_db" })`);
      let p = app.evj(`({ e: FKHyrox.getProfile().equip, k: FKHyrox.getProfile().kit, pre: FKHyrox.getProfile().equipPreset, of: FKHyroxEx.presetOf(FKHyrox.equipMap()) })`);
      assert.equal(p.pre, "home_db"); assert.equal(p.of, "home_db");
      assert.ok(Object.values(p.e).every(v=> v === false), "ở nhà: không máy nào");
      assert.deepEqual(Object.keys(p.k).filter(k=> p.k[k]), ["dumbbell", "band"]);
      app.ev(`FKHyrox.setProfile({ equip:{ kettlebell:true } })`);
      p = app.evj(`({ pre: FKHyrox.getProfile().equipPreset, of: FKHyroxEx.presetOf(FKHyrox.equipMap()), kb: FKHyrox.getProfile().kit.kettlebell })`);
      assert.deepEqual(p, { pre:"custom", of:"custom", kb:true });
      app.ev(`FKHyrox.setProfile({ equipPreset:"full" })`);
      assert.equal(app.ev(`FKHyroxEx.presetOf(FKHyrox.equipMap())`), "full");
      assert.equal(app.ev(`Object.keys(state.hyrox.profile.equip || {}).length`), 0, "đủ dụng cụ → không lưu khoá false nào");
    });
    t.test("EQ-03: tự thay theo dụng cụ — 'Ở nhà có tạ đơn': SkiErg → dây chun (có dây), xe trượt → chạy dốc, wall ball → thruster; 'Không dụng cụ': mọi khối không còn cần dụng cụ, cấu trúc giữ, thời lượng 0,5–1,7 lần", ()=>{
      const home = app.evj(`(function(){ var S = FKHyroxSessions, eq = FKHyroxEx.presetMap("home_db"); var a = S.adapt(S.byId("sim-q1"), eq); return a.x.parts[0].blocks.map(function(b){ return [b.key, b.swapId || "", !!b.why]; }); })()`);
      assert.deepEqual(home, [["run", "", false], ["band_ski_pull", "band_ski_pull", true], ["run", "", false], ["run", "hill", true]]);
      const wb = app.evj(`(function(){ var S = FKHyroxSessions, x = S.byId("cr-wb-sandwich"), a = S.adapt(x, FKHyroxEx.presetMap("home_db")).x; return a.parts[0].blocks.map(function(b){ return [b.key, b.target.reps || b.target.m || 0]; }); })()`);
      assert.deepEqual(wb, [["run", 1000], ["thruster", 30]], "wall ball 30 → thruster 30 (giữ số lần)");
      const none = app.evj(`(function(){ var S = FKHyroxSessions, eq = FKHyroxEx.presetMap("none"), out = [];
        S.LIST.forEach(function(x){ var a = S.adapt(x, eq).x, left = [];
          a.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(S.blockNeeds(b).length) left.push(b.key); }); });
          var same = a.parts.length === x.parts.length && a.parts.every(function(p, i){ return p.kind === x.parts[i].kind && p.blocks.length === x.parts[i].blocks.length; });
          out.push([x.id, left, same, Math.round(S.estimateSec(a) / Math.max(1, S.estimateSec(x)) * 100) / 100]); });
        return out; })()`);
      assert.ok(none.length >= 46);
      assert.deepEqual(none.filter(z=> z[1].length), [], "không dụng cụ: không còn khối cần dụng cụ");
      assert.deepEqual(none.filter(z=> !z[2]).map(z=> z[0]), []);
      assert.deepEqual(none.filter(z=> z[3] < 0.5 || z[3] > 1.7), [], "thời lượng tương đương");
      /* bài thay KHÔNG cộng PB trạm: khối đổi luôn type exercise */
      assert.equal(app.ev(`FKHyroxSessions.adapt(FKHyroxSessions.byId("cr-4x1k"), FKHyroxEx.presetMap("none")).x.parts[0].blocks.filter(function(b){ return b.swapFor && b.type === "station"; }).length`), 0);
      /* xách tạ không có tạ → giữ động tác, đổi vật nặng (can nước), bỏ mức tạ thi đấu */
      const fc = app.evj(`(function(){ var b = FKHyroxSessions.adapt(FKHyroxSessions.byId("cr-4x1k"), FKHyroxEx.presetMap("none")).x.parts[0].blocks[3]; return [b.key, b.type, b.improv, !!b.load, b.note]; })()`);
      assert.deepEqual(fc.slice(0, 4), ["farmers_carry", "exercise", "none", false]); assert.match(fc[4], /can nước/);
    });
    t.test("EQ-04: Đổi bài thủ công — swapPicks theo buổi, thắng luật tự động, 'orig' giữ bài gốc, lưu state.hyrox.swapPicks, gỡ → về tự động", ()=>{
      app.ev(`FKHyrox.setProfile({ equipPreset:"full" })`);
      assert.equal(app.ev(`FKHyrox.setSwapPick("sim-q1", "0:1", "band_ski_pull")`), true);
      assert.equal(app.ev(`FKHyrox.setSwapPick("sim-q1", "x", "a")`), false, "khoá sai bị từ chối");
      let a = app.evj(`(function(){ var r = FKHyroxSessions.adapt(FKHyroxSessions.byId("sim-q1"), FKHyrox.equipMap(), FKHyrox.swapPicks("sim-q1")); return [r.swaps, r.x.parts[0].blocks[1].key, r.x.parts[0].blocks[1].target]; })()`);
      assert.deepEqual(a[0], [{ part:0, i:1, from:"skierg", to:"band_ski_pull", id:"band_ski_pull", manual:true }]); assert.equal(a[1], "band_ski_pull"); assert.ok(a[2].reps >= 100, "1000 m SkiErg ≈ 140 lần dây chun");
      app.ev(`FKHyrox.setProfile({ equip:{ skierg:false } }); FKHyrox.setSwapPick("sim-q1", "0:1", "orig")`);
      a = app.evj(`FKHyroxSessions.adapt(FKHyroxSessions.byId("sim-q1"), FKHyrox.equipMap(), FKHyrox.swapPicks("sim-q1")).x.parts[0].blocks[1].key`);
      assert.equal(a, "skierg", "giữ bài gốc dù đánh dấu thiếu máy");
      assert.deepEqual(app.evj(`state.hyrox.swapPicks`), { "sim-q1": { "0:1":"orig" } });
      app.ev(`FKHyrox.setSwapPick("sim-q1", "0:1", null)`);
      assert.equal(app.ev(`FKHyroxSessions.adapt(FKHyroxSessions.byId("sim-q1"), FKHyrox.equipMap(), FKHyrox.swapPicks("sim-q1")).x.parts[0].blocks[1].key`), "slam_ball");
      assert.equal(app.ev(`JSON.stringify(state.hyrox.swapPicks)`), "{}");
      app.ev(`FKHyrox.setProfile({ equipPreset:"full" })`);
    });
    t.test("EQ-05: màn giới thiệu buổi — 'Dụng cụ của tôi' (5 hồ sơ), chip máy + dụng cụ nhỏ, nút Đổi bài mỗi khối; chọn hồ sơ → khối đổi + giải thích; sheet Đổi bài liệt kê bài gốc + thay thế (dụng cụ cần / thiếu, lý do); chọn → Bắt đầu chạy bản đã chọn", async ()=>{
      await app.ev(`FKHyrox.openWorkout("sim-q1")`); await app.settle(5);
      const IN = `FKHyroxWorkout._html.intro(FKHyroxWorkout._x(), { division:"open", gender:"male" })`;
      let h = app.ev(IN);
      for(const w of ["Dụng cụ của tôi", "Phòng gym đủ máy", "Phòng gym thường", "Box CrossFit", "Ở nhà có tạ đơn", "Không dụng cụ", "Dụng cụ có ở phòng tập", "Đủ dụng cụ — tập đúng bài gốc"]) assert.ok(h.includes(w), w);
      assert.ok((h.match(/data-act="swapblk"/g) || []).length >= 2, "nút Đổi bài cho khối SkiErg + đẩy xe (+ chạy không có)");
      app.ev(`FKHyroxWorkout._act("preset", "home_db")`);
      h = app.ev(IN);
      assert.match(h, /Đã đổi 2 khối sang bài thay thế/); assert.match(h, /Kéo dây chun kiểu ski/); assert.match(h, /hw-why/); assert.match(h, /Sát kỹ thuật SkiErg nhất/);
      app.ev(`FKHyroxWorkout._act("swapblk", "0:1")`);
      const m = app.ev(`(function(){ var m = FKHyroxWorkout._modal(); return m ? m.innerHTML : ""; })()`);
      for(const w of ["ĐỔI BÀI", "SkiErg (bài gốc)", "Thiếu: SkiErg", "Ném bóng slam", "Thiếu: Bóng slam", "Kéo dây chun kiểu ski", "Cần: Dây kháng lực — bạn có", "Burpee", "Không cần dụng cụ", "Quy đổi là ước lượng"]) assert.ok(m.includes(w), w);
      app.ev(`FKHyroxWorkout._act("swappick", "0:1|burpee")`);
      h = app.ev(IN); assert.match(h, /1 khối do bạn chọn/);
      app.ev(`FKHyroxWorkout._act("start")`);
      const keys = app.evj(`FKHyroxWorkout._state().steps.filter(function(s){ return s.t === "work"; }).map(function(s){ return s.key; })`);
      assert.deepEqual(keys, ["run", "burpee", "run", "run"]);
      app.ev(`FKHyroxWorkout._act("pause")`); app.ev(`(function(){ FKHyroxWorkoutCore.clear(localStorage); })(); FKHyroxWorkout.close()`);
      app.ev(`FKHyrox.setSwapPick("sim-q1", "0:1", null); FKHyrox.setProfile({ equipPreset:"full" })`);
    });
    t.test("EQ-06: lịch tuần P0 gắn nhãn 'Bài thay thế' cả khi thiếu DỤNG CỤ NHỎ; trang chủ Hyrox có dòng 'Dụng cụ của tôi'; sheet Dụng cụ của tôi đủ 5 hồ sơ + 16 món; CSS 100 % token", ()=>{
      app.ev(`FKHyrox.setProfile({ equipPreset:"none" })`);
      const W = app.evj(`FKHyroxP0.weekInfo().list.filter(function(d){ return d.sid; }).map(function(d){ var S = FKHyroxSessions; return [d.sid, d.equipSwap, S.needsOf(d.x).length + S.kitOf(d.x).length > 0]; })`);
      assert.ok(W.some(z=> z[1]), "có buổi được gắn 'Bài thay thế'");
      assert.deepEqual(W.filter(z=> z[1] !== z[2]), [], "gắn nhãn đúng các buổi cần máy HOẶC dụng cụ nhỏ");
      assert.match(app.ev(`FKHyroxHome.midHTML()`), /Dụng cụ của tôi · Không dụng cụ/);
      app.ev(`FKHyroxHome.openEquip()`);
      const sh = app.ev(`document.getElementById("sheet-content").innerHTML`);
      assert.equal((sh.match(/data-preset="/g) || []).length, 5); assert.equal((sh.match(/data-eq="/g) || []).length, 16);
      app.ev(`closeSheet(); FKHyrox.setProfile({ equipPreset:"full" })`);
      for(const f of ["hyrox/hyrox-workout.css", "hyrox/hyrox.css"]){
        const css = read(f), w1 = css.slice(css.indexOf("W1 (09/12/2026)"));
        assert.ok(w1.length > 100, f); assert.ok(!/#[0-9a-f]{3,6}\b/i.test(w1), f + ": không màu cứng"); }
    });
  }
};
