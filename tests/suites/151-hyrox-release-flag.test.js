/* 30/11/2026 — CỜ PHÁT HÀNH HYROX (sport-picker.js · HYROX_LIVE, docs/DEV-NOTES.md §1b).
   Cờ TẮT (bản "chỉ Gym" trên tapeasy.app): Hyrox vẫn "coming soon" như v98, không nạp file hyrox/ nào, máy đang lưu fk_sport=hyrox
   rơi về Fitness, app khởi động bình thường. Suite này chạy được ở CẢ HAI cây:
     · repo làm việc (cờ true)  → nạp app không có sport-picker.js rồi chạy bản đã đổi cờ thành false;
     · cây phát hành (cờ false) → nạp app y như thật.  KHÔNG cần thư mục hyrox/. */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const { scriptOrder, APP_DIR } = require("../lib/harness");
const read = f=> fs.readFileSync(path.join(APP_DIR, f), "utf8");
const FLAG = /^const HYROX_LIVE = (true|false);[ \t]*$/m;
module.exports = {
  name: "Cờ phát hành Hyrox TẮT — coming soon, không nạp hyrox/, fk_sport=hyrox về Fitness",
  area: "sport-picker.js, sw.js, index.html",
  async define(t){
    const src = read("sport-picker.js");
    const live = (FLAG.exec(src) || [])[1] === "true";
    /** app với cờ TẮT */
    async function offApp(opts){
      opts = opts || {};
      if(!live) return t.app(opts);
      const app = await t.app(Object.assign({}, opts, { scripts: scriptOrder().filter(f=> f !== "sport-picker.js") }));
      app.run(src.replace(FLAG, "const HYROX_LIVE = false;"), "sport-picker.js (HYROX_LIVE=false)");
      await app.settle(30);
      return app;
    }
    const hxNodes = app=> app.evj(`(document.head.children || []).filter(n=> n && n.getAttribute && n.getAttribute("data-fk-hx")).map(n=> n.src || n.href || "?")`);

    t.test("OFF-00: sport-picker.js có đúng MỘT dòng cờ `const HYROX_LIVE = true|false;` và thẻ Hyrox dùng cờ đó", ()=>{
      assert.equal((src.match(/const HYROX_LIVE\s*=/g) || []).length, 1);
      assert.match(src, FLAG);
      assert.match(src, /id:"hyrox"[^\n]*ready:HYROX_LIVE/);
      assert.match(src, /function loadHyrox\(\)\{\s*if\(!HYROX_LIVE\) return Promise\.reject/);
    });
    t.test("OFF-01: Hyrox 'coming soon' — không chọn được, FKSport.set('hyrox') bị từ chối, loadHyrox không chèn file", async ()=>{
      const app = await offApp();
      assert.equal(app.ev(`FKSport.HYROX_LIVE`), false);
      assert.deepEqual(app.evj(`FKSport.SPORTS.map(s=> ({ id:s.id, ready:s.ready }))`),
        [{ id:"fitness", ready:true }, { id:"hyrox", ready:false }, { id:"run", ready:false }, { id:"cycle", ready:false }]);
      const calls = app.evj(`(()=>{ globalThis.__inj = []; FKSport._inject = s=>{ __inj.push(s); return Promise.resolve(); }; return 0; })()`);
      assert.equal(calls, 0);
      assert.equal(await app.ev(`FKSport.set("hyrox")`), false);
      assert.equal(app.ev(`FKSport.current()`), "fitness");
      assert.equal(app.ev(`localStorage.getItem("fk_sport")`) === "hyrox", false);
      let err = null; try{ await app.ev(`FKSport.loadHyrox()`); }catch(e){ err = e; }
      assert.ok(err, "loadHyrox phải bị từ chối khi cờ tắt");
      await app.ev(`FKSport.apply()`); await app.settle(10);
      assert.deepEqual(app.evj(`__inj`), [], "không yêu cầu nạp file hyrox/ nào");
      assert.deepEqual(hxNodes(app), []);
      assert.equal(app.ev(`typeof FKHyrox`), "undefined");
      assert.equal(app.ev(`document.documentElement.getAttribute("data-sport")`) || null, null);
    });
    t.test("OFF-02: màn chọn bộ môn — thẻ Hyrox có nhãn COMING SOON (lớp soon), không có 'Đang có' cho Hyrox", async ()=>{
      const app = await offApp();
      try{ app.ev(`FKSport.open()`); }catch(e){ /* DOM giả không có querySelector thật — chỉ cần HTML đã dựng */ }
      const h = app.lastHtml("fk-sport");
      assert.ok(h && h.includes("CHỌN BỘ MÔN"), "màn chọn bộ môn đã dựng");
      const cards = h.split('<button type="button" class="fs-item').slice(1);
      assert.equal(cards.length, 4);
      const hx = cards.find(c=> c.includes('aria-label="Hyrox'));
      assert.ok(hx, "có thẻ Hyrox");
      assert.ok(/^ soon"/.test(hx) && hx.includes("COMING SOON") && hx.includes("sắp ra mắt") && !hx.includes("Đang có"), "thẻ Hyrox = coming soon");
      const fit = cards.find(c=> c.includes('aria-label="Fitness'));
      assert.ok(fit.includes("Đang có") && !fit.includes("COMING SOON"));
    });
    t.test("OFF-03: máy đang lưu fk_sport=hyrox → về Fitness ngay lúc khởi động, không chèn <script>/<link> hyrox, app chạy bình thường", async ()=>{
      const app = await offApp({ storage:{ fk_sport:"hyrox" } });
      assert.deepEqual(app.loadErrors.map(e=> e.file + ": " + e.error), []);
      assert.equal(app.ev(`localStorage.getItem("fk_sport")`), "fitness");
      assert.equal(app.ev(`FKSport.current()`), "fitness");
      assert.deepEqual(hxNodes(app), []);
      assert.equal(app.ev(`typeof FKHyrox`), "undefined");
      assert.equal(app.ev(`document.documentElement.getAttribute("data-sport")`) || null, null);
      assert.equal(app.ev(`fkSportNow()`), "gym");
      assert.equal(app.ev(`state.hyrox === undefined`), true);
      assert.doesNotThrow(()=> app.ev(`goto("home"); goto("workout"); goto("progress"); goto("home")`));
      assert.ok(app.lastHtml("home-content").length > 200, "trang chủ Fitness đã vẽ");
      assert.deepEqual(app.asyncErrors.map(String), []);
    });
    t.test("OFF-04: dữ liệu từ máy từng dùng Hyrox (giáo án đang dùng là giáo án Hyrox, có state.hyrox) → trả lại giáo án Fitness, buổi tập Gym chạy được", async ()=>{
      const seed = await offApp();
      const st = seed.evj(`(()=>{ const gym = state.activePlanId; const p = JSON.parse(JSON.stringify(state.plans[gym]));
        p.id = "hx-plan"; p.name = "Hyrox 8 tuần"; p.sport = "hyrox"; p.hx = { tpl:"hx-8w", weeks:8, week:1, v:2 }; p.builtin = false;
        const s = JSON.parse(JSON.stringify(state)); s.plans["hx-plan"] = p; s.activePlanId = "hx-plan"; s.hyrox = { gymPlanId: gym, planId: "hx-plan" }; return { s, gym }; })()`);
      const app = await offApp({ storage:{ fitkit_state_v1: JSON.stringify(st.s), fk_sport:"hyrox" } });
      assert.equal(app.ev(`state.activePlanId`), st.gym, "giáo án Fitness được trả lại");
      assert.equal(app.ev(`FKSport.current()`), "fitness");
      assert.deepEqual(hxNodes(app), []);
      assert.doesNotThrow(()=> app.ev(`goto("home"); goto("workout")`));
      assert.equal(app.ev(`fkPlanInSport(state.plans["hx-plan"])`), false, "giáo án Hyrox không hiện trong danh sách Fitness");
      assert.deepEqual(app.asyncErrors.map(String), []);
    });
    t.test("OFF-05: index.html không nạp file hyrox/; sw.js không precache hyrox/ lúc cài (chỉ khi máy đã có hyrox-core.js hoặc nhận FK_HX_PRECACHE)", ()=>{
      assert.ok(!/hyrox\//.test(read("index.html").replace(/<!--[\s\S]*?-->/g, "")), "index.html không tham chiếu hyrox/");
      const sw = read("sw.js");
      const assets = (/const ASSETS = \[([\s\S]*?)\];/.exec(sw) || [, ""])[1];
      assert.ok(assets.length > 500 && !/hyrox\//.test(assets), "ASSETS (tải lúc cài) không có file hyrox/");
      assert.match(sw, /caches\.match\(HX_ASSETS\[1\], \{ ignoreSearch:true \}\)\)\.then\(used=> used \? precacheHx\(\) : null\)/);
      assert.equal((sw.match(/precacheHx\(\)/g) || []).length, 3, "precacheHx chỉ được gọi ở 2 chỗ có điều kiện (+ 1 khai báo)");
      assert.ok(Number(/const CACHE = "fitkit-v(\d+)"/.exec(sw)[1]) >= 109);
    });
    t.test("OFF-06: cây phát hành (cờ false trong file) không được kèm thư mục hyrox/", ()=>{
      if(live) return;   // repo làm việc: cờ true, có hyrox/ — không áp dụng
      assert.equal(fs.existsSync(path.join(APP_DIR, "hyrox")), false, "cờ false mà vẫn có thư mục hyrox/ trong cây phát hành");
    });
  }
};
