/* 07/12/2026 (pha S, v113) — Video YouTube hướng dẫn GIỐNG GYM ở mọi nơi Hyrox cần xem cách làm: chi tiết bài (kho bài), màn giới thiệu buổi (từng khối),
   thẻ đề xuất AI (buổi đề xuất), + phủ: mọi loại khối trong 40 buổi tập và 8 trạm có video 2 góc ĐÃ KIỂM hoặc nút tìm YouTube theo tên tiếng Anh.
   Kiểm nhúng trên bản thật 07/12: 67/67 ID Hyrox dùng phát được trong iframe youtube-nocookie từ nguồn tapeasy.app (v113/S_yt_embed_check.txt). */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — video hướng dẫn YouTube giống Gym ở kho bài, giới thiệu buổi, thẻ đề xuất AI; phủ mọi khối / trạm; SW v113 (pha S)",
  area: "hyrox/hyrox-sessions.js, hyrox/hyrox-workout.js, hyrox/hyrox-p0-ui.js, hyrox/hyrox-home.js, hyrox/hyrox.css, guide-links.js, sw.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-12-07T09:00");
    await toHyrox(app);

    t.test("VE-01: phủ — mọi loại khối trong 40 buổi + 8 trạm + chạy thi thử: có khoá video ĐÃ KIỂM (2 góc, trừ thruster 1 góc) hoặc chỉ nút tìm; không khoá nào trỏ tới ID rỗng", ()=>{
      const r = app.evj(`(function(){ var X = FKHyroxSessions, seen = {}, out = [];
        X.LIST.forEach(function(x){ x.parts.forEach(function(p){ p.blocks.forEach(function(b){ if(b.type === "rest") return; var k = b.type === "run" ? "run|run" : b.type + "|" + b.key; if(seen[k]) return; seen[k] = 1;
          var r = X.videoRef(b.type, b.type === "run" ? "run" : b.key, ""); out.push({ k:k, yt:r.yt, n: r.yt ? FKYT.idsFor(r.yt).length : 0, name:r.name }); }); }); });
        X.STATION_KEYS.forEach(function(s){ var r = X.videoRef("station", s, ""); out.push({ k:"st|" + s, yt:r.yt, n: FKYT.idsFor(r.yt).length, name:r.name }); });
        var rr = X.videoRef("run", "run", "", "race"); out.push({ k:"race-run", yt:rr.yt, n: FKYT.idsFor(rr.yt).length, name:rr.name });
        return out; })()`);
      assert.ok(r.length >= 30, "số khoá " + r.length);
      r.forEach(x=>{ if(x.yt) assert.ok(x.n >= 1, x.k + " → " + x.yt + " rỗng"); assert.match(x.name, /\S/, x.k); });
      const search = r.filter(x=> !x.yt).map(x=> x.k).sort();
      /* slam_ball / db_row: video theo bài thư viện (media/yt/index.json — nạp từ tapeasy.app lúc chạy, bộ test không có mạng) → ở đây rơi về nút tìm;
         trên bản thật mỗi bài 2 góc đã kiểm nhúng (S_yt_embed_check.txt: uuIJroNfvdQ, c-p3Zxgr0Z4 · z0rtLeSW5Cc, dD-jK2l_zQE) */
      assert.deepEqual(search, ["exercise|db_row", "exercise|jumping_jack", "exercise|slam_ball"], "chỉ 3 khối không có ID tĩnh");
      assert.equal(app.ev(`FKHyroxEx.ytKey("hx-alt-slam")`), "x:Overhead_Slam"); assert.equal(app.ev(`FKHyroxEx.ytKey("hx-alt-db-row")`), "x:Bent_Over_Two-Dumbbell_Row");
      assert.equal(app.ev(`FKHyroxSessions.videoRef("exercise", "jumping_jack", "").yt`), "", "bật nhảy dang tay: chưa có ID → chỉ nút tìm");
      r.filter(x=> /^st\|/.test(x.k)).forEach(x=> assert.equal(x.n, 2, x.k + ": trạm có 2 góc"));
      assert.equal(r.find(x=> x.k === "race-run").yt, "hx:hx-run-comp");
    });

    t.test("VE-02: màn giới thiệu buổi — MỖI khối (trừ nghỉ) có nút ▶ video (aria-label tên khối); bấm → sheet video, KHÔNG tạm dừng gì (chưa bắt đầu)", async ()=>{
      await app.ev(`FKHyrox.openWorkout("sk-intro-a", { from:"test" })`); await app.settle(5);
      const h = app.ev(`FKHyroxWorkout._html.intro(FKHyroxSessions.byId("sk-intro-a"), { division:"open", gender:"male" })`);
      const nBlk = app.ev(`FKHyroxSessions.byId("sk-intro-a").parts.reduce(function(a, p){ return a + p.blocks.filter(function(b){ return b.type !== "rest"; }).length; }, 0)`);
      const btns = h.match(/class="icon-btn hx-vid-ic" data-act="video"/g) || [];
      assert.equal(btns.length, nBlk, "1 nút / khối");
      assert.match(h, /data-k="station\|skierg\|SkiErg" aria-label="Video hướng dẫn: SkiErg"/);
      app.ev(`FKHyroxWorkout._act("video", "station|sled_push|Đẩy xe trượt")`);
      const m = app.ev(`FKHyroxWorkout._modal().innerHTML`);
      assert.match(m, /data-ytid="K7LCUYFZ2J8"/); assert.ok(!/tạm dừng/.test(m)); assert.match(m, />Đóng<\/button>/);
      app.ev(`FKHyroxWorkout._closeVideo()`); assert.equal(app.ev(`FKHyroxWorkout._modal()`), null); assert.equal(app.ev(`FKHyroxWorkout.isActive()`), false);
      app.ev(`FKHyroxWorkout.close()`);
    });

    t.test("VE-03: thẻ đề xuất AI — mỗi buổi đề xuất có nút 'Video hướng dẫn'; bấm → sheet app các khối chính với khối video Gym + nút quay lại trò chuyện", ()=>{
      const r = app.evj(`(function(){ var L = FKHyroxP0UI.localReply("Tuần này em hơi đau gối, đổi giúp buổi nhẹ hơn"); if(!L || !L.hx) return null;
        var m = { at:"t163", hx: L.hx }; return { html: FKHyroxP0UI.cardHTML(m), to: L.hx.p.changes.map(function(c){ return c.to; }), id: L.hx.id }; })()`);
      assert.ok(r, "có đề xuất"); const nTo = r.to.filter(Boolean).length; assert.ok(nTo >= 1);
      assert.equal((r.html.match(/data-hxp="video"/g) || []).length, nTo);
      assert.match(r.html, /class="btn btn-ghost btn-sm hxp-vid" data-hxp="video" data-hxp-at="[^"]+" data-hxp-sid="[^"]+">/);
      app.ev(`FKHyroxP0UI.openVideos(${JSON.stringify(r.to.find(Boolean))})`);
      const sc = app.ev(`document.getElementById("sheet-content").innerHTML`);
      assert.match(sc, /VIDEO HƯỚNG DẪN/); assert.match(sc, /class="hxp-vblk"/); assert.match(sc, /Video hướng dẫn kỹ thuật/); assert.match(sc, /data-ytid="[A-Za-z0-9_-]{11}"/);
      assert.match(sc, /Quay lại trò chuyện/);
      const refs = app.evj(`FKHyroxSessions.videoRefsOf(FKHyroxSessions.byId(${JSON.stringify(r.to.find(Boolean))}), 4).map(function(x){ return x.ref.name; })`);
      refs.forEach(n=> assert.ok(sc.includes(n.replace(/&/g, "&amp;")) || sc.includes(n), "khối " + n));
      app.ev(`closeSheet()`);
    });

    t.test("VE-04: chi tiết bài kho Hyrox (đã có từ M) vẫn dùng khối 2 góc quay của Gym; bài chưa có ID → nút 'Xem video trên YouTube' tìm theo tên tiếng Anh", ()=>{
      const home = read("hyrox/hyrox-home.js");
      assert.match(home, /FKYT\.stripHTML && FKYT\.stripHTML\(k, x\.name\)\) \|\| FKYT\.button\(x\.name\)/);
      const s = app.ev(`FKYT.stripHTML(FKHyroxEx.ytKey("hx-sled-push"), "Đẩy xe trượt (Sled Push)")`);
      assert.match(s, /data-ytid="K7LCUYFZ2J8"/); assert.match(s, /data-ytid="yKAxMSmHrd0"/);
      assert.match(app.ev(`FKYT.button("Bật nhảy dang tay (Jumping Jack)")`), /search_query=Jumping%20Jack%20proper%20form/);
    });

    t.test("VE-05: SW v113 + docs ghi rõ hành vi (mở video → tự tạm dừng, đóng → tiếp tục)", ()=>{
      assert.match(read("sw.js"), /const CACHE = "fitkit-v1(1[3-9]|2[0-9])";/   /* UI-D2 12/12: v120 = v118 + sửa 3 lỗi chi tiết buổi Hyrox (live); v121 dành cho L2 */);   // X (07/12): v114 · W2 10/12: v118 = W1 + AI 13 ngôn ngữ (live); v119 dành cho L2
      const d = read("docs/HYROX-INTEGRATION.md"); assert.match(d, /§14|## 14/); assert.match(d, /tự tạm dừng/i);
      assert.match(read("docs/DEV-NOTES.md"), /v113/);
    });
  }
};
