/* 01/12/2026 (pha M, gói Gym v111) — Bài lõi Gym trước đây là ô trung tính + có hoạt động 3D ĐÚNG động tác → dùng ảnh bìa + clip minh hoạ 3D TapEasy
   (assets/ex3d-tapeasy/, KHÔNG phải hyrox/): kbswing, wallball, walking, intervalwalk, zone2 (+ ảnh burpee, không clip). Ảnh mọi bài Gym khác KHÔNG đổi;
   người chỉ tập Fitness không tải hyrox/media. */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const read = f=> fs.readFileSync(path.join(ROOT, f), "utf8");
const SUP = { kbswing:"kb_swing", wallball:"wall_ball", walking:"walk", intervalwalk:"walk_alt", zone2:"run", burpee:"burpee" };
module.exports = {
  name: "Gym: ảnh bìa + clip 3D TapEasy cho bài từng là ô trung tính — chỉ danh sách bổ sung đổi ảnh, Fitness không tải hyrox/media (v111)",
  area: "exdb.js, video.js, library.js, guide-links.js, ex-guide.js, style.css, sw.js, scripts/prepare-www.sh, assets/ex3d-tapeasy/",
  async define(t){
    const app = await t.app({ state:{ onboarded:true, authDone:true } });

    t.test("GM-01: chỉ 6 bài bổ sung đổi ảnh (→ 3D TapEasy ở assets/ex3d-tapeasy, KHÔNG hyrox/); mọi bài lõi khác giữ nguồn cũ; còn 2 ô trung tính có lý do", ()=>{
      const r = app.evj(`Object.keys(EXERCISES).map(k=> [k, fkThumbFor(k)])`);
      r.forEach(([k, th])=>{
        if(SUP[k]){ assert.equal(th.kind, "tapeasy3d", k); assert.equal(th.src, "assets/ex3d-tapeasy/" + SUP[k] + "_m.webp", k); assert.match(th.small, /_m_s\.webp$/); }
        else assert.notEqual(th.kind, "tapeasy3d", "bài không trong danh sách mà đổi ảnh: " + k);
        assert.ok(!/hyrox\//.test(th.src || ""), "ảnh Gym trỏ vào hyrox/: " + k);
      });
      assert.deepEqual(r.filter(x=> x[1].kind === "neutral").map(x=> x[0]).sort(), ["bulgarian", "stretch"]);
      /* nữ → bản nữ; ảnh thư viện (fitkit) + meta.img cùng nguồn */
      app.run(`state.profile.gender = "female"`);
      assert.equal(app.evj(`fkThumbFor("kbswing").src`), "assets/ex3d-tapeasy/kb_swing_f.webp");
      app.run(`state.profile.gender = "male"`);
      const lib = app.evj(`(()=>{ const x = libItems(null).find(i=> i.src === "fitkit" && i.id === "wallball"); return x ? [fkThumbFor(x).src, libThumbHTML(x)] : null; })()`);
      assert.ok(lib, "thư viện không có wallball"); assert.equal(lib[0], "assets/ex3d-tapeasy/wall_ball_m.webp");
      assert.match(lib[1], /src="assets\/ex3d-tapeasy\/wall_ball_m_s\.webp"/, "ô 56px dùng bản nhỏ");
    });

    t.test("GM-02: chi tiết thư viện 'Vung tạ ấm' — clip 3D tự chạy câm lặp + nhãn ở đầu, YouTube 2 góc vẫn ngay dưới; burpee chỉ ảnh (không clip bật xa)", async ()=>{
      app.ev(`openLibDetail("fk:kbswing")`);
      const vb = (app.lastHtml("sheet-content").match(/class="vblock" id="(vb\d+)"/) || [])[1]; await app.settle(40);
      const h = app.lastHtml(vb);
      assert.match(h, /<video class="vb-own-v" src="assets\/ex3d-tapeasy\/kb_swing_m\.mp4"/); assert.match(h, /Minh hoạ 3D TapEasy/);
      assert.match(app.lastHtml("sheet-content"), /data-ytid="DU4HHdW0uaA"/, "mất video YouTube của bài");
      app.ev(`closeSheet(); openLibDetail("fk:burpee")`);
      const vb2 = (app.lastHtml("sheet-content").match(/class="vblock" id="(vb\d+)"/) || [])[1]; await app.settle(40);
      assert.ok(!/vb-own/.test(app.lastHtml(vb2)), "burpee không được có clip 3D (clip là burpee bật xa)"); app.ev(`closeSheet()`);
      assert.equal(app.evj(`fkHasGuideVideo({ uid:"k", exerciseId:"kbswing", custom:null })`), "tapeasy");
      assert.equal(app.evj(`fkHasGuideVideo({ uid:"b", exerciseId:"burpee", custom:null })`), "yt");
    });

    t.test("GM-03: Fitness khởi động + mở thư viện / chi tiết — 0 request tới hyrox/ (kể cả hyrox/media)", async ()=>{
      app.ev(`openLibDetail("fk:walking")`); await app.settle(40); app.ev(`closeSheet()`);
      const hx = app.fetchLog.map(f=> String(f.url || f)).filter(u=> /hyrox\//.test(u));
      assert.deepEqual(hx, []);
      assert.equal(app.ev(`typeof FKHyrox`), "undefined");
    });

    t.test("GM-04: file + service worker + bản native: assets/ex3d-tapeasy đủ file, không precache, cache runtime có giới hạn, CACHE v111, prepare-www chép", ()=>{
      const D = path.join(ROOT, "assets/ex3d-tapeasy");
      ["kb_swing", "wall_ball", "walk", "run"].forEach(a=> ["m", "f"].forEach(g=>{ ["", "_s"].forEach(s=> assert.ok(fs.existsSync(path.join(D, a + "_" + g + s + ".webp")), a + g + s)); assert.ok(fs.existsSync(path.join(D, a + "_" + g + ".mp4")), a + g + ".mp4"); }));
      ["burpee", "walk_alt"].forEach(a=> ["m", "f"].forEach(g=>{ assert.ok(fs.existsSync(path.join(D, a + "_" + g + ".webp"))); assert.ok(!fs.existsSync(path.join(D, a + "_" + g + ".mp4")), a + " không có clip riêng"); }));
      const sw = read("sw.js"), A = sw.slice(sw.indexOf("const ASSETS"), sw.indexOf("];", sw.indexOf("const ASSETS")));
      assert.match(sw, /const CACHE = "fitkit-v1(1[1-9]|2[0-9])";/   /* UI-D2 12/12: v120 = v118 + sửa 3 lỗi chi tiết buổi Hyrox (live); v121 dành cho L2 */);   /* R 07/12: v112 = phát hành Hyrox (kèm gói Gym M) */ assert.ok(!/ex3d-tapeasy/.test(A)); assert.match(sw, /MEDIA3D_RE = .*ex3d-tapeasy/);
      assert.match(read("scripts/prepare-www.sh"), /www\/assets\/ex3d-tapeasy/);
      assert.match(read("style.css"), /\.vb-own\{/);
    });
  }
};
