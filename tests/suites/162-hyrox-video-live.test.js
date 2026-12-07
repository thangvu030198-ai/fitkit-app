/* 07/12/2026 (pha S, v113) — Chủ app: "Chưa có đính kèm video YouTube bằng link giống bên Gym."
   Màn CHƠI buổi tập 3D (từng khối) + màn THI THỬ (từng chặng/trạm) có nút "Video hướng dẫn" → sheet video dùng ĐÚNG thành phần Gym
   (guide-links.js FKYT.stripHTML "Video hướng dẫn kỹ thuật · 2 góc quay" / FKYT.button "Xem video trên YouTube"). Hành vi đã chốt:
   mở video → buổi TỰ TẠM DỪNG (đồng hồ đứng), đóng → chạy tiếp từ chỗ dừng; đang tạm dừng sẵn thì không tự chạy lại. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox } = require("../lib/hyrox-helper");
const ids = (app, key)=> app.evj(`FKYT.idsFor(${JSON.stringify(key)})`);
module.exports = {
  name: "Hyrox — nút Video hướng dẫn ở màn chơi buổi tập + thi thử: đúng ID đã kiểm, tự tạm dừng khi xem, đóng thì chạy tiếp (pha S)",
  area: "hyrox/hyrox-workout.js, hyrox/hyrox-race.js, hyrox/hyrox-sessions.js, hyrox/hyrox-race.css, guide-links.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-12-07T09:00");
    await toHyrox(app);
    await app.ev(`FKHyrox.openWorkout("sk-intro-a", { from:"test" })`); await app.settle(5);

    t.test("VL-01: buổi tập — khối đang làm có nút 'Video hướng dẫn' (data-k = loại|khoá|tên); bấm → sheet 2 góc quay đúng ID kho Hyrox (SkiErg: Concept2) + Tìm thêm", ()=>{
      app.ev(`FKHyroxWorkout._act("start")`);
      app.ev(`(function(){ var S = FKHyroxWorkout._state(); S.countAt -= 4000; S.startedAt -= 4000; FKHyroxWorkout._tick(); })()`);
      assert.equal(app.ev(`FKHyroxWorkout._state().phase`), "live");
      const body = app.ev(`FKHyroxWorkout._html.body(FKHyroxWorkout._state().steps[FKHyroxWorkout._state().idx])`);
      assert.match(body, /class="btn btn-outline btn-sm hx-vid" data-act="video" data-k="station\|skierg\|SkiErg"/);
      assert.match(body, />Video hướng dẫn<\/button>/);
      app.ev(`FKHyroxWorkout._act("video", "station|skierg|SkiErg")`);
      const m = app.ev(`FKHyroxWorkout._modal().innerHTML`);
      const want = ids(app, "hx:hx-skierg"); assert.deepEqual(want, ["B0lIgT5PHc8", "IZHFGuf9cE4"]);
      want.forEach(id=> assert.match(m, new RegExp(`data-ytid="${id}"`)));
      assert.match(m, /Video hướng dẫn kỹ thuật/); assert.match(m, /2 góc quay · YouTube/); assert.match(m, /Tìm thêm trên YouTube/);
      assert.match(m, /VIDEO HƯỚNG DẪN/); assert.match(m, /<h3>SkiErg<\/h3>/);
      assert.match(app.ev(`FKHyroxWorkout._modal().className`), /hr-modal is-video/);
    });

    t.test("VL-02: mở video → buổi TẠM DỪNG (đồng hồ đứng, ghi rõ trên sheet); đóng → chạy tiếp, thời gian xem KHÔNG tính vào buổi", ()=>{
      const S0 = app.evj(`(function(){ var S = FKHyroxWorkout._state(); return { p:S.paused, tot: FKHyroxWorkoutCore.totalMs(S, Date.now()) }; })()`);
      assert.equal(S0.p, true, "đang mở video → tạm dừng");
      assert.match(app.ev(`FKHyroxWorkout._modal().innerHTML`), /Buổi tập đang tạm dừng trong lúc xem video — đóng video để tập tiếp/);
      assert.match(app.ev(`FKHyroxWorkout._modal().innerHTML`), /Đóng video &amp; tập tiếp|Đóng video & tập tiếp/);
      app.setNow(Date.parse("2026-12-07T09:03:00"));   // xem video 3 phút
      const tot1 = app.ev(`FKHyroxWorkoutCore.totalMs(FKHyroxWorkout._state(), Date.now())`);
      assert.equal(tot1, S0.tot, "đồng hồ đứng khi xem");
      app.ev(`FKHyroxWorkout._act("modal", "m0")`);   // nút "Đóng video & tập tiếp"
      assert.equal(app.ev(`FKHyroxWorkout._modal()`), null);
      assert.equal(app.ev(`FKHyroxWorkout._state().paused`), false);
      app.setNow(Date.parse("2026-12-07T09:03:10"));
      const tot2 = app.ev(`FKHyroxWorkoutCore.totalMs(FKHyroxWorkout._state(), Date.now())`);
      assert.ok(Math.abs(tot2 - tot1 - 10000) < 50, "chạy tiếp 10 s sau khi đóng: " + (tot2 - tot1));
    });

    t.test("VL-03: Back Android khi đang mở video = đóng video + chạy tiếp; người dùng TỰ tạm dừng rồi mới mở video thì đóng video KHÔNG tự chạy lại", ()=>{
      app.ev(`FKHyroxWorkout._act("video", "station|skierg|SkiErg")`); assert.equal(app.ev(`FKHyroxWorkout._state().paused`), true);
      assert.equal(app.ev(`fkHandleBack()`), true); assert.equal(app.ev(`FKHyroxWorkout._modal()`), null); assert.equal(app.ev(`FKHyroxWorkout._state().paused`), false);
      app.ev(`(function(){ FKHyroxWorkoutCore.pause(FKHyroxWorkout._state(), Date.now()); })()`);
      app.ev(`FKHyroxWorkout._act("video", "exercise|back_squat|Squat đòn sau")`);
      assert.match(app.ev(`FKHyroxWorkout._modal().innerHTML`), /data-ytid="-bJIpOq-LWk"/, "squat đòn sau = 2 góc bài Gym 'squat' đã kiểm");
      assert.ok(!/đang tạm dừng trong lúc xem/.test(app.ev(`FKHyroxWorkout._modal().innerHTML`)));
      app.ev(`FKHyroxWorkout._closeVideo()`); assert.equal(app.ev(`FKHyroxWorkout._state().paused`), true, "giữ trạng thái người dùng tự tạm dừng");
      app.ev(`(function(){ FKHyroxWorkoutCore.resume(FKHyroxWorkout._state(), Date.now()); })()`);
    });

    t.test("VL-04: khối nghỉ có 'Video khối tới'; bài chưa có ID (bật nhảy dang tay) → nút 'Xem video trên YouTube' tìm theo tên tiếng Anh", ()=>{
      const rest = app.ev(`(function(){ var S = FKHyroxWorkout._state(), i = S.steps.findIndex(function(s){ return s.t === "rest"; }); S.idx = i; return FKHyroxWorkout._html.body(S.steps[i]); })()`);
      assert.match(rest, /data-act="video"[^>]*>.*Video khối tới/);
      const jj = app.evj(`FKHyroxSessions.videoRef("exercise", "jumping_jack", "")`);
      assert.equal(jj.yt, ""); assert.equal(jj.name, "Bật nhảy dang tay (Jumping Jack)");
      const h = app.ev(`FKHyroxSessions.videoHTML(FKHyroxSessions.videoRef("exercise", "jumping_jack", ""))`);
      assert.match(h, /Xem video trên YouTube/); assert.match(h, /search_query=Jumping%20Jack%20proper%20form/); assert.ok(!/data-ytid/.test(h));
      app.ev(`FKHyroxWorkout.close()`);
    });

    t.test("VL-05: thi thử — chặng chạy có 'Video hướng dẫn' (chạy sau trạm) + 'Video trạm tới'; ở trạm có video trạm đó; mở → tạm dừng race, đóng → chạy tiếp", async ()=>{
      assert.equal(await app.ev(`FKHyrox.openRace(null)`), true); await app.settle(10);   // nạp race-core + race
      app.ev(`FKHyroxRace.close()`);
      app.ev(`(function(){ var C = FKHyroxRaceCore, s = C.create({}); C.start(s, Date.now() - 60000); C.save(localStorage, s, Date.now()); })()`);
      assert.equal(app.ev(`FKHyroxRace.resumeIfAny()`), true);
      /* "Tiếp tục" → enterLive. DOM giả của bộ test không dựng phần tử từ chuỗi HTML (els.body rỗng) nên renderMode ném lỗi SAU khi đã vào màn live —
         bỏ qua đúng lỗi đó (ảnh app thật: v113/S_10, S_11, S_12) */
      const er = app.ev(`(function(){ try{ FKHyroxRace._modalAct("m0"); return ""; }catch(e){ return String(e.stack).slice(0, 300); } })()`);
      assert.ok(er === "" || /renderMode/.test(er), er);
      const st = app.evj(`(function(){ var s = FKHyroxRace._state(); return { ph:s.phase, leg:s.leg, p:s.paused }; })()`);
      assert.equal(st.ph, "run"); assert.equal(st.p, false);
      const run = app.ev(`FKHyroxRace._html.runBody(FKHyroxRace._state())`);
      assert.match(run, /data-act="video" data-k="run\|run\|Chạy"[^>]*>.*Video hướng dẫn<\/button>/);
      assert.match(run, /data-act="video" data-k="station\|skierg\|SkiErg"[^>]*>.*Video trạm tới<\/button>/);
      app.ev(`FKHyroxRace._video("run|run|Chạy")`);
      let m = app.ev(`FKHyroxRace._modal().innerHTML`);
      ids(app, "hx:hx-run-comp").forEach(id=> assert.match(m, new RegExp(`data-ytid="${id}"`)));
      assert.match(m, /Chạy sau trạm \(HYROX Compromised Running\)/); assert.match(m, /Buổi thi thử đang tạm dừng trong lúc xem video/);
      assert.equal(app.ev(`FKHyroxRace._state().paused`), true);
      app.ev(`FKHyroxRace._modalAct("m0")`); assert.equal(app.ev(`FKHyroxRace._state().paused`), false); assert.equal(app.ev(`FKHyroxRace._modal()`), null);
      /* sang trạm 2 (đẩy xe): video đúng 2 ID kho Hyrox */
      app.ev(`(function(){ var C = FKHyroxRaceCore, s = FKHyroxRace._state(); C.completeLeg(s, Date.now()); C.completeLeg(s, Date.now()); C.completeLeg(s, Date.now()); })()`);
      const sb = app.ev(`FKHyroxRace._html.stationBody(FKHyroxRace._state())`);
      assert.match(sb, /data-act="video" data-k="station\|sled_push\|Đẩy xe trượt"/);
      app.ev(`FKHyroxRace._video("station|sled_push|Đẩy xe trượt")`);
      m = app.ev(`FKHyroxRace._modal().innerHTML`);
      assert.deepEqual(ids(app, "hx:hx-sled-push"), ["K7LCUYFZ2J8", "yKAxMSmHrd0"]);
      assert.match(m, /data-ytid="K7LCUYFZ2J8"/); assert.match(m, /data-ytid="yKAxMSmHrd0"/); assert.match(m, /<h3>Đẩy xe trượt \(Sled Push\)<\/h3>/);
      assert.equal(app.ev(`fkHandleBack()`), true); assert.equal(app.ev(`FKHyroxRace._state().paused`), false, "Back = đóng video + chạy tiếp");
      app.ev(`(function(){ FKHyroxRaceCore.clear(localStorage); FKHyroxRace.close(); })()`);
    });

    t.test("VL-06: mã nguồn — nút + sheet dùng hàm Gym (FKYT qua FKHyroxSessions.videoRef/videoHTML), không ID video viết tay trong màn chơi; CSS chỉ token theme", ()=>{
      const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..", "..");
      const rd = f=> fs.readFileSync(path.join(R, f), "utf8");
      for(const f of ["hyrox/hyrox-workout.js", "hyrox/hyrox-race.js"]){
        const js = rd(f); assert.match(js, /videoRef\(/, f); assert.match(js, /videoHTML/, f);
        assert.ok(!/data-ytid="[A-Za-z0-9_-]{11}"/.test(js), f + ": không viết tay ID");
      }
      assert.match(rd("hyrox/hyrox-sessions.js"), /Y\.stripHTML\(ref\.yt, ref\.name\)/); assert.match(rd("hyrox/hyrox-sessions.js"), /Y\.button\(ref\.name, "hx-vid-search"\)/);
      const css = rd("hyrox/hyrox-race.css"), blk = css.slice(css.indexOf("S (v113)"), css.indexOf("/* ===== KHUNG 3D"));
      assert.ok(blk.length > 100); assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(blk), "khối CSS video không màu cứng");
    });
  }
};
