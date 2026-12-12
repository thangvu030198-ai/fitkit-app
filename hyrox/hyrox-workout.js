/* =========================================================================
   hyrox/hyrox-workout.js — MÀN CHƠI BUỔI TẬP HYROX 3D (T2 · 24/11/2026), toàn màn hình
   Cần nạp trước: hyrox/hyrox-workout-core.js (FKHyroxWorkoutCore) + hyrox/hyrox-race.css (lớp .hr-* dùng chung với màn race)
   + hyrox/hyrox-workout.css. Dữ liệu buổi: hyrox/hyrox-sessions.js (FKHyroxSessions — đã nạp cùng Hyrox).
   Cửa vào: window.FKHyroxWorkout = { open(sessionId, opts), resumeIfAny(), isOpen(), isActive(), close() }
   Luồng: giới thiệu buổi → đếm 3-2-1 → khối hiện tại (đồng hồ xuôi/ngược, vòng x/N, khung 3D "Box tập", khối tiếp theo,
   dải chặng toàn buổi) ⇄ nghỉ → tổng kết (split, so lần trước, PB, chia sẻ, lưu lịch sử sport:"hyrox", kind:"hyrox-workout").
   Bíp (WebAudio) + rung + giọng đọc tiếng Việt (speechSynthesis vi-VN, tắt được, nhớ lựa chọn). Wake Lock, nút Back Android,
   khôi phục buổi dở (fk_hyrox_workout_v1), chế độ không 3D. Giao diện theo hệ thiết kế Gym (như màn race H3).
   3D: engine hyrox/run3d/hyrox-run3d.js — có setActivity() (T1) → bối cảnh 'box', nhân vật làm đúng bài;
   chưa có → bối cảnh mặc định + hành vi tạm (khối chạy = chạy, trạm = trạm qua setLeg, bài không có clip = khung mờ + chú thích).
   ========================================================================= */
