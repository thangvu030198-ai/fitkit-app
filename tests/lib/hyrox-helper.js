/* Trợ giúp test bộ môn Hyrox (suite 120–124): thay FKSport._inject bằng bản nạp file vào vm (DOM giả không chạy <script>) */
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const read = f=> fs.readFileSync(path.join(ROOT, f), "utf8");
/** gắn bộ nạp giả; trả mảng ghi lại các file đã được yêu cầu nạp. opts.fail = RegExp → file khớp bị lỗi tải */
function hookLoader(app, opts){
  opts = opts || {};
  const log = [];
  app.ctx.__hxInject = src=>{
    log.push(src);
    if(opts.fail && opts.fail.test(src)) return Promise.reject(new Error("404 " + src));
    if(/\.css$/.test(src)) return Promise.resolve();
    if(opts.fake && opts.fake[src]){ app.run(opts.fake[src], src); return Promise.resolve(); }
    try{ app.run(read(src), src); }catch(e){ return Promise.reject(e); }
    return Promise.resolve();
  };
  app.run(`FKSport._inject = function(src){ return globalThis.__hxInject(src); };`);
  return log;
}
async function toHyrox(app, opts){ const log = hookLoader(app, opts); const ok = await app.ev(`FKSport.set("hyrox")`); await app.settle(20); return { log, ok }; }
module.exports = { ROOT, read, hookLoader, toHyrox };
