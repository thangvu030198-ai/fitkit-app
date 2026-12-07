/* 23/11/2026 (H3) — (1) Giáo án Hyrox căn tuần NGƯỢC theo ngày đua (tuần cuối = tuần đua, taper); không có ngày đua → như cũ.
   (2) Màn race theo hệ thiết kế của app: CSS chỉ dùng token theme (không màu cứng ngoài khối KHUNG 3D), dùng lớp của app (sheet, sess-back, sf-bar, btn…).
   (3) Hạ tầng ghép: CSP cho WebAssembly, engine DUY NHẤT trong hyrox/run3d (media/hyrox/run/viewer.html dùng chung), cache runtime trong sw.js, prepare-www chép vendor + run3d. */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const { toHyrox, read, ROOT } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — căn tuần theo ngày đua · màn race dùng token theme · hạ tầng 3D (CSP, SW, bản native)",
  area: "hyrox/hyrox-plans.js, hyrox/hyrox-race.css, hyrox/hyrox-race.js, sw.js, scripts/prepare-www.sh, index.html",
  async define(t){
    t.test("HR-01: KHÔNG có ngày đua → tuần tính theo ngày bắt đầu giáo án như cũ (tuần 1, sang tuần 2 sau 7 ngày)", async ()=>{
      const app = await t.app(); app.setNow("2026-11-23T09:00"); await toHyrox(app);
      const r1 = app.evj(`(function(){ var p = state.plans[state.activePlanId]; return { w:p.hx.week, weeks:p.hx.weeks, ph:p.hx.phase, al:p.hx.align || "", left: FKHyroxPlans.weeksToRace(), tg:p.tagline }; })()`);
      assert.equal(r1.w, 1); assert.equal(r1.weeks, 8); assert.equal(r1.al, ""); assert.equal(r1.left, null); assert.ok(!/NGÀY ĐUA|TUẦN ĐUA/.test(r1.tg));
      app.setNow("2026-12-01T09:00");
      assert.equal(app.ev(`(FKHyroxPlans.sync(), state.plans[state.activePlanId].hx.week)`), 2);
      app.setNow(null);
    });
    t.test("HR-02: có ngày đua → tuần chứa ngày đua = tuần cuối (Taper); lùi dần từng tuần; đua còn xa hơn độ dài giáo án → giữ tuần 1", async ()=>{
      const app = await t.app(); app.setNow("2026-11-23T09:00"); await toHyrox(app);
      const at = (now, race)=>{ app.setNow(now); return app.evj(`(function(){ FKHyrox.setProfile({ raceDate: ${JSON.stringify(race)} }); FKHyroxPlans.sync(true); var p = state.plans[state.activePlanId]; return { w:p.hx.week, ph:p.hx.phase, al:p.hx.align || "", left:p.hx.left, tg:p.tagline }; })()`); };
      let r = at("2027-03-01T09:00", "2027-03-06");                 // thứ Hai của tuần đua
      assert.equal(r.w, 8); assert.equal(r.ph, "Taper"); assert.equal(r.al, "race"); assert.equal(r.left, 0); assert.match(r.tg, /TUẦN 8\/8 · TAPER · TUẦN ĐUA/);
      r = at("2027-03-06T07:00", "2027-03-06"); assert.equal(r.w, 8, "đúng ngày đua vẫn là tuần cuối");
      r = at("2027-02-24T09:00", "2027-03-06"); assert.equal(r.w, 7); assert.equal(r.left, 1); assert.match(r.tg, /CÒN 1 TUẦN TỚI NGÀY ĐUA/);
      r = at("2027-02-01T09:00", "2027-03-06"); assert.equal(r.w, 4); assert.equal(r.left, 4);
      r = at("2027-01-11T09:00", "2027-03-06"); assert.equal(r.w, 1); assert.equal(r.left, 7, "còn đúng 8 tuần kể cả tuần đua → bắt đầu tuần 1");
      r = at("2026-11-23T09:00", "2027-03-06"); assert.equal(r.w, 1, "còn 14 tuần (tới thứ Hai tuần đua) → giữ tuần 1 (nền)"); assert.equal(r.left, 14); assert.equal(r.ph, "Nền");
      app.setNow(null);
    });
    t.test("HR-03: ngày đua đã qua hoặc xoá ngày đua → quay về tính theo ngày bắt đầu; giáo án 1 tuần (mô phỏng) không căn", async ()=>{
      const app = await t.app(); app.setNow("2026-11-23T09:00"); await toHyrox(app);
      app.ev(`FKHyrox.setProfile({ raceDate: "2026-11-01" })`);
      let r = app.evj(`(function(){ FKHyroxPlans.sync(true); var p = state.plans[state.activePlanId]; return { w:p.hx.week, al:p.hx.align || "" }; })()`);
      assert.equal(r.w, 1); assert.equal(r.al, "");
      app.ev(`FKHyrox.setProfile({ raceDate: "2026-12-05" })`);
      assert.equal(app.ev(`(FKHyroxPlans.sync(true), state.plans[state.activePlanId].hx.week)`), 7);
      app.ev(`FKHyrox.setProfile({ raceDate: "" })`);
      r = app.evj(`(function(){ FKHyroxPlans.sync(true); var p = state.plans[state.activePlanId]; return { w:p.hx.week, al:p.hx.align || "" }; })()`);
      assert.equal(r.w, 1); assert.equal(r.al, "");
      app.ev(`FKHyrox.setProfile({ raceDate: "2026-12-05" }); FKHyroxPlans.use("hx-sim-week")`);
      assert.equal(app.ev(`FKHyroxPlans.weekNow(state.plans[state.activePlanId])`), 1);
      app.setNow(null);
    });

    const css = read("hyrox/hyrox-race.css"), js = read("hyrox/hyrox-race.js");
    t.test("HR-04: hyrox-race.css — KHÔNG màu cứng ngoài khối 'KHUNG 3D': mọi màu là token theme (var(--…)), không ép nền tối / color-scheme", ()=>{
      const cut = css.indexOf("/* ===== KHUNG 3D ====="); assert.ok(cut > 0, "có vạch ngăn khối KHUNG 3D");
      const ui = css.slice(0, cut).replace(/\/\*[\s\S]*?\*\//g, "");
      assert.deepEqual(ui.match(/#[0-9a-fA-F]{3,8}\b/g) || [], [], "mã màu hex trong phần giao diện");
      const lit = (ui.match(/rgba?\([^)]*\)/g) || []).filter(x=> !/^rgba?\(var\(--[\w-]+\)/.test(x));
      assert.deepEqual(lit, [], "rgb()/rgba() phải dựng từ token (rgba(var(--x-rgb), a))");
      assert.ok(!/(?<![\w-])(white|black)(?![\w-])/.test(ui), "từ khoá màu white/black"); assert.ok(!/color-scheme/.test(css)); assert.ok(!/Barlow|Oswald|condensed/i.test(css + read("hyrox/hyrox.css")), "không font condensed riêng");
      for(const tk of ["--text", "--text-muted", "--accent", "--on-accent", "--border", "--surface", "--fk-sheet-1-rgb", "--fk-ov-rgb", "--font-head", "--radius-lg"]) assert.ok(css.includes("var(" + tk), "dùng token " + tk);
      assert.ok(!/var\(--[\w-]+\s*,\s*#/.test(ui), "không có màu dự phòng cứng trong var()");
      assert.match(css.slice(cut), /\.hr-stage\{[^}]*border-radius:var\(--radius-lg\)/, "khung 3D bo góc theo thẻ của app");
    });
    t.test("HR-05: màn race dựng bằng lớp của app Gym — sheet toàn màn hình, nút Quay lại (.sess-back), thanh đáy .sf-bar + .sf-done, .btn-primary, .stat-box, toast() của app; không style màu nội tuyến", async ()=>{
      const app = await t.app({ scripts: ["hyrox/hyrox-race-core.js", "hyrox/hyrox-race.js"], state: false });
      const h = app.evj(`(function(){ var C = FKHyroxRaceCore, H = FKHyroxRace._html, s = C.create({}), setup = H.setup(s); C.start(s, 1795400000000); var run = H.runBody(s); C.completeLeg(s, 1795400300000); var st = H.stationBody(s);
        for(var i = 0; i < 15; i++) C.completeLeg(s, 1795400300000 + (i + 1) * 200000);
        return { setup:setup, live:H.live(), run:run, st:st, sum:H.summary(C.buildResult(s), { savedTo:"history" }), banner:H.banner({ type:"run", idx:1, sec:300, diff:-8 }) }; })()`);
      assert.match(h.setup, /class="sheet hr-screen hr-setup"/); assert.match(h.setup, /class="sess-back" data-act="close"/); assert.match(h.setup, />Quay lại</);
      assert.match(h.setup, /class="sf-bar hr-bar"><button type="button" class="btn btn-primary btn-block" data-act="start"/); assert.match(h.setup, /class="hero-eyebrow">MÔ PHỎNG RACE · OPEN NAM/); assert.match(h.setup, /class="soon-badge">Sắp ra mắt/);
      assert.match(h.live, /class="sess-back" data-act="pause"/); assert.match(h.live, /class="sf-done hr-hold"/); assert.match(h.live, /GIỮ ĐỂ XONG 1 KM/); assert.match(h.live, /class="hr-stage"/);
      assert.match(h.run, /class="progress-track"/); assert.match(h.run, /class="stat-box"/); assert.match(h.st, /Thời gian trạm/); assert.match(h.st, /Đã kéo/);
      assert.match(h.banner, /class="sf-undo" data-act="undo"/); assert.match(h.banner, /Hoàn tác/);
      assert.match(h.sum, /class="btn btn-primary" data-act="done"/); assert.match(h.sum, /class="btn btn-outline" data-act="share"/); assert.match(h.sum, /class="stat-grid"/);
      const all = Object.values(h).join("");
      assert.ok(!/style="/.test(all), "không style nội tuyến"); assert.ok(!/RACE SIMULATION|TỔNG THỜI GIAN|BẮT ĐẦU<|PB MỚI/.test(all), "chữ viết kiểu câu như các màn Gym");
      assert.match(js, /className = "sheet-backdrop open hr-root"/); assert.match(js, /getElementById\("app-shell"\)/); assert.match(js, /typeof G\.toast === "function"/);
      assert.match(js, /G\.fkHandleBack = function/); assert.match(js, /navigator\.wakeLock\.request\("screen"\)/);
    });
    t.test("HR-06: engine 3D chạy vô tận của app — nạp từ hyrox/run3d (bản duy nhất; trang xem thử media/hyrox/run dùng chung), nam/nữ theo hạng, chất lượng auto không hậu kỳ", ()=>{
      assert.match(js, /BASE \+ "hyrox\/run3d\/"/); assert.match(js, /gender: C\(\)\.normGender\(S\.gender\) === "female" \? "f" : "m"/);
      assert.match(js, /quality: quality3d\(\), fx: false/); assert.match(js, /return "auto";/);
      const names = fs.readdirSync(path.join(ROOT, "hyrox/run3d")).filter(f=> /\.(js|json|glb)$/.test(f)).sort();
      assert.ok(names.includes("hyrox-run3d.js") && names.includes("athlete_m.glb") && names.includes("athlete_f.glb") && names.includes("lanes.glb") && names.filter(f=> /^station_0\d\.glb$/.test(f)).length === 8);
      /* MỘT bản engine/glb dùng thật: media/hyrox/run chỉ còn trang xem thử, trỏ sang hyrox/run3d */
      /* R 07/12 (v112): trang xem thử media/hyrox/run/viewer.html KHÔNG đi theo gói deploy (workflow bỏ media/) → trên GitHub có thể vắng; có thì phải trỏ sang hyrox/run3d */
      if(fs.existsSync(path.join(ROOT, "media/hyrox/run"))){
        const left = fs.readdirSync(path.join(ROOT, "media/hyrox/run")).filter(f=> /\.(js|json|glb|webp)$/.test(f) || f === "tex");
        assert.deepEqual(left, [], "media/hyrox/run không giữ bản sao engine/glb");
        assert.match(read("media/hyrox/run/viewer.html"), /const RUN = '\.\.\/\.\.\/\.\.\/hyrox\/run3d\/'[\s\S]*assetBase: RUN/);
      }
      assert.ok(fs.readdirSync(path.join(ROOT, "hyrox/run3d/tex")).filter(f=> /\.webp$/.test(f)).length >= 7);
      assert.match(read("hyrox/run3d/hyrox-run3d.js"), /o\.fx !== false &&/);
      for(const f of ["three.module.min.js", "addons/loaders/GLTFLoader.js", "addons/libs/meshopt_decoder.module.js", "addons/utils/BufferGeometryUtils.js"]) assert.ok(fs.existsSync(path.join(ROOT, "hyrox/vendor/three", f)), f);
    });
    t.test("HR-07: CSP cho WebAssembly (giải nén glb) nhưng KHÔNG mở eval JS; index.html không nạp file hyrox nào", ()=>{
      const html = read("index.html"), m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(html);
      const sc = /script-src ([^;]+)/.exec(m[1])[1];
      assert.ok(sc.includes("'wasm-unsafe-eval'")); assert.ok(!sc.includes("'unsafe-eval'")); assert.ok(sc.includes("'self'"));
      assert.ok(!/(src|href)="[^"]*hyrox\//.test(html), "index.html không tham chiếu hyrox/ (nạp lười)");
      assert.ok(!/three\.module|run3d/.test(html));
    });
    t.test("HR-08: sw.js v100+ — three.js / engine / glb / webp của hyrox/vendor + hyrox/run3d vào cache runtime riêng có giới hạn, KHÔNG precache; giữ qua lần nâng phiên bản; js/css Hyrox không tải lúc cài (HX_ASSETS)", ()=>{
      const sw = read("sw.js");
      assert.ok(Number(/const CACHE = "fitkit-v(\d+)"/.exec(sw)[1]) >= 100);
      assert.match(sw, /const HX3D_CACHE = "fitkit-hx3d-v1"/); assert.match(sw, /const HX3D_MAX = \d+/);
      const re = new RegExp(/const HX3D_RE = \/(.+)\/i;/.exec(sw)[1], "i");
      for(const p of ["/hyrox/vendor/three/three.module.min.js", "/hyrox/vendor/three/addons/loaders/GLTFLoader.js", "/hyrox/run3d/hyrox-run3d.js", "/hyrox/run3d/athlete_m.glb", "/hyrox/run3d/tex/m_hero.webp", "/hyrox/run3d/hyrox_run.json", "/app/hyrox/run3d/lanes.glb"]) assert.ok(re.test(p), p);
      for(const p of ["/hyrox/hyrox-core.js", "/hyrox/hyrox-race.js", "/media/ex3d/a.webp", "/app.js"]) assert.ok(!re.test(p), p);
      assert.match(sw, /if\(HX3D_RE\.test\(url\.pathname\)\) return e\.respondWith\(hyrox3d\(e\)\);/);
      assert.match(sw, /const keep = \[CACHE, FONT_CACHE, RT_CACHE, HX3D_CACHE(, MEDIA3D_CACHE)?\]/);   // M (v111): + cache ảnh/clip 3D TapEasy
      const assets = /const ASSETS = \[([\s\S]*?)\];/.exec(sw)[1];
      assert.ok(!/vendor\/three|run3d|\.glb/.test(assets), "three.js + glb không precache (người chỉ tập Fitness không tải)");
      /* file Hyrox (js/css) cũng KHÔNG tải lúc cài: HX_ASSETS riêng — tải sẵn khi máy đã/đang dùng Hyrox */
      assert.ok(!/hyrox\//.test(assets), "ASSETS không chứa file hyrox/");
      const hx = /const HX_ASSETS = \[([\s\S]*?)\];/.exec(sw)[1];
      for(const f of ["hyrox.css", "hyrox-core.js", "hyrox-race.js", "hyrox-race-core.js", "hyrox-race.css"]) assert.ok(hx.includes(`"./hyrox/${f}"`), f);
      assert.match(sw, /const PRECACHED = new Set\(ASSETS\.concat\(HX_ASSETS\)/);
      assert.match(sw, /caches\.match\(HX_ASSETS\[1\], \{ ignoreSearch:true \}\)\)\.then\(used=> used \? precacheHx\(\) : null\)/);
      assert.match(sw, /d\.type === "FK_HX_PRECACHE"/);
      assert.match(read("hyrox/hyrox-core.js"), /postMessage\(\{ type:"FK_HX_PRECACHE" \}\)/);
      const sh = read("scripts/prepare-www.sh");
      assert.match(sh, /const HX_ASSETS = \[  \/\/ SINH TỰ ĐỘNG từ www\/hyrox/); assert.match(sh, /hash\(all\.concat\(hxList\)/);
      assert.ok(!/extra\.push\("hyrox\/"/.test(sh), "prepare-www không đưa hyrox/ vào ASSETS");
    });
    t.test("HR-09: bản native — scripts/prepare-www.sh chép hyrox/vendor + hyrox/run3d vào www/ và kiểm file; không dựa vào media/", ()=>{
      const sh = read("scripts/prepare-www.sh");
      assert.match(sh, /cp -R hyrox\/vendor www\/hyrox\/ && cp -R hyrox\/run3d www\/hyrox\//);
      assert.match(sh, /www\/hyrox\/run3d\/hyrox-run3d\.js/); assert.match(sh, /www\/hyrox\/vendor\/three\/three\.module\.min\.js/);
      assert.ok(!/media\/hyrox/.test(js), "màn race không còn trỏ vào media/ (thư mục media/ không vào gói deploy / bản native)");
    });
  }
};
