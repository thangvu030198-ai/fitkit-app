/* v115 (08/12/2026) — QA v114 lỗi TRUNG BÌNH: dải "Có bản mới — tải lại để cập nhật" hiện ngay lần đầu vào trang (trình duyệt sạch) và che nút "Quay lại" của buổi Gym.
   Gốc (ui-kit.js · watchServiceWorker): lần cài SW đầu tiên, sw.js clients.claim() → "controllerchange" (bản cũ đặt hadController = true ở đây) rồi mới
   gửi FK_SW_ACTIVATED → bị coi là "bản mới". Sửa: chỉ báo khi SW mới THAY bản đang điều khiển trang (phiên bản khác); dải không che nút điều hướng
   (html.fk-upd-on: khung app lùi xuống đúng chiều cao dải). Kiểm bằng navigator.serviceWorker giả — đúng thứ tự sự kiện đo trên Chromium (Playwright). */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const read = f=> fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8");
function fakeSW(app, controlled){
  app.run(`(function(){ var L = {}; navigator.serviceWorker = { controller: ${controlled ? `{ posted: [], postMessage: function(m){ this.posted.push(m); } }` : "null"},
    addEventListener: function(t, f){ (L[t] = L[t] || []).push(f); }, getRegistration: function(){ return Promise.resolve(null); },
    _fire: function(t, data){ (L[t] || []).forEach(function(f){ f(t === "message" ? { data: data } : {}); }); } }; })();`);
}
module.exports = {
  name: "QA v114 #2 — dải \"Có bản mới\" chỉ khi thật sự có bản mới; không che nút điều hướng",
  area: "ui-kit.js (watchServiceWorker, showUpdateBar), ui-kit.css (html.fk-upd-on), sw.js (FK_SW_ACTIVATED, GET_VERSION)",
  async define(t){
    t.test("SW-01: lần cài ĐẦU (trang chưa có SW điều khiển): controllerchange → FK_SW_ACTIVATED → KHÔNG hiện dải", async ()=>{
      const app = await t.app();
      fakeSW(app, false); app.run(`fkSWUpdate._reset(); fkSWUpdate.watch();`);
      app.run(`navigator.serviceWorker._fire("controllerchange"); navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v115" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), false, "lần cài đầu không phải bản mới");
      app.run(`navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v115" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), false, "cùng phiên bản → không báo");
    });
    t.test("SW-02: lần cài đầu, tin FK_SW_ACTIVATED tới TRƯỚC controllerchange → vẫn không hiện; bản mới thật sự sau đó (phiên bản khác) → hiện", async ()=>{
      const app = await t.app();
      fakeSW(app, false); app.run(`fkSWUpdate._reset(); fkSWUpdate.watch();`);
      app.run(`navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v115" }); navigator.serviceWorker._fire("controllerchange");`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), false);
      app.run(`navigator.serviceWorker._fire("controllerchange"); navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v116" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), true, "v116 thay v115 đang chạy → có bản mới");
    });
    t.test("SW-03: trang ĐANG có SW cũ điều khiển (hỏi GET_VERSION) → SW mới khác phiên bản kích hoạt → hiện; cùng phiên bản → không", async ()=>{
      const app = await t.app();
      fakeSW(app, true); app.run(`fkSWUpdate._reset(); fkSWUpdate.watch();`);
      assert.deepEqual(app.evj(`navigator.serviceWorker.controller.posted`), [{ type:"GET_VERSION" }]);
      app.run(`navigator.serviceWorker._fire("message", { type:"FK_SW_VERSION", version:"fitkit-v115" }); navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v115" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), false, "cùng phiên bản");
      app.run(`navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v116" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), true);
      const app2 = await t.app();
      fakeSW(app2, true); app2.run(`fkSWUpdate._reset(); fkSWUpdate.watch(); navigator.serviceWorker._fire("controllerchange");`);
      assert.equal(app2.ev(`fkSWUpdate.shown()`), true, "đang có SW cũ + đổi SW điều khiển = bản mới");
      assert.match(read("sw.js"), /d\.type === "GET_VERSION" && e\.source\)\{ try\{ e\.source\.postMessage\(\{ type:"FK_SW_VERSION", version:CACHE \}\)/);
    });
    t.test("SW-03b: lần cài đầu nhưng SW đã claim TRƯỚC khi ui-kit kịp nghe (Navigation Timing: trang KHÔNG đi qua SW) → tin kích hoạt lần đầu không hiện dải; bản sau khác phiên bản → hiện", async ()=>{
      const app = await t.app();
      fakeSW(app, true);
      app.run(`performance.getEntriesByType = function(t){ return t === "navigation" ? [{ workerStart: 0 }] : []; };`);
      app.run(`fkSWUpdate._reset(); fkSWUpdate.watch(); navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v115" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), false, "đo Playwright: ~1/3 lần cài đầu rơi vào trường hợp này");
      app.run(`navigator.serviceWorker._fire("controllerchange"); navigator.serviceWorker._fire("message", { type:"FK_SW_ACTIVATED", version:"fitkit-v116" });`);
      assert.equal(app.ev(`fkSWUpdate.shown()`), true);
      assert.match(read("ui-kit.js"), /return n\.workerStart > 0;/);
    });
    t.test("SW-04: dải không che nút điều hướng — html.fk-upd-on đẩy khung app xuống đúng chiều cao dải (vùng tai thỏ nằm trong dải)", ()=>{
      const css = read("ui-kit.css"), js = read("ui-kit.js");
      assert.match(css, /html\.fk-upd-on #app-shell\{ margin-top:var\(--fk-upd-h, 64px\); height:calc\(100vh - var\(--fk-upd-h, 64px\)\); height:calc\(100dvh - var\(--fk-upd-h, 64px\)\); padding-top:0; --sat:0px; \}/);
      assert.match(js, /ROOT\.style\.setProperty\("--fk-upd-h", Math\.ceil\(\(updEl\.offsetTop \|\| 10\) \+ \(updEl\.offsetHeight \|\| 48\) \+ 6\) \+ "px"\); ROOT\.classList\.add\("fk-upd-on"\);/);
      assert.match(js, /updEl\.classList\.remove\("on"\); ROOT\.classList\.remove\("fk-upd-on"\);/, "bấm ✕ → khung app trở lại");
      assert.ok(!/hadController = true; \}\);/.test(js), "bỏ logic cũ coi controllerchange lần đầu là bản mới");
    });
  }
};
