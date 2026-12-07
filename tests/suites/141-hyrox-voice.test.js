/* 24/11/2026 (T4) — Giọng đọc không phụ thuộc máy: câu ghi sẵn (hyrox/voice/vi.mp3 + vi.json, Piper vi_VN) ưu tiên; câu động → speechSynthesis
   khi máy có vi-VN; không có → ghép mảnh ghi sẵn; không có gì → chỉ bíp. Nạp lười, SW cache runtime. */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
const ROOT = path.join(__dirname, "..", "..");
module.exports = {
  name: "Hyrox — giọng đọc: ưu tiên file ghi sẵn, rơi về đúng thứ tự (TTS vi-VN → mảnh → bíp)",
  area: "hyrox/hyrox-workout.js, hyrox/voice/*, sw.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-11-24T09:00");
    await toHyrox(app);
    t.test("VO-01: bộ câu ghi sẵn đủ câu bắt buộc + tên 8 trạm + chạy + nghỉ + mọi bài trong kho; MP3 ≤ 400 KB; có ghi nguồn/giấy phép", ()=>{
      const M = JSON.parse(read("hyrox/voice/vi.json")); const mp3 = fs.statSync(path.join(ROOT, "hyrox/voice", M.file)).size;
      assert.ok(mp3 > 50000 && mp3 + fs.statSync(path.join(ROOT, "hyrox/voice/vi.json")).size <= 400 * 1024, "mp3 " + mp3);
      for(const k of ["n3", "n2", "n1", "go", "ten_left", "rest", "next", "time_up", "done", "keep_pace", "great", "halfway", "one_min", "run",
        "skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball"]) assert.ok(M.items[k] && M.items[k][1] > 0.1, k);
      const keys = app.evj(`Object.keys(FKHyroxSessions.EX || {}).length ? Object.keys(FKHyroxSessions.EX) : []`);
      for(const k of keys) assert.ok(M.items[k], "thiếu câu cho bài " + k);
      let end = 0; for(const k in M.items){ const [s, d] = M.items[k]; assert.ok(s >= end - 1e-3, "chồng " + k); end = s + d; }
      assert.match(M.voice, /CC BY 4\.0/); assert.match(read("docs/HYROX-TRAINING-3D.md"), /vais1000[\s\S]*CC BY 4\.0/);
    });
    t.test("VO-02: thứ tự rơi: file (đủ mảnh) → TTS vi-VN (câu động) → ghép mảnh → bíp; tắt giọng → 'off'", async ()=>{
      assert.equal(await app.ev(`FKHyrox.openWorkout("sk-intro-a", { from:"test" })`), true); await app.settle(5);
      const R = (a)=> app.ev(`FKHyroxWorkout._voice.route(${a})`);
      assert.equal(R(`true, true, ["ten_left"], true`), "file");     // máy có vi-VN vẫn ưu tiên file ghi sẵn
      assert.equal(R(`true, true, ["rest"], false`), "tts");          // câu có số → TTS nếu có giọng vi-VN
      assert.equal(R(`true, false, ["rest"], false`), "parts");       // không có giọng vi → ghép mảnh ghi sẵn
      assert.equal(R(`false, true, ["ten_left"], true`), "tts");      // file chưa nạp / lỗi → TTS
      assert.equal(R(`false, false, ["ten_left"], true`), "beep");
      assert.equal(R(`true, false, [], false`), "beep");
      const v = app.ev(`FKHyroxWorkout._prefs().voice`); app.ev(`FKHyroxWorkout._prefs().voice = false`);
      assert.equal(app.ev(`FKHyroxWorkout._voice.say("Còn 10 giây", true, ["ten_left"], true)`), "off");
      app.ev(`FKHyroxWorkout._prefs().voice = ${v}`); app.ev(`FKHyroxWorkout.close()`);
    });
    t.test("VO-03: nạp lười (chỉ khi bật giọng, đường dẫn hyrox/voice/), SW v102 cache runtime voice (HX3D_RE nhận .mp3)", ()=>{
      const w = read("hyrox/hyrox-workout.js"), sw = read("sw.js");
      assert.match(w, /function voiceLoad\(\) \{\s*if \(VO\.st \|\| !prefs\.voice/); assert.match(w, /hyrox\/voice\//);
      assert.match(sw, /const CACHE = "fitkit-v(?:10[2-9]|1[1-9][0-9])"/);   // T5: v103
      const re = eval(sw.match(/const HX3D_RE = (\/.*\/i);/)[1]);
      assert.ok(re.test("/hyrox/voice/vi.mp3") && re.test("/hyrox/voice/vi.json") && re.test("/hyrox/run3d/box_props.glb"));
      assert.ok(!/hyrox\/voice/.test(sw.split("const CACHE")[1].split("HX3D_CACHE")[0].replace(/\/\/.*$/gm, "")), "không precache giọng");
    });
    t.test("VO-04 (R 07/12): ghi công giọng đọc CC BY 4.0 hiện cho người dùng ở màn giới thiệu buổi (dưới công tắc Giọng đọc & bíp)", ()=>{
      const h = app.ev(`FKHyroxWorkout._html.intro(FKHyroxSessions.byId("sk-intro-a"), { division:"open", gender:"male" })`);
      assert.match(h, /class="small-note hw-credit">[^<]*Piper[^<]*vi_VN-vais1000[^<]*CC BY 4\.0/);
      assert.ok(h.indexOf('data-act="voice"') > -1 && h.indexOf("hw-credit") > h.indexOf('data-act="voice"'), "dòng ghi công nằm dưới công tắc giọng đọc");
      assert.ok(h.indexOf("hw-credit") < h.indexOf('data-act="start"'), "trước nút Bắt đầu");
      /* và ở trang chung "Nguồn dữ liệu & bản quyền" (Cài đặt / màn chào) — hiện cả khi chưa chọn Hyrox */
      const pt = read("pt.js"), cr = pt.slice(pt.indexOf("function openCreditsSheet"), pt.indexOf("function openCreditsSheet") + 4000);
      assert.match(cr, /Piper, giọng vi_VN-vais1000 \(giấy phép CC BY 4\.0\)/); assert.match(cr, /Quaternius[^<]*CC0/);
      assert.match(read("i18n-en-2.js"), /"Hyrox — nhân vật 3D & giọng đọc:": "Hyrox — 3D athletes & voice:"/);
    });
  }
};
