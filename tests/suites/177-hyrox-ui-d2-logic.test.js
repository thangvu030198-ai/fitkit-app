/* 12/12/2026 (UI-D2, web v120) — 3 lỗi logic dùng chung web + app Flutter ở màn chi tiết buổi Hyrox:
   (a) viên "2 vòng" + "3 vòng" cùng lúc (structChips: các phần cùng kiểu khác số → MỘT viên khoảng "2–3 vòng");
   (b) Burpee / Burpee bật xa / mọi bài không cần dụng cụ không có nút "Đổi bài" (CHAIN chỉ có khoá cần máy / dụng cụ);
   (c) chú thích "Chạy" ở buổi không có khối chạy (legendHTML luôn đủ 4 mục → theo đúng loại khối có trong buổi). */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "UI-D2 — chi tiết buổi Hyrox: viên số vòng, Đổi bài cho bài không cần dụng cụ, chú thích theo loại khối",
  area: "hyrox/hyrox-sessions.js (structChips, CHAIN, candsOf minSec, legendHTML/legendTypes), hyrox/hyrox-workout.js (introHtml)",
  async define(t){
    const app = await t.app(); app.setNow("2026-12-12T09:00");
    await toHyrox(app);
    t.test("D2-01: mọi buổi trong kho — không còn 2 viên cùng đơn vị (vòng / lần / EMOM / AMRAP); buổi nhiều phần khác số → khoảng 'a–b vòng'", ()=>{
      const r = app.evj(`FKHyroxSessions.LIST.map(function(x){ return [x.id, FKHyroxSessions.structChips(x)]; })`);
      assert.ok(r.length >= 48);
      const unit = c=> / vòng$/.test(c) ? "vòng" : / lần$/.test(c) ? "lần" : /^EMOM/.test(c) ? "emom" : /^AMRAP/.test(c) ? "amrap" : c;
      assert.deepEqual(r.filter(([, c])=> new Set(c.map(unit)).size !== c.length).map(z=> z[0]), [], "không buổi nào có 2 viên cùng loại");
      const by = Object.fromEntries(r);
      assert.deepEqual(by["sk-intro-b"], ["2–3 vòng"]); assert.deepEqual(by["sk-intro-a"], ["2–4 vòng"]);
      assert.deepEqual(by["st-legs"], ["3–4 vòng"]);
      /* buổi một kiểu một số giữ nguyên như trước */
      const same = app.evj(`FKHyroxSessions.LIST.filter(function(x){ var L = x.parts.map(function(p){ return FKHyroxSessions.partLabel(p).replace(/ · nghỉ.*$/, ""); }); return L.every(function(l){ return l === L[0]; }); }).map(function(x){ return [x.id, FKHyroxSessions.structChips(x), FKHyroxSessions.partLabel(x.parts[0]).replace(/ · nghỉ.*$/, "")]; })`);
      assert.ok(same.length > 20);
      assert.deepEqual(same.filter(([, c, l])=> c.length !== 1 || c[0] !== l).map(z=> z[0]), []);
      /* thẻ buổi (Kho) + thẻ "Buổi hôm nay" dùng structChips */
      const card = app.ev(`FKHyroxSessions.cardHTML(FKHyroxSessions.byId("sk-intro-b"))`);
      assert.ok(card.includes("<span>2–3 vòng</span>") && !card.includes("<span>2 vòng</span><span>3 vòng</span>"));
      assert.match(read("hyrox/hyrox-plans.js"), /S\.structChips\(x\)/);
    });
    t.test("D2-02: Đổi bài — Burpee, Burpee bật xa và mọi bài không cần dụng cụ trong 48 buổi đều có bài thay (trừ Chạy — trục chính); bài đích có hoạt ảnh 3D + lý do; luật tự động KHÔNG đổi các khối này", ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions, eq = S.equipOf({}), keys = {}, noSwap = [], bad = [];
        S.LIST.forEach(function(x){ x.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(b.type === "rest") return; keys[b.key] = 1;
          if(!S.candsOf(b, eq).length && noSwap.indexOf(b.key) < 0) noSwap.push(b.key); }); }); });
        Object.keys(S.CHAIN).forEach(function(k){ S.CHAIN[k].forEach(function(c){ if(c.improv) return; var e = S.exInfo(c.to); if(c.to !== "run" && (!e || !e.anim)) bad.push(k + "→" + c.to); if(!c.why || c.why.length < 20) bad.push(k + "→" + c.id + " thiếu why"); }); });
        return { noSwap: noSwap.sort(), bad: bad, n: Object.keys(keys).length }; })()`);
      assert.deepEqual(r.noSwap, ["run", "walk"], "chỉ Chạy + đi bộ hồi phục NGẮN giữa hiệp (40 giây) không có nút Đổi bài");
      assert.deepEqual(r.bad, []);
      /* quy đổi: 80 m burpee bật xa → 50 burpee (1,6 m/lần); 8 burpee → 20 leo núi (theo thời gian); plank 45 giây giữ 45 giây */
      const c = app.evj(`(function(){ var S = FKHyroxSessions, eq = S.equipOf({}), o = {};
        function lab(b, id){ var z = S.candsOf(b, eq).find(function(q){ return q.c.id === id; }); return z ? S.candLabel(b, z.c) : null; }
        o.bbj = lab({ type:"station", key:"burpee_broad_jump", target:{ m:80 } }, "burpee").block;
        o.bj = lab({ type:"station", key:"burpee_broad_jump", target:{ m:80 } }, "broad_jump").block;
        o.bur = lab({ type:"exercise", key:"burpee", target:{ reps:8 } }, "mountain_climber").block;
        o.plank = lab({ type:"exercise", key:"plank", target:{ sec:45 } }, "mountain_climber").block;
        o.walkShort = S.candsOf({ type:"exercise", key:"walk", target:{ sec:40 } }, eq).length;
        o.walkLong = S.candsOf({ type:"exercise", key:"walk", target:{ sec:1500 } }, eq).map(function(z){ return z.c.id; });
        o.lungeBw = S.candsOf({ type:"exercise", key:"lunge", target:{ m:20 } }, eq).map(function(z){ return z.c.id; });
        o.lungeLd = S.candsOf({ type:"exercise", key:"lunge", target:{ m:20 }, load:{ om:10 } }, eq).map(function(z){ return z.c.id; });
        return o; })()`);
      assert.deepEqual([c.bbj.type, c.bbj.key, c.bbj.target], ["exercise", "burpee", { reps:50 }], "bài thay không cộng PB trạm (type exercise)");
      assert.deepEqual([c.bj.key, c.bj.target], ["broad_jump", { reps:50 }]);
      assert.deepEqual([c.bur.key, c.bur.target], ["mountain_climber", { reps:20 }]);
      assert.deepEqual(c.plank.target, { sec:45 });
      assert.equal(c.walkShort, 0, "đi bộ hồi phục 40 giây giữa hiệp: không đổi (minSec 300)");
      assert.deepEqual(c.walkLong, ["bike", "row"]);
      assert.deepEqual(c.lungeBw, ["air_squat"], "lunge tay không: chỉ squat (bỏ tạ vô nghĩa)");
      assert.deepEqual(c.lungeLd, ["lunge_bw", "air_squat"]);
      /* luật tự động: đủ / thiếu dụng cụ không đổi khối không cần dụng cụ */
      const auto = app.evj(`(function(){ var S = FKHyroxSessions, out = []; ["full", "none"].forEach(function(p){ S.LIST.forEach(function(x){ S.adapt(x, FKHyroxEx.presetMap(p)).swaps.forEach(function(w){ if(["burpee", "burpee_broad_jump", "air_squat", "push_up", "plank", "jumping_jack", "walk"].indexOf(w.from) >= 0) out.push(x.id + ":" + w.from); }); }); }); return out; })()`);
      assert.deepEqual(auto, []);
    });
    t.test("D2-03: màn giới thiệu buổi — Burpee bật xa có nút Đổi bài; chọn 'burpee' → lưu swapPicks + nhãn '1 khối do bạn chọn'; gỡ chọn → bài gốc", async ()=>{
      await app.ev(`FKHyrox.openWorkout("sk-intro-b")`); await app.settle(5);
      const IN = `FKHyroxWorkout._html.intro(FKHyroxWorkout._x(), { division:"open", gender:"male" })`;
      const x = app.evj(`FKHyroxWorkout._x()`);
      let k = null; x.parts.forEach((p, pi)=> p.blocks.forEach((b, bi)=>{ if(!k && b.key === "burpee_broad_jump") k = pi + ":" + bi; }));
      assert.ok(k, "sk-intro-b có khối Burpee bật xa");
      let h = app.ev(IN);
      assert.ok(h.includes(`data-act="swapblk" data-k="${k}"`), "nút Đổi bài cho Burpee bật xa");
      app.ev(`FKHyroxWorkout._act("swapblk", ${JSON.stringify(k)})`);
      const m = app.ev(`(function(){ var m = FKHyroxWorkout._modal(); return m ? m.innerHTML : ""; })()`);
      for(const w of ["ĐỔI BÀI", "Burpee bật xa (bài gốc)", "Burpee", "Bật xa", "Sân hẹp"]) assert.ok(m.includes(w), w);
      app.ev(`FKHyroxWorkout._act("swappick", ${JSON.stringify(k + "|burpee")})`);
      h = app.ev(IN); assert.match(h, /1 khối do bạn chọn/);
      assert.equal(app.ev(`JSON.stringify(state.hyrox.swapPicks["sk-intro-b"])`), JSON.stringify({ [k]: "burpee" }));
      app.ev(`FKHyrox.setSwapPick("sk-intro-b", ${JSON.stringify(k)}, null)`);
      app.ev(`(function(){ FKHyroxWorkoutCore.clear(localStorage); })(); FKHyroxWorkout.close()`);
    });
    t.test("D2-04: chú thích dải chặng theo đúng loại khối — 20 buổi không có khối chạy không hiện 'Chạy'; buổi có đủ 4 loại hiện đủ; Kho nhiều buổi giữ chú thích chung", async ()=>{
      const r = app.evj(`(function(){ var S = FKHyroxSessions; return S.LIST.map(function(x){ var st = S.stepsOf(x), has = {};
        st.forEach(function(s){ has[s.t === "rest" ? "rest" : s.bt === "run" ? "run" : s.bt === "station" ? "station" : "exercise"] = 1; });
        return [x.id, S.legendTypes(st), Object.keys(has), S.legendHTML(st)]; }); })()`);
      const noRun = r.filter(z=> !z[2].includes("run"));
      assert.ok(noRun.length >= 15, "có nhiều buổi không có khối chạy (kỹ năng trạm, sức mạnh, kiểm tra…)");
      assert.deepEqual(noRun.filter(z=> z[3].includes("Chạy") || z[1].includes("run")).map(z=> z[0]), []);
      assert.deepEqual(r.filter(z=> z[1].slice().sort().join() !== z[2].slice().sort().join()).map(z=> z[0]), [], "chú thích = đúng tập loại khối");
      assert.ok(r.find(z=> z[0] === "sk-intro-b")[3].includes("Trạm"));
      const all = app.ev(`FKHyroxSessions.legendHTML()`);
      for(const w of ["Chạy", "Trạm", "Bài bổ trợ", "Nghỉ"]) assert.ok(all.includes(w), w);
      /* màn giới thiệu buổi (web 56): buổi không chạy → không có "Chạy" trong chú thích */
      await app.ev(`FKHyrox.openWorkout("sk-intro-b")`); await app.settle(5);
      const h = app.ev(`FKHyroxWorkout._html.intro(FKHyroxWorkout._x(), { division:"open", gender:"male" })`);
      const leg = (h.match(/<div class="hxs-legend">[\s\S]*?<\/div>/) || [""])[0];
      assert.ok(leg && !leg.includes("Chạy") && leg.includes("Trạm"), leg);
      app.ev(`FKHyroxWorkout.close()`);
      await app.ev(`FKHyrox.openWorkout("cr-4x1k")`); await app.settle(5);
      const h2 = app.ev(`FKHyroxWorkout._html.intro(FKHyroxWorkout._x(), { division:"open", gender:"male" })`);
      assert.match((h2.match(/<div class="hxs-legend">[\s\S]*?<\/div>/) || [""])[0], /Chạy/);
      app.ev(`FKHyroxWorkout.close()`);
      app.setNow(null);
    });
  }
};
