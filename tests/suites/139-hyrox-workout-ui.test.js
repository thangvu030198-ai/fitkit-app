/* 24/11/2026 (T2) — Màn chơi buổi tập 3D (hyrox/hyrox-workout.js + .css): mở / đóng không rò, Back Android, khôi phục buổi dở,
   giọng đọc nhớ lựa chọn, giao diện theo hệ thiết kế Gym (token theme, lớp của app), service worker v101 */
"use strict";
const { assert } = require("../lib/framework");
const { read, toHyrox } = require("../lib/hyrox-helper");
/* DOM giả không gỡ listener → bọc add/remove của document + window để đếm số listener ĐANG sống */
const TRACK = `(function(){ if(globalThis.__net) return; var net = globalThis.__net = { n:0 };
  [document, window].forEach(function(o){ var a = o.addEventListener, r = o.removeEventListener; o.addEventListener = function(){ net.n++; return a.apply(this, arguments); }; o.removeEventListener = function(){ net.n--; return r.apply(this, arguments); }; }); })()`;
const docL = `globalThis.__net.n`;
module.exports = {
  name: "Hyrox — màn chơi buổi tập 3D: mở/đóng không rò, Back, khôi phục, giọng đọc, hệ thiết kế Gym, SW",
  area: "hyrox/hyrox-workout.js, hyrox/hyrox-workout.css, hyrox/hyrox.css, sw.js",
  async define(t){
    const app = await t.app(); app.setNow("2026-11-24T09:00");
    const { log } = await toHyrox(app);
    t.test("HU-01: mở buổi từ kho → nạp 4 file (race.css dùng chung, workout.css, core, ui) một lần; giới thiệu buổi có cấu trúc + dải chặng + mức tạ + thay thế + Bắt đầu", async ()=>{
      const n0 = log.length;
      assert.equal(await app.ev(`FKHyrox.openWorkout("sk-intro-a", { from:"test" })`), true); await app.settle(5);
      assert.deepEqual(log.slice(n0), ["hyrox/hyrox-race.css", "hyrox/hyrox-workout.css", "hyrox/hyrox-workout-core.js", "hyrox/hyrox-workout.js"]);
      assert.deepEqual(app.loadErrors, []);
      assert.equal(app.ev(`FKHyroxWorkout.isOpen()`), true); assert.equal(app.ev(`FKHyroxWorkout.isActive()`), false);
      const h = app.ev(`FKHyroxWorkout._html.intro(FKHyroxSessions.byId("sk-intro-a"), { division:"pro", gender:"female" })`);
      for(const re of [/class="sheet hr-screen hw-intro"/, /class="sess-back"/, /BUỔI TẬP · KỸ NĂNG TRẠM · PRO NỮ/, /Làm quen trạm A \+ sức mạnh/, /hxs-strip is-big/, /Cấu trúc buổi/, /Khởi động/, /Thả lỏng/, /Thiếu máy\? Bài thay thế/,
        /4 vòng · nghỉ 1 phút/, /2 × 24 kg/, /45 kg · hoặc ~65% 1RM/, /class="sf-bar hr-bar"/, /btn btn-primary btn-block" data-act="start"/, /Giọng đọc &amp; bíp|Giọng đọc & bíp/, /Khung 3D Box tập/]) assert.match(h, re);
      await app.ev(`FKHyrox.openWorkout("t-ski")`); assert.equal(log.length, n0 + 4, "mở lần 2 không nạp lại");
    });
    t.test("HU-02: Bắt đầu → đếm 3-2-1 → khối 1 (đồng hồ chạy theo Date.now, hẹn giờ 250 ms); Back = tạm dừng (hộp thoại sheet), Back lần nữa = tiếp tục", ()=>{
      app.ev(`FKHyroxWorkout.close(); FKHyroxWorkout.open("cr-4x1k")`);
      assert.equal(app.ev(`FKHyroxWorkout.isOpen()`), true);
      app.ev(`FKHyroxWorkout._act("start")`);   /* = nút Bắt đầu (cùng hàm xử lý click của màn) */
      const a = app.evj(`(function(){ var S = FKHyroxWorkout._state(); return { ph:S.phase, n:S.steps.length, sid:S.sid }; })()`);
      assert.equal(a.ph, "count"); assert.equal(a.sid, "cr-4x1k"); assert.equal(a.n, 8);
      assert.ok(app.held.some(h=> h.kind === "interval" && h.ms === 250), "đồng hồ 250 ms");
      app.ev(`(function(){ var S = FKHyroxWorkout._state(); S.countAt -= 4000; S.startedAt -= 4000; FKHyroxWorkout._tick(); })()`);
      assert.equal(app.ev(`FKHyroxWorkout._state().phase`), "live");
      assert.equal(app.ev(`fkHandleBack()`), true); assert.equal(app.ev(`FKHyroxWorkout._state().paused`), true); assert.ok(app.ev(`!!FKHyroxWorkout._modal()`));
      assert.equal(app.ev(`fkHandleBack()`), true); assert.equal(app.ev(`FKHyroxWorkout._state().paused`), false); assert.equal(app.ev(`FKHyroxWorkout._modal()`), null);
      assert.ok(app.ev(`!!localStorage.getItem("fk_hyrox_workout_v1")`), "buổi đang chạy được lưu (bền khi chuyển app)");
    });
    t.test("HU-03: giữ để xong khối → sang khối 2 + băng Hoàn tác; HTML khối đang làm có tên to, đồng hồ, ô nhập kết quả, khối tiếp theo, dải chặng toàn buổi", ()=>{
      app.ev(`(function(){ var S = FKHyroxWorkout._state(); S.stepAt -= 300000; FKHyroxWorkout._complete(); })()`);
      const r = app.evj(`(function(){ var S = FKHyroxWorkout._state(); return { idx:S.idx, undo: !!S.undo, body: FKHyroxWorkout._html.body(S.steps[S.idx]), live: FKHyroxWorkout._html.live() }; })()`);
      assert.equal(r.idx, 1); assert.equal(r.undo, true);
      for(const re of [/hr-st-name">Chèo thuyền/, /Thời gian khối/, /data-in="val"/, /Tiếp theo/, /Chạy · 1 km/]) assert.match(r.body, re);
      for(const re of [/hr-stage hw-stage/, /hw-count/, /hw-prog/, /sf-done hr-hold/, /Đang dựng Box tập 3D/]) assert.match(r.live, re);
    });
    t.test("HU-04: tắt app giữa buổi → mở lại Hyrox hỏi Tiếp tục / Kết thúc & lưu / Bỏ; Kết thúc & lưu → tổng kết + lịch sử", ()=>{
      const raw = app.ev(`localStorage.getItem("fk_hyrox_workout_v1")`); assert.ok(raw);
      app.ev(`FKHyroxWorkout.close()`);
      assert.ok(app.ev(`!!localStorage.getItem("fk_hyrox_workout_v1")`), "đóng màn khi đang chạy → buổi dở còn để hỏi lại");
      assert.equal(app.ev(`FKHyroxWorkout.resumeIfAny()`), true);
      const m = app.ev(`FKHyroxWorkout._modal() && FKHyroxWorkout._modal().innerHTML`);
      assert.match(m, /Buổi tập đang dở/); assert.match(m, /Tiếp tục/); assert.match(m, /Kết thúc &amp; lưu|Kết thúc & lưu/); assert.match(m, /Bỏ buổi này/);
      const n = app.ev(`(state.sessions || []).filter(x=> x.kind === "hyrox-workout").length`);
      app.ev(`FKHyroxWorkout._act("modal", "m1")`);   /* "Kết thúc & lưu" */
      assert.equal(app.ev(`(state.sessions || []).filter(x=> x.kind === "hyrox-workout").length`), n + 1);
      assert.equal(app.ev(`state.sessions[state.sessions.length - 1].partial`), true);
      assert.equal(app.ev(`localStorage.getItem("fk_hyrox_workout_v1")`), null);
    });
    t.test("HU-05: đóng màn → không rò: listener document trở về như trước, không còn interval 250 ms, bỏ lớp hr-open; 5 lần mở–đóng không tăng", ()=>{
      app.ev(`FKHyroxWorkout.close()`); app.ev(TRACK);
      const base = app.ev(docL), iv0 = app.held.filter(h=> h.kind === "interval").length;
      for(let i = 0; i < 5; i++){ app.ev(`FKHyroxWorkout.open("en-emom-20")`); app.ev(`FKHyroxWorkout.close()`); }
      assert.equal(app.ev(docL), base); assert.equal(app.held.filter(h=> h.kind === "interval").length, iv0);
      assert.equal(app.held.filter(h=> h.kind === "interval" && h.ms === 250).length, 0);
      assert.equal(app.ev(`FKHyroxWorkout.isOpen()`), false); assert.equal(app.ev(`document.documentElement.classList.contains("hr-open")`), false);
      assert.equal(typeof app.ev(`fkHandleBack()`), "boolean", "đóng rồi → Back trả về hành vi gốc");
    });
    t.test("HU-06: giọng đọc tiếng Việt tắt/bật và NHỚ lựa chọn (fk_hyrox_workout_prefs_v1); chế độ không 3D nhớ được", ()=>{
      app.ev(`FKHyroxWorkout.open("cr-4x1k")`);
      const click = act=> app.ev(`FKHyroxWorkout._act(${JSON.stringify(act)})`);
      click("voice"); click("no3d");
      const p = JSON.parse(app.ev(`localStorage.getItem("fk_hyrox_workout_prefs_v1")`));
      assert.equal(p.voice, false); assert.equal(p.no3d, true);
      click("voice"); click("no3d");
      assert.deepEqual(JSON.parse(app.ev(`localStorage.getItem("fk_hyrox_workout_prefs_v1")`)), { voice:true, beep:true, no3d:false });
      const js = read("hyrox/hyrox-workout.js");
      assert.match(js, /u\.lang = "vi-VN"/); assert.match(js, /navigator\.wakeLock\.request\("screen"\)/); assert.match(js, /AudioContext/); assert.match(js, /navigator\.vibrate/);
      assert.match(js, /typeof inst\.setActivity === "function" \? "activity" : "legacy"/, "phát hiện API setActivity của engine");
      assert.match(js, /env: "box"/);
      app.ev(`FKHyroxWorkout.close()`);
    });
    t.test("HU-07: giao diện theo hệ thiết kế Gym — hyrox-workout.css chỉ dùng token theme ngoài khối KHUNG 3D; mục kho buổi tập (hyrox.css) cũng vậy; không trùng tiền tố lớp hs- của health-safety", ()=>{
      const chk = (css, label)=>{ const ui = css.replace(/\/\*[\s\S]*?\*\//g, "");
        assert.deepEqual(ui.match(/#[0-9a-fA-F]{3,8}\b/g) || [], [], label + ": mã hex");
        assert.deepEqual((ui.match(/rgba?\([^)]*\)/g) || []).filter(x=> !/^rgba?\(var\(--[\w-]+\)/.test(x)), [], label + ": rgb() phải dựng từ token");
        assert.ok(!/(?<![\w-])(white|black)(?![\w-])/.test(ui), label + ": white/black"); };
      const w = read("hyrox/hyrox-workout.css"), cut = w.indexOf("/* ===== KHUNG 3D ====="); assert.ok(cut > 0); chk(w.slice(0, cut), "hyrox-workout.css");
      const h = read("hyrox/hyrox.css"), a = h.indexOf("/* ===== T2 (24/11)"); assert.ok(a > 0);
      chk(h.slice(a).replace(/\.home-hero \.hxs-seg[^\n]*rgba\(255,255,255,\.35\)[^\n]*\n/, ""), "hyrox.css (kho buổi tập)");
      for(const tk of ["--text", "--text-muted", "--accent", "--border", "--fk-ov-rgb", "--cta-rgb"]) assert.ok((w + h).includes("var(" + tk), tk);
      assert.ok(!/\.hs-[a-z]/.test(w + h.slice(a)), "tiền tố .hs- dành cho health-safety");
      const js = read("hyrox/hyrox-workout.js");
      for(const c of ["sheet-backdrop open hr-root", "sess-back", "sf-bar hr-bar", "sf-done hr-hold", "stat-box", "btn btn-primary", "hero-eyebrow", "list-item hr-next"]) assert.ok(js.includes(c), c);
      assert.ok(!/style="[^"]*(color|background)\s*:/.test(js), "không style màu nội tuyến");
    });
    t.test("HU-08: service worker v101 — 4 file mới trong HX_ASSETS (không ở ASSETS, không tải lúc cài cho người tập Fitness)", ()=>{
      const sw = read("sw.js");
      assert.ok(Number(/const CACHE = "fitkit-v(\d+)"/.exec(sw)[1]) >= 101);
      const hx = /const HX_ASSETS = \[([\s\S]*?)\];/.exec(sw)[1], assets = /const ASSETS = \[([\s\S]*?)\];/.exec(sw)[1];
      for(const f of ["hyrox-sessions.js", "hyrox-workout-core.js", "hyrox-workout.js", "hyrox-workout.css"]){ assert.ok(hx.includes(`"./hyrox/${f}"`), f); assert.ok(!assets.includes(f), f); }
      app.setNow(null);
    });
  }
};
