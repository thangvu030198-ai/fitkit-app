/* =========================================================================
   hyrox/hyrox-race.js — MÀN MÔ PHỎNG RACE (bộ môn Hyrox), toàn màn hình
   Cần nạp trước: hyrox/hyrox-race-core.js (window.FKHyroxRaceCore) + hyrox/hyrox-race.css
   Cửa vào: window.FKHyroxRace = { open(opts), resumeIfAny(), isActive(), close() }
     opts = { division, gender, targetSec, planId }  (thiếu → FKHyrox.getProfile() → Open Nam 1:30:00)
   4 màn: chọn cách đo → đang chạy 1 km → vào trạm → tổng kết.
   Khung 3D (three.js ở hyrox/vendor + engine chạy vô tận hyrox/run3d/hyrox-run3d.js) nạp LƯỜI sau khi số đã chạy;
   không có WebGL / nạp lỗi / máy yếu → ẩn khung, mọi thứ khác vẫn chạy.
   Đồng hồ + nhịp tim: chỉ nhãn "Sắp ra mắt", không có nút kết nối.
   ========================================================================= */
(function () {
  "use strict";
  var G = window;
  if (G.FKHyroxRace) return;

  var SELF = (document.currentScript && document.currentScript.src) || "";
  var BASE = SELF ? SELF.replace(/hyrox\/hyrox-race\.js.*$/, "") : "";
  var PREF_KEY = "fk_hyrox_race_prefs_v1";
  var LOCAL_RESULTS = "fk_hyrox_race_results_v1";
  var HOLD_MS = 1000;

  function C() { return G.FKHyroxRaceCore; }
  function store() { try { return G.localStorage; } catch (e) { return null; } }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function p2(n) { return (n < 10 ? "0" : "") + n; }
  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) { /* */ } }
  function perfNow() { return G.performance && performance.now ? performance.now() : Date.now(); }

  /* ---------------- trạng thái module ---------------- */
  var S = null;            // trạng thái race (core)
  var root = null, screen = "", els = {};
  var timer = 0, tickN = 0, lastMode = "", lastLegShown = -1;
  var hx = null, hxLoading = false, hxOff = false, hxBusy = false, hxToken = 0, inRec = false;
  var wake = null, gpsId = null, gpsErr = "";
  var banner = null;       // {info, until}
  var perf = { tStart: 0, tUi: 0, t3d: 0, fps: 0 };
  var bound = false, summary = null;

  /* ---------------- biểu tượng ---------------- */
  var SV = '<svg class="hr-ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';
  var IC = {   /* nét 24×24 stroke 1.8 như bộ icon nét của app (icons.js · FK_LINE) */
    watch: SV + '<rect x="7" y="6" width="10" height="12" rx="3"/><path d="M9 6l1-3h4l1 3M9 18l1 3h4l1-3M12 10v3l2 1"/></svg>',
    outdoor: SV + '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0113 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/></svg>',
    treadmill: SV + '<circle cx="13.5" cy="4.5" r="1.7"/><path d="M8 10.5l3.2-2.3 2.6 1.3 1.4 2.5 2.8.8M11.2 8.2l-1 4.3 2.8 2.2.5 3.3M10.2 12.5L8.5 15.5 5.5 16.5"/><path d="M3 20.5h18"/></svg>',
    laps: SV + '<rect x="3" y="7" width="18" height="10" rx="5"/><path d="M9 12h6"/></svg>',
    pause: SV + '<path d="M9 6v12M15 6v12"/></svg>',
    arrow: SV + '<path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    check: SV + '<path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    play: SV + '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l5.5-3.5z"/></svg>'
  };

  /* =====================================================================
     HTML (hàm thuần → test được không cần DOM)
     ===================================================================== */
  function methodDesc(id) {
    if (id === "watch") return "Tự phát hiện xong 1 km từ cổ tay.";
    if (id === "outdoor") return "GPS điện thoại tự đo 1 km. Nút “Xong 1 km” chỉ để dự phòng.";
    if (id === "treadmill") return "Nhìn km trên máy, đủ 1 km thì giữ nút. Hoặc nhập tốc độ để app tự chuyển chặng.";
    return "Sân, phòng gym. Nhập độ dài 1 vòng, chạm mỗi lần qua vạch.";
  }
  function kmhHint(kmh) {
    var c = C(), sec = c.treadmillSecPerKm(kmh);
    return sec ? "km/h → 1 km ≈ " + c.fmt(Math.round(sec)) : "km/h · để trống = tự giữ nút";
  }
  function lapHint(s) { var n = Math.max(1, Math.ceil(1000 / s.lapLenM)); return "m → " + n + " vòng ≈ 1 km"; }

  function optionsHtml(s) {
    var c = C();
    return c.METHOD_ORDER.map(function (id) {
      var m = c.METHODS[id], on = s.method === id, h = "";
      if (m.locked) {
        /* ĐỒNG HỒ: chưa tích hợp → thẻ mờ + nhãn, KHÔNG có nút kết nối */
        return '<div class="list-item hr-opt is-soon" data-act="soon" role="button" aria-disabled="true" tabindex="0">' + IC.watch +
          '<div class="info"><div class="name">' + esc(m.name) + '</div><div class="meta">' + esc(methodDesc(id)) + '</div></div>' +
          '<span class="soon-badge">Sắp ra mắt</span></div>';
      }
      if (on && id === "treadmill") {
        h = '<div class="hr-opt-extra"><label for="hrKmh">Tốc độ máy (không bắt buộc)</label><div class="hr-in-row">' +
          '<input id="hrKmh" class="hr-in" data-in="kmh" type="text" inputmode="decimal" maxlength="4" placeholder="12.0" autocomplete="off" value="' + (s.treadmillKmh > 0 ? esc(s.treadmillKmh.toFixed(1)) : "") + '">' +
          '<span class="hr-in-hint" data-el="kmhHint">' + esc(kmhHint(s.treadmillKmh)) + '</span></div></div>';
      } else if (on && id === "laps") {
        h = '<div class="hr-opt-extra"><label for="hrLap">Độ dài 1 vòng</label><div class="hr-in-row">' +
          '<input id="hrLap" class="hr-in" data-in="lap" type="text" inputmode="numeric" maxlength="4" placeholder="200" autocomplete="off" value="' + esc(s.lapLenM) + '">' +
          '<span class="hr-in-hint" data-el="lapHint">' + esc(lapHint(s)) + '</span></div></div>';
      } else if (on && id === "outdoor") {
        h = '<div class="hr-opt-extra"><span class="hr-in-hint">App sẽ xin quyền vị trí khi bắt đầu. Tín hiệu yếu thì giữ nút để xong 1 km.</span></div>';
      }
      return '<div class="list-item hr-opt' + (on ? " is-on" : "") + '" data-act="method" data-method="' + id + '" role="button" aria-pressed="' + on + '" tabindex="0">' + IC[id] +
        '<div class="info"><div class="name">' + esc(m.name) + (on ? '<span class="pill hr-on-pill">Đang chọn</span>' : '') + '</div><div class="meta">' + esc(methodDesc(id)) + '</div>' + h + '</div></div>';
    }).join("");
  }
  function backBtn(act, label) {
    return '<button type="button" class="sess-back" data-act="' + act + '" aria-label="' + esc(label || "Quay lại") + '"><span class="material-symbols-rounded">arrow_back</span>Quay lại</button>';
  }
  function eyebrow(division, gender, more) {
    return '<div class="hero-eyebrow">MÔ PHỎNG RACE · ' + esc(C().divisionLabel(division, gender)) + (more ? ' · ' + esc(more) : '') + '</div>';
  }

  function setupHtml(s) {
    var c = C();
    return '<div class="sheet hr-screen hr-setup">' +
      '<div class="hr-top">' + backBtn("close") + '</div>' +
      '<div class="hr-headline">' + eyebrow(s.division, s.gender) +
      '<h2 class="hr-title">Hôm nay bạn chạy ở đâu?</h2>' +
      '<p class="small-note">App dùng lựa chọn này để biết khi nào bạn xong mỗi 1 km. Mục tiêu ' + esc(c.fmt(s.targetSec, true)) + '.</p></div>' +
      '<div class="hr-opts" data-el="opts">' + optionsHtml(s) + '</div>' +
      '<div class="sf-bar hr-bar"><button type="button" class="btn btn-primary btn-block" data-act="start"><span class="material-symbols-rounded">play_arrow</span>Bắt đầu</button></div>' +
      '</div>';
  }

  function liveHtml() {
    return '<div class="sheet hr-screen hr-live" data-mode="run">' +
      '<div class="hr-top">' + backBtn("pause", "Quay lại — tạm dừng buổi mô phỏng") +
      '<button type="button" class="icon-btn hr-pause" data-act="pause" aria-label="Tạm dừng">' + IC.pause + '</button></div>' +
      '<div class="list-item hr-banner" data-el="banner" hidden></div>' +
      '<div class="hr-clock"><span class="hr-lbl">Tổng thời gian</span><span class="hr-total" data-el="total">0:00</span></div>' +
      '<div class="hr-stage" data-el="stage"><div class="hr-3d" data-el="view"></div>' +
      '<div class="hr-stage-load" data-el="load"><i></i><span>Đang tải đường chạy 3D…</span></div>' +
      '<div class="hr-chips"><span class="pill is-main" data-el="chip">Km 1/8</span><span class="pill" data-el="chip2" hidden></span></div></div>' +
      '<div class="hr-body" data-el="body"></div>' +
      '<div class="sf-bar hr-bar">' +
      '<button class="sf-done hr-hold" data-el="hold" type="button"><span class="hr-hold-fill"></span>' +
      '<b data-el="holdT">GIỮ ĐỂ XONG 1 KM</b><small data-el="holdS">Nhấn giữ 1 giây</small></button>' +
      '<div class="hr-method" data-el="methodLine"></div>' +
      '</div></div>';
  }

  function runBodyHtml(s) {
    var c = C(), k = c.kmNo(s), nx = c.nextUp(s), tg = c.targets(s.targetSec);
    var lap = s.method === "laps"
      ? '<button class="btn hr-lap" data-act="lap" type="button"><span>Chạm khi qua vạch</span><b data-el="lapN">0/' + c.lapsNeeded(s) + ' xong</b></button>' : "";
    return '<div class="hr-prog"><div class="progress-row"><span class="label">Chạy 1 km → ' + (k <= 8 ? "trạm " + p2(k) : "đích") + '</span>' +
      '<span class="value"><b data-el="m">0 m</b> / 1000 m</span></div>' +
      '<div class="progress-track"><div class="progress-fill" data-el="bar"></div></div><div class="hr-est" data-el="est" hidden></div></div>' +
      '<div class="hr-grid2">' +
      '<div class="stat-box"><div class="cap">Pace</div><div class="num hr-big is-accent"><span data-el="pace">–</span><small>/km</small></div>' +
      '<div class="hr-note"><i class="hr-dot" data-el="paceDot"></i><span data-el="paceNote">Mục tiêu ' + c.fmt(tg.run) + '</span></div></div>' +
      '<div class="stat-box"><div class="cap">Km này</div><div class="num hr-big" data-el="leg">0:00</div>' +
      '<div class="hr-note">Nhịp tim <span class="soon-badge">Sắp ra mắt</span></div></div>' +
      '</div>' + lap +
      '<div class="list-item hr-next">' + IC.arrow + '<div class="info"><div class="meta">Tiếp theo</div><div class="name">' + esc(nx.nameVi && nx.nameVi !== nx.name ? nx.nameVi + " (" + nx.name + ")" : nx.name) + ' · ' + esc(nx.sub) + '</div></div></div>' +
      '<div class="hx-vid-row">' + vidBtn("run", "run", "Chạy") + (k <= 8 ? (function () { var sp = c.stationSpec(k, s.division, s.gender); return sp && sp.key ? vidBtn("station", sp.key, sp.nameVi || sp.name, "Video trạm tới") : ""; })() : "") + '</div>';
  }
  /* S (v113): nút "Video hướng dẫn" của chặng/trạm hiện tại — sheet video giống chi tiết bài Gym (FKYT · FKHyroxSessions.videoRef);
     mở → TẠM DỪNG buổi thi thử (đồng hồ đứng), đóng → chạy tiếp từ chỗ dừng */
  function vidBtn(type, key, name, label) {
    var X = G.FKHyroxSessions; if (!key || !X || !X.videoRef) return "";
    return '<button type="button" class="btn btn-outline btn-sm hx-vid" data-act="video" data-k="' + esc([type, key, String(name || "").replace(/\|/g, " ")].join("|")) + '" aria-label="Video hướng dẫn: ' + esc(name || key) + '">' + IC.play + esc(label || "Video hướng dẫn") + '</button>';
  }

  function stationBodyHtml(s) {
    var c = C(), k = c.kmNo(s), sp = c.stationSpec(k, s.division, s.gender), tg = c.targets(s.targetSec), nx = c.nextUp(s);
    var v = s.values[k];
    return '<div class="hr-st"><div class="hr-st-no">' + p2(k) + '</div><div><h3 class="hr-st-name">' + esc(sp.name) + '</h3>' +
      '<div class="hr-st-sub">' + esc(sp.nameVi !== sp.name ? sp.nameVi + " · " : "") + esc(sp.sub) + '</div></div></div>' +
      '<div class="hr-grid2">' +
      '<div class="stat-box"><div class="cap" data-el="workL">Thời gian trạm</div><div class="num hr-big" data-el="work">0:00</div>' +
      '<div class="hr-note">Mục tiêu ' + c.fmt(tg.stations[k - 1]) + '</div></div>' +
      '<label class="stat-box hr-card-in"><div class="cap">' + esc(inLabel(sp)) + '</div><div class="num hr-big"><input class="hr-val" data-in="val" type="text" inputmode="numeric" maxlength="4" placeholder="0" autocomplete="off" value="' + (v != null ? esc(v) : "") + '">' +
      '<small>/ ' + sp.inMax + ' ' + esc(sp.inUnit) + '</small></div><div class="hr-note">' + esc(sp.inHint) + '</div></label>' +
      '</div>' +
      '<div class="hr-rox"><span>Roxzone: <b data-el="rox">0:00</b> <span data-el="roxT">(đang đo)</span></span><span>Tiếp: ' + esc(nx.type === "finish" ? "về đích" : "chạy km " + nx.idx) + '</span></div>' +
      '<div class="hx-vid-row">' + vidBtn("station", sp.key, sp.nameVi || sp.name) + '</div>';
  }
  /* nhãn ô nhập nhanh viết kiểu câu như các màn Gym ("ĐÃ CHÈO" → "Đã chèo") */
  function inLabel(sp) { var t = String(sp.inLabel || "").toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }

  function bannerHtml(info) {
    var c = C(), t, cls = info.diff > 5 ? "is-slow" : info.diff < -5 ? "is-fast" : "is-on";
    if (info.type === "run") t = "Xong km " + info.idx + " · " + c.fmt(Math.round(info.sec));
    else t = "Xong trạm " + p2(info.idx) + " · " + c.fmt(Math.round(info.sec));
    var d = Math.abs(info.diff) <= 0 ? "Đúng mục tiêu" : c.diffText(info.diff) + " so với mục tiêu";
    return IC.check + '<div class="info"><div class="name">' + esc(t) + '</div><div class="meta ' + cls + '">' + esc(d) +
      (info.auto === "treadmill" ? " · tự chuyển theo tốc độ máy" : info.auto === "gps" ? " · GPS đủ 1000 m" : info.auto === "laps" ? " · đủ số vòng" : "") + '</div></div>' +
      '<button class="sf-undo" data-act="undo" type="button"><span class="material-symbols-rounded">undo</span>Hoàn tác</button><i class="hr-banner-bar"></i>';
  }

  function deltaHtml(sec, tg) {
    if (!tg || sec == null) return "";
    var d = Math.round(sec - tg); if (Math.abs(d) < 1) return '<em class="is-on">±0</em>';
    return '<em class="' + (d < 0 ? "is-fast" : "is-slow") + '">' + (d < 0 ? "−" : "+") + C().fmt(Math.abs(d)) + '</em>';
  }

  function summaryHtml(res, extra) {
    var c = C(); extra = extra || {};
    var sm = c.sums(res.splits), by = {}, i, rows = "", full = !res.partial;
    res.splits.forEach(function (p) { (by[p.idx] = by[p.idx] || {})[p.type] = p; });
    for (i = 1; i <= 8; i++) {
      var r = by[i] || {}, sp = c.stationSpec(i, res.division, res.gender), pb = (extra.newStations || []).indexOf(sp.key) >= 0;
      rows += '<div class="hr-row' + (!r.run && !r.station ? " is-empty" : "") + '"><span class="hr-row-no">' + p2(i) + '</span>' +
        '<span class="hr-cell">' + (r.run ? '<b>' + c.fmt(Math.round(r.run.sec)) + '</b>' + deltaHtml(r.run.sec, r.run.targetSec) : '<b>–</b>') + '</span>' +
        '<span class="hr-cell is-rox">' + (r.roxzone ? '<b>' + c.fmt(Math.round(r.roxzone.sec)) + '</b>' + (r.roxzone.est ? '<em>ước lượng</em>' : '') : '<b>–</b>') + '</span>' +
        '<span class="hr-cell is-st"><i>' + esc(sp.name) + (pb ? ' <u class="hr-pb">PB</u>' : '') + '</i>' + (r.station ? '<b>' + c.fmt(Math.round(r.station.sec)) + '</b>' + deltaHtml(r.station.sec, r.station.targetSec) : '<b>–</b>') + '</span></div>';
    }
    var d = res.totalSec - res.targetSec, vs = "";
    if (full) vs = '<div class="hr-sum-vs ' + (d <= 0 ? "is-fast" : "is-slow") + '">' + esc(c.diffText(d)) + ' so với mục tiêu ' + c.fmt(res.targetSec, true) + '</div>';
    else vs = '<div class="hr-sum-vs">Kết thúc sớm · xong ' + res.legsDone + '/16 chặng · mục tiêu ' + c.fmt(res.targetSec, true) + '</div>';
    var prev = "";
    if (full && extra.prevTotalSec > 0) {
      var dp = res.totalSec - extra.prevTotalSec;
      prev = '<div class="hr-sum-prev">Lần trước ' + c.fmt(extra.prevTotalSec, true) + ' · <b class="' + (dp < 0 ? "is-fast" : dp > 0 ? "is-slow" : "is-on") + '">' + (Math.round(dp) === 0 ? "bằng lần trước" : (dp < 0 ? "nhanh hơn " : "chậm hơn ") + c.fmt(Math.abs(Math.round(dp)))) + '</b></div>';
    } else if (full) prev = '<div class="hr-sum-prev">Lần mô phỏng đầu tiên — lấy đây làm mốc.</div>';
    else prev = '<div class="hr-sum-prev">Buổi dở không tính kỷ lục tổng thời gian.</div>';
    var pbT = full && extra.newTotal ? '<span class="hr-pb-big">PB mới</span>' : "";
    var d8 = new Date(res.startedAt || Date.now());
    return '<div class="sheet hr-screen hr-sum">' +
      '<div class="hr-top">' + backBtn("done") + '</div>' +
      '<div class="hr-headline">' + eyebrow(res.division, res.gender, p2(d8.getDate()) + '/' + p2(d8.getMonth() + 1)) +
      '<h2 class="hr-title">' + (full ? "Về đích!" : "Đã lưu buổi dở") + '</h2></div>' +
      '<section class="card hr-sum-top"><div class="hr-lbl">Tổng thời gian' + pbT + '</div><div class="hr-total">' + c.fmt(res.totalSec, true) + '</div>' + vs + prev + '</section>' +
      '<div class="stat-grid"><div class="stat-box"><div class="num">' + c.fmt(Math.round(sm.run)) + '</div><div class="cap">Chạy</div></div><div class="stat-box"><div class="num">' + c.fmt(Math.round(sm.station)) + '</div><div class="cap">8 trạm</div></div><div class="stat-box"><div class="num">' + c.fmt(Math.round(sm.roxzone)) + '</div><div class="cap">Roxzone</div></div></div>' +
      '<section class="card hr-table"><div class="hr-row is-head"><span class="hr-row-no">#</span><span class="hr-cell">Chạy 1 km</span><span class="hr-cell is-rox">Roxzone</span><span class="hr-cell is-st">Trạm</span></div>' + rows + '</section>' +
      '<p class="small-note">' + (extra.savedTo === "history" ? "Đã lưu vào lịch sử Hyrox." : "Đã lưu tạm trên máy này.") + ' Số sau mỗi thời gian là chênh lệch so với mục tiêu chặng.</p>' +
      '<div class="sf-bar hr-bar"><div class="btn-row"><button class="btn btn-outline" data-act="share" type="button"><span class="material-symbols-rounded">share</span>Chia sẻ</button><button class="btn btn-primary" data-act="done" type="button"><span class="material-symbols-rounded">check</span>Xong</button></div></div></div>';
  }

  /* =====================================================================
     DOM
     ===================================================================== */
  function ensureRoot() {
    if (root && root.parentNode) return root;
    root = document.createElement("div");
    root.id = "fkHyroxRace"; root.className = "sheet-backdrop open hr-root";      /* khung sheet toàn màn hình của app (như màn tập Gym) */
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-label", "Mô phỏng race");
    (document.getElementById("app-shell") || document.body).appendChild(root);
    root.addEventListener("click", onClick);
    root.addEventListener("input", onInput);
    root.addEventListener("change", onInput);
    root.addEventListener("keydown", onKey);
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
  /* Nút Back Android: app gọi hàm toàn cục fkHandleBack() (app.js) và các module bọc nó thành chuỗi (health-safety, shop, community…).
     Race bọc thêm MỘT lần duy nhất (lần đầu mở màn, giữ nguyên về sau — gỡ ra giữa chừng sẽ làm đứt chuỗi của module bọc sau mình).
     Chỉ can thiệp khi màn race đang mở; sheet của app đang mở phía trên (thẻ chia sẻ…) thì để app đóng sheet trước. */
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
  /** true = race đã xử lý nút Quay lại */
  function onBack() {
    if (!root) return false;
    if (modalEl) {
      if (modalBack) { var f = modalBack; f(); } else closeModal();
      return true;
    }
    if (screen === "live") { showPause(); return true; }
    if (screen === "summary") { S = null; close(); return true; }
    close(); return true;
  }
  function cacheEls() {
    els = {};
    if (!root) return;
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
    if (!root) return;                                   /* trang thử không có app → dòng thông báo tối giản */
    var t = root.querySelector(".hr-toast");
    if (!t) { t = document.createElement("div"); t.className = "small-note hr-toast"; t.setAttribute("role", "status"); root.appendChild(t); }
    t.textContent = msg;
    clearTimeout(toast._h); toast._h = setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1000);
  }

  /* ---- hộp thoại trong màn race ---- */
  var modalActs = null, modalBack = null, modalEl = null;   /* giữ tham chiếu (không querySelector) → đúng cả khi DOM bị thay */
  function modal(o) {
    closeModal();
    var m = document.createElement("div"); m.className = "sheet-backdrop open hr-modal" + (o.cls ? " " + o.cls : "");
    modalActs = {}; modalBack = o.back || null;
    var btns = (o.buttons || []).map(function (b, i) { modalActs["m" + i] = b.fn; return '<button type="button" class="btn btn-block ' + (b.cls || "btn-outline") + '" data-act="modal" data-k="m' + i + '">' + esc(b.label) + '</button>'; }).join("");
    m.innerHTML = '<div class="sheet" role="alertdialog" aria-modal="true"><div class="sheet-handle"></div>' + '<div class="sheet-header"><div>' + (o.kicker ? '<div class="hero-eyebrow">' + esc(o.kicker) + '</div>' : '') + '<h3' + (o.big ? ' class="hr-pause-time"' : '') + '>' + esc(o.title) + '</h3></div></div>' + (o.text ? '<p class="small-note">' + esc(o.text) + '</p>' : '') + (o.html || '') +
      '<div class="hr-sheet-btns">' + btns + '</div></div>';
    root.appendChild(m); modalEl = m;
    return m;
  }
  function closeModal() { var m = modalEl; modalEl = null; if (m && m.parentNode) m.parentNode.removeChild(m); modalActs = null; modalBack = null; }

  /* =====================================================================
     Luồng
     ===================================================================== */
  function profile(opts) {
    var p = {};
    try { if (G.FKHyrox && typeof G.FKHyrox.getProfile === "function") p = G.FKHyrox.getProfile() || {}; } catch (e) { p = {}; }
    opts = opts || {};
    return {
      division: opts.division || p.division || "open",
      gender: opts.gender || p.gender || "male",
      targetSec: +opts.targetSec > 0 ? +opts.targetSec : (+p.targetSec > 0 ? +p.targetSec : 5400),
      planId: opts.planId || null
    };
  }
  function prefs() { try { return JSON.parse(store().getItem(PREF_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function savePrefs() { try { store().setItem(PREF_KEY, JSON.stringify({ method: S.method, kmh: S.treadmillKmh, lap: S.lapLenM })); } catch (e) { /* */ } }

  function open(opts) {
    if (!C()) { if (G.console) console.warn("FKHyroxRace: thiếu hyrox-race-core.js"); return false; }
    if (S && C().isActive(S) && root) return true;             // đang mở
    if (resumeIfAny()) return true;                             // có buổi dở → hỏi trước
    var pf = prefs();
    S = C().create(profile(opts));
    if (pf.method) C().setMethod(S, pf.method, {});
    if (pf.kmh) C().setTreadmillSpeed(S, pf.kmh);
    if (pf.lap) C().setLapLen(S, pf.lap);
    summary = null;
    ensureRoot();
    setScreen(setupHtml(S), "setup");
    return true;
  }

  function resumeIfAny() {
    if (!C()) return false;
    if (S && C().isActive(S) && root) return true;
    var st = store(); if (!st) return false;
    var s = C().load(st);
    if (!s) return false;
    S = s; summary = null;
    ensureRoot();
    setScreen('<div class="sheet hr-screen hr-blank"></div>', "resume");
    var c = C(), k = c.kmNo(S), d = new Date(S.startedAt);
    var frozen = S.paused ? S.pausedAt : (S.savedAt || Date.now());
    modal({
      kicker: "MÔ PHỎNG RACE · " + c.divisionLabel(S.division, S.gender),
      title: "Buổi mô phỏng đang dở",
      text: (S.phase === "run" ? "Đang chạy km " + k + "/8" : "Đang ở trạm " + p2(k) + " " + c.stationSpec(k, S.division, S.gender).name) +
        " · bắt đầu lúc " + p2(d.getHours()) + ":" + p2(d.getMinutes()) + " · đã xong " + S.leg + "/16 chặng. Đồng hồ vẫn tính theo giờ thật trong lúc app đóng" + (S.paused ? " (đang tạm dừng)." : "."),
      buttons: [
        { label: "Tiếp tục", cls: "btn-primary", fn: function () { closeModal(); enterLive(true); } },
        { label: "Kết thúc & lưu", fn: function () { closeModal(); C().finishEarly(S, Date.now(), frozen); finish(); } },
        { label: "Bỏ buổi này", cls: "btn-outline is-danger", fn: function () { closeModal(); discard(); } }
      ],
      back: function () { closeModal(); close(); }      /* Back ở hộp khôi phục: đóng màn, buổi dở vẫn còn để hỏi lại lần sau */
    });
    return true;
  }

  function isActive() { return !!(root && S && C() && C().isActive(S)); }
  function isOpen() { return !!root; }

  function startRace() {
    perf.tStart = perfNow(); perf.tUi = 0; perf.t3d = 0;
    readSetupInputs();
    C().start(S, Date.now());
    savePrefs();
    enterLive(false);
  }
  function readSetupInputs() {
    if (!root) return;
    var a = root.querySelector('[data-in="kmh"]'), b = root.querySelector('[data-in="lap"]');
    if (a) C().setTreadmillSpeed(S, a.value || 0);
    if (b) C().setLapLen(S, b.value || 0);
  }

  function enterLive(resumed) {
    if (resumed) { var info0 = C().tick(S, Date.now()); if (info0) banner = { info: info0 }; }
    if (S.phase === "done") { finish(); return; }
    setScreen(liveHtml(), "live");
    lastMode = ""; lastLegShown = -1;
    bindHold(els.hold);
    renderMode();
    update();
    persist();
    if (timer) clearInterval(timer);
    timer = setInterval(onTick, 250);
    var raf = G.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
    raf(function () {
      if (!perf.tUi && perf.tStart) perf.tUi = perfNow() - perf.tStart;
      setTimeout(load3d, 60);        // 3D nạp SAU khi số đã vẽ xong
    });
    wakeOn(); gpsSync();
    if (S.paused) showPause();
  }

  /* ---- vẽ theo chặng ---- */
  function renderMode() {
    if (screen !== "live" || !S) return;
    var c = C(), mode = S.phase === "run" ? "run" : "station", k = c.kmNo(S);
    var scr = root.querySelector(".hr-live");
    if (mode !== lastMode || S.leg !== lastLegShown || renderMode.force) {
      renderMode.force = false;
      scr.setAttribute("data-mode", mode);
      els.body.innerHTML = mode === "run" ? runBodyHtml(S) : stationBodyHtml(S);
      lastMode = mode; lastLegShown = S.leg;
      cacheEls();
      els.chip.textContent = (mode === "run" ? "Km " : "Trạm ") + k + "/8";
    }
    holdMode();
    var m = c.METHODS[S.method];
    els.methodLine.innerHTML = mode === "run"
      ? '<span>Đo bằng: ' + esc(m.name) + (S.method === "treadmill" && S.treadmillKmh > 0 && !S.autoOff ? " · " + c.vnNum(S.treadmillKmh.toFixed(1)) + " km/h" : S.method === "outdoor" ? ' · <span data-el="gps">GPS</span>' : "") + ' · </span><button type="button" class="hr-link" data-act="change">Đổi</button>'
      : '<span>' + (k < 8 ? "Xong trạm → chạy km " + (k + 1) : "Trạm cuối → về đích") + '</span>';
    cacheEls();
    showBanner();
    speed3d();
  }
  function holdMode() {
    var c = C(), b = els.hold; if (!b) return;
    var k = c.kmNo(S), mode, t, s;
    if (S.phase === "run") { mode = "hold"; t = "GIỮ ĐỂ XONG 1 KM"; s = "Nhấn giữ 1 giây"; }
    else if (S.stationPhase === "rox") { mode = "tap"; t = "TỚI TRẠM · BẮT ĐẦU"; s = "Chạm khi bắt đầu làm trạm — roxzone đang tự đo"; }
    else { mode = "hold"; t = "GIỮ ĐỂ XONG TRẠM"; s = k < 8 ? "Nhân vật sẽ chạy sang km " + (k + 1) : "Trạm cuối — về đích!"; }
    b.setAttribute("data-mode", mode); b.setAttribute("data-kind", S.phase === "run" ? "run" : "station");
    setText("holdT", t); setText("holdS", s);
  }

  function update() {
    if (screen !== "live" || !S) return;
    var c = C(), now = Date.now();
    setText("total", c.fmt(c.totalMs(S, now) / 1000));
    if (S.phase === "run") {
      var p = c.runProgress(S, now), pc = c.pace(S, now);
      setText("m", Math.floor(p.m) + " m");
      if (els.bar) els.bar.style.width = (p.pct * 100).toFixed(1) + "%";
      if (els.est) { var e = p.est; if (els.est.hidden === e) { els.est.hidden = !e; } if (e) setText("est", "Ước lượng theo pace mục tiêu — đủ 1 km trên máy thì giữ nút"); }
      setText("leg", c.fmt(c.legMs(S, now) / 1000));
      setText("pace", pc.sec ? c.fmt(Math.round(pc.sec)) : "–");
      var note = "Mục tiêu " + c.fmt(pc.targetSec);
      if (pc.sec && !pc.est) note = (pc.status === "on" ? "Đúng nhịp" : pc.status === "fast" ? "Nhanh " + Math.abs(pc.diff) + " s" : "Chậm " + pc.diff + " s") + " · mục tiêu " + c.fmt(pc.targetSec);
      else if (pc.sec) note = "Km trước · mục tiêu " + c.fmt(pc.targetSec);
      setText("paceNote", note);
      if (els.paceDot) els.paceDot.className = "hr-dot is-" + (pc.est ? "none" : pc.status);
      if (S.method === "laps") {
        var need = c.lapsNeeded(S);
        setText("lapN", S.laps + "/" + need + " xong");
        if (els.chip2) { els.chip2.hidden = false; setText("chip2", "Vòng " + Math.min(need, S.laps + 1) + "/" + need); }
      } else if (els.chip2 && !els.chip2.hidden) els.chip2.hidden = true;
      if (els.gps) setText("gps", gpsErr ? "GPS lỗi — giữ nút" : S.gpsAcc != null ? "GPS ±" + S.gpsAcc + " m" : "đang tìm GPS…");
    } else if (S.phase === "station") {
      if (els.chip2 && !els.chip2.hidden) els.chip2.hidden = true;
      var rox = S.stationPhase === "rox";
      setText("work", c.fmt(c.workMs(S, now) / 1000));
      setText("rox", c.fmt(c.roxMs(S, now) / 1000));
      setText("roxT", rox ? "(đang đo)" : "(tự đo)");
    }
    if (banner && (!S.undo || now > S.undo.until)) hideBanner();
  }

  function onTick() {
    if (!S || screen !== "live") return;
    var info = C().tick(S, Date.now());
    if (info) { vib([40, 60, 40]); legDone(info); }
    update();
    if (++tickN % 12 === 0) { persist(); watch3d(); }
  }

  function legDone(info) {
    banner = { info: info };
    if (S.phase === "done") { finish(); return; }
    renderMode(); update(); persist(); rec3d(); gpsSync();
  }
  function showBanner() {
    var b = els.banner; if (!b) return;
    if (!banner || !S.undo) { b.hidden = true; return; }
    b.innerHTML = bannerHtml(banner.info); b.hidden = false;
    var bar = b.querySelector(".hr-banner-bar"), left = Math.max(0, S.undo.until - Date.now());
    if (bar) { bar.style.animationDuration = left + "ms"; }
  }
  function hideBanner() { banner = null; if (S) S.undo = S.undo && Date.now() <= S.undo.until ? S.undo : null; if (els.banner) els.banner.hidden = true; }

  /* ---- hành động ---- */
  function completeNow() {
    if (!S || S.paused) return;
    var info = C().completeLeg(S, Date.now());
    if (info) legDone(info);
  }
  function doUndo() {
    if (!S) return;
    if (C().undo(S, Date.now())) {
      banner = null; renderMode.force = true; renderMode(); update(); persist(); rec3d(); gpsSync();
      toast("Đã hoàn tác — đồng hồ vẫn chạy tiếp");
    } else hideBanner();
  }
  function showPause() {
    if (!S) return;
    C().pause(S, Date.now()); persist(); update(); pause3d();
    var c = C();
    modal({
      kicker: "ĐÃ TẠM DỪNG", title: c.fmt(c.totalMs(S) / 1000), big: true,
      text: (S.phase === "run" ? "Km " + c.kmNo(S) + "/8" : "Trạm " + p2(c.kmNo(S)) + "/08") + " · đồng hồ đang đứng. Thi thật thì đồng hồ không dừng — chỉ tạm dừng khi cần.",
      cls: "is-pause",
      buttons: [
        { label: "Tiếp tục", cls: "btn-primary", fn: resumeRace },
        { label: "Kết thúc & lưu", fn: function () { confirmEnd(true); } },
        { label: "Bỏ buổi này", cls: "btn-outline is-danger", fn: function () { confirmEnd(false); } }
      ],
      back: resumeRace
    });
  }
  function resumeRace() { closeModal(); if (S) { C().resume(S, Date.now()); persist(); update(); pause3d(); wakeOn(); } }
  var vidPaused = false;
  function openVideo(k) {
    var X = G.FKHyroxSessions, p = String(k || "").split("|"); if (!X || !X.videoRef) return;
    var ref = X.videoRef(p[0], p[1], p[2] || "", "race");
    vidPaused = false;
    if (screen === "live" && S && C().isActive(S) && !S.paused) { C().pause(S, Date.now()); persist(); update(); pause3d(); vidPaused = true; }
    var body = (X.videoHTML && X.videoHTML(ref)) || '<p class="small-note">Chưa có video cho chặng này.</p>';
    modal({
      kicker: "VIDEO HƯỚNG DẪN", title: ref.name, cls: "is-video",
      text: vidPaused ? "Buổi thi thử đang tạm dừng trong lúc xem video — đóng video để tiếp tục, đồng hồ chạy lại từ chỗ dừng." : "",
      html: '<div class="hx-vid-body">' + body + '</div>',
      buttons: [{ label: vidPaused ? "Đóng video & tiếp tục" : "Đóng", cls: "btn-primary", fn: closeVideo }],
      back: closeVideo
    });
  }
  function closeVideo() { var was = vidPaused; vidPaused = false; closeModal(); if (was && S && C().isActive(S)) { C().resume(S, Date.now()); persist(); update(); pause3d(); wakeOn(); } }
  function confirmEnd(keep) {
    modal({
      title: keep ? "Kết thúc buổi mô phỏng?" : "Bỏ buổi mô phỏng?",
      text: keep ? "Phần đã làm (" + S.leg + "/16 chặng) sẽ được lưu vào lịch sử. Không tính là một lần về đích." : "Toàn bộ thời gian của buổi này sẽ bị xoá và không lưu lại.",
      buttons: [
        keep ? { label: "Kết thúc & lưu", cls: "btn-primary", fn: function () { closeModal(); C().finishEarly(S, Date.now()); finish(); } }
             : { label: "Bỏ buổi này", cls: "btn-primary", fn: function () { closeModal(); discard(); } },
        { label: "Quay lại", fn: function () { showPause(); } }
      ],
      back: function () { showPause(); }
    });
  }
  function changeMethod() {
    var m = modal({
      kicker: "ĐỔI CÁCH ĐO", title: "Đo 1 km bằng gì?",
      html: '<div class="hr-opts" data-el="opts">' + optionsHtml(S) + '</div>',
      cls: "is-method",
      buttons: [{ label: "Xong", cls: "btn-primary", fn: function () { applyInputs(); closeModal(); savePrefs(); renderMode.force = true; renderMode(); update(); persist(); gpsSync(); } }]
    });
    void m;
  }
  function applyInputs() {
    var a = root.querySelector('[data-in="kmh"]'), b = root.querySelector('[data-in="lap"]');
    if (a) { C().setTreadmillSpeed(S, a.value || 0, Date.now()); S.autoOff = false; }
    if (b) C().setLapLen(S, b.value || 0);
  }
  function pickMethod(id) {
    var r = C().setMethod(S, id, {}, Date.now());
    if (!r.ok) { if (r.reason === "coming_soon") soon(); return; }
    var box = root.querySelector('[data-el="opts"]');
    if (box) box.innerHTML = optionsHtml(S);
    cacheEls();
  }
  function soon() { toast("Kết nối đồng hồ: sắp ra mắt"); vib(10); }

  function discard() {
    C().clear(store());
    S = null; close();
  }

  /* ---- kết thúc + lưu ---- */
  function finish() {
    stopLive();
    var res = C().buildResult(S), extra = saveResult(res);
    C().clear(store());
    summary = { res: res, extra: extra };
    ensureRoot();
    setScreen(summaryHtml(res, extra), "summary");
    vib([60, 80, 60, 80, 120]);
  }
  function saveResult(res) {
    var extra = { savedTo: "local", id: null, prevTotalSec: 0, newTotal: false, newStations: [] };
    try {
      if (G.FKHyrox && typeof G.FKHyrox.saveRaceResult === "function") {
        extra.id = G.FKHyrox.saveRaceResult(res); extra.savedTo = "history";
        var ls = G.FKHyrox.lastRaceSummary;
        if (ls) { extra.prevTotalSec = +ls.prevTotalSec || 0; if (ls.newPB) { extra.newTotal = !!ls.newPB.total; extra.newStations = ls.newPB.stations || []; } }
        return extra;
      }
    } catch (e) { if (G.console) console.warn("FKHyroxRace: saveRaceResult lỗi, lưu tạm", e); extra.savedTo = "local"; }
    /* không có FKHyrox → tự lưu tạm (giữ 20 lần gần nhất) */
    try {
      var st = store(), list = JSON.parse(st.getItem(LOCAL_RESULTS) || "[]"), c = C(), best = {}, bestTotal = 0, last = 0;
      if (!Array.isArray(list)) list = [];
      list.forEach(function (r) {
        if (!r.partial) { last = r.totalSec; if (!bestTotal || r.totalSec < bestTotal) bestTotal = r.totalSec; }
        (r.splits || []).forEach(function (p) { if (p.type === "station" && p.sec > 0 && (!best[p.idx] || p.sec < best[p.idx])) best[p.idx] = p.sec; });
      });
      extra.prevTotalSec = last;
      if (!res.partial && list.length) {
        extra.newTotal = !bestTotal || res.totalSec < bestTotal;
        res.splits.forEach(function (p) { if (p.type === "station" && best[p.idx] && p.sec < best[p.idx]) extra.newStations.push(c.STATIONS[p.idx - 1].key); });
      }
      extra.id = "hxr_" + res.startedAt;
      list.push(res); st.setItem(LOCAL_RESULTS, JSON.stringify(list.slice(-20)));
    } catch (e2) { /* */ }
    return extra;
  }
  function shareText(res) {
    var c = C(), sm = c.sums(res.splits);
    return "Mô phỏng race Hyrox (" + c.divisionLabel(res.division, res.gender) + "): " + c.fmt(res.totalSec, true) +
      " — chạy " + c.fmt(Math.round(sm.run)) + ", 8 trạm " + c.fmt(Math.round(sm.station)) + ", roxzone " + c.fmt(Math.round(sm.roxzone)) + ". #TapEasy";
  }
  function share() {
    if (!summary) return;
    var res = summary.res, txt = shareText(res);
    try {
      if (G.FKHyrox && typeof G.FKHyrox.shareRace === "function") { G.FKHyrox.shareRace(summary.extra.id, res); return; }
      if (navigator.share) { navigator.share({ text: txt }).catch(function () { /* */ }); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { toast("Đã chép kết quả — dán vào bài đăng"); }, function () { toast("Không chép được"); }); return; }
    } catch (e) { /* */ }
    toast("Thiết bị này chưa hỗ trợ chia sẻ");
  }

  function stopLive() {
    if (timer) { clearInterval(timer); timer = 0; }
    gpsOff(); wakeOff(); dispose3d(); banner = null;
  }
  function close() {
    stopLive();
    closeModal();
    if (root) { root.remove(); root = null; }
    if (bound) { bound = false; document.removeEventListener("visibilitychange", onVis); document.removeEventListener("keydown", onDocKey); G.removeEventListener("pagehide", persist); }   /* đóng màn → không còn listener toàn cục */
    screen = ""; els = {}; summary = null;
    if (S && !C().isActive(S)) S = null;
    try { document.documentElement.classList.remove("hr-open"); } catch (e) { /* */ }
    try { document.dispatchEvent(new CustomEvent("fk:hyrox-race-closed")); } catch (e2) { /* */ }
  }
  function persist() { if (S && C() && C().isActive(S)) C().save(store(), S, Date.now()); }

  /* ---- sự kiện ---- */
  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-act]") : null; if (!t || !root.contains(t)) return;
    var a = t.getAttribute("data-act");
    if (a === "method") { if (e.target.closest(".hr-opt-extra")) return; applyInputsQuiet(); pickMethod(t.getAttribute("data-method")); }
    else if (a === "soon") soon();
    else if (a === "start") startRace();
    else if (a === "close") close();
    else if (a === "pause") showPause();
    else if (a === "video") openVideo(t.getAttribute("data-k"));
    else if (a === "undo") doUndo();
    else if (a === "change") changeMethod();
    else if (a === "lap") { var r = C().tapLap(S, Date.now()); if (r) { vib(15); if (r.done) legDone(r.info); else { update(); persist(); } } }
    else if (a === "modal") { var f = modalActs && modalActs[t.getAttribute("data-k")]; if (f) f(); }
    else if (a === "share") share();
    else if (a === "done") { S = null; close(); }
  }
  function applyInputsQuiet() {
    var a = root.querySelector('[data-in="kmh"]'), b = root.querySelector('[data-in="lap"]');
    if (a && S.phase === "setup") C().setTreadmillSpeed(S, a.value || 0);
    if (b) C().setLapLen(S, b.value || 0);
  }
  function onInput(e) {
    var t = e.target, k = t && t.getAttribute && t.getAttribute("data-in"); if (!k || !S) return;
    if (k === "kmh") {
      var v = parseFloat(String(t.value).replace(",", ".")) || 0, h = root.querySelector('[data-el="kmhHint"]');
      if (h) h.textContent = kmhHint(v >= 3 && v <= 25 ? v : 0);
      if (e.type === "change" && S.phase === "setup") C().setTreadmillSpeed(S, t.value || 0);
    } else if (k === "lap") {
      var n = parseInt(t.value, 10) || 0, h2 = root.querySelector('[data-el="lapHint"]');
      if (h2) h2.textContent = n >= 20 ? "m → " + Math.ceil(1000 / Math.min(1000, n)) + " vòng ≈ 1 km" : "m · từ 20 đến 1000";
      if (e.type === "change") C().setLapLen(S, t.value || 0);
    } else if (k === "val") {
      t.value = String(t.value).replace(/[^\d]/g, "");
      var r = C().setStationValue(S, t.value);
      if (e.type === "change" && r != null) t.value = r;
      persist();
    }
  }
  function onKey(e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("hr-opt")) { e.preventDefault(); e.target.click(); }
  }
  /* Esc trên web = nút Quay lại (cùng thứ tự như fkHandleBack); sheet của app đang mở phía trên (thẻ chia sẻ…) → để app đóng sheet trước */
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

  /* ---- nút GIỮ 1 giây ---- */
  function bindHold(btn) {
    if (!btn) return;
    var t0 = 0, raf = 0, to = 0, active = false, firedAt = 0, legAtDown = -1;
    var guard = btn._hxGuard || (btn._hxGuard = (G.FKHyrox && G.FKHyrox.holdGuard ? G.FKHyrox.holdGuard() : null));   // v115 (QA Q3): chống bấm xuyên sau khi giữ xong
    var rafFn = G.requestAnimationFrame ? G.requestAnimationFrame.bind(G) : function (f) { return setTimeout(f, 16); };
    var cafFn = G.cancelAnimationFrame ? G.cancelAnimationFrame.bind(G) : clearTimeout;
    function setP(p) { btn.style.setProperty("--p", p.toFixed(3)); }
    function step() { if (!active) return; setP(Math.min(1, (perfNow() - t0) / HOLD_MS)); raf = rafFn(step); }
    function down(e) {
      if (btn.getAttribute("data-mode") !== "hold" || active || !S || S.paused) return;
      if (e && e.button > 0) return;
      if (guard && guard.blocked()) return;
      active = true; legAtDown = S.leg; t0 = perfNow(); btn.classList.add("is-holding"); btn.classList.remove("is-short");
      try { if (e && e.pointerId != null && btn.setPointerCapture) btn.setPointerCapture(e.pointerId); } catch (x) { /* */ }
      vib(12);
      to = setTimeout(fire, HOLD_MS); step();
    }
    function end() { active = false; clearTimeout(to); cafFn(raf); btn.classList.remove("is-holding"); }
    function fire() {
      if (!active) return;
      /* chặng đã tự chuyển (tốc độ máy / GPS / đủ vòng) trong lúc đang giữ → huỷ, không được xong luôn chặng kế */
      if (!S || S.leg !== legAtDown || btn.getAttribute("data-mode") !== "hold") { end(); setP(0); firedAt = perfNow(); if (guard) guard.fired(); return; }
      end(); setP(0); vib([25, 40, 25]); firedAt = perfNow();
      if (guard) guard.fired();   // ngón tay còn trên nút: lần thả + click kế tiếp KHÔNG được bấm nút mới hiện ra (TỚI TRẠM, tổng kết…)
      btn.classList.add("is-fired"); setTimeout(function () { btn.classList.remove("is-fired"); }, 400);
      completeNow();
    }
    function up() {
      if (!active) return;
      end(); setP(0);
      btn.classList.add("is-short"); setTimeout(function () { btn.classList.remove("is-short"); }, 900);
    }
    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("pointerleave", function (e) { if (!btn.hasPointerCapture || !btn.hasPointerCapture(e.pointerId)) up(); });
    btn.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    btn.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); if (btn.getAttribute("data-mode") === "tap") { if (!(guard && guard.blocked()) && perfNow() - firedAt > 700) arrive(); } else down(null); } });
    btn.addEventListener("keyup", function (e) { if (e.key === " " || e.key === "Enter") up(); });
    /* nhả tay sau khi giữ xong cũng sinh ra "click" → bỏ qua, nếu không sẽ tự bấm luôn "Tới trạm" */
    btn.addEventListener("click", function () { if (btn.getAttribute("data-mode") === "tap" && !(guard && guard.blocked()) && perfNow() - firedAt > 700) arrive(); });
  }
  function arrive() {
    if (S && C().arriveStation(S, Date.now())) { vib(15); holdMode(); update(); persist(); }
  }

  /* ---- giữ màn hình sáng ---- */
  var wakeAsk = false;   /* đang chờ cấp → không xin lần hai */
  function wakeOn() {
    try {
      if (wake || wakeAsk || !navigator.wakeLock || document.hidden) return;
      wakeAsk = true;
      navigator.wakeLock.request("screen").then(function (w) {
        wakeAsk = false; wake = w; if (screen !== "live") { wakeOff(); return; }
        w.addEventListener("release", function () { if (wake === w) wake = null; });
      }, function () { wakeAsk = false; /* không được cấp → bỏ qua */ });
    } catch (e) { wakeAsk = false; }
  }
  function wakeOff() { try { if (wake) { var w = wake; wake = null; w.release(); } } catch (e) { /* */ } }

  /* ---- GPS (ngoài trời) ---- */
  function gpsSync() {
    var want = !!S && C().isActive(S) && S.method === "outdoor" && screen === "live";
    if (!want) { gpsOff(); return; }
    if (gpsId != null) return;
    if (!navigator.geolocation || !navigator.geolocation.watchPosition) { gpsErr = "none"; return; }
    gpsErr = "";
    try {
      gpsId = navigator.geolocation.watchPosition(function (pos) {
        if (!S || !pos || !pos.coords) return;
        gpsErr = "";
        var r = C().addGps(S, { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy, t: pos.timestamp || Date.now() }, Date.now());
        if (r && r.done) { vib([40, 60, 40]); legDone(r.info); }
      }, function (err) {
        gpsErr = err && err.code === 1 ? "denied" : "error";
        if (err && err.code === 1) { toast("Chưa có quyền vị trí — giữ nút để xong 1 km"); gpsOff(); gpsErr = "denied"; }
      }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    } catch (e) { gpsErr = "error"; gpsId = null; }
  }
  function gpsOff() { try { if (gpsId != null && navigator.geolocation) navigator.geolocation.clearWatch(gpsId); } catch (e) { /* */ } gpsId = null; }

  /* =====================================================================
     3D — nạp lười, không chặn UI
     ===================================================================== */
  function threeBase() { return G.FK_HYROX_THREE_BASE || (BASE + "hyrox/vendor/three/"); }
  /* H3: engine + glb dùng thật nằm DUY NHẤT ở hyrox/run3d/ (thư mục media/ KHÔNG đi theo gói deploy và bản native) */
  function runBase() { return G.FK_HYROX_RUN_BASE || (BASE + "hyrox/run3d/"); }
  function hide3d(why) {
    hxOff = true;
    var st = els.stage; if (st) st.classList.add("is-off");
    if (els.view) els.view.innerHTML = "";
    perf.off = why || "off";
  }
  function canWebgl2() {
    try { var c = document.createElement("canvas"); var gl = c.getContext("webgl2"); if (!gl) return false; var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); return true; } catch (e) { return false; }
  }
  function weakDevice() {
    try {
      if (navigator.deviceMemory && navigator.deviceMemory < 2) return true;
      if (navigator.connection && navigator.connection.saveData) return true;
      if (G.FK_HYROX_NO_3D) return true;
    } catch (e) { /* */ }
    return false;
  }
  /* Chất lượng 3D: "auto" (khử răng cưa, vật liệu đầy đủ, engine tự hạ độ phân giải khi fps < 45) cho máy khá;
     máy ít nhân / ít RAM → "low" ngay từ đầu. Đo 23/11 (Chromium, giả lập điện thoại dpr 3 + CPU chậm 4×): auto ≈ 32 fps, low ≈ 36 fps. */
  function quality3d() {
    if (G.FK_HYROX_QUALITY) return G.FK_HYROX_QUALITY;
    try { if ((navigator.deviceMemory && navigator.deviceMemory <= 3) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)) return "low"; } catch (e) { /* */ }
    return "auto";
  }
  function ensureImportMap() {
    if (document.querySelector('script[type="importmap"]')) return;       // trang đã có (vd. trang thử) → dùng luôn
    var s = document.createElement("script"); s.type = "importmap";
    var b = threeBase();
    s.textContent = JSON.stringify({ imports: { "three": b + "three.module.min.js", "three/addons/": b + "addons/" } });
    document.head.appendChild(s);
  }
  function load3d() {
    if (hx || hxLoading || screen !== "live" || !S) return;
    if (hxOff) { hide3d(perf.off); return; }
    if (weakDevice()) { hide3d("weak"); return; }
    if (!canWebgl2()) { hide3d("no-webgl2"); return; }
    hxLoading = true;
    var token = ++hxToken, view = els.view;
    var p;
    try { ensureImportMap(); p = import(runBase() + "hyrox-run3d.js?v=t6.3"); } catch (e) { p = Promise.reject(e); }
    p.then(function (mod) {
      if (token !== hxToken || screen !== "live" || !S) return null;
      var H = mod.HyroxRun3D || mod.default;
      return H.create(view, {
        assetBase: runBase(), gender: C().normGender(S.gender) === "female" ? "f" : "m", quality: quality3d(), fx: false,   /* auto = khử răng cưa + vật liệu đầy đủ, tự hạ khi fps < 45; fx:false → không nạp addon hậu kỳ */
        leg: Math.min(16, S.leg), speedFactor: speedK(), onState: function () { rec3d(); }
      });
    }).then(function (inst) {
      hxLoading = false;
      if (!inst) return;
      if (token !== hxToken || screen !== "live" || !S) { try { inst.dispose(); } catch (e) { /* */ } return; }
      hx = inst;
      if (perf.tStart && !perf.t3d) perf.t3d = perfNow() - perf.tStart;
      if (els.stage) els.stage.classList.add("is-ready");
      pause3d(); rec3d();
    }).catch(function (e) {
      hxLoading = false;
      if (token !== hxToken) return;
      if (G.console) console.info("FKHyroxRace: ẩn khung 3D —", e && e.message ? e.message : e);
      hide3d("load-error");
    });
  }
  /** Đưa engine 3D về đúng chặng của máy trạng thái */
  function rec3d() {
    if (!hx || !S || inRec || hxBusy) return;
    inRec = true;
    try {
      var st = hx.getState(), want = Math.min(16, S.leg), ph = st.phase;
      if (ph === "ready") { hx.start(); st = hx.getState(); ph = st.phase; }
      if (ph !== "loading") {
        var d = want - st.leg;
        if (d === 1 && (ph === "running" || ph === "working" || ph === "leaving" || ph === "approach" || ph === "entering")) hx.completeLeg();
        else if (d !== 0) {
          hxBusy = true;
          Promise.resolve(hx.setLeg(want)).then(function () { hxBusy = false; rec3d(); }, function () { hxBusy = false; });
        }
      }
    } catch (e) { if (G.console) console.warn("FKHyroxRace 3D:", e); }
    inRec = false;
  }
  function speedK() {
    var c = C(); if (!S) return 1.25;
    var pc = c.pace(S, Date.now()), sec = pc.sec || pc.targetSec || 330;
    return Math.max(0.8, Math.min(1.8, 1.25 * 330 / sec));
  }
  function speed3d() { try { if (hx && S && S.phase === "run") hx.setRunSpeedFactor(speedK()); } catch (e) { /* */ } }
  function pause3d() {
    if (!hx) return;
    try { if (document.hidden || (S && S.paused) || screen !== "live") hx.pause(); else hx.resume(); } catch (e) { /* */ }
  }
  /** Máy yếu: fps trung bình quá thấp → bỏ khung 3D, giữ luồng số */
  function watch3d() {
    if (!hx || document.hidden || (S && S.paused)) return;
    try {
      var s = hx.getState().stats; perf.fps = Math.round(s.fpsAvg || s.fps || 0);
      speed3d();
      if (s.frames === undefined && s.fpsAvg > 0 && s.fpsAvg < 14) { watch3d.low = (watch3d.low || 0) + 1; if (watch3d.low >= 3) { dispose3d(); hide3d("slow"); } } else watch3d.low = 0;
    } catch (e) { /* */ }
  }
  function dispose3d() {
    hxToken++; hxLoading = false; hxBusy = false;
    if (hx) { try { hx.dispose(); } catch (e) { /* */ } hx = null; }
    if (els.view) els.view.innerHTML = "";
  }

  G.FKHyroxRace = {
    open: open, resumeIfAny: resumeIfAny, isActive: isActive, isOpen: isOpen, close: close,
    /* dùng cho test / trang thử */
    _html: { setup: setupHtml, options: optionsHtml, runBody: runBodyHtml, stationBody: stationBodyHtml, banner: bannerHtml, summary: summaryHtml, live: liveHtml },
    _state: function () { return S; }, _perf: perf, _hx: function () { return hx; }, _saveResult: saveResult,
    _video: openVideo, _closeVideo: closeVideo, _modal: function () { return modalEl; }, _modalAct: function (k) { var f = modalActs && modalActs[k]; if (f) f(); }
  };
})();
