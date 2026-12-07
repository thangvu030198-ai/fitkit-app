/* =========================================================================
   hyrox/hyrox-race-core.js — MÁY TRẠNG THÁI buổi mô phỏng race (bộ môn Hyrox)
   Thuần dữ liệu: không DOM, không timer. Chạy được trong trình duyệt
   (window.FKHyroxRaceCore) và node (module.exports) để test.

   16 chặng: leg 0,2,4…14 = chạy 1 km (km 1…8); leg 1,3,5…15 = trạm 1…8.
   Mỗi trạm gồm 2 pha: "rox" (roxzone — từ lúc xong 1 km tới lúc bắt đầu trạm)
   rồi "work" (đang làm trạm). leg = 16 → xong.
   Mọi thời gian tính theo mốc Date.now() (truyền `now` vào từng hàm để test),
   KHÔNG đếm tick → sống sót khi app bị tắt nền. Trạng thái là JSON thuần.
   ========================================================================= */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  if (root) root.FKHyroxRaceCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var KEY = "fk_hyrox_race_v1";
  var EXPIRE_MS = 20 * 3600 * 1000;      // buổi dở hết hạn sau 20 giờ
  var UNDO_MS = 8000;                    // "Hoàn tác" sống 8 giây
  var RUN_M = 1000;
  var LEGS = 16;

  /* ---- 8 trạm (thứ tự race). tier: 1 = Nữ Open, 2 = Nữ Pro / Nam Open, 3 = Nam Pro ---- */
  var STATIONS = [
    { idx: 1, key: "skierg",            name: "SkiErg",            nameVi: "SkiErg",         value: 1000, unit: "m",   inLabel: "ĐÃ KÉO",   inUnit: "m",    inMax: 1000, inHint: "Nhập từ màn hình máy" },
    { idx: 2, key: "sled_push",         name: "Sled Push",         nameVi: "Đẩy xe trượt",   value: 50,   unit: "m",   inLabel: "SỐ LƯỢT",  inUnit: "lượt", inMax: 4,    inHint: "Mỗi lượt 12,5 m", loads: [102, 152, 202] },
    { idx: 3, key: "sled_pull",         name: "Sled Pull",         nameVi: "Kéo xe trượt",   value: 50,   unit: "m",   inLabel: "SỐ LƯỢT",  inUnit: "lượt", inMax: 4,    inHint: "Mỗi lượt 12,5 m", loads: [78, 103, 153] },
    { idx: 4, key: "burpee_broad_jump", name: "Burpee Broad Jump", nameVi: "Burpee bật xa",  value: 80,   unit: "m",   inLabel: "ĐÃ BẬT",   inUnit: "m",    inMax: 80,   inHint: "Ước theo vạch sân" },
    { idx: 5, key: "row",               name: "Rowing",            nameVi: "Chèo thuyền",    value: 1000, unit: "m",   inLabel: "ĐÃ CHÈO",  inUnit: "m",    inMax: 1000, inHint: "Nhập từ màn hình máy" },
    { idx: 6, key: "farmers_carry",     name: "Farmers Carry",     nameVi: "Xách tạ đi bộ",  value: 200,  unit: "m",   inLabel: "ĐÃ XÁCH",  inUnit: "m",    inMax: 200,  inHint: "Ước theo vạch sân", loads: [16, 24, 32], pair: true },
    { idx: 7, key: "sandbag_lunge",     name: "Sandbag Lunge",     nameVi: "Lunge bao cát",  value: 100,  unit: "m",   inLabel: "ĐÃ LUNGE", inUnit: "m",    inMax: 100,  inHint: "Ước theo vạch sân", loads: [10, 20, 30] },
    { idx: 8, key: "wall_ball",         name: "Wall Balls",        nameVi: "Ném bóng tường", value: 100,  unit: "lần", inLabel: "ĐÃ NÉM",   inUnit: "lần",  inMax: 100,  inHint: "Đếm số lần hợp lệ", loads: [4, 6, 9] }
  ];
  /* tỉ trọng thời gian trạm (giây điển hình hạng Open) — chỉ dùng để chia mục tiêu */
  var ST_WEIGHT = [270, 180, 270, 300, 285, 135, 285, 360];
  var SHARE = { run: 0.50, station: 0.41, rox: 0.09 };

  /* ---- 4 cách đo 1 km ---- */
  var METHODS = {
    watch:     { id: "watch",     name: "Đồng hồ",      locked: true,  comingSoon: true, desc: "Tự phát hiện xong 1 km bằng đồng hồ." },
    outdoor:   { id: "outdoor",   name: "Ngoài trời",   locked: false, desc: "GPS điện thoại tự đo 1 km. Nút “Xong 1 km” chỉ để dự phòng." },
    treadmill: { id: "treadmill", name: "Máy chạy bộ",  locked: false, desc: "Nhìn km trên máy, đủ 1 km thì giữ nút. Hoặc nhập tốc độ để app tự chuyển chặng." },
    laps:      { id: "laps",      name: "Đếm vòng",     locked: false, desc: "Sân, phòng gym. Nhập độ dài 1 vòng, chạm mỗi lần qua vạch." }
  };
  var METHOD_ORDER = ["watch", "outdoor", "treadmill", "laps"];

  function num(x, d) { x = +x; return isFinite(x) ? x : d; }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nowOf(now) { return typeof now === "number" && isFinite(now) ? now : Date.now(); }

  function normDivision(d) { d = String(d || "open").toLowerCase(); return d === "pro" || d === "doubles" ? d : "open"; }
  function normGender(g) {
    g = String(g || "male").toLowerCase();
    if (g === "f" || g === "female" || g === "nu" || g === "nữ") return "female";
    if (g === "mixed") return "mixed";
    return "male";
  }
  function tier(division, gender) {
    division = normDivision(division); gender = normGender(gender);
    if (gender === "female") return division === "pro" ? 2 : 1;
    return division === "pro" ? 3 : 2;         // nam / mixed: Open & Doubles = bậc 2, Pro = bậc 3
  }
  function divisionLabel(division, gender) {
    division = normDivision(division); gender = normGender(gender);
    var d = division === "pro" ? "PRO" : division === "doubles" ? "DOUBLES" : "OPEN";
    var g = gender === "female" ? "NỮ" : gender === "mixed" ? "MIXED" : "NAM";
    return d + " " + g;
  }
  function vnNum(x) { return String(x).replace(".", ","); }

  /** Thông số 1 trạm theo hạng: {idx,key,name,nameVi,value,unit,loadKg,loadText,sub,inLabel,inUnit,inMax,inHint} */
  function stationSpec(idx, division, gender) {
    var s = STATIONS[clamp((idx | 0) - 1, 0, 7)];
    var t = tier(division, gender), out = {};
    for (var k in s) if (k !== "loads" && k !== "pair") out[k] = s[k];
    var meas = s.unit === "lần" ? s.value + " lần" : s.value + " m";
    out.loadKg = s.loads ? s.loads[t - 1] : null;
    out.loadText = "";
    if (s.key === "skierg" || s.key === "row") out.loadText = "damper 6";
    else if (s.key === "burpee_broad_jump") out.loadText = "thể trọng";
    else if (s.key === "wall_ball") out.loadText = "bóng " + out.loadKg + " kg · đích " + (normGender(gender) === "female" ? "2,70" : "3,00") + " m";
    else if (s.pair) out.loadText = "2 × " + out.loadKg + " kg";
    else if (out.loadKg) out.loadText = out.loadKg + " kg";
    out.sub = meas + (out.loadText ? " · " + out.loadText : "");
    return out;
  }

  /** Mục tiêu từng chặng suy từ targetSec: {run, rox, stations[8], total} (giây, tổng đúng bằng total) */
  function targets(targetSec) {
    var T = Math.round(clamp(num(targetSec, 5400), 1800, 6 * 3600));
    var run = Math.round(T * SHARE.run / 8);
    var rox = Math.round(T * SHARE.rox / 8);
    var left = T - run * 8 - rox * 8, sumW = 0, i, st = [], acc = 0;
    for (i = 0; i < 8; i++) sumW += ST_WEIGHT[i];
    for (i = 0; i < 8; i++) { var v = i < 7 ? Math.round(left * ST_WEIGHT[i] / sumW) : left - acc; st.push(v); acc += v; }
    return { total: T, run: run, rox: rox, stations: st };
  }

  /* ------------------------------------------------------------------ */
  /** Tạo buổi ở bước chọn cách đo (chưa bắt đầu). */
  function create(opts) {
    opts = opts || {};
    var s = {
      v: 1,
      division: normDivision(opts.division), gender: normGender(opts.gender),
      targetSec: targets(opts.targetSec).total, planId: opts.planId || null,
      method: "treadmill", treadmillKmh: 0, lapLenM: 200,
      phase: "setup",            // setup | run | station | done
      leg: 0,
      startedAt: 0, shiftMs: 0,  // shiftMs = tổng thời gian đã tạm dừng
      legStartAt: 0,             // mốc bắt đầu chặng hiện tại (đã cộng bù tạm dừng)
      stationPhase: null,        // "rox" | "work"
      workStartAt: 0,
      mStartAt: 0, carryM: 0,    // đổi cách đo giữa chặng: giữ số mét đã có
      laps: 0, gpsM: 0, gpsLast: null, gpsAcc: null, gpsFixes: 0,
      paused: false, pausedAt: 0,
      splits: [], values: {},
      undo: null, finishedAt: 0, partial: false, savedAt: 0
    };
    if (opts.method) setMethod(s, opts.method, opts);
    return s;
  }

  /** Chọn / đổi cách đo. Đồng hồ bị khoá (sắp ra mắt) → {ok:false, reason:"coming_soon"} và giữ nguyên cách cũ. */
  function setMethod(s, method, o, now) {
    var m = METHODS[method];
    if (!m) return { ok: false, reason: "unknown" };
    if (m.locked) return { ok: false, reason: "coming_soon" };
    o = o || {};
    if (s.phase === "run") {            // đổi giữa chặng: chốt số mét đã có rồi đo tiếp bằng cách mới
      now = nowOf(now);
      var p = runProgress(s, now);
      s.carryM = Math.min(RUN_M - 1, Math.round(p.m));
      s.mStartAt = s.paused ? s.pausedAt : now;
      s.laps = 0; s.gpsM = 0; s.gpsLast = null;
    }
    s.method = method;
    if (o.treadmillKmh !== undefined) setTreadmillSpeed(s, o.treadmillKmh, now);
    if (o.lapLenM !== undefined) setLapLen(s, o.lapLenM);
    return { ok: true };
  }
  function setTreadmillSpeed(s, kmh, now) {
    kmh = num(String(kmh).replace(",", "."), 0);
    kmh = kmh > 0 ? clamp(Math.round(kmh * 10) / 10, 3, 25) : 0;
    if (s.phase === "run" && s.method === "treadmill" && kmh !== s.treadmillKmh) {
      now = nowOf(now);
      s.carryM = Math.min(RUN_M - 1, Math.round(runProgress(s, now).m)); s.mStartAt = s.paused ? s.pausedAt : now;
    }
    s.treadmillKmh = kmh; return kmh;
  }
  function setLapLen(s, m) {
    m = num(String(m).replace(",", "."), 0);
    s.lapLenM = m > 0 ? clamp(Math.round(m), 20, 1000) : 200; return s.lapLenM;
  }
  function lapsNeeded(s) { return Math.max(1, Math.ceil((RUN_M - (s.phase === "run" && s.method === "laps" ? s.carryM : 0)) / s.lapLenM)); }
  /** Giây để xong 1 km ở tốc độ máy (0 nếu chưa nhập) */
  function treadmillSecPerKm(kmh) { kmh = num(kmh, 0); return kmh > 0 ? 3600 / kmh : 0; }

  /* ---- thời gian ---- */
  function clock(s, now) { return s.paused ? s.pausedAt : (s.phase === "done" ? s.finishedAt : nowOf(now)); }
  function totalMs(s, now) { if (!s.startedAt) return 0; return Math.max(0, clock(s, now) - s.startedAt - s.shiftMs); }
  function legMs(s, now) { if (!s.startedAt || s.phase === "done") return 0; return Math.max(0, clock(s, now) - s.legStartAt); }
  /** Thời gian trạm (chỉ pha work) */
  function workMs(s, now) { if (s.phase !== "station" || s.stationPhase !== "work") return 0; return Math.max(0, clock(s, now) - s.workStartAt); }
  /** Roxzone của trạm hiện tại: đang đo (rox) hoặc đã chốt (work) */
  function roxMs(s, now) {
    if (s.phase !== "station") return 0;
    if (s.stationPhase === "rox") return Math.max(0, clock(s, now) - s.legStartAt);
    return Math.max(0, s.workStartAt - s.legStartAt);
  }

  function kmNo(s) { return Math.min(8, (s.leg >> 1) + 1); }       // km / trạm hiện tại 1..8
  function isRunLeg(leg) { return leg < LEGS && leg % 2 === 0; }

  /** Bắt đầu race */
  function start(s, now) {
    if (s.phase !== "setup") return false;
    now = nowOf(now);
    s.startedAt = now; s.shiftMs = 0; s.leg = 0; s.phase = "run";
    beginRun(s, now); s.savedAt = now;
    return true;
  }
  function beginRun(s, at) {
    s.phase = "run"; s.legStartAt = at; s.mStartAt = at; s.carryM = 0; s.laps = 0; s.gpsM = 0; s.gpsLast = null;
    s.stationPhase = null; s.workStartAt = 0;
  }

  /** Tiến độ 1 km hiện tại: {m, total, est, src, pct} — est = ước lượng theo pace mục tiêu (chỉ bấm tay) */
  function runProgress(s, now) {
    if (s.phase !== "run") return { m: 0, total: RUN_M, est: false, src: s.method, pct: 0 };
    var t = Math.max(0, clock(s, now) - s.mStartAt) / 1000, m = s.carryM, est = false, src = s.method;
    if (s.method === "outdoor") m += s.gpsM;
    else if (s.method === "laps") m += s.laps * s.lapLenM;
    else if (s.method === "treadmill" && s.treadmillKmh > 0) m += t * s.treadmillKmh / 3.6;
    else { est = true; src = "estimate"; m += t / targets(s.targetSec).run * RUN_M; m = Math.min(m, 990); }
    m = clamp(m, 0, RUN_M);
    return { m: m, total: RUN_M, est: est, src: src, pct: m / RUN_M };
  }

  /** Pace hiện tại (giây/km) + so mục tiêu: {sec, targetSec, diff, status:"on"|"fast"|"slow"|"none", est} */
  function pace(s, now) {
    var tg = targets(s.targetSec).run, p = runProgress(s, now), sec = 0, est = p.est;
    if (s.phase === "run") {
      if (s.method === "treadmill" && s.treadmillKmh > 0) sec = treadmillSecPerKm(s.treadmillKmh);
      else if (!p.est && p.m - s.carryM >= 40) sec = (Math.max(0, clock(s, now) - s.mStartAt) / 1000) / ((p.m - s.carryM) / RUN_M);
      else { var lr = lastSplit(s, "run"); sec = lr ? lr.sec : 0; est = true; }
    }
    sec = sec > 0 ? clamp(sec, 120, 1800) : 0;
    var diff = sec ? Math.round(sec - tg) : 0;
    return { sec: sec, targetSec: tg, diff: diff, status: !sec ? "none" : Math.abs(diff) <= 5 ? "on" : diff < 0 ? "fast" : "slow", est: est };
  }
  function lastSplit(s, type) { for (var i = s.splits.length - 1; i >= 0; i--) if (s.splits[i].type === type) return s.splits[i]; return null; }

  /* ---- hoàn tác ---- */
  function snapshot(s) { var c = clone(s); c.undo = null; return c; }
  function armUndo(s, snap, at, info) { s.undo = { until: at + UNDO_MS, snap: snap, info: info }; }
  function canUndo(s, now) { return !!(s.undo && !s.paused && nowOf(now) <= s.undo.until); }
  /** Hoàn tác thao tác "xong chặng" gần nhất (trong UNDO_MS). Thời gian vẫn chạy tiếp như chưa bấm. */
  function undo(s, now) {
    if (!canUndo(s, now)) { if (s.undo && nowOf(now) > s.undo.until) s.undo = null; return false; }
    var snap = s.undo.snap;
    for (var k in s) delete s[k];
    for (k in snap) s[k] = snap[k];
    s.undo = null;
    // tự chuyển chặng theo tốc độ máy mà bị hoàn tác → tắt tự chuyển cho km này (nếu không sẽ tự xong lại ngay)
    if (s.phase === "run" && s.method === "treadmill" && s.treadmillKmh > 0 && runProgress(s, now).m >= RUN_M) { s.autoOff = true; }
    return true;
  }

  /**
   * Xong chặng hiện tại. `at` = thời điểm xong (mặc định now; tự chuyển theo tốc độ máy dùng mốc đúng giờ).
   * Trả về {type, idx, sec, targetSec, diff, auto} hoặc null.
   */
  function completeLeg(s, now, o) {
    if (s.phase !== "run" && s.phase !== "station") return null;
    if (s.paused) return null;
    now = nowOf(now); o = o || {};
    var at = typeof o.at === "number" ? clamp(o.at, s.legStartAt, now) : now;
    var snap = snapshot(s), tg = targets(s.targetSec), idx = kmNo(s), info;
    if (s.phase === "run") {
      var sec = (at - s.legStartAt) / 1000;
      s.splits.push({ type: "run", idx: idx, name: "Chạy km " + idx, sec: round1(sec), targetSec: tg.run, value: 1000, unit: "m", auto: o.auto || undefined });
      info = { type: "run", idx: idx, sec: round1(sec), targetSec: tg.run, diff: Math.round(sec - tg.run), auto: o.auto || null };
      s.leg++; s.phase = "station"; s.stationPhase = "rox"; s.legStartAt = at; s.workStartAt = 0; s.autoOff = false;
      s.laps = 0; s.gpsM = 0; s.carryM = 0;
    } else {
      var spec = stationSpec(idx, s.division, s.gender), stT = tg.stations[idx - 1];
      var roxSec, workSec, est = false;
      if (s.stationPhase === "work") { roxSec = (s.workStartAt - s.legStartAt) / 1000; workSec = (at - s.workStartAt) / 1000; }
      else {   // không chạm "tới trạm": roxzone ước lượng = mục tiêu roxzone (không quá 1/3 thời gian chặng)
        var all = (at - s.legStartAt) / 1000; roxSec = Math.min(tg.rox, all / 3); workSec = all - roxSec; est = true;
      }
      s.splits.push({ type: "roxzone", idx: idx, name: "Roxzone " + idx, sec: round1(roxSec), targetSec: tg.rox, est: est || undefined });
      var sp = { type: "station", idx: idx, key: spec.key, name: spec.name, nameVi: spec.nameVi, sec: round1(workSec), targetSec: stT, value: spec.value, unit: spec.unit };
      if (s.values[idx] != null) { sp.entered = s.values[idx]; sp.enteredUnit = spec.inUnit; }
      s.splits.push(sp);
      info = { type: "station", idx: idx, name: spec.name, sec: round1(workSec), targetSec: stT, diff: Math.round(workSec - stT), roxSec: round1(roxSec) };
      s.leg++;
      if (s.leg >= LEGS) { s.phase = "done"; s.finishedAt = at; s.stationPhase = null; }
      else beginRun(s, at);
    }
    armUndo(s, snap, now, info);
    s.savedAt = now;
    return info;
  }
  function round1(x) { return Math.round(x * 10) / 10; }

  /** Tới trạm: chốt roxzone, bắt đầu tính giờ trạm */
  function arriveStation(s, now) {
    if (s.phase !== "station" || s.stationPhase !== "rox" || s.paused) return false;
    now = nowOf(now); s.stationPhase = "work"; s.workStartAt = now; s.savedAt = now; return true;
  }
  /** Ô nhập nhanh kết quả trạm (không bắt buộc) */
  function setStationValue(s, v) {
    if (s.phase !== "station") return null;
    var idx = kmNo(s), spec = stationSpec(idx, s.division, s.gender);
    if (v === "" || v == null || !isFinite(+v)) { delete s.values[idx]; return null; }
    v = clamp(Math.round(+v), 0, spec.inMax); s.values[idx] = v; return v;
  }

  /** Đếm vòng: chạm mỗi lần qua vạch. Đủ 1000 m → tự xong chặng. Trả {laps, need, done, info} */
  function tapLap(s, now) {
    if (s.phase !== "run" || s.method !== "laps" || s.paused) return null;
    now = nowOf(now);
    var need = lapsNeeded(s);
    s.laps++; s.savedAt = now;
    if (s.laps >= need) { var info = completeLeg(s, now, { auto: "laps" }); return { laps: need, need: need, done: true, info: info }; }
    return { laps: s.laps, need: need, done: false, info: null };
  }
  function undoLap(s) { if (s.phase === "run" && s.method === "laps" && s.laps > 0) { s.laps--; return true; } return false; }

  /* ---- GPS ---- */
  var GPS_MAX_ACC = 30;      // bỏ điểm sai số > 30 m
  var GPS_MAX_SPEED = 8.5;   // m/s — nhanh hơn là nhảy toạ độ
  function haversine(a, b) {
    var R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
  }
  /**
   * Nạp 1 điểm GPS {lat, lon, acc, t}. Lọc nhiễu: bỏ điểm acc kém, bỏ rung tại chỗ, bỏ cú nhảy.
   * Đủ 1000 m → tự xong chặng. Trả {used, reason, m, done, info}
   */
  function addGps(s, fix, now) {
    now = nowOf(now);
    if (!fix || !isFinite(fix.lat) || !isFinite(fix.lon)) return { used: false, reason: "bad" };
    var acc = num(fix.acc, 999), t = num(fix.t, now);
    s.gpsAcc = Math.round(acc);
    if (s.phase !== "run" || s.method !== "outdoor") { return { used: false, reason: "idle" }; }
    if (s.paused) { s.gpsLast = null; return { used: false, reason: "paused" }; }
    if (acc > GPS_MAX_ACC) return { used: false, reason: "accuracy" };
    var p = { lat: +fix.lat, lon: +fix.lon, t: t, acc: acc };
    if (!s.gpsLast) { s.gpsLast = p; s.gpsFixes = 1; return { used: true, reason: "first", m: s.gpsM, done: false }; }
    var d = haversine(s.gpsLast, p), dt = Math.max(0.001, (t - s.gpsLast.t) / 1000);
    if (d < Math.max(4, acc * 0.4)) return { used: false, reason: "jitter", m: s.gpsM };          // chưa đi đủ xa so với sai số
    if (d / dt > GPS_MAX_SPEED) { if (dt > 20) s.gpsLast = p; return { used: false, reason: "jump", m: s.gpsM }; }
    s.gpsM += d; s.gpsLast = p; s.gpsFixes++; s.savedAt = now;
    if (s.carryM + s.gpsM >= RUN_M) { var info = completeLeg(s, now, { auto: "gps" }); return { used: true, reason: "ok", m: RUN_M, done: true, info: info }; }
    return { used: true, reason: "ok", m: s.gpsM, done: false };
  }

  /**
   * Gọi định kỳ (và khi mở lại app): tự chuyển chặng khi máy chạy bộ có tốc độ và đã đủ thời gian.
   * Mốc xong = đúng thời điểm đủ 1 km (kể cả khi app đang ở nền). Trả info như completeLeg hoặc null.
   */
  function tick(s, now) {
    now = nowOf(now);
    if (s.undo && now > s.undo.until) s.undo = null;
    if (s.phase !== "run" || s.paused || s.autoOff) return null;
    if (s.method === "treadmill" && s.treadmillKmh > 0) {
      var due = s.mStartAt + (RUN_M - s.carryM) / (s.treadmillKmh / 3.6) * 1000;
      if (now >= due) return completeLeg(s, now, { at: due, auto: "treadmill" });
    }
    return null;
  }

  /* ---- tạm dừng ---- */
  function pause(s, now) {
    if (s.paused || (s.phase !== "run" && s.phase !== "station")) return false;
    s.paused = true; s.pausedAt = nowOf(now); s.gpsLast = null; s.savedAt = s.pausedAt; return true;
  }
  function resume(s, now) {
    if (!s.paused) return false;
    now = nowOf(now);
    var d = Math.max(0, now - s.pausedAt);
    s.shiftMs += d; s.legStartAt += d; s.mStartAt += d; if (s.workStartAt) s.workStartAt += d;
    if (s.undo) s.undo.until += d;
    s.paused = false; s.pausedAt = 0; s.gpsLast = null; s.savedAt = now; return true;
  }

  /** Kết thúc sớm (lưu phần đã làm). `at` = mốc chốt chặng dở (mặc định now). */
  function finishEarly(s, now, at) {
    if (s.phase !== "run" && s.phase !== "station") return false;
    now = nowOf(now);
    if (s.paused) { at = s.pausedAt; s.paused = false; }
    at = typeof at === "number" ? clamp(at, s.legStartAt, now) : now;
    s.undo = null; s.partial = true; s.phase = "done"; s.finishedAt = at; s.stationPhase = null; s.savedAt = now;
    return true;
  }

  function isActive(s) { return !!s && (s.phase === "run" || s.phase === "station"); }

  /** Chặng kế tiếp để hiện ô "TIẾP THEO": {type, idx, name, sub} */
  function nextUp(s) {
    if (s.phase === "run") { var sp = stationSpec(kmNo(s), s.division, s.gender); return { type: "station", idx: sp.idx, name: sp.name, nameVi: sp.nameVi, sub: sp.value + (sp.unit === "lần" ? " lần" : " m") }; }
    if (s.phase === "station") { var n = kmNo(s) + 1; return n > 8 ? { type: "finish", idx: 0, name: "Về đích", sub: "" } : { type: "run", idx: n, name: "Chạy km " + n, sub: "1000 m" }; }
    return null;
  }

  /** Kết quả theo mục 8 đặc tả (FKHyrox.saveRaceResult) */
  function buildResult(s) {
    var total = 0, i, splits = [];
    for (i = 0; i < s.splits.length; i++) { var p = clone(s.splits[i]); total += p.sec; splits.push(p); }
    var wall = s.finishedAt ? Math.max(0, (s.finishedAt - s.startedAt - s.shiftMs) / 1000) : total;
    return {
      startedAt: s.startedAt, totalSec: Math.round(s.partial ? wall : total),
      division: s.division, gender: s.gender,
      method: s.method === "treadmill" && !(s.treadmillKmh > 0) ? "manual" : s.method,
      targetSec: s.targetSec, planId: s.planId || null,
      splits: splits, partial: !!s.partial, legsDone: Math.min(LEGS, s.leg), finishedAt: s.finishedAt || 0
    };
  }
  /** Tổng theo loại: {run, station, roxzone} giây */
  function sums(splits) {
    var o = { run: 0, station: 0, roxzone: 0 };
    (splits || []).forEach(function (p) { if (o[p.type] != null) o[p.type] += p.sec || 0; });
    return o;
  }

  /* ---- lưu / khôi phục ---- */
  function serialize(s, now) { s.savedAt = nowOf(now); return JSON.stringify(s); }
  /** Chuỗi JSON → state; null nếu hỏng / hết hạn 20 giờ / chưa bắt đầu / đã xong */
  function restore(str, now) {
    var s; try { s = typeof str === "string" ? JSON.parse(str) : null; } catch (e) { return null; }
    if (!s || s.v !== 1 || !s.startedAt || !Array.isArray(s.splits)) return null;
    if (s.phase !== "run" && s.phase !== "station") return null;
    now = nowOf(now);
    if (now - s.startedAt > EXPIRE_MS || now < s.startedAt - 60000) return null;
    if (!METHODS[s.method] || METHODS[s.method].locked) s.method = "treadmill";
    s.values = s.values || {}; s.gpsLast = null;
    if (s.undo && now > s.undo.until) s.undo = null;
    return s;
  }
  function save(storage, s, now) { try { if (isActive(s)) storage.setItem(KEY, serialize(s, now)); else storage.removeItem(KEY); return true; } catch (e) { return false; } }
  function load(storage, now) {
    var raw; try { raw = storage.getItem(KEY); } catch (e) { return null; }
    if (!raw) return null;
    var s = restore(raw, now);
    if (!s) { try { storage.removeItem(KEY); } catch (e2) { /* */ } }
    return s;
  }
  function clear(storage) { try { storage.removeItem(KEY); } catch (e) { /* */ } }

  /* ---- định dạng ---- */
  function fmt(sec, forceH) {
    sec = Math.max(0, Math.floor(num(sec, 0)));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = sec % 60;
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
    return h > 0 || forceH ? h + ":" + p2(m) + ":" + p2(ss) : m + ":" + p2(ss);
  }
  /** "Nhanh hơn 8 giây" / "Chậm 8 giây" / "Đúng mục tiêu" (+ phút nếu ≥ 60 s) */
  function diffText(diff) {
    diff = Math.round(diff); var a = Math.abs(diff);
    if (a < 1) return "Đúng mục tiêu";
    var t = a >= 60 ? fmt(a) + " phút" : a + " giây";
    return (diff < 0 ? "Nhanh hơn " : "Chậm ") + t;
  }

  return {
    KEY: KEY, EXPIRE_MS: EXPIRE_MS, UNDO_MS: UNDO_MS, RUN_M: RUN_M, LEGS: LEGS,
    STATIONS: STATIONS, METHODS: METHODS, METHOD_ORDER: METHOD_ORDER,
    stationSpec: stationSpec, targets: targets, tier: tier, divisionLabel: divisionLabel, normGender: normGender, normDivision: normDivision,
    create: create, setMethod: setMethod, setTreadmillSpeed: setTreadmillSpeed, setLapLen: setLapLen, lapsNeeded: lapsNeeded, treadmillSecPerKm: treadmillSecPerKm,
    start: start, completeLeg: completeLeg, arriveStation: arriveStation, setStationValue: setStationValue,
    tapLap: tapLap, undoLap: undoLap, addGps: addGps, haversine: haversine, tick: tick,
    pause: pause, resume: resume, undo: undo, canUndo: canUndo, finishEarly: finishEarly, isActive: isActive,
    totalMs: totalMs, legMs: legMs, workMs: workMs, roxMs: roxMs, kmNo: kmNo, isRunLeg: isRunLeg,
    runProgress: runProgress, pace: pace, nextUp: nextUp, buildResult: buildResult, sums: sums,
    serialize: serialize, restore: restore, save: save, load: load, clear: clear,
    fmt: fmt, diffText: diffText, vnNum: vnNum
  };
});
