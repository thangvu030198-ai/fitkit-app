/* 23/11/2026 — Hyrox: kho bài tập + mức tạ theo hạng + giáo án mẫu (docs/HYROX-INTEGRATION.md §3) */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — kho bài tập, mức tạ theo hạng, giáo án mẫu",
  area: "hyrox/hyrox-exercises.js, hyrox/hyrox-plans.js, hyrox/hyrox-core.js",
  async define(t){
    const app = await t.app();
    await toHyrox(app);
    t.test("HD-01: 8 trạm đúng thứ tự race, khoá trạm cố định; mọi bài có tên tiếng Anh trong ngoặc; không có ID video bịa", ()=>{
      const keys = app.evj(`FKHyrox.STATIONS.map(s=> s.key)`);
      assert.deepEqual(keys, ["skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball"]);
      const L = app.evj(`FKHyroxEx.LIST.map(x=> ({ id:x.id, st:x.st||"", cat:x.cat, name:x.name, fields:x.fields, guide:x.guide.length }))`);
      assert.deepEqual(L.filter(x=> x.cat === "station").map(x=> x.st), keys);
      for(const x of L){ assert.match(x.name, /\([^()]*[A-Za-z][^()]*\)\s*$/, x.id + " thiếu tên tiếng Anh"); assert.ok(x.guide > 60, x.id); assert.ok(x.fields.length && x.fields.every(f=> ["m","t","kg","n"].includes(f)), x.id); }
      assert.ok(L.filter(x=> x.cat === "run").length >= 4, "chạy: 1 km, interval, compromised, roxzone");
      assert.ok(["hx-run-1k", "hx-run-interval", "hx-run-comp", "hx-roxzone"].every(id=> L.some(x=> x.id === id)));
      const src = read("hyrox/hyrox-exercises.js") + read("hyrox/hyrox-home.js");
      assert.ok(!/youtu\.be\/|watch\?v=|\/embed\//i.test(src), "không nhúng ID/link video YouTube cụ thể");
      assert.ok(!/official|chính thức của hyrox/i.test(src.replace(/không phải sản phẩm chính thức|lịch chính thức/g, "")), "không tự nhận chính thức");
    });
    t.test("HD-02: bài sức mạnh bổ trợ tham chiếu id kho Gym (không sao chép dữ liệu)", ()=>{
      const r = app.evj(`({ miss: FKHyroxEx.GYM_REFS.filter(id=> !EXERCISES[id]), n: FKHyroxEx.GYM_REFS.length, hasName: /name\\s*:/.test("") })`);
      assert.deepEqual(r.miss, []); assert.ok(r.n >= 15);
      const items = app.evj(`FKHyroxLib.items("strength").map(x=> ({ src:x.src, id:x.id, same: x.name === EXERCISES[x.id].name }))`);
      assert.ok(items.length >= 15 && items.every(x=> x.src === "fitkit" && x.same));
      for(const id of ["squat", "deadlift", "lunges", "bentoverrow", "overheadpress", "plank"]) assert.ok(items.some(x=> x.id === id), id);
    });
    t.test("HD-03: mức tạ theo hạng đúng bảng luật (3 bậc tải); wall ball 100 lần mọi hạng, đích theo giới", ()=>{
      const sp = (k, d, g)=> app.evj(`FKHyrox.stationSpec(${JSON.stringify(k)}, ${JSON.stringify(d)}, ${JSON.stringify(g)})`);
      const T = { "open|female":[102, 78, 16, 10, 4], "open|male":[152, 103, 24, 20, 6], "pro|female":[152, 103, 24, 20, 6], "pro|male":[202, 153, 32, 30, 9], "doubles|female":[102, 78, 16, 10, 4], "doubles|male":[152, 103, 24, 20, 6] };
      for(const [k, want] of Object.entries(T)){ const [d, g] = k.split("|");
        assert.deepEqual(["sled_push", "sled_pull", "farmers_carry", "sandbag_lunge", "wall_ball"].map(s=> sp(s, d, g).loadKg), want, k); }
      for(const [d, g] of [["open","female"], ["pro","male"], ["doubles","mixed"]]){ const w = sp("wall_ball", d, g); assert.equal(w.value, 100); assert.equal(w.unit, "lần"); }
      assert.match(sp("wall_ball", "pro", "female").loadText, /2,70 m/); assert.match(sp("wall_ball", "open", "male").loadText, /3,00 m/);
      assert.match(sp("farmers_carry", "open", "male").loadText, /2 × 24 kg/);
      assert.equal(sp("skierg", "open", "male").value, 1000); assert.equal(sp("sled_push", "open", "male").value, 50); assert.equal(sp("burpee_broad_jump", "open", "male").value, 80);
      assert.equal(sp("farmers_carry", "open", "male").value, 200); assert.equal(sp("sandbag_lunge", "open", "male").value, 100);
    });
    t.test("HD-04: 3 giáo án mẫu (8 tuần · 12 tuần · tuần mô phỏng); giai đoạn Nền → Xây → Chuyên biệt → Taper; chạy ≥ sức mạnh", ()=>{
      const T = app.evj(`FKHyroxPlans.TPLS.map(t=> ({ id:t.id, name:t.name, weeks:t.weeks, phases:t.phases }))`);
      assert.deepEqual(T.map(x=> [x.id, x.weeks]), [["hx-8w", 8], ["hx-12w", 12], ["hx-sim-week", 1]]);
      assert.match(T[0].name, /8 tuần — lần đầu về đích/); assert.match(T[1].name, /12 tuần — cải thiện thành tích/); assert.match(T[2].name, /Tuần mô phỏng race/);
      assert.deepEqual(T[0].phases, ["base","base","build","build","deload","spec","spec","taper"]);   // X (07/12): tuần 5 giảm tải
      assert.deepEqual(T[1].phases.map((p, i)=> p === "deload" ? i + 1 : 0).filter(Boolean), [4, 8], "12 tuần: giảm tải tuần 4 và 8");
      assert.equal(T[1].phases.filter(p=> p === "taper").length, 1);
      for(const id of ["hx-8w", "hx-12w"]) for(const w of [1, 4, 7, 12]){
        const d = app.evj(`(()=>{ const t = FKHyroxPlans.TPLS.find(x=> x.id === ${JSON.stringify(id)}); if(${w} > t.weeks) return null; const D = FKHyroxPlans.weekDef(t, ${w}).days; let run = 0, str = 0, n = 0;
          Object.values(D).forEach(d=>{ if(!d.ex.length) return; n++; if(d.ex.some(e=> /hx-run/.test(e.hx||""))) run++; if(d.ex.every(e=> e.gym)) str++; }); return { run, str, n }; })()`);
        if(d){ assert.ok(d.run >= d.str, `${id} tuần ${w}: buổi chạy ≥ buổi sức mạnh`); assert.ok(d.n >= 3 && d.n <= 6); }
      }
      const sim = app.evj(`FKHyroxPlans.weekDef(FKHyroxPlans.TPLS[2], 1).days.T7.ex.map(e=> e.hx)`);
      assert.equal(sim.filter(x=> x && !/run/.test(x)).length, 8, "buổi mô phỏng có đủ 8 trạm");
    });
    t.test("HD-05: dùng giáo án → giáo án THẬT trong state.plans (sport hyrox); đổi hạng → mức tạ trong giáo án đổi theo; sang tuần mới tự dựng lại", ()=>{
      app.setNow("2026-11-23T09:00");   // Thứ 2
      const p = app.evj(`(()=>{ FKHyrox.setProfile({ division:"open", gender:"male" }); const pl = FKHyroxPlans.use("hx-8w");
        const it = pl.days.T3.items; return { id: pl.id, active: state.activePlanId, sport: pl.sport, n: it.length, push: it.find(x=> x.custom && x.custom.hxId === "hx-sled-push").custom.equipment,
          gym: it.filter(x=> x.exerciseId).map(x=> x.exerciseId), uids: new Set(it.map(x=> x.uid)).size, tag: pl.tagline, keys: Object.keys(pl.days) }; })()`);
      assert.equal(p.active, p.id); assert.equal(p.sport, "hyrox"); assert.equal(p.uids, p.n);
      assert.match(p.push, /152 kg/); assert.deepEqual(p.gym, ["squat", "plank"]); assert.match(p.tag, /TUẦN 1\/8 · NỀN/);
      assert.deepEqual(p.keys, ["T2","T3","T4","T5","T6","T7","CN"]);
      assert.match(app.ev(`(FKHyrox.setProfile({ division:"pro" }), getActivePlan().days.T3.items.find(x=> x.custom && x.custom.hxId === "hx-sled-push").custom.equipment)`), /202 kg/);
      assert.match(app.ev(`(FKHyrox.setProfile({ division:"open", gender:"female" }), getActivePlan().days.T3.items.find(x=> x.custom && x.custom.hxId === "hx-sled-push").custom.equipment)`), /102 kg/);
      app.setNow("2026-12-08T09:00");   // tuần 3 → giai đoạn Xây
      const w3 = app.evj(`(renderWorkoutScreen(), { w: getActivePlan().hx.week, ph: getActivePlan().hx.phase, t2: getActivePlan().days.T2.title })`);
      assert.equal(w3.w, 3); assert.equal(w3.ph, "Xây"); assert.match(w3.t2, /biến tốc/i);
      app.setNow("2027-06-01T09:00");
      assert.equal(app.ev(`(FKHyroxPlans.sync(), getActivePlan().hx.week)`), 8, "không vượt quá số tuần của giáo án");
      app.setNow(null);
      // màn giáo án: lối vào giáo án mẫu Hyrox, mở trình chọn có bộ chọn hạng + 3 thẻ
      assert.match(app.ev(`renderPlanListHTML()`), /Giáo án mẫu Hyrox/);
      app.ev(`openTemplateBrowser()`);
      const h = app.lastHtml("sheet-content");
      assert.match(h, /data-hx-div="open"/); assert.match(h, /data-hx-div="pro"/); assert.match(h, /data-hx-div="doubles"/); assert.equal((h.match(/data-hx-tpl=/g) || []).length, 3);
      assert.match(h, /Mức tạ theo hạng đang chọn/);
      assert.doesNotThrow(()=> JSON.parse(app.ev(`JSON.stringify(state.plans)`)));
    });
  }
};