(function () {
  "use strict";
  var G = window;
  if (G.FKHyroxWorkout) return;

  var SELF = (document.currentScript && document.currentScript.src) || "";
  var BASE = SELF ? SELF.replace(/hyrox\/hyrox-workout\.js.*$/, "") : "";
  var PREF_KEY = "fk_hyrox_workout_prefs_v1";
  var HOLD_MS = 700;
  var ST_KEYS = ["skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball"];

  function C() { return G.FKHyroxWorkoutCore; }
  function SS() { return G.FKHyroxSessions; }
  function HX() { return G.FKHyrox; }
  function store() { try { return G.localStorage; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } }
  function perfNow() { return G.performance && performance.now ? performance.now() : Date.now(); }
  function vn(x) { return String(x).replace(".", ","); }
  /* icon: tên trong bộ icon của app (icons.js tự đổi thành SVG); tên app chưa có → SVG nét tự vẽ cùng phong cách FK_LINE */
  var SVI = '<svg class="hr-ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var OWN = {
    volume_up: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    volume_off: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5"/><path d="M21 9.5l-5 5"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    arrow_forward: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    view_in_ar: '<path d="M12 2.8 20 7.3v9.4L12 21.2 4 16.7V7.3z"/><path d="M4 7.3l8 4.6 8-4.6"/><path d="M12 11.9v9.3"/>',
    record_voice_over: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M17 6.5a4 4 0 0 1 0 5"/><path d="M19.5 4a7.5 7.5 0 0 1 0 10"/>',
    voice_over_off: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16.5 7l5 5"/><path d="M21.5 7l-5 5"/>',
    speed: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>'
  };
  function ms(n) { return OWN[n] ? SVI + OWN[n] + '</svg>' : '<span class="material-symbols-rounded" aria-hidden="true">' + n + '</span>'; }

  /* ---------------- trạng thái module ---------------- */
  var S = null, X = null, X0 = null, OP = {};  // trạng thái buổi (core) · buổi đã đổi bài theo dụng cụ (T5) · buổi gốc trong kho · tuỳ chọn mở
  var root = null, screen = "", els = {};
  var timer = 0, tickN = 0, lastIdx = -2, lastMode = "", bound = false, summary = null;
  var hx = null, hxLoading = false, hxOff = false, hxToken = 0, hxApi = "", hxAct = "", hxBusy = false;
  var wake = null, wakeAsk = false, banner = null;
  var perf = { tOpen: 0, tIntro: 0, tStart: 0, tUi: 0, t3d: 0, fps: 0, api: "" };
  var prefs = loadPrefs();

  function loadPrefs() { var d = { voice: true, beep: true, no3d: false }; try { var o = JSON.parse(store().getItem(PREF_KEY) || "{}"); if (o && typeof o === "object") for (var k in d) if (typeof o[k] === "boolean") d[k] = o[k]; } catch (e) { /* */ } return d; }
  function savePrefs() { try { store().setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* */ } }

  /* =====================================================================
     ÂM THANH: bíp WebAudio + giọng đọc tiếng Việt
     ===================================================================== */
  var actx = null, voiceVi = null, voicesAsked = false;
  function audio() {
    if (!prefs.beep) return null;
    try { if (!actx) { var A = G.AudioContext || G.webkitAudioContext; if (!A) return null; actx = new A(); } if (actx.state === "suspended") actx.resume(); } catch (e) { return null; }
    return actx;
  }
  /** bíp: f Hz, d giây, lặp n lần cách gap giây */
  function beep(f, d, n, gap) {
    var a = audio(); if (!a) return;
    try {
      var t = a.currentTime + 0.01;
      for (var i = 0; i < (n || 1); i++) {
        var o = a.createOscillator(), g = a.createGain(), t0 = t + i * ((d || 0.12) + (gap || 0.08));
        o.type = "sine"; o.frequency.value = f || 880;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (d || 0.12));
        o.connect(g); g.connect(a.destination); o.start(t0); o.stop(t0 + (d || 0.12) + 0.02);
      }
    } catch (e) { /* */ }
  }
  function pickVoice() {
    try {
      var ss = G.speechSynthesis; if (!ss) return null;
      if (voiceVi) return voiceVi;
      var v = ss.getVoices() || [];
      voiceVi = v.filter(function (x) { return /^vi([-_]|$)/i.test(x.lang); })[0] || null;
      if (!voiceVi && !voicesAsked && ss.addEventListener) { voicesAsked = true; ss.addEventListener("voiceschanged", function vc() { voiceVi = null; ss.removeEventListener("voiceschanged", vc); }); }
      return voiceVi;
    } catch (e) { return null; }
  }
  /* T4 — giọng đọc không phụ thuộc máy: (1) câu ghi sẵn hyrox/voice/vi.mp3 + vi.json (Piper vi_VN-vais1000, CC BY 4.0; nạp lười khi
     bật giọng đọc, SW cache runtime) → (2) câu động (số, tên lạ): speechSynthesis nếu máy CÓ giọng vi-VN → (3) không có: ghép mảnh ghi sẵn
     (bỏ phần số) → (4) không có gì: chỉ bíp. voiceRoute() thuần để test 141. */
  var VO = { st: "", meta: null, buf: null, q: [], end: 0 };
  /* R (07/12, phát hành v112): ghi công giọng đọc theo giấy phép CC BY 4.0 — hiện ở màn giới thiệu buổi, dưới công tắc "Giọng đọc & bíp" */
  var VOICE_CREDIT = '<p class="small-note hw-credit">Giọng đọc ghi sẵn: Piper · giọng vi_VN-vais1000 (giấy phép CC BY 4.0). Nhân vật 3D dựa trên Quaternius (CC0).</p>';
  function voiceRoute(hasFile, hasVi, keys, full) {
    var k = (keys || []).filter(Boolean);
    if (hasFile && k.length && full) return "file";
    if (hasVi) return "tts";
    if (hasFile && k.length) return "parts";
    return "beep";
  }
  function voiceBase() { return G.FK_HYROX_VOICE_BASE || (BASE + "hyrox/voice/"); }
  function voiceLoad() {
    if (VO.st || !prefs.voice || !G.fetch) return;
    var a = audio(); if (!a || !a.decodeAudioData) return;
    VO.st = "loading";
    fetch(voiceBase() + "vi.json?v=t5.1").then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (m) { VO.meta = m; return fetch(voiceBase() + m.file + "?v=" + m.v); })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (res, rej) { var pr = a.decodeAudioData(b, res, rej); if (pr && pr.then) pr.then(res, rej); }); })
      .then(function (buf) { VO.buf = buf; VO.st = "ready"; })
      .catch(function (e) { VO.st = "off"; VO.meta = null; if (G.console) console.info("FKHyroxWorkout: không nạp được giọng ghi sẵn —", e && e.message ? e.message : e); });
  }
  function vReady() { return VO.st === "ready" && !!VO.buf && !!audio(); }
  function vStop() { VO.q.forEach(function (x) { try { x.stop(); } catch (e) { /* */ } }); VO.q = []; VO.end = 0; }
  function vPlay(keys, urgent) {
    var a = actx, m = VO.meta; if (!a || !VO.buf || !m) return false;
    if (urgent) vStop();
    var t = Math.max(a.currentTime + 0.02, VO.end || 0);
    keys.forEach(function (k) {
      var it = m.items[k]; if (!it) return;
      try {
        var src = a.createBufferSource(), g = a.createGain(); g.gain.value = 0.95; src.buffer = VO.buf; src.connect(g); g.connect(a.destination);
        src.start(t, it[0], it[1]); VO.q.push(src); t += it[1] + 0.06;
        src.onended = function () { var i = VO.q.indexOf(src); if (i >= 0) VO.q.splice(i, 1); };
      } catch (e) { /* */ }
    });
    VO.end = t; return true;
  }
  function ttsSay(text, urgent) {
    try {
      var ss = G.speechSynthesis, U = G.SpeechSynthesisUtterance; if (!ss || !U) return;
      if (urgent) ss.cancel();
      var u = new U(text); u.lang = "vi-VN"; u.rate = 1.05; u.pitch = 1; var v = pickVoice(); if (v) u.voice = v;
      ss.speak(u);
    } catch (e) { /* */ }
  }
  /** keys = mảnh ghi sẵn của câu; full = các mảnh phủ TRỌN câu (không có số / phần động) */
  function say(text, urgent, keys, full) {
    if (!prefs.voice || !text) return "off";
    if (!VO.st) voiceLoad();                 // buổi khôi phục / mở lại: nạp lười ở câu đầu tiên
    var k = (keys || []).filter(function (x) { return x && (!VO.meta || VO.meta.items[x]); });
    var r = voiceRoute(vReady(), !!pickVoice(), k, !!full);
    if (r === "file" || r === "parts") { try { if (G.speechSynthesis && urgent) G.speechSynthesis.cancel(); } catch (e) { /* */ } vPlay(k, urgent); }
    else if (r === "tts") { if (urgent) vStop(); ttsSay(text, urgent); }
    return r;
  }
  function hush() { vStop(); try { if (G.speechSynthesis) G.speechSynthesis.cancel(); } catch (e) { /* */ } }
  function tgtSpeech(t) {
    t = t || {};
    if (t.m) return t.m >= 1000 && t.m % 1000 === 0 ? (t.m / 1000) + " ki lô mét" : vn(t.m) + " mét";
    if (t.reps) return t.reps + " lần"; if (t.cal) return t.cal + " ca lo";
    if (t.sec) return t.sec >= 60 && t.sec % 60 === 0 ? (t.sec / 60) + " phút" : t.sec + " giây";
    return "";
  }

  /* =====================================================================
     HTML (hàm thuần → test được không cần DOM)
     ===================================================================== */
  function backBtn(act, label) {
    return '<button type="button" class="sess-back" data-act="' + act + '" aria-label="' + esc(label || "Quay lại") + '">' + ms("arrow_back") + 'Quay lại</button>';
  }
  function voiceBtn() {
    return '<button type="button" class="icon-btn hw-voice" data-act="voice" aria-pressed="' + prefs.voice + '" aria-label="' + (prefs.voice ? "Tắt giọng đọc" : "Bật giọng đọc") + '">' + ms(prefs.voice ? "volume_up" : "volume_off") + '</button>';
  }
  function divLabel(o) { try { return HX().divisionLabel(o.division, o.gender); } catch (e) { return "Open Nam"; } }
  function tgtText(t) { return C().targetText(t || {}); }
  function loadTxt(b) { return b && b.load && b.load.text ? b.load.text : ""; }
  function typeOf(st) { return st.t === "rest" ? "rest" : st.bt === "run" ? "run" : st.bt === "station" ? "station" : "exercise"; }
  function stepName(st) { return st.t === "rest" ? "Nghỉ" : (st.name || st.key); }
  function partLbl(x, pi) { var p = x && x.parts ? x.parts[pi] : null; if (!p) return ""; if (p.kind === "ft" && !p.label) return "Làm liên tục"; return (p.label ? p.label + " · " : "") + SS().partLabel(p); }

  function introHtml(x, o) {
    var sx = SS(), g = sx.groupOf(x.group), steps = C().compile(x, { fill: sx.filler(o.division, o.gender) });
    var est = C().estimate(steps, (HX() && HX().getProfile().runPaceSec) || 0), nWork = steps.filter(function (s) { return s.t === "work"; }).length;
    var keys = [];
    var parts = x.parts.map(function (p, pi) {
      var rows = (p.blocks || []).map(function (b, bi) {
        var bb = sx.filler(o.division, o.gender)(b), t = b.target && b.target.ladder ? "theo thang" : tgtText(b.target);
        if (b.type === "station" && keys.indexOf(b.key) < 0) keys.push(b.key);
        if (b.type === "run" && keys.indexOf("run") < 0) keys.push("run");
        if (b.key === "bike" && keys.indexOf("bike") < 0) keys.push("bike");
        /* M (01/12): ảnh bài của khối (cùng nguồn ảnh bìa kho bài — FKHyroxSessions.blockThumb); không có ảnh đúng bài → chấm màu như cũ */
        var th = b.type === "rest" || !sx.blockThumb ? "" : sx.blockThumb(b.type === "run" ? "run" : b.key);
        return '<div class="hw-blk' + (b.swapFor ? ' is-swap' : '') + (th ? ' has-img' : '') + '">' + (th ? '<img class="hw-blk-img is-' + esc(b.type) + '" src="' + esc(th) + '" alt="" loading="lazy" decoding="async" width="48" height="36" onerror="this.style.visibility=\'hidden\'">' : '<i class="hw-dot is-' + (b.type === "rest" ? "rest" : b.type) + '"></i>') + '<span class="hw-blk-n">' + esc(bb.name) +
          (b.swapFor ? '<small class="hw-swap">' + ms("swap_horiz") + esc(b.note || "") + '</small>' : '') +
          (bb.load ? '<small>' + esc(bb.load.text) + '</small>' : (b.note && !b.swapFor ? '<small>' + esc(b.note) + '</small>' : '')) + '</span><b>' + esc(t) + '</b>' +
          (canSwap(pi, bi) ? '<button type="button" class="icon-btn hw-swap-btn" data-act="swapblk" data-k="' + pi + ':' + bi + '" aria-label="Đổi bài: ' + esc(bb.name) + '">' + ms("swap_horiz") + '</button>' : '') +
          (b.type === "rest" ? '' : '<button type="button" class="icon-btn hx-vid-ic" data-act="video" data-k="' + esc(vidKey(b.type, b.type === "run" ? "run" : b.key, bb.name)) + '" aria-label="Video hướng dẫn: ' + esc(bb.name) + '">' + ms("play_circle") + '</button>') +
          (b.swapFor && b.why ? '<small class="hw-why hw-why-row">' + esc(b.why) + '</small>' : '') + '</div>';
      }).join("");
      return '<div class="hw-part"><div class="hw-part-h"><span>' + esc(p.label || (x.parts.length > 1 ? "Phần " + (pi + 1) : "Toàn buổi")) + '</span><span class="pill">' + esc(sx.partLabel(p)) + '</span></div>' + rows + '</div>';
    }).join("");
    var subs = keys.filter(function (k) { return sx.SUBS[k]; }).map(function (k) { return '<li>' + esc(sx.SUBS[k]) + '</li>'; }).join("");
    var list = function (a) { return '<ul class="hw-ul">' + (a || []).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join("") + '</ul>'; };
    return '<div class="sheet hr-screen hw-intro">' +
      '<div class="hr-top">' + backBtn("close") + voiceBtn() + '</div>' +
      '<div class="hr-headline"><div class="hero-eyebrow">BUỔI TẬP · ' + esc(g.label.toUpperCase()) + ' · ' + esc(divLabel(o).toUpperCase()) + '</div>' +
      '<h2 class="hr-title">' + esc(x.name) + '</h2><p class="small-note">' + esc(x.goal) + '</p></div>' +
      '<div class="stat-grid hw-sum3"><div class="stat-box"><div class="num">~' + (sx.minutesOf ? sx.minutesOf(x, steps) : Math.max(5, Math.round(est / 60))) + '<small> phút</small></div><div class="cap">Cả buổi · gồm khởi động</div></div>' +
      '<div class="stat-box"><div class="num">' + nWork + '</div><div class="cap">Khối làm việc</div></div>' +
      '<div class="stat-box"><div class="num hw-num-sm">' + esc(x.int) + '</div><div class="cap">Cường độ</div></div></div>' +
      '<section class="card hw-struct"><div class="hw-struct-h"><span class="hr-lbl">Cấu trúc buổi</span><span class="hw-struct-pills"><span class="pill">' + esc(x.level) + '</span>' + (x.test ? '<span class="pill hxs-pill-pb">Cập nhật PB</span>' : '') + '</span></div>' +
      sx.stripHTML(steps, { big: true }) + sx.legendHTML(steps) + parts +   /* UI-D2: chú thích theo loại khối CÓ trong buổi */
      (x.tips && x.tips.length ? '<div class="hw-tips"><span class="hr-lbl">Mẹo của huấn luyện viên</span>' + list(x.tips) + '</div>' : '') + '</section>' +
      '<details class="hx-details hw-det"><summary>Khởi động · ~8 phút</summary>' + list(x.warm) + '</details>' +
      '<details class="hx-details hw-det"><summary>Thả lỏng sau buổi</summary>' + list(x.cool) + '</details>' +
      (subs ? '<details class="hx-details hw-det"><summary>Thiếu máy? Bài thay thế</summary><ul class="hw-ul">' + subs + '</ul></details>' : '') +
      equipHtml(x, o) +
      '<div class="hw-switch">' +
      '<button type="button" class="list-item hw-sw" data-act="voice" aria-pressed="' + prefs.voice + '">' + ms(prefs.voice ? "record_voice_over" : "voice_over_off") + '<div class="info"><div class="name">Giọng đọc & bíp</div><div class="meta">' + (prefs.voice ? "Đọc 3-2-1, tên khối, còn 10 giây" : "Đang tắt — chỉ rung") + '</div></div><span class="pill' + (prefs.voice ? " is-on" : "") + '">' + (prefs.voice ? "Bật" : "Tắt") + '</span></button>' +
      '<button type="button" class="list-item hw-sw" data-act="no3d" aria-pressed="' + !prefs.no3d + '">' + ms("view_in_ar") + '<div class="info"><div class="name">Khung 3D Box tập</div><div class="meta">' + (prefs.no3d ? "Đang tắt — máy yếu / tiết kiệm pin" : "Nhân vật tập cùng bạn") + '</div></div><span class="pill' + (!prefs.no3d ? " is-on" : "") + '">' + (prefs.no3d ? "Tắt" : "Bật") + '</span></button></div>' +
      VOICE_CREDIT +
      '<div class="sf-bar hr-bar"><button type="button" class="btn btn-primary btn-block" data-act="start">' + ms("play_arrow") + 'Bắt đầu</button></div>' +
      '</div>';
  }

  function liveHtml() {
    return '<div class="sheet hr-screen hr-live hw-live" data-mode="count">' +
      '<div class="hr-top">' + backBtn("pause", "Quay lại — tạm dừng buổi tập") + voiceBtn() +
      '<button type="button" class="icon-btn hr-pause" data-act="pause" aria-label="Tạm dừng">' + ms("pause") + '</button></div>' +
      '<div class="list-item hr-banner" data-el="banner" hidden></div>' +
      '<div class="hr-clock"><span class="hr-lbl">Tổng thời gian</span><span class="hr-total" data-el="total">0:00</span></div>' +
      '<div class="hr-stage hw-stage" data-el="stage"><div class="hr-3d" data-el="view"></div>' +
      '<div class="hr-stage-load" data-el="load"><i></i><span>Đang dựng Box tập 3D…</span></div>' +
      '<div class="hw-noclip" data-el="noclip" hidden><span>' + ms("info") + 'Bài này chưa có hoạt hình 3D</span></div>' +
      '<div class="hr-chips"><span class="pill is-main" data-el="chip">Khối 1</span><span class="pill" data-el="chip2" hidden></span></div>' +
      '<div class="hw-count" data-el="count"><b data-el="countN">3</b><small data-el="countS">Chuẩn bị</small></div></div>' +
      '<div class="hr-body hw-body" data-el="body"></div>' +
      '<div class="hw-prog" data-el="prog"></div>' +
      '<div class="sf-bar hr-bar">' +
      '<button class="sf-done hr-hold" data-el="hold" type="button"><span class="hr-hold-fill"></span>' +
      '<b data-el="holdT">CHUẨN BỊ</b><small data-el="holdS">Bắt đầu sau 3 giây</small></button>' +
      '</div></div>';
  }

  function headHtml(st, kicker) {
    var no = st.t === "rest" ? ms("self_improvement") : esc(p2(workNo(st)));
    var sub = [st.t === "rest" ? "" : tgtText(st.target), loadTxt(st), st.note].filter(Boolean).join(" · ");
    return '<div class="hr-st hw-st"><div class="hr-st-no is-' + typeOf(st) + '">' + no + '</div><div class="hw-st-txt">' +
      (kicker ? '<div class="hw-kick">' + esc(kicker) + '</div>' : '') +
      '<h3 class="hr-st-name">' + esc(stepName(st)) + '</h3>' + (sub ? '<div class="hr-st-sub">' + esc(sub) + '</div>' : '') +
      (st.t === "rest" ? '' : vidBtn(st.bt, st.key, stepName(st))) + '</div></div>';
  }
  /* S (v113): nút "Video hướng dẫn" của khối — mở sheet video giống chi tiết bài Gym (FKYT); trong lúc chơi tự TẠM DỪNG buổi, đóng → chạy tiếp */
  function vidKey(bt, key, name) { return [bt || "", key || "", String(name || "").replace(/\|/g, " ")].join("|"); }
  function vidBtn(bt, key, name, label) {
    if (!key || key === "rest" || !SS() || !SS().videoRef) return "";
    return '<button type="button" class="btn btn-outline btn-sm hx-vid" data-act="video" data-k="' + esc(vidKey(bt, key, name)) + '" aria-label="Video hướng dẫn: ' + esc(name || key) + '">' + ms("play_circle") + esc(label || "Video hướng dẫn") + '</button>';
  }
  /** số thứ tự khối làm việc (bỏ nghỉ) */
  function workNo(st) { var k = 0; for (var i = 0; i <= st.i && i < S.steps.length; i++) if (S.steps[i].t === "work") k++; return k; }
  function nextHtml(nx, label) {
    if (!nx) return '<div class="list-item hr-next">' + ms("flag") + '<div class="info"><div class="meta">' + esc(label || "Tiếp theo") + '</div><div class="name">Về đích — xong buổi</div></div></div>';
    var sub = [nx.t === "rest" ? "" : tgtText(nx.target), loadTxt(nx)].filter(Boolean).join(" · ");
    return '<div class="list-item hr-next">' + ms(nx.t === "rest" ? "self_improvement" : "arrow_forward") + '<div class="info"><div class="meta">' + esc(label || "Tiếp theo") + '</div><div class="name">' + esc(stepName(nx)) + (sub ? ' · ' + esc(sub) : (nx.t === "rest" ? ' · ' + esc(tgtText(nx.target)) : '')) + '</div></div></div>';
  }
  function inBox(st) {
    var t = st.target || {}, unit = t.m ? "m" : t.reps ? "lần" : t.cal ? "cal" : (st.bt === "run" && t.sec ? "m" : "");
    if (!unit) return "";
    var v = S.vals[st.i], lbl = st.bt === "run" ? (t.sec ? "Quãng đã chạy" : "Đã chạy") : t.cal ? "Calo trên máy" : t.reps ? "Số lần đã làm" : "Quãng đã làm";
    return '<label class="stat-box hr-card-in"><div class="cap">' + esc(lbl) + '</div><div class="num hr-big"><input class="hr-val hw-val" data-in="val" type="text" inputmode="numeric" maxlength="5" placeholder="–" autocomplete="off" value="' + (v != null ? esc(v) : "") + '">' +
      '<small>' + (t.m || t.reps || t.cal ? "/ " + esc(vn(t.m || t.reps || t.cal)) + " " : "") + esc(unit) + '</small></div><div class="hr-note">Nhập số thật (không bắt buộc)</div></label>';
  }
  function bodyHtml(st) {
    var c = C(), nx = c.next(S), mode = st.mode, round = st.rounds > 1 ? (st.kind === "emom" ? "Phút " : st.kind === "ladder" ? "Bậc " : "Vòng ") + st.round + "/" + st.rounds : "";
    var kick = [partLbl(X, st.part), round].filter(Boolean).join(" · ");
    if (st.t === "rest") {
      var nw = c.nextWork(S);
      return headHtml(st, kick || "Hồi sức") +
        '<div class="hr-grid2"><div class="stat-box hw-clockbox"><div class="cap">Còn lại</div><div class="num hr-big is-accent"><span data-el="clock">0:00</span></div><div class="hw-ring"><i data-el="ring"></i></div></div>' +
        '<div class="stat-box hw-upnext"><div class="cap">Khối tới</div><div class="hw-up-n">' + esc(nw ? stepName(nw) : "Về đích") + '</div><div class="hr-note">' + esc(nw ? [tgtText(nw.target), loadTxt(nw)].filter(Boolean).join(" · ") : "Xong buổi") + '</div></div></div>' +
        (nw && nw.mode !== "amrap" ? vidBtn(nw.bt, nw.key, stepName(nw), "Video khối tới") : '') +
        '<p class="small-note hw-tip">Thở sâu bằng mũi, đi lại nhẹ. Bíp 3 lần là vào khối tới.</p>';
    }
    if (mode === "amrap") {
      var list = st.blocks.map(function (b, i) { return '<div class="hw-am-row" data-am="' + i + '"><i class="hw-dot is-' + b.bt + '"></i><span>' + esc(b.name || b.key) + '</span><b>' + esc(tgtText(b.target)) + '</b></div>'; }).join("");
      return '<div class="hw-am-head" data-el="amHead"></div>' +
        '<div class="hr-grid2"><div class="stat-box hw-clockbox"><div class="cap">Còn lại · AMRAP ' + Math.round(st.dur / 60) + ' phút</div><div class="num hr-big is-accent"><span data-el="clock">0:00</span></div><div class="hw-ring"><i data-el="ring"></i></div></div>' +
        '<div class="stat-box"><div class="cap">Số vòng</div><div class="num hr-big"><span data-el="amR">0</span><small data-el="amB">+ 0 khối</small></div><div class="hr-note" data-el="amNote">Giữ nút sau mỗi khối</div></div></div>' +
        '<section class="card hw-am">' + list + '</section>';
    }
    var box1;
    if (mode === "goal") box1 = '<div class="stat-box hw-clockbox"><div class="cap">Thời gian khối</div><div class="num hr-big"><span data-el="clock">0:00</span></div><div class="hr-note" data-el="clockNote">' + esc(estNote(st)) + '</div></div>';
    else if (mode === "emom") box1 = '<div class="stat-box hw-clockbox"><div class="cap">Còn trong phút</div><div class="num hr-big is-accent"><span data-el="clock">0:00</span></div><div class="hw-ring"><i data-el="ring"></i></div></div>';
    else box1 = '<div class="stat-box hw-clockbox"><div class="cap">Còn lại</div><div class="num hr-big is-accent"><span data-el="clock">0:00</span></div><div class="hw-ring"><i data-el="ring"></i></div></div>';
    var box2 = inBox(st);
    if (mode === "emom") box2 = '<div class="stat-box"><div class="cap">Thời gian làm</div><div class="num hr-big"><span data-el="emomW">–</span></div><div class="hr-note" data-el="emomN">Xong thì giữ nút — nghỉ tới hết phút</div></div>';
    else if (!box2) box2 = '<div class="stat-box"><div class="cap">' + (st.rounds > 1 ? (st.kind === "ladder" ? "Bậc" : "Vòng") : "Khối") + '</div><div class="num hr-big">' + (st.rounds > 1 ? st.round + '<small>/ ' + st.rounds + '</small>' : workNo(st) + '<small>/ ' + S.steps.filter(function (s) { return s.t === "work"; }).length + '</small>') + '</div><div class="hr-note">' + esc(st.mode === "time" ? "Tự chuyển khi hết giờ" : "") + '</div></div>';
    return headHtml(st, kick) + '<div class="hr-grid2">' + box1 + box2 + '</div>' + nextHtml(nx);
  }
  function estNote(st) {
    var pace = (HX() && HX().getProfile().runPaceSec) || 0, e = Math.round(C().estStep(st, pace));
    return "Ước tính ~" + C().fmt(e);
  }
  function bannerHtml(info) {
    var t = info.type === "emom" ? "Xong trong " + C().fmt(Math.round(info.sec)) + " · nghỉ " + info.restSec + " giây"
      : info.type === "amrap" ? (info.round ? "Xong vòng " + info.rounds + "!" : "Xong khối · tiếp khối " + (info.bi + 1))
      : "Xong " + stepName(S.steps[info.i] || {}) + " · " + C().fmt(Math.round(info.sec));
    return ms("check_circle") + '<div class="info"><div class="name">' + esc(t) + '</div><div class="meta">Bấm nhầm? Hoàn tác trong vài giây</div></div>' +
      '<button class="sf-undo" data-act="undo" type="button">' + ms("undo") + 'Hoàn tác</button><i class="hr-banner-bar"></i>';
  }

  function summaryHtml(res, ex) {
    var c = C(), sx = SS(), x = sx.byId(res.sessionId) || { name: res.name, group: res.group, parts: [] }, g = sx.groupOf(res.group);
    ex = ex || {};
    var sm = c.sums(res.splits), km = 0;
    res.splits.forEach(function (p) { if (p.type === "run" && p.target && p.target.m && !p.cut) km += p.target.m; });
    var am = res.amrap, full = !res.partial;
    var vs = "";
    if (am && am.rounds != null) vs = '<div class="hr-sum-vs is-on">' + am.rounds + ' vòng' + (am.blocks ? ' + ' + am.blocks + ' khối' : '') + '</div>';
    var prev = "";
    if (!full) prev = '<div class="hr-sum-prev">Kết thúc sớm · xong ' + res.stepsDone + '/' + res.steps + ' bước. Buổi dở không tính kỷ lục buổi.</div>';
    else if (am && ex.prevRounds) { var dr = am.rounds - ex.prevRounds; prev = '<div class="hr-sum-prev">Lần trước ' + ex.prevRounds + ' vòng · <b class="' + (dr > 0 ? "is-fast" : dr < 0 ? "is-slow" : "is-on") + '">' + (dr === 0 ? "bằng lần trước" : (dr > 0 ? "+" : "") + dr + " vòng") + '</b></div>'; }
    else if (!am && ex.prevSec > 0) { var dp = res.totalSec - ex.prevSec; prev = '<div class="hr-sum-prev">Lần trước ' + c.fmt(ex.prevSec) + ' · <b class="' + (dp < 0 ? "is-fast" : dp > 0 ? "is-slow" : "is-on") + '">' + (Math.round(dp) === 0 ? "bằng lần trước" : (dp < 0 ? "nhanh hơn " : "chậm hơn ") + c.fmt(Math.abs(Math.round(dp)))) + '</b></div>'; }
    else prev = '<div class="hr-sum-prev">Lần đầu tập buổi này — lấy đây làm mốc.</div>';
    var pbT = full && ex.newBest ? '<span class="hr-pb-big">Kỷ lục buổi</span>' : "";
    /* PB / bài kiểm tra / dự đoán */
    var pbs = [];
    (ex.newStations || []).forEach(function (k) { var sp = HX() ? HX().stationSpec(k) : null; var p = HX() ? HX().getProfile().stationPB[k] : 0; pbs.push('<div class="hw-pbrow">' + ms("emoji_events") + '<span>PB mới · ' + esc(sp ? sp.nameVi : k) + '</span><b>' + (p ? c.fmt(p) : "") + '</b></div>'); });
    if (ex.runNew) { var rp = HX() ? HX().getProfile().runPaceSec : 0; pbs.push('<div class="hw-pbrow">' + ms("speed") + '<span>Pace 1 km mới</span><b>' + (rp ? c.fmt(rp) + "/km" : "") + '</b></div>'); }
    if (res.test && full && ex.predictAfter) pbs.push('<div class="hw-pbrow">' + ms("insights") + '<span>Dự đoán thời gian thi</span><b>' + (ex.predictBefore && ex.predictBefore !== ex.predictAfter ? c.fmt(ex.predictBefore, true) + " → " : "") + c.fmt(ex.predictAfter, true) + '</b></div>');
    else if (res.test && full) pbs.push('<div class="hw-pbrow is-dim">' + ms("insights") + '<span>Dự đoán thời gian thi cần pace 1 km + 4 PB trạm</span></div>');
    /* bảng split theo phần */
    var rows = "", lastPart = -1, k = 0;
    res.splits.forEach(function (p) {
      if (p.part !== lastPart) { lastPart = p.part; var pl = partLbl(x, p.part); if (pl) rows += '<div class="hw-srow is-part"><span>' + esc(pl) + '</span></div>'; }
      if (p.type === "rest") return;
      k++;
      var tg = p.amrapRounds != null ? p.amrapRounds + " vòng" : tgtText(p.target), val = p.value != null ? vn(p.value) + " " + (p.unit === "giây" ? "m" : p.unit) : "";
      rows += '<div class="hw-srow' + (p.cut ? " is-cut" : "") + '"><span class="hr-row-no">' + p2(k) + '</span><span class="hw-sname"><i class="hw-dot is-' + p.type + '"></i>' + esc(p.name || p.key) +
        '<small>' + esc([tg, p.rounds > 1 ? (p.mode === "emom" ? "phút " : "vòng ") + p.round + "/" + p.rounds : "", p.cut ? "dừng giữa chừng" : ""].filter(Boolean).join(" · ")) + '</small></span>' +
        '<span class="hw-stime"><b>' + c.fmt(Math.round(p.work != null ? p.work : p.sec)) + '</b>' + (val ? '<em>' + esc(val) + '</em>' : (p.mode === "emom" && p.work == null ? '<em>chưa bấm</em>' : '')) + '</span></div>';
    });
    var d8 = new Date(res.startedAt || Date.now());
    return '<div class="sheet hr-screen hr-sum hw-sum">' +
      '<div class="hr-top">' + backBtn("done") + '</div>' +
      '<div class="hr-headline"><div class="hero-eyebrow">BUỔI TẬP · ' + esc(g.label.toUpperCase()) + ' · ' + esc(divLabel(res).toUpperCase()) + ' · ' + p2(d8.getDate()) + '/' + p2(d8.getMonth() + 1) + '</div>' +
      '<h2 class="hr-title">' + (full ? "Hoàn thành!" : "Đã lưu buổi dở") + '</h2><p class="small-note">' + esc(res.name) + '</p></div>' +
      '<section class="card hr-sum-top"><div class="hr-lbl">Tổng thời gian' + pbT + '</div><div class="hr-total">' + c.fmt(res.totalSec) + '</div>' + vs + prev + '</section>' +
      (pbs.length ? '<section class="card hw-pbs">' + pbs.join("") + '</section>' : '') +
      '<div class="stat-grid"><div class="stat-box"><div class="num">' + (sm.run ? c.fmt(Math.round(sm.run)) : "–") + '</div><div class="cap">Chạy' + (km ? " · " + vn(Math.round(km / 100) / 10) + " km" : "") + '</div></div>' +
      '<div class="stat-box"><div class="num">' + (sm.station + sm.exercise ? c.fmt(Math.round(sm.station + sm.exercise)) : "–") + '</div><div class="cap">Trạm & bài</div></div>' +
      '<div class="stat-box"><div class="num">' + (sm.rest ? c.fmt(Math.round(sm.rest)) : "–") + '</div><div class="cap">Nghỉ</div></div></div>' +
      '<section class="card hr-table hw-table"><div class="hw-srow is-head"><span class="hr-row-no">#</span><span class="hw-sname">Khối</span><span class="hw-stime">Thời gian</span></div>' + rows + '</section>' +
      '<p class="small-note">' + (ex.savedTo === "history" ? "Đã lưu vào lịch sử Hyrox." : "Đã lưu tạm trên máy này.") + ' Khối EMOM ghi thời gian làm trong phút; khối có giờ ghi thời gian thực.</p>' +
      '<div class="sf-bar hr-bar"><div class="btn-row"><button class="btn btn-outline" data-act="share" type="button">' + ms("share") + 'Chia sẻ</button><button class="btn btn-primary" data-act="done" type="button">' + ms("check") + 'Xong</button></div></div></div>';
  }

  /* =====================================================================
     DOM
     ===================================================================== */
  function ensureRoot() {
    if (root && root.parentNode) return root;
    root = document.createElement("div");
    root.id = "fkHyroxWorkout"; root.className = "sheet-backdrop open hr-root hw-root";
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Buổi tập Hyrox");
    (document.getElementById("app-shell") || document.body).appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onInput);
    if (!bound) {
      bound = true;
      document.addEventListener("visibilitychange", onVis);
      document.addEventListener("keydown", onDocKey);
      G.addEventListener("pagehide", persist);
    }
    hookBack();
    try { document.documentElement.classList.add("hr-open"); } catch (e) { /* */ }
    return root;
  }
  /* Back Android: bọc fkHandleBack MỘT lần (như màn race); chỉ can thiệp khi màn buổi tập mở và không có sheet app phía trên */
  var backHooked = false;
  function hookBack() {
    if (backHooked || typeof G.fkHandleBack !== "function") return;
    backHooked = true;
    var orig = G.fkHandleBack;
    G.fkHandleBack = function () {
      try {
        var sb = document.getElementById("sheet-backdrop");
        if (root && !(sb && sb.classList && sb.classList.contains("open")) && onBack()) return true;
      } catch (e) { /* */ }
      return orig.apply(this, arguments);
    };
  }
  function onBack() {
    if (!root) return false;
    if (modalEl) { if (modalBack) { var f = modalBack; f(); } else closeModal(); return true; }
    if (screen === "live") { showPause(); return true; }
    close(); return true;
  }
  function cacheEls() {
    els = {}; if (!root) return;
    var list = root.querySelectorAll("[data-el]");
    for (var i = 0; i < list.length; i++) els[list[i].getAttribute("data-el")] = list[i];
  }
  function setText(name, t) { var e = els[name]; if (e && e._t !== t) { e.textContent = t; e._t = t; } }
  function setScreen(html, name) {
    var old = root.querySelector(".hr-screen"); if (old) old.remove();
    root.insertAdjacentHTML("afterbegin", html); screen = name;
    cacheEls();
  }
  function toast(msg, icon) {
    try { if (typeof G.toast === "function") { G.toast(msg, icon || "info"); return; } } catch (e) { /* */ }
  }

  /* ---- hộp thoại (sheet đáy của app) ---- */
  var modalActs = null, modalBack = null, modalEl = null;
  function modal(o) {
    closeModal();
    var m = document.createElement("div"); m.className = "sheet-backdrop open hr-modal" + (o.cls ? " " + o.cls : "");
    modalActs = {}; modalBack = o.back || null;
    var btns = (o.buttons || []).map(function (b, i) { modalActs["m" + i] = b.fn; return '<button type="button" class="btn btn-block ' + (b.cls || "btn-outline") + '" data-act="modal" data-k="m' + i + '">' + esc(b.label) + '</button>'; }).join("");
    m.innerHTML = '<div class="sheet" role="alertdialog" aria-modal="true"><div class="sheet-handle"></div><div class="sheet-header"><div>' + (o.kicker ? '<div class="hero-eyebrow">' + esc(o.kicker) + '</div>' : '') + '<h3' + (o.big ? ' class="hr-pause-time"' : '') + '>' + esc(o.title) + '</h3></div></div>' + (o.text ? '<p class="small-note">' + esc(o.text) + '</p>' : '') + (o.html || '') +
      '<div class="hr-sheet-btns">' + btns + '</div></div>';
    root.appendChild(m); modalEl = m;
    return m;
  }
  function closeModal() { var m = modalEl; modalEl = null; if (m && m.parentNode) m.parentNode.removeChild(m); modalActs = null; modalBack = null; }

  /* T5: "Tôi không có máy" + "Dụng cụ có ở phòng tập" (lưu hồ sơ Hyrox · FKHyrox.setProfile({equip})) — đổi khối cần máy sang bài thay thế, giữ cấu trúc / thời lượng */
  /* W1 (09/12): "Dụng cụ của tôi" = 7 máy + dụng cụ nhỏ (FKHyrox.equipMap) + bài người dùng đổi tay (FKHyrox.swapPicks) */
  function equipNow() { try { return (HX() && (HX().equipMap ? HX().equipMap() : HX().getProfile().equip)) || {}; } catch (e) { return {}; } }
  function picksNow() { try { return X0 && HX() && HX().swapPicks ? HX().swapPicks(X0.id) : {}; } catch (e) { return {}; } }
  function adaptX() { if (!X0) return; var r = SS().adapt ? SS().adapt(X0, equipNow(), picksNow()) : { x: X0, swaps: [] }; X = r.x; X._swaps = r.swaps.length; X._manual = r.swaps.filter(function (w) { return w.manual; }).length; }
  function origBlock(pi, bi) { var p = X0 && X0.parts && X0.parts[pi]; return p && p.blocks ? p.blocks[bi] : null; }
  function canSwap(pi, bi) { var b = origBlock(pi, bi); return !!(b && b.type !== "rest" && SS().candsOf && SS().candsOf(b, equipNow()).length); }
  function eqLabel(id) { var L = ((G.FKHyroxEx && G.FKHyroxEx.EQUIP) || []).concat((G.FKHyroxEx && G.FKHyroxEx.KIT) || []); for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i].label; return id; }
  function needTxt(n) { return String(n).split("|").map(eqLabel).join(" hoặc "); }
  function equipHtml(x) {
    var sx = SS(), base = X0 || x, need = sx.needsOf ? sx.needsOf(base) : [], kit = sx.kitOf ? sx.kitOf(base) : [];
    if (!need.length && !kit.length) return "";
    var E = (G.FKHyroxEx && G.FKHyroxEx.EQUIP) || [], eq = equipNow(), miss = need.filter(function (k) { return eq[k] === false; }), allMiss = need.length > 0 && miss.length === need.length;
    var chip = function (id, label) { var on = eq[id] !== false;
      return '<button type="button" class="pill hw-eq' + (on ? " is-on" : "") + '" data-act="equip" data-k="' + id + '" aria-pressed="' + on + '">' + ms(on ? "check" : "close") + esc(label) + '</button>'; };
    var chips = E.filter(function (e) { return need.indexOf(e.id) >= 0; }).map(function (e) { return chip(e.id, e.label); });
    var kids = []; kit.forEach(function (n) { String(n).split("|").forEach(function (k) { if (kids.indexOf(k) < 0 && need.indexOf(k) < 0) kids.push(k); }); });
    chips = chips.concat(kids.map(function (k) { return chip(k, eqLabel(k)); })).join("");
    var P = (G.FKHyroxEx && G.FKHyroxEx.PRESETS) || [], cur = G.FKHyroxEx && G.FKHyroxEx.presetOf ? G.FKHyroxEx.presetOf(eq) : "custom";
    var pres = P.map(function (p) { return '<button type="button" class="pill hw-preset' + (cur === p.id ? " is-on" : "") + '" data-act="preset" data-k="' + p.id + '" aria-pressed="' + (cur === p.id) + '">' + esc(p.label) + '</button>'; }).join("") +
      (cur === "custom" ? '<span class="pill hw-preset is-on" aria-current="true">Tự chọn</span>' : '');
    return '<section class="card hw-equip" data-el="equip">' +
      '<div class="hw-eq-h"><span class="hr-lbl">Dụng cụ của tôi</span><small>Lưu theo hồ sơ Hyrox' + (G.FKGyms && G.FKGyms.active && G.FKGyms.active() ? " · theo phòng tập" : "") + '</small></div>' +
      '<div class="hw-eq-row hw-presets">' + pres + '</div>' +
      (need.length ? '<button type="button" class="list-item hw-sw hw-nomach" data-act="nomach" aria-pressed="' + allMiss + '">' + ms("swap_horiz") + '<div class="info"><div class="name">Tôi không có máy</div><div class="meta">' +
      (miss.length ? "Đổi máy sang bài thay thế · giữ cấu trúc và thời lượng" : "Đổi khối cần máy sang bài thay thế (slam, dây chun, row tạ đơn, đẩy đĩa…)") +
      '</div></div><span class="pill' + (allMiss ? " is-on" : "") + '">' + (allMiss ? "Bật" : "Tắt") + '</span></button>' : '') +
      '<div class="hw-eq-h"><span class="hr-lbl">Dụng cụ có ở phòng tập</span><small>buổi này cần · chạm để đổi</small></div><div class="hw-eq-row">' + chips + '</div>' +
      '<p class="small-note hw-eq-sum" data-el="eqSum">' + (x._swaps ? "Đã đổi " + x._swaps + " khối sang bài thay thế" + (x._manual ? " (" + x._manual + " khối do bạn chọn)" : "") + " · giữ cấu trúc và thời lượng." : "Đủ dụng cụ — tập đúng bài gốc.") + ' Muốn đổi riêng một bài: bấm ' + ms("swap_horiz") + ' cạnh bài đó.</p></section>';
  }
  function setEquip(patch) { try { if (HX() && HX().setProfile) HX().setProfile({ equip: patch }); } catch (e) { /* */ } adaptX(); refreshToggles(true); }
  function setPreset(id) { try { if (HX() && HX().setProfile) HX().setProfile({ equipPreset: id }); } catch (e) { /* */ } adaptX(); refreshToggles(true); }
  /* "Đổi bài" thủ công — hộp chọn (sheet đáy của màn chơi): bài gốc + các bài thay thế, mỗi bài ghi mục tiêu đã quy đổi, dụng cụ cần, lý do tương đương */
  function openSwap(k) {
    var a = String(k || "").split(":"), pi = Number(a[0]), bi = Number(a[1]), b = origBlock(pi, bi); if (!b || !X0) return;
    var sx = SS(), eq = equipNow(), picks = picksNow(), cur = picks[k] || "", list = sx.candsOf(b, eq), fill = sx.filler(OP.division, OP.gender);
    var shown = X.parts[pi] && X.parts[pi].blocks[bi], curId = cur || (shown && shown.swapFor ? shown.swapId : "orig");
    var bOk = sx.blockNeeds ? sx.missingOf(sx.blockNeeds(b), eq) : [];
    var row = function (id, name, tgt, load, need, miss, why, tag) {
      var on = curId === id;
      return '<button type="button" class="list-item hw-swap-opt' + (on ? " is-on" : "") + '" data-act="swappick" data-k="' + esc(k + "|" + id) + '" aria-pressed="' + on + '">' +
        '<div class="info"><div class="name">' + esc(name) + (tag ? ' <span class="pill">' + esc(tag) + '</span>' : '') + '</div>' +
        '<div class="meta">' + esc([tgt, load].filter(Boolean).join(" · ")) + '</div>' +
        (why ? '<div class="hw-why">' + esc(why) + '</div>' : '') +
        '<div class="hw-need' + (miss.length ? ' is-miss' : '') + '">' + (need.length ? (miss.length ? "Thiếu: " + esc(miss.map(needTxt).join(", ")) : "Cần: " + esc(need.map(needTxt).join(", ")) + " — bạn có") : "Không cần dụng cụ") + '</div></div>' +
        (on ? ms("check_circle") : '') + '</button>';
    };
    var fb = fill(b), html = '<div class="hw-swap-list">' +
      row("orig", fb.name + " (bài gốc)", b.target && b.target.ladder ? "theo thang" : tgtText(b.target), fb.load ? fb.load.text : "", sx.blockNeeds(b), bOk, "", "") +
      list.map(function (z) { var L = sx.candLabel(b, z.c), fl = fill(L.block); return row(z.c.id, L.name, L.target, fl.load ? fl.load.text : "", z.need, z.miss, z.c.why, ""); }).join("") + '</div>' +
      '<p class="small-note">Quy đổi là ước lượng theo thời gian làm việc + RPE 7–8, không phải chuẩn thi đấu. Lựa chọn được nhớ cho buổi này.</p>';
    modal({ kicker: "ĐỔI BÀI · " + (partLbl(X0, pi) || "BUỔI TẬP").toUpperCase(), title: fb.name, html: html, cls: "hw-swap-sheet",
      buttons: (cur ? [{ label: "Tự động theo dụng cụ", cls: "btn-outline", fn: function () { pickSwap(k, ""); } }] : []).concat([{ label: "Đóng", cls: "btn-ghost", fn: closeModal }]) });
  }
  function pickSwap(k, id) {
    try { if (HX() && HX().setSwapPick) HX().setSwapPick(X0.id, k, id); } catch (e) { /* */ }
    closeModal(); adaptX(); refreshToggles(true);
    var shown = (function () { var a = k.split(":"); var p = X.parts[Number(a[0])]; return p ? p.blocks[Number(a[1])] : null; })();
    toast(!id ? "Đã về tự động theo dụng cụ" : id === "orig" ? "Giữ bài gốc" : "Đã đổi sang " + (shown ? SS().blockName(shown) : "bài thay thế"), "swap_horiz");
  }

  /* =====================================================================
     LUỒNG
     ===================================================================== */
  function profile(o) {
    var p = {}; try { if (HX()) p = HX().getProfile() || {}; } catch (e) { p = {}; }
    o = o || {};
    return { division: o.division || p.division || "open", gender: o.gender || p.gender || "male", planId: o.planId || null, dayKey: o.dayKey || "", paceSec: p.runPaceSec || 0, from: o.from || "" };
  }
  function open(sessionId, opts) {
    if (!C() || !SS()) { if (G.console) console.warn("FKHyroxWorkout: thiếu lõi / kho buổi"); return false; }
    if (S && C().isActive(S) && root) return true;
    if (resumeIfAny()) return true;
    var x = SS().byId(sessionId);
    if (!x) { toast("Không tìm thấy buổi tập này", "error"); return false; }
    perf.tOpen = perfNow();
    X0 = x; X = x; OP = profile(opts); S = null; summary = null; adaptX();
    ensureRoot();
    setScreen(introHtml(X, OP), "intro");
    perf.tIntro = perfNow() - perf.tOpen;
    return true;
  }
  function resumeIfAny() {
    if (!C()) return false;
    if (S && C().isActive(S) && root) return true;
    var st = store(); if (!st) return false;
    var s = C().load(st); if (!s) return false;
    S = s; X = SS() ? SS().byId(s.sid) : null; X0 = X; OP = { division: s.division, gender: s.gender, planId: s.planId }; summary = null;
    if (!X) X = { id: s.sid, name: s.name, group: s.group, parts: [] };
    ensureRoot();
    setScreen('<div class="sheet hr-screen hr-blank"></div>', "resume");
    var d = new Date(s.countAt || s.startedAt), st0 = s.steps[s.idx] || s.steps[0];
    modal({
      kicker: "BUỔI TẬP · " + divLabel(s).toUpperCase(), title: "Buổi tập đang dở",
      text: s.name + " · đang ở " + (s.phase === "count" ? "lúc đếm ngược" : "khối " + (s.idx + 1) + "/" + s.steps.length + " (" + stepName(st0) + ")") + " · bắt đầu lúc " + p2(d.getHours()) + ":" + p2(d.getMinutes()) +
        ". Đồng hồ vẫn tính theo giờ thật trong lúc app đóng" + (s.paused ? " (đang tạm dừng)." : " — khối có giờ đã tự chuyển."),
      buttons: [
        { label: "Tiếp tục", cls: "btn-primary", fn: function () { closeModal(); enterLive(true); } },
        { label: "Kết thúc & lưu", fn: function () { closeModal(); C().finishEarly(S, Date.now()); finish(); } },
        { label: "Bỏ buổi này", cls: "btn-outline is-danger", fn: function () { closeModal(); discard(); } }
      ],
      back: function () { closeModal(); close(); }
    });
    return true;
  }
  function isActive() { return !!(root && S && C() && C().isActive(S)); }
  function isOpen() { return !!root; }

  function startNow() {
    if (!X) return;
    perf.tStart = perfNow(); perf.tUi = 0; perf.t3d = 0;
    audio();                                   // mở khoá âm thanh trong cử chỉ bấm của người dùng (iOS)
    if (prefs.voice) { ttsSay(" ", true); pickVoice(); voiceLoad(); }
    S = C().create(X, { division: OP.division, gender: OP.gender, planId: OP.planId, paceSec: OP.paceSec, fill: SS().filler(OP.division, OP.gender) });
    C().begin(S, Date.now());
    try { if (typeof G.fkTrack === "function") G.fkTrack("hyrox_workout_start", { session_id: X.id, group: X.group, from: OP.from || "" }); } catch (e) { /* */ }
    enterLive(false);
  }

  function enterLive(resumed) {
    var evs = C().tick(S, Date.now());
    if (S.phase === "done") { finish(); return; }
    setScreen(liveHtml(), "live");
    lastIdx = -2; lastMode = "";
    bindHold(els.hold);
    render(); handle(resumed ? evs.map(function (e) { e.quiet = true; return e; }) : evs);
    update(); persist();
    if (timer) clearInterval(timer);
    timer = setInterval(onTick, 250);
    var raf = G.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () {
      if (!perf.tUi && perf.tStart) perf.tUi = perfNow() - perf.tStart;
      setTimeout(load3d, 60);           // 3D nạp SAU khi số đã vẽ
    });
    wakeOn();
    if (S.paused) showPause();
  }

  /* ---- vẽ theo bước ---- */
  function render() {
    if (screen !== "live" || !S) return;
    var c = C(), scr = root.querySelector(".hw-live");
    var st = c.cur(S), mode = S.phase === "count" ? "count" : st ? (st.t === "rest" ? "rest" : st.mode) : "count";
    if (S.idx !== lastIdx || mode !== lastMode || render.force) {
      render.force = false;
      if (scr) scr.setAttribute("data-mode", mode);
      if (mode === "count") {
        var f = S.steps[0];
        if (els.body) els.body.innerHTML = headHtml(f, "Chuẩn bị · khối đầu tiên") + nextHtml(S.steps[1], "Sau đó");
        setText("countS", "Chuẩn bị: " + stepName(f));
      } else if (els.body) els.body.innerHTML = bodyHtml(st);
      lastIdx = S.phase === "count" ? -1 : S.idx; lastMode = mode;
      if (els.count) els.count.hidden = mode !== "count";
      if (els.prog && !els.prog.firstChild) els.prog.innerHTML = SS().stripHTML(S.steps, { big: true }) + '<div class="hw-prog-l"><span data-el="progL">Khối 1/' + S.steps.length + '</span><span data-el="progR">0%</span></div>';
      cacheEls();
      paintStrip();
      chips();
      holdMode();
      showBanner();
      act3d();
    }
  }
  function paintStrip() {
    if (!els.prog) return;
    var segs = els.prog.querySelectorAll(".hxs-seg"), cur = S.phase === "count" ? -1 : S.idx, done = S.phase === "done";
    for (var i = 0; i < segs.length; i++) {
      var k = +segs[i].getAttribute("data-seg");
      segs[i].classList.toggle("is-done", done || k < cur);
      segs[i].classList.toggle("is-cur", k === cur);
    }
  }
  function chips() {
    var st = C().cur(S), nWork = S.steps.filter(function (s) { return s.t === "work"; }).length;
    if (!st) { setText("chip", "Chuẩn bị"); if (els.chip2) els.chip2.hidden = true; return; }
    if (st.t === "rest") setText("chip", "Nghỉ");
    else if (st.mode === "amrap") setText("chip", "AMRAP");
    else setText("chip", "Khối " + workNo(st) + "/" + nWork);
    var r = st.rounds > 1 ? (st.kind === "emom" ? "Phút " : st.kind === "ladder" ? "Bậc " : "Vòng ") + st.round + "/" + st.rounds : "";
    if (els.chip2) { els.chip2.hidden = !r; if (r) setText("chip2", r); }
  }
  function holdMode() {
    var b = els.hold; if (!b) return;
    var st = C().cur(S), mode = "hold", t, s;
    if (S.phase === "count") { mode = "off"; t = "CHUẨN BỊ"; s = "Bắt đầu sau 3 giây"; }
    else if (!st) { mode = "off"; t = "XONG"; s = ""; }
    else if (st.t === "rest") { mode = "tap"; t = "BỎ QUA NGHỈ"; s = "Chạm để vào khối tới ngay"; }
    else if (st.mode === "goal") { t = "GIỮ ĐỂ XONG KHỐI"; s = "Nhấn giữ khi làm xong " + tgtText(st.target); }
    else if (st.mode === "time") { t = "TỰ CHUYỂN KHI HẾT GIỜ"; s = "Giữ để xong sớm"; }
    else if (st.mode === "emom") { if (S.emomDone) { mode = "off"; t = "ĐANG NGHỈ TỚI HẾT PHÚT"; s = "Phút sau tự bắt đầu"; } else { t = "GIỮ KHI XONG"; s = "Phần còn lại của phút là nghỉ"; } }
    else if (st.mode === "amrap") { var a = S.am || { bi: 0 }, bl = st.blocks[a.bi] || {}; t = "GIỮ ĐỂ XONG KHỐI"; s = "Đang làm: " + (bl.name || bl.key) + " · " + tgtText(bl.target); }
    b.setAttribute("data-mode", mode); b.setAttribute("data-kind", st ? typeOf(st) : "count");
    setText("holdT", t); setText("holdS", s);
  }

  function update() {
    if (screen !== "live" || !S) return;
    var c = C(), now = Date.now();
    setText("total", c.fmt(c.totalMs(S, now) / 1000));
    if (S.phase === "count") { var l = c.countLeft(S, now); setText("countN", String(Math.max(1, Math.ceil(l / 1000)))); return; }
    var st = c.cur(S); if (!st) return;
    var rem = c.remainMs(S, now);
    if (st.mode === "goal") setText("clock", c.fmt(c.stepMs(S, now) / 1000));
    else {
      setText("clock", c.fmtDown(rem));
      if (els.ring) { var pr = 1 - rem / (st.dur * 1000); els.ring.style.transform = "scaleX(" + Math.max(0, Math.min(1, pr)).toFixed(3) + ")"; }
      if (els.clock) { var low = rem <= 10000; if (els.clock._low !== low) { els.clock._low = low; els.clock.parentNode.classList.toggle("is-low", low); } }
    }
    if (st.mode === "emom") setText("emomW", S.emomDone ? c.fmt(S.emomDone / 1000) : c.fmt(c.stepMs(S, now) / 1000));
    if (st.mode === "amrap" && S.am) {
      setText("amR", String(S.am.rounds)); setText("amB", "+ " + S.am.bi + "/" + st.blocks.length + " khối");
      if (els.amHead && els.amHead._bi !== S.am.bi) {
        els.amHead._bi = S.am.bi;
        var b = st.blocks[S.am.bi] || {};
        els.amHead.innerHTML = headHtml({ t: "work", bt: b.bt, key: b.key, name: b.name, target: b.target, load: b.load, i: st.i, note: "" }, "AMRAP · vòng " + (S.am.rounds + 1) + " · khối " + (S.am.bi + 1) + "/" + st.blocks.length);
        var rows = root.querySelectorAll(".hw-am-row");
        for (var i = 0; i < rows.length; i++) rows[i].classList.toggle("is-cur", i === S.am.bi);
        holdMode(); act3d();
      }
    }
    var p = c.progress(S, now);
    setText("progL", st.t === "rest" ? "Nghỉ · bước " + (S.idx + 1) + "/" + S.steps.length : "Bước " + (S.idx + 1) + "/" + S.steps.length);
    setText("progR", Math.round(p * 100) + "%");
    if (banner && (!S.undo || now > S.undo.until)) hideBanner();
  }

  function onTick() {
    if (!S || screen !== "live") return;
    var evs = C().tick(S, Date.now());
    if (evs.length) handle(evs);
    if (S.phase === "done") { finish(); return; }
    render();                                  // so khớp bước đang vẽ (rẻ: chỉ vẽ lại khi bước / chế độ đổi)
    update();
    if (++tickN % 12 === 0) { persist(); watch3d(); }
  }
  /** sự kiện của lõi → âm thanh / rung / vẽ lại */
  function handle(evs) {
    var redraw = false;
    evs.forEach(function (e) {
      if (e.type === "cue") {
        if (!e.quiet) { beep(e.end ? 660 : 880, 0.12); say(String(e.n), true, ["n" + e.n], true); vib(30); }
      } else if (e.type === "go") { redraw = true; if (!e.quiet) { beep(1320, 0.45); vib([60, 40, 60]); say("Bắt đầu", true, ["go"], true); } }
      else if (e.type === "ten") { if (!e.quiet) { beep(990, 0.08, 2, 0.06); say("Còn 10 giây", false, ["ten_left"], true); } }
      else if (e.type === "step") { redraw = true; }
      else if (e.type === "work") { redraw = true; if (!e.quiet) announce(S.steps[e.step]); }
      else if (e.type === "rest") { redraw = true; if (!e.quiet) { var st = S.steps[e.step], nw = C().nextWork(S); beep(520, 0.25); vib(40); say("Nghỉ " + tgtSpeech(st.target) + (nw ? ". Tiếp theo: " + stepName(nw) + " " + tgtSpeech(nw.target) : ""), true, nw ? ["rest", "next", nw.key] : ["rest"], false); } }
      else if (e.type === "done") { redraw = true; }
    });
    if (redraw && S.phase !== "done") render();
  }
  function announce(st) {
    if (!st) return;
    var pre = st.kind === "emom" ? "Phút " + st.round + ". " : st.mode === "amrap" ? "AMRAP " + Math.round(st.dur / 60) + " phút. " : "";
    var name = st.mode === "amrap" ? (st.blocks[0] && st.blocks[0].name) || "" : stepName(st);
    var tg = st.mode === "amrap" ? tgtSpeech(st.blocks[0] && st.blocks[0].target) : tgtSpeech(st.target);
    beep(1100, 0.18); vib(25);
    say(pre + name + (tg ? ", " + tg : ""), true, [st.mode === "amrap" ? (st.blocks[0] && st.blocks[0].key) : st.key], !pre && !tg);
  }

  function showBanner() {
    var b = els.banner; if (!b) return;
    if (!banner || !S.undo) { b.hidden = true; return; }
    b.innerHTML = bannerHtml(banner.info); b.hidden = false;
    var bar = b.querySelector(".hr-banner-bar"), left = Math.max(0, S.undo.until - Date.now());
    if (bar) bar.style.animationDuration = left + "ms";
  }
  function hideBanner() { banner = null; if (S) S.undo = S.undo && Date.now() <= S.undo.until ? S.undo : null; if (els.banner) els.banner.hidden = true; }

  /* ---- hành động ---- */
  function readVal() { var i = root && root.querySelector('[data-in="val"]'); if (i && i.value !== "") C().setValue(S, i.value); }
  function completeNow() {
    if (!S || S.paused || S.phase !== "live") return;
    readVal();
    var st = C().cur(S), info = C().complete(S, Date.now());
    if (!info) return;
    banner = { info: info };
    vib([25, 40, 25]);
    if (info.type === "step") {
      if (S.phase === "done") { finish(); return; }
      var nx = C().cur(S);
      if (nx && nx.t === "rest") { beep(520, 0.25); say("Nghỉ " + tgtSpeech(nx.target), true, ["rest"], false); } else announce(nx);
      render.force = true; render();
    } else if (info.type === "emom") { beep(700, 0.15); say("Tốt. Nghỉ " + info.restSec + " giây", true, ["great", "rest"], false); holdMode(); showBanner(); act3d(); }
    else if (info.type === "amrap") { beep(info.round ? 1250 : 900, 0.15); if (info.round) say("Vòng " + info.rounds, true, ["keep_pace"], false); else { var b = st.blocks[S.am.bi]; if (b) say(b.name + ", " + tgtSpeech(b.target), true, [b.key], false); } if (els.amHead) els.amHead._bi = -1; update(); showBanner(); }
    update(); persist();
  }
  function doUndo() {
    if (!S) return;
    if (C().undo(S, Date.now())) {
      banner = null; render.force = true; lastIdx = -2; render(); if (els.amHead) els.amHead._bi = -1; update(); persist();
      toast("Đã hoàn tác — đồng hồ vẫn chạy tiếp");
    } else hideBanner();
  }
  function showPause() {
    if (!S) return;
    C().pause(S, Date.now()); persist(); update(); pause3d(); hush();
    var c = C(), st = c.cur(S);
    modal({
      kicker: "ĐÃ TẠM DỪNG", title: c.fmt(c.totalMs(S) / 1000), big: true,
      text: (S.phase === "count" ? "Chưa bắt đầu" : "Bước " + (S.idx + 1) + "/" + S.steps.length + " · " + stepName(st || {})) + " · đồng hồ đang đứng. Khối có giờ sẽ tính tiếp từ chỗ dừng.",
      cls: "is-pause",
      buttons: [
        { label: "Tiếp tục", cls: "btn-primary", fn: resumeRun },
        { label: "Kết thúc & lưu", fn: function () { confirmEnd(true); } },
        { label: "Bỏ buổi này", cls: "btn-outline is-danger", fn: function () { confirmEnd(false); } }
      ],
      back: resumeRun
    });
  }
  function resumeRun() { closeModal(); if (S) { C().resume(S, Date.now()); persist(); update(); pause3d(); wakeOn(); } }
  /* S (v113): sheet video hướng dẫn. Màn chơi: mở → TẠM DỪNG buổi (đồng hồ đứng, nhân vật 3D dừng, tắt giọng); đóng → chạy tiếp từ chỗ dừng.
     Đang tạm dừng sẵn (người dùng bấm) thì không tự chạy lại. Màn giới thiệu: chỉ mở/đóng. */
  var vidPaused = false;
  function openVideo(k) {
    var p = String(k || "").split("|"), ref = SS() && SS().videoRef ? SS().videoRef(p[0], p[1], p[2] || "") : null;
    if (!ref) return;
    vidPaused = false;
    if (screen === "live" && S && C().isActive(S) && !S.paused) { C().pause(S, Date.now()); persist(); update(); pause3d(); hush(); vidPaused = true; }
    var body = (SS().videoHTML && SS().videoHTML(ref)) || '<p class="small-note">Chưa có video cho bài này.</p>';
    modal({
      kicker: "VIDEO HƯỚNG DẪN", title: ref.name, cls: "is-video",
      text: vidPaused ? "Buổi tập đang tạm dừng trong lúc xem video — đóng video để tập tiếp, đồng hồ chạy lại từ chỗ dừng." : "",
      html: '<div class="hx-vid-body">' + body + '</div>',
      buttons: [{ label: vidPaused ? "Đóng video & tập tiếp" : "Đóng", cls: "btn-primary", fn: closeVideo }],
      back: closeVideo
    });
  }
  function closeVideo() { var was = vidPaused; vidPaused = false; closeModal(); if (was && S && C().isActive(S)) { C().resume(S, Date.now()); persist(); update(); pause3d(); wakeOn(); } }
  function confirmEnd(keep) {
    modal({
      title: keep ? "Kết thúc buổi tập?" : "Bỏ buổi tập?",
      text: keep ? "Phần đã làm (" + S.res.length + "/" + S.steps.length + " bước) được lưu vào lịch sử Hyrox. Buổi dở không tính kỷ lục buổi." : "Toàn bộ thời gian của buổi này sẽ bị xoá và không lưu lại.",
      buttons: [
        keep ? { label: "Kết thúc & lưu", cls: "btn-primary", fn: function () { closeModal(); if (S.phase === "count") { discard(); return; } C().finishEarly(S, Date.now()); finish(); } }
             : { label: "Bỏ buổi này", cls: "btn-primary", fn: function () { closeModal(); discard(); } },
        { label: "Quay lại", fn: function () { showPause(); } }
      ],
      back: function () { showPause(); }
    });
  }
  function discard() { C().clear(store()); S = null; close(); }

  /* ---- kết thúc + lưu ---- */
  function finish() {
    stopLive();
    var res = C().buildResult(S), extra = saveResult(res);
    C().clear(store());
    summary = { res: res, extra: extra };
    ensureRoot();
    setScreen(summaryHtml(res, extra), "summary");
    vib([60, 80, 60, 80, 120]); beep(1320, 0.2, 3, 0.1);
    say(res.partial ? "Đã lưu buổi tập." : "Hoàn thành! " + (extra.newBest ? "Kỷ lục buổi mới." : extra.newStations && extra.newStations.length ? "PB trạm mới." : "Tuyệt vời."), true, res.partial ? ["done"] : ["finish", "great"], false);
  }
  function saveResult(res) {
    var extra = { savedTo: "local", id: null, prevSec: 0, prevRounds: 0, newBest: false, newStations: [], runNew: false, predictBefore: 0, predictAfter: 0 };
    try {
      if (HX() && typeof HX().saveWorkoutResult === "function") {
        extra.id = HX().saveWorkoutResult(res); extra.savedTo = "history";
        var ls = HX().lastWorkoutSummary;
        if (ls) { extra.prevSec = ls.prevSec || 0; extra.prevRounds = ls.prevRounds || 0; extra.newBest = !!ls.newBest; extra.newStations = (ls.newPB && ls.newPB.stations) || []; extra.runNew = !!(ls.newPB && ls.newPB.run && res.test && res.test.kind === "run"); extra.predictBefore = ls.predictBefore || 0; extra.predictAfter = ls.predictAfter || 0; }
      }
    } catch (e) { if (G.console) console.warn("FKHyroxWorkout: lưu lỗi", e); }
    return extra;
  }
  function share() {
    if (!summary) return;
    try { if (HX() && typeof HX().shareWorkout === "function") { HX().shareWorkout(summary.extra.id, summary.res); return; } } catch (e) { /* */ }
    toast("Thiết bị này chưa hỗ trợ chia sẻ");
  }

  function stopLive() {
    if (timer) { clearInterval(timer); timer = 0; }
    wakeOff(); dispose3d(); banner = null; hush();
  }
  function close() {
    stopLive();
    closeModal();
    if (root) { root.remove(); root = null; }
    if (bound) { bound = false; document.removeEventListener("visibilitychange", onVis); document.removeEventListener("keydown", onDocKey); G.removeEventListener("pagehide", persist); }
    screen = ""; els = {}; summary = null;
    if (S && !C().isActive(S)) S = null;
    try { if (actx && actx.close) actx.close(); } catch (e) { /* */ } actx = null;
    try { document.documentElement.classList.remove("hr-open"); } catch (e) { /* */ }
    try { document.dispatchEvent(new CustomEvent("fk:hyrox-workout-closed")); } catch (e2) { /* */ }
  }
  function persist() { if (S && C() && C().isActive(S)) C().save(store(), S, Date.now()); }

  /* ---- sự kiện ---- */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null; if (!t || !root.contains(t)) return;
    act(t.getAttribute("data-act"), t.getAttribute("data-k"));
  }
  function act(a, k) {
    if (a === "start") startNow();
    else if (a === "close") close();
    else if (a === "pause") showPause();
    else if (a === "video") openVideo(k);
    else if (a === "undo") doUndo();
    else if (a === "voice") { prefs.voice = !prefs.voice; prefs.beep = prefs.voice; savePrefs(); if (!prefs.voice) hush(); else { audio(); voiceLoad(); say("Đã bật giọng đọc", true, ["voice_on"], true); } refreshToggles(); }
    else if (a === "no3d") { prefs.no3d = !prefs.no3d; savePrefs(); refreshToggles(); }
    else if (a === "nomach" && X0) { var need = SS().needsOf(X0), eq = equipNow(), all = need.every(function (n) { return eq[n] === false; }), pt = {}; need.forEach(function (n) { pt[n] = all; }); setEquip(pt); toast(all ? "Dùng máy như buổi gốc" : "Đã đổi sang bài thay thế khi không có máy", "swap_horiz"); }
    else if (a === "equip" && k) { var e2 = equipNow(), p2_ = {}; p2_[k] = e2[k] === false; setEquip(p2_); }
    else if (a === "preset" && k) { setPreset(k); toast("Dụng cụ: " + (((G.FKHyroxEx && G.FKHyroxEx.PRESETS) || []).filter(function (p) { return p.id === k; })[0] || { label: k }).label, "swap_horiz"); }
    else if (a === "swapblk" && k) openSwap(k);
    else if (a === "swappick" && k) { var kk = String(k).split("|"); pickSwap(kk[0], kk[1]); }
    else if (a === "modal") { var f = modalActs && modalActs[k]; if (f) f(); }
    else if (a === "share") share();
    else if (a === "done") { S = null; close(); }
  }
  function refreshToggles(quiet) {
    if (screen === "intro" && X) { var sc = root.querySelector(".hr-screen"), top = sc ? sc.scrollTop : 0; setScreen(introHtml(X, OP), "intro"); var s2 = root.querySelector(".hr-screen"); if (s2) s2.scrollTop = top; return; }
    var b = root.querySelectorAll(".hw-voice");
    for (var i = 0; i < b.length; i++) { b[i].innerHTML = ms(prefs.voice ? "volume_up" : "volume_off"); b[i].setAttribute("aria-pressed", prefs.voice); b[i].setAttribute("aria-label", prefs.voice ? "Tắt giọng đọc" : "Bật giọng đọc"); }
    toast(prefs.voice ? "Đã bật giọng đọc" : "Đã tắt giọng đọc & bíp");
  }
  function onInput(e) {
    var t = e.target, k = t && t.getAttribute && t.getAttribute("data-in"); if (!k || !S) return;
    if (k === "val") { t.value = String(t.value).replace(/[^\d]/g, ""); var r = C().setValue(S, t.value); if (e.type === "change" && r != null) t.value = r; persist(); }
  }
  function onDocKey(e) {
    if (e.key !== "Escape" || !root) return;
    var sb = document.getElementById("sheet-backdrop");
    if (sb && sb.classList && sb.classList.contains("open")) return;
    onBack();
  }
  function onVis() {
    if (!root || !S) return;
    if (document.hidden) { persist(); pause3d(); }
    else { if (screen === "live") { onTick(); wakeOn(); } pause3d(); }
  }

  /* ---- nút GIỮ (như thanh hiệp / màn race) ---- */
  function bindHold(btn) {
    if (!btn) return;
    var t0 = 0, raf = 0, to = 0, active = false, firedAt = 0, idxAtDown = -1;
    var guard = btn._hxGuard || (btn._hxGuard = (HX() && HX().holdGuard ? HX().holdGuard() : null));   // v115 (QA Q3): chống bấm xuyên sau khi giữ xong
    var rafFn = G.requestAnimationFrame ? G.requestAnimationFrame.bind(G) : function (f) { return setTimeout(f, 16); };
    var cafFn = G.cancelAnimationFrame ? G.cancelAnimationFrame.bind(G) : clearTimeout;
    function setP(p) { btn.style.setProperty("--p", p.toFixed(3)); }
    function step() { if (!active) return; setP(Math.min(1, (perfNow() - t0) / HOLD_MS)); raf = rafFn(step); }
    function down(e) {
      if (btn.getAttribute("data-mode") !== "hold" || active || !S || S.paused) return;
      if (e && e.button > 0) return;
      if (guard && guard.blocked()) return;
      active = true; idxAtDown = S.idx + ":" + (S.am ? S.am.bi + "/" + S.am.rounds : "") + ":" + S.emomDone; t0 = perfNow(); btn.classList.add("is-holding"); btn.classList.remove("is-short");
      try { if (e && e.pointerId != null && btn.setPointerCapture) btn.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      vib(12);
      to = setTimeout(fire, HOLD_MS); step();
    }
    function end() { active = false; clearTimeout(to); cafFn(raf); btn.classList.remove("is-holding"); }
    function fire() {
      if (!active) return;
      var key = S ? S.idx + ":" + (S.am ? S.am.bi + "/" + S.am.rounds : "") + ":" + S.emomDone : "";
      if (!S || key !== idxAtDown || btn.getAttribute("data-mode") !== "hold") { end(); setP(0); firedAt = perfNow(); if (guard) guard.fired(); return; }   // khối đã tự chuyển trong lúc giữ
      end(); setP(0); firedAt = perfNow();
      if (guard) guard.fired();   // ngón tay còn trên nút: lần thả + click kế tiếp KHÔNG được bấm nút mới hiện ra (BỎ QUA NGHỈ)
      btn.classList.add("is-fired"); setTimeout(function () { btn.classList.remove("is-fired"); }, 400);
      completeNow();
    }
    function up() { if (!active) return; end(); setP(0); btn.classList.add("is-short"); setTimeout(function () { btn.classList.remove("is-short"); }, 900); }
    function tap() { if (btn.getAttribute("data-mode") === "tap" && !(guard && guard.blocked()) && perfNow() - firedAt > 600) completeNow(); }
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", function (e) { if (!btn.hasPointerCapture || !btn.hasPointerCapture(e.pointerId)) up(); });
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    btn.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); if (btn.getAttribute("data-mode") === "tap") tap(); else down(null); } });
    btn.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") up(); });
    btn.addEventListener("click", tap);
  }

  /* ---- giữ màn hình sáng ---- */
  function wakeOn() {
    try {
      if (wake || wakeAsk || !navigator.wakeLock || document.hidden) return;
      wakeAsk = true;
      navigator.wakeLock.request("screen").then(function (w) {
        wakeAsk = false; wake = w; if (screen !== "live") { wakeOff(); return; }
        w.addEventListener("release", function () { if (wake === w) wake = null; });
      }, function () { wakeAsk = false; });
    } catch (e) { wakeAsk = false; }
  }
  function wakeOff() { try { if (wake) { var w = wake; wake = null; w.release(); } } catch (e) { /* */ } }

  /* =====================================================================
     3D — nạp lười, không chặn UI (cùng engine + three.js với màn race)
     ===================================================================== */
  function threeBase() { return G.FK_HYROX_THREE_BASE || (BASE + "hyrox/vendor/three/"); }
  function runBase() { return G.FK_HYROX_RUN_BASE || (BASE + "hyrox/run3d/"); }
  function hide3d(why) { hxOff = true; var st = els.stage; if (st) st.classList.add("is-off"); if (els.view) els.view.innerHTML = ""; perf.off = why || "off"; }
  function canWebgl2() { try { var c = document.createElement("canvas"); var gl = c.getContext("webgl2"); if (!gl) return false; var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return true; } catch (e) { return false; } }
  function weakDevice() {
    try { if (prefs.no3d || G.FK_HYROX_NO_3D) return true; if (navigator.deviceMemory && navigator.deviceMemory < 2) return true; if (navigator.connection && navigator.connection.saveData) return true; } catch (e) { /* */ }
    return false;
  }
  function quality3d() {
    if (G.FK_HYROX_QUALITY) return G.FK_HYROX_QUALITY;
    try { if ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return "low"; } catch (e) { /* */ }
    return "auto";
  }
  function ensureImportMap() {
    if (document.querySelector('script[type="importmap"]')) return;
    var s = document.createElement("script"); s.type = "importmap";
    var b = threeBase();
    s.textContent = JSON.stringify({ imports: { "three": b + "three.module.min.js", "three/addons/": b + "addons/" } });
    document.head.appendChild(s);
  }
  function load3d() {
    if (hx || hxLoading || screen !== "live" || !S) return;
    if (hxOff) { hide3d(perf.off); return; }
    if (weakDevice()) { hide3d(prefs.no3d ? "user-off" : "weak"); return; }
    if (!canWebgl2()) { hide3d("no-webgl2"); return; }
    hxLoading = true;
    var token = ++hxToken, view = els.view, p;
    try { ensureImportMap(); p = import(runBase() + "hyrox-run3d.js?v=t6.3"); } catch (e) { p = Promise.reject(e); }
    p.then(function (mod) {
      if (token !== hxToken || screen !== "live" || !S) return null;
      var H = mod.HyroxRun3D || mod.default;
      /* env:'box' = bối cảnh "Box tập" của T1; engine cũ bỏ qua khoá lạ → nhà thi đấu mặc định */
      return H.create(view, { assetBase: runBase(), env: "box", gender: S.gender === "female" ? "f" : "m", quality: quality3d(), fx: false, leg: 0, speedFactor: 1.25, autoStart: false, activity: "rest", move: false });
    }).then(function (inst) {
      hxLoading = false;
      if (!inst) return;
      if (token !== hxToken || screen !== "live" || !S) { try { inst.dispose(); } catch (e) { /* */ } return; }
      hx = inst; hxAct = "";
      hxApi = typeof inst.setActivity === "function" ? "activity" : "legacy";
      perf.api = hxApi;
      if (perf.tStart && !perf.t3d) perf.t3d = perfNow() - perf.tStart;
      if (els.stage) els.stage.classList.add("is-ready");
      act3d(); pause3d();
    }).catch(function (e) {
      hxLoading = false;
      if (token !== hxToken) return;
      if (G.console) console.info("FKHyroxWorkout: ẩn khung 3D —", e && e.message ? e.message : e);
      hide3d("load-error");
    });
  }
  /** khoá hoạt động 3D của trạng thái hiện tại */
  function wantAct() {
    if (!S || S.phase !== "live") return "rest";
    var st = C().cur(S); if (!st || st.t === "rest") return "rest";
    if (st.mode === "emom" && S.emomDone) return "rest";
    var key = st.key, anim = st.anim;
    if (st.mode === "amrap" && S.am) { var b = st.blocks[S.am.bi] || {}; key = b.key; anim = undefined; }
    if (anim === undefined) { var e = SS() && SS().exInfo(key); anim = e ? e.anim : null; }
    return anim || null;                    // null = bài chưa có clip
  }
  var supported = null;
  function act3d() {
    var a = wantAct();
    if (els.noclip) els.noclip.hidden = !(hx && a === null) && !(hx && hxApi === "legacy" && a && a !== "run" && a !== "walk" && a !== "rest" && ST_KEYS.indexOf(a) < 0);
    if (!hx) return;
    try {
      if (hxApi === "activity") {
        if (supported == null) { try { supported = hx.getActivities ? hx.getActivities() : null; } catch (e) { supported = null; } }
        var k = a || "rest";
        if (supported && supported.indexOf && supported.indexOf(k) < 0) { if (els.noclip) els.noclip.hidden = k === "rest"; k = "rest"; }
        if (k === hxAct) return;
        hxAct = k;
        hx.setActivity(k, { move: k !== "rest" });
        if (k === "run" && hx.setRunSpeedFactor) hx.setRunSpeedFactor(1.25);
        if (k === "walk" && hx.setRunSpeedFactor) hx.setRunSpeedFactor(0.8);
        return;
      }
      /* engine cũ: chạy = chặng chạy, trạm = đúng trạm (setLeg), nghỉ/bài không có clip = đứng chờ ở vạch xuất phát */
      var want = a === "run" || a === "walk" ? "run" : ST_KEYS.indexOf(a) >= 0 ? a : "idle";
      if (want === hxAct || hxBusy) return;
      hxAct = want;
      var leg = want === "run" ? 2 : want === "idle" ? 0 : ST_KEYS.indexOf(want) * 2 + 1;
      hxBusy = true;
      Promise.resolve(hx.setLeg(leg)).then(function () {
        hxBusy = false;
        try { if (hx && want === "run") hx.setRunSpeedFactor(a === "walk" ? 0.7 : 1.25); } catch (e) { /* */ }
        if (hx && wantKey() !== hxAct) { act3d(); }
        pause3d();
      }, function () { hxBusy = false; });
    } catch (e) { if (G.console) console.warn("FKHyroxWorkout 3D:", e); }
  }
  function wantKey() { var a = wantAct(); return a === "run" || a === "walk" ? "run" : ST_KEYS.indexOf(a) >= 0 ? a : "idle"; }
  function pause3d() {
    if (!hx) return;
    try { if (document.hidden || (S && S.paused) || screen !== "live") hx.pause(); else hx.resume(); } catch (e) { /* */ }
  }
  function watch3d() {
    if (!hx || document.hidden || (S && S.paused)) return;
    try {
      var s = hx.getState().stats; perf.fps = Math.round(s.fpsAvg || s.fps || 0);
      if (s.fpsAvg > 0 && s.fpsAvg < 14) { watch3d.low = (watch3d.low || 0) + 1; if (watch3d.low >= 3) { dispose3d(); hide3d("slow"); } } else watch3d.low = 0;
    } catch (e) { /* */ }
  }
  function dispose3d() {
    hxToken++; hxLoading = false; hxBusy = false; hxAct = ""; supported = null;
    if (hx) { try { hx.dispose(); } catch (e) { /* */ } hx = null; }
    if (els.view) els.view.innerHTML = "";
  }

  G.FKHyroxWorkout = {
    open: open, resumeIfAny: resumeIfAny, isOpen: isOpen, isActive: isActive, close: close,
    /* dùng cho test / đo */
    _html: { intro: introHtml, live: liveHtml, body: bodyHtml, summary: summaryHtml },
    _state: function () { return S; }, _x: function () { return X; }, _perf: perf, _hx: function () { return hx; }, _prefs: function () { return prefs; },
    _complete: completeNow, _tick: onTick, _act: act, _modal: function () { return modalEl; }, _closeVideo: closeVideo,
    _voice: { route: voiceRoute, say: say, load: voiceLoad, state: function () { return { st: VO.st, items: VO.meta ? Object.keys(VO.meta.items).length : 0, playing: VO.q.length }; } }
  };
})();
