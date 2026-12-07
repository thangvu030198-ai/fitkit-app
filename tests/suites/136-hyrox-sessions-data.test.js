/* 24/11/2026 (T2) — Hyrox: KHO BUỔI TẬP thật (hyrox/hyrox-sessions.js) — hợp lệ, mức tạ đủ 4 hạng, bài thay thế, 3D, nạp lười */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — kho buổi tập: 30–50 buổi hợp lệ, 9 nhóm (T5: + Không có máy), mức tạ theo hạng",
  area: "hyrox/hyrox-sessions.js",
  async define(t){
    const app = await t.app();
    const { log } = await toHyrox(app);
    app.run(read("hyrox/hyrox-workout-core.js"), "hyrox/hyrox-workout-core.js");   // lõi chỉ để trải buổi trong test (app nạp lười khi mở buổi)
    t.test("HS-01: 30–50 buổi (T5), id không trùng, đủ 9 nhóm (mỗi nhóm ≥ 3); validate() không lỗi (mọi khối có type / key / mục tiêu hợp lệ)", ()=>{
      const r = app.evj(`({ n: FKHyroxSessions.LIST.length, bad: FKHyroxSessions.validate(), g: FKHyroxSessions.GROUPS.map(g=> [g.id, FKHyroxSessions.LIST.filter(x=> x.group === g.id).length]) })`);
      assert.ok(r.n >= 30 && r.n <= 50, "số buổi " + r.n); assert.deepEqual(r.bad, []);
      assert.deepEqual(r.g.map(x=> x[0]), ["comp", "skill", "engine", "threshold", "strength", "roxzone", "sim", "test", "nomach"]);
      for(const [id, k] of r.g) assert.ok(k >= 3, id + " có " + k + " buổi");
    });
    t.test("HS-02: mọi khối có key hợp lệ (8 trạm / chạy / nghỉ / bài trong danh mục); 8 trạm đều xuất hiện; có EMOM, AMRAP, interval, rounds", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, keys = {}, kinds = {}, bad = [];
        S.LIST.forEach(function(x){ x.parts.forEach(function(p){ kinds[p.kind] = 1; p.blocks.forEach(function(b){ keys[b.key] = 1; if(b.type !== "rest" && !S.exInfo(b.key)) bad.push(x.id + ":" + b.key); }); }); });
        return { keys: Object.keys(keys), kinds: Object.keys(kinds), bad: bad }; })()`);
      assert.deepEqual(r.bad, []);
      for(const k of ["skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball", "run"]) assert.ok(r.keys.includes(k), k);
      for(const k of ["ft", "rounds", "interval", "emom", "amrap"]) assert.ok(r.kinds.includes(k), k);
    });
    t.test("HS-03: mức tạ đủ 4 hạng (Open/Pro × Nam/Nữ) cho MỌI khối có tạ; trạm có tạ dùng đúng mức thi theo hạng; Doubles = mức Open", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, miss = [], n = 0;
        S.LIST.forEach(function(x){ x.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(!b.load) return; n++;
          [["open","male"],["open","female"],["pro","male"],["pro","female"]].forEach(function(dg){ var l = S.loadFor(b, dg[0], dg[1]); if(!l || !(l.kg > 0) || !l.text) miss.push(x.id + ":" + b.key + ":" + dg.join("/")); }); }); }); });
        var wb = { type:"station", key:"wall_ball", target:{ reps:100 }, load:"race" }, sq = S.byId("sk-intro-a").parts[3].blocks[0];
        return { n:n, miss:miss, wb:[S.loadFor(wb,"open","female").kg, S.loadFor(wb,"open","male").kg, S.loadFor(wb,"pro","female").kg, S.loadFor(wb,"pro","male").kg, S.loadFor(wb,"doubles","male").kg],
          sq:[S.loadFor(sq,"open","male").kg, S.loadFor(sq,"open","female").kg, S.loadFor(sq,"pro","male").kg, S.loadFor(sq,"pro","female").kg, S.loadFor(sq,"doubles","female").kg],
          fc: S.loadFor({ type:"station", key:"farmers_carry", load:"race" }, "pro", "male").text }; })()`);
      assert.ok(r.n >= 25); assert.deepEqual(r.miss, []);
      assert.deepEqual(r.wb, [4, 6, 6, 9, 6]); assert.deepEqual(r.sq, [50, 35, 70, 45, 35]); assert.match(r.fc, /2 × 32 kg/);
    });
    t.test("HS-04: mỗi buổi có tên tiếng Việt, mục tiêu, cấp độ, cường độ, khởi động + thả lỏng; bài thay thế khi thiếu máy cho đủ 8 trạm; bài kiểm tra trỏ đúng trạm / quãng chạy", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions; return { bad: S.LIST.filter(function(x){ return !(x.name && x.goal.length > 40 && ["Mới","Trung bình","Nâng cao"].indexOf(x.level) >= 0 && ["Nhẹ","Vừa","Cao","Rất cao"].indexOf(x.int) >= 0 && x.warm.length && x.cool.length); }).map(function(x){ return x.id; }),
        subs: S.STATION_KEYS.filter(function(k){ return !S.SUBS[k]; }), tests: S.LIST.filter(function(x){ return x.test; }).map(function(x){ return [x.id, x.test.kind, x.test.key || x.test.m, x.parts[0].blocks[0].key]; }) }; })()`);
      assert.deepEqual(r.bad, []); assert.deepEqual(r.subs, []);
      assert.ok(r.tests.length >= 6);
      for(const [id, kind, k, b] of r.tests){ if(kind === "station") assert.equal(k, b, id); else assert.equal(b, "run", id); }
      for(const k of ["skierg", "row", "wall_ball", "burpee_broad_jump", "farmers_carry"]) assert.ok(r.tests.some(x=> x[2] === k), "kiểm tra " + k);
      assert.ok(r.tests.some(x=> x[2] === 1000) && r.tests.some(x=> x[2] === 5000), "kiểm tra 1 km + 5 km");
      assert.match(app.ev(`FKHyroxSessions.SUBS.sled_pull`), /ĐỨNG/, "kéo cáp thay xe trượt phải ghi tư thế đứng");
    });
    t.test("HS-05: mọi buổi trải được bằng lõi (bước > 0, thời gian ước 3–110 phút); khoá 3D của từng khối nằm trong danh sách hoạt động của engine hoặc null (ẩn 3D)", ()=>{
      const eng = read("hyrox/run3d/hyrox-run3d.js"), m = /const ACTS = \{([\s\S]*?)\n\};/.exec(eng);
      const acts = m ? (m[1].match(/(\w+): \{ kind/g) || []).map(s=> s.split(":")[0]) : ["run", "rest", "walk", "air_squat", "push_up", "plank", "jumping_jack", "skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball"];
      const r = app.evj(`(function(){ var S = FKHyroxSessions, C = FKHyroxWorkoutCore, out = [];
        S.LIST.forEach(function(x){ var st = S.stepsOf(x, "open", "male"); out.push([x.id, st.length, Math.round(C.estimate(st, 320) / 60), st.map(function(s){ return s.anim === undefined ? "?" : s.anim; })]); }); return out; })()`);
      for(const [id, n, min, anims] of r){
        assert.ok(n > 0, id); assert.ok(min >= 3 && min <= 110, id + " ~" + min + " phút");
        for(const a of anims) assert.ok(a === null || acts.includes(a), id + " khoá 3D lạ: " + a);
      }
    });
    t.test("HS-06: nạp lười — kho buổi tập nạp cùng Hyrox (Fitness 0 byte); lõi / màn chơi / css buổi tập KHÔNG nạp cho tới khi mở buổi", ()=>{
      assert.ok(log.includes("hyrox/hyrox-sessions.js"));
      assert.ok(!log.some(f=> /workout/.test(f)), "chưa mở buổi → chưa nạp hyrox-workout*");
      assert.ok(!/hyrox-sessions|hyrox-workout/.test(read("index.html")));
      const src = read("hyrox/hyrox-sessions.js");
      assert.ok(!/(window|document|G|D)\.addEventListener\(/.test(src), "không listener toàn cục"); assert.ok(!/setInterval|setTimeout/.test(src), "không timer");
      assert.ok(!/official|chính thức/i.test(src), "không tự nhận chính thức");
    });
    t.test("HS-07: mục 'Kho buổi tập' trên màn Tập luyện: lọc theo nhóm, thẻ có dải chặng thu nhỏ + mức hạng; mở buổi → FKHyrox.openWorkout", ()=>{
      app.ev(`goto("workout"); renderWorkoutScreen()`);
      const all = app.ev(`FKHyroxSessions.sectionHTML()`);
      assert.match(all, /Kho buổi tập/); assert.match(all, /data-hs-grp="test"/); assert.equal((all.match(/class="card hxs-card/g) || []).length, 6, "Tất cả: 6 thẻ + Xem thêm");
      assert.match(all, /Xem thêm \d+ buổi/); assert.match(all, /hxs-strip/); assert.match(all, /Open Nam/);
      app.ev(`FKHyroxSessions.lib.grp = "engine"`);
      const en = app.ev(`FKHyroxSessions.sectionHTML()`);
      assert.equal((en.match(/class="card hxs-card/g) || []).length, app.ev(`FKHyroxSessions.LIST.filter(x=> x.group === "engine").length`));
      assert.match(en, /EMOM|AMRAP/);
      app.ev(`FKHyroxSessions.lib.grp = "all"`);
      assert.equal(app.ev(`typeof FKHyrox.openWorkout`), "function");
    });
  }
};
