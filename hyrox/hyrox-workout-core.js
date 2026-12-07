/* =========================================================================
   hyrox/hyrox-workout-core.js — MÁY TRẠNG THÁI buổi tập Hyrox 3D (T2 · 24/11/2026)
   Thuần dữ liệu: không DOM, không timer. Chạy trong trình duyệt (window.FKHyroxWorkoutCore)
   và node (module.exports) để test. Nạp LƯỜI khi bấm mở một buổi (FKHyrox.openWorkout).

   Một buổi (hyrox/hyrox-sessions.js) = các PHẦN (part), mỗi phần một cấu trúc:
     ft (for time — làm lần lượt) · rounds (N vòng, nghỉ giữa vòng) · interval (làm/nghỉ, nghỉ sau mỗi vòng)
     emom (mỗi phút một khối, hết phút tự chuyển) · amrap (tối đa vòng trong X phút) · ladder (bậc tăng dần)
   Mỗi phần gồm các KHỐI {type:'run'|'station'|'exercise'|'rest', key, target:{m|reps|sec|cal}, load?}.
   compile() trải buổi thành danh sách BƯỚC (step) tuyến tính:
     mode "goal"  — khối theo quãng/reps: giữ nút để xong (đo thời gian thật)
     mode "time"  — khối theo thời gian / nghỉ: tự chuyển khi hết giờ (vẫn bấm xong sớm được)
     mode "emom"  — một phút EMOM: bấm "xong" khi làm xong (phần còn lại của phút là nghỉ), hết phút tự chuyển
     mode "amrap" — X phút: bấm xong từng khối, hết vòng thì +1 vòng, hết giờ tự chốt số vòng
   Thời gian theo mốc Date.now() (truyền `now` để test) → sống sót khi app bị tắt nền; trạng thái là JSON thuần.
   tick(now) trả mảng sự kiện cho UI: {type:"cue", n:3|2|1} · {type:"go"} · {type:"ten"} (còn 10 s) ·
     {type:"rest"} · {type:"work"} · {type:"step"} · {type:"done"}.
   ========================================================================= */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module && module.exports) module.exports = api;
  if (root) root.FKHyroxWorkoutCore = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function () {
  "use strict";

  var KEY = "fk_hyrox_workout_v1";
  var EXPIRE_MS = 20 * 3600 * 1000;
  var UNDO_MS = 8000;
  var COUNT_MS = 3000;            // đếm 3-2-1 trước khi bắt đầu
  var KINDS = ["ft", "rounds", "interval", "emom", "amrap", "ladder"];
  var TYPES = ["run", "station", "exercise", "rest"];

  function num(x, d) { x = +x; return isFinite(x) ? x : d; }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nowOf(now) { return typeof now === "number" && isFinite(now) ? now : Date.now(); }
  function r1(x) { return Math.round(x * 10) / 10; }

  /* ---------- mục tiêu ---------- */
  /** chuẩn hoá mục tiêu: giữ đúng MỘT trong m / reps / sec / cal */
  function normTarget(t) {
    t = t || {};
    if (num(t.m, 0) > 0) return { m: Math.round(num(t.m, 0) * 10) / 10 };
    if (num(t.reps, 0) > 0) return { reps: Math.round(num(t.reps, 0)) };
    if (num(t.cal, 0) > 0) return { cal: Math.round(num(t.cal, 0)) };
    if (num(t.sec, 0) > 0) return { sec: Math.round(num(t.sec, 0)) };
    return {};
  }
  function targetUnit(t) { return t.m ? "m" : t.reps ? "lần" : t.cal ? "cal" : t.sec ? "giây" : ""; }
  function targetValue(t) { return t.m || t.reps || t.cal || t.sec || 0; }
  /** "1000 m" · "20 lần" · "15 cal" · "40 giây" · "2:00" · "25 phút" */
  function targetText(t) {
    t = t || {};
    if (t.m) return t.m >= 1000 && t.m % 100 === 0 ? String(t.m / 1000).replace(".", ",") + " km" : String(t.m).replace(".", ",") + " m";
    if (t.reps) return t.reps + " lần";
    if (t.cal) return t.cal + " cal";
    if (t.sec) return t.sec >= 60 ? (t.sec % 60 === 0 ? t.sec / 60 + " phút" : fmt(t.sec)) : t.sec + " giây";
    return "";
  }

  /* ---------- trải buổi thành các bước ---------- */
  function mkStep(b, pi, part, extra) {
    var t = normTarget(b.target), isRest = b.type === "rest";
    var s = {
      t: isRest ? "rest" : "work", bt: TYPES.indexOf(b.type) >= 0 ? b.type : "exercise", key: String(b.key || (isRest ? "rest" : "run")),
      name: String(b.name || ""), target: t, load: b.load || null, note: b.note || "",
      mode: isRest || t.sec ? "time" : "goal", dur: isRest || t.sec ? (t.sec || num(b.sec, 60)) : 0,
      part: pi, kind: part.kind, label: part.label || "", round: 1, rounds: 1
    };
    if (b.anim !== undefined) s.anim = b.anim; else if (isRest) s.anim = "rest";          // khoá hoạt động 3D (FKHyroxSessions.filler) — null = chưa có clip
    for (var k in extra) s[k] = extra[k];
    return s;
  }
  function restStep(sec, pi, part, extra) { return mkStep({ type: "rest", key: "rest", target: { sec: sec } }, pi, part, extra || {}); }

  /**
   * session → danh sách bước. opts.fill(block) (tuỳ chọn) bổ sung name/load hiển thị theo hạng.
   * Bước luôn là JSON thuần; trạng thái buổi giữ bản sao để khôi phục không cần dữ liệu kho.
   */
  function compile(session, opts) {
    opts = opts || {};
    var fill = typeof opts.fill === "function" ? opts.fill : function (b) { return b; };
    var parts = Array.isArray(session && session.parts) ? session.parts : [], out = [];
    parts.forEach(function (part, pi) {
      var kind = KINDS.indexOf(part.kind) >= 0 ? part.kind : "ft";
      part = { kind: kind, label: part.label || "", rounds: part.rounds, rest: part.rest, minutes: part.minutes, every: part.every, rungs: part.rungs, work: part.work, restAfter: part.restAfter, blocks: (part.blocks || []).map(fill) };
      var B = part.blocks, N, r, i;
      if (kind === "ft") {
        B.forEach(function (b) { out.push(mkStep(b, pi, part, {})); });
      } else if (kind === "rounds" || kind === "interval") {
        N = Math.max(1, Math.round(num(part.rounds, 1)));
        var rest = Math.max(0, Math.round(num(part.rest, 0)));
        for (r = 1; r <= N; r++) {
          for (i = 0; i < B.length; i++) {
            var b = B[i], x = { round: r, rounds: N };
            if (kind === "interval" && part.work && !normTarget(b.target).sec && b.type !== "rest" && !(b.target && (b.target.m || b.target.reps || b.target.cal))) b = Object.assign({}, b, { target: { sec: part.work } });
            out.push(mkStep(b, pi, part, x));
          }
          if (rest && r < N) out.push(restStep(rest, pi, part, { round: r, rounds: N }));
        }
      } else if (kind === "ladder") {
        var R = (Array.isArray(part.rungs) ? part.rungs : []).map(function (v) { return Math.max(1, Math.round(num(v, 1))); });
        if (!R.length) R = [1];
        var lrest = Math.max(0, Math.round(num(part.rest, 0)));
        R.forEach(function (v, ri) {
          B.forEach(function (b) {
            var tg = b.target || {}, nb = b;
            if (tg.ladder) { var o = {}; o[tg.ladder === "m" || tg.ladder === "cal" || tg.ladder === "sec" ? tg.ladder : "reps"] = v; nb = Object.assign({}, b, { target: o }); }
            out.push(mkStep(nb, pi, part, { round: ri + 1, rounds: R.length, rung: v }));
          });
          if (lrest && ri < R.length - 1) out.push(restStep(lrest, pi, part, { round: ri + 1, rounds: R.length }));
        });
      } else if (kind === "emom") {
        N = Math.max(1, Math.round(num(part.minutes, 10)));
        var ev = Math.max(15, Math.round(num(part.every, 60)));
        for (r = 1; r <= N; r++) {
          var eb = B[(r - 1) % Math.max(1, B.length)] || { type: "rest", key: "rest" };
          out.push(mkStep(eb, pi, part, { mode: "emom", dur: ev, round: r, rounds: N, t: eb.type === "rest" ? "rest" : "work" }));
        }
      } else if (kind === "amrap") {
        var M = Math.max(1, num(part.minutes, 10));
        var st = mkStep(B[0] || { type: "exercise", key: "air_squat", target: { reps: 10 } }, pi, part, { mode: "amrap", dur: Math.round(M * 60) });
        st.blocks = B.map(function (b) { return { bt: b.type, key: String(b.key), name: String(b.name || ""), target: normTarget(b.target), load: b.load || null }; });
        out.push(st);
      }
      var ra = Math.round(num(part.restAfter, 0));
      if (ra > 0 && pi < parts.length - 1) out.push(restStep(ra, pi, part, {}));
    });
    out.forEach(function (s, i) { s.i = i; });
    return out;
  }

  /* ---------- ước lượng thời gian (dải chặng + "tổng thời gian ước") ---------- */
  var SPM = { skierg: 0.27, row: 0.26, sled_push: 3.4, sled_pull: 5.2, burpee_broad_jump: 3.8, farmers_carry: 0.75, sandbag_lunge: 2.9, walk: 0.8, lunge: 2.6, treadmill_push: 3.2, goblet_carry: 0.8, bear_crawl: 2.5 };
  var SPR = { wall_ball: 3.2, burpee: 3.6, thruster: 3, push_up: 2, air_squat: 2, kb_swing: 2.2, jumping_jack: 1, slam_ball: 2.3, cable_pull: 1.4, deadlift: 4, back_squat: 4, goblet_squat: 3, broad_jump: 3, sit_up: 2.5, box_step: 2.5, mountain_climber: 0.8 };
  /** giây ước cho 1 bước; paceSec = giây/km chạy (mặc định 330) */
  function estStep(s, paceSec) {
    if (s.mode !== "goal") return s.dur;
    var t = s.target, pace = num(paceSec, 0) > 0 ? paceSec : 330;
    if (s.bt === "run" || s.key === "run") return t.m ? t.m * pace / 1000 : 60;
    if (t.m) return t.m * (SPM[s.key] || 1.2);
    if (t.cal) return t.cal * 4.2;
    if (t.reps) return t.reps * (SPR[s.key] || 2.5);
    return 60;
  }
  function estimate(steps, paceSec) { var a = 0; (steps || []).forEach(function (s) { a += estStep(s, paceSec); }); return Math.round(a); }

  /* ---------- tạo / bắt đầu ---------- */
  function create(session, opts) {
    opts = opts || {};
    var steps = Array.isArray(opts.steps) ? clone(opts.steps) : compile(session, opts);
    return {
      v: 1, sid: String((session && session.id) || opts.sid || ""), name: String((session && session.name) || opts.name || "Buổi tập Hyrox"),
      group: String((session && session.group) || ""), test: (session && session.test) ? clone(session.test) : null,
      division: opts.division || "open", gender: opts.gender || "male", planId: opts.planId || null, paceSec: num(opts.paceSec, 0),
      steps: steps, phase: "ready",            // ready | count | live | done
      countAt: 0, startedAt: 0, shiftMs: 0, paused: false, pausedAt: 0,
      idx: 0, stepAt: 0, emomDone: 0,
      am: null,                                // {bi, rounds, reps, marks:[ms]}
      res: [], vals: {}, cue: { i: -1, m: [] },
      undo: null, finishedAt: 0, partial: false, savedAt: 0
    };
  }
  /** Bắt đầu đếm 3-2-1. countMs = 0 → vào thẳng. */
  function begin(s, now, countMs) {
    if (s.phase !== "ready" || !s.steps.length) return false;
    now = nowOf(now); var c = countMs == null ? COUNT_MS : Math.max(0, countMs);
    s.phase = "count"; s.countAt = now; s.startedAt = now + c; s.savedAt = now; s.cue = { i: -1, m: [] };
    if (!c) { s.phase = "live"; enter(s, 0, s.startedAt); }
    return true;
  }
  function enter(s, i, at) {
    s.idx = i; s.stepAt = at; s.emomDone = 0; s.cue = { i: i, m: [] };
    var st = s.steps[i];
    s.am = st && st.mode === "amrap" ? { bi: 0, rounds: 0, reps: 0, marks: [] } : null;
  }

  /* ---------- đồng hồ ---------- */
  function clock(s, now) { return s.paused ? s.pausedAt : (s.phase === "done" ? s.finishedAt : nowOf(now)); }
  function totalMs(s, now) { if (s.phase !== "live" && s.phase !== "done") return 0; return Math.max(0, clock(s, now) - s.startedAt - s.shiftMs); }
  function stepMs(s, now) { if (s.phase !== "live") return 0; return Math.max(0, clock(s, now) - s.stepAt); }
  /** ms còn lại của bước có giờ (time/emom/amrap); goal → null */
  function remainMs(s, now) {
    var st = cur(s); if (!st || s.phase !== "live" || st.mode === "goal") return null;
    return Math.max(0, st.dur * 1000 - stepMs(s, now));
  }
  function countLeft(s, now) { if (s.phase !== "count") return 0; return Math.max(0, s.startedAt - (s.paused ? s.pausedAt : nowOf(now))); }
  function cur(s) { return s.phase === "live" ? s.steps[s.idx] || null : null; }
  function next(s) { if (s.phase === "ready" || s.phase === "count") return s.steps[0] || null; return s.phase === "live" ? s.steps[s.idx + 1] || null : null; }
  /** bước làm việc kế tiếp (bỏ qua nghỉ) — "khối tới" ở màn nghỉ */
  function nextWork(s) { for (var i = (s.phase === "live" ? s.idx + 1 : 0); i < s.steps.length; i++) if (s.steps[i].t === "work") return s.steps[i]; return null; }
  function isActive(s) { return !!s && (s.phase === "count" || s.phase === "live"); }

  /* ---------- kết quả từng bước ---------- */
  function record(s, at, how) {
    var st = s.steps[s.idx], sec = Math.max(0, (at - s.stepAt) / 1000), o = { i: s.idx, sec: r1(sec), how: how };
    if (st.mode === "emom") { o.work = s.emomDone ? r1(s.emomDone / 1000) : null; o.sec = r1(Math.min(sec, st.dur)); }
    if (st.mode === "amrap") { o.rounds = s.am ? s.am.rounds : 0; o.reps = s.am ? s.am.reps : 0; o.bi = s.am ? s.am.bi : 0; }
    if (s.vals[s.idx] != null) o.value = s.vals[s.idx];
    s.res.push(o);
  }
  function advance(s, at) {
    if (s.idx + 1 >= s.steps.length) { s.phase = "done"; s.finishedAt = at; s.am = null; return; }
    enter(s, s.idx + 1, at);
  }

  /* ---------- hoàn tác ---------- */
  function snapshot(s) { var c = clone(s); c.undo = null; return c; }
  function armUndo(s, snap, now, info) { s.undo = { until: now + UNDO_MS, snap: snap, info: info }; }
  function canUndo(s, now) { return !!(s.undo && !s.paused && nowOf(now) <= s.undo.until); }
  /** Hoàn tác thao tác bấm tay gần nhất (xong khối / +1 khối AMRAP / xong phút EMOM). Đồng hồ vẫn chạy tiếp như chưa bấm. */
  function undo(s, now) {
    if (!canUndo(s, now)) { if (s.undo && nowOf(now) > s.undo.until) s.undo = null; return false; }
    var snap = s.undo.snap, k;
    for (k in s) delete s[k];
    for (k in snap) s[k] = snap[k];
    s.undo = null; s.savedAt = nowOf(now);
    return true;
  }

  /**
   * Bấm "xong" (giữ nút) cho bước hiện tại:
   *  goal/time → chốt thời gian thật, sang bước kế · emom → ghi thời gian làm, CHỜ hết phút · amrap → +1 khối (đủ khối = +1 vòng)
   * Trả info {type:"step"|"emom"|"amrap", ...} hoặc null.
   */
  function complete(s, now, o) {
    if (s.phase !== "live" || s.paused) return null;
    now = nowOf(now); o = o || {};
    var st = cur(s); if (!st) return null;
    var snap = snapshot(s), info;
    if (o.value != null) setValue(s, o.value);
    if (st.mode === "emom") {
      if (s.emomDone) return null;
      s.emomDone = Math.max(1, now - s.stepAt);
      info = { type: "emom", i: s.idx, sec: r1(s.emomDone / 1000), restSec: Math.max(0, Math.round(st.dur - s.emomDone / 1000)) };
    } else if (st.mode === "amrap") {
      var a = s.am; a.marks.push(now - s.stepAt);
      var b = st.blocks[a.bi] || {}; a.reps += b.target && b.target.reps ? b.target.reps : 0;
      a.bi++;
      if (a.bi >= st.blocks.length) { a.bi = 0; a.rounds++; info = { type: "amrap", i: s.idx, round: true, rounds: a.rounds }; }
      else info = { type: "amrap", i: s.idx, round: false, rounds: a.rounds, bi: a.bi };
    } else {
      var sec = (now - s.stepAt) / 1000;
      record(s, now, "tap");
      info = { type: "step", i: s.idx, sec: r1(sec), key: st.key, bt: st.bt, t: st.t, target: st.target, early: st.mode === "time" };
      advance(s, now);
      info.done = s.phase === "done";
      s.cue = { i: s.idx, m: [] };
    }
    armUndo(s, snap, now, info);
    s.savedAt = now;
    return info;
  }

  /** Ô nhập kết quả thật (reps / m / cal đã làm) cho bước hiện tại, hoặc bước `i` đã xong (sửa ở tổng kết). */
  function setValue(s, v, i) {
    var idx = i == null ? s.idx : i, st = s.steps[idx]; if (!st) return null;
    if (v === "" || v == null || !isFinite(+v)) { delete s.vals[idx]; fixRes(s, idx, null); return null; }
    var max = st.target && (st.target.m || st.target.reps || st.target.cal) ? Math.max(st.target.m || st.target.reps || st.target.cal, 1) * 3 : 100000;
    v = clamp(Math.round(+v), 0, Math.min(100000, max));
    s.vals[idx] = v; fixRes(s, idx, v); return v;
  }
  function fixRes(s, idx, v) { for (var k = 0; k < s.res.length; k++) if (s.res[k].i === idx) { if (v == null) delete s.res[k].value; else s.res[k].value = v; } }

  /**
   * Gọi định kỳ (≈4 lần/giây) và khi mở lại app. Tự chuyển bước có giờ đúng mốc hết giờ (kể cả lúc app ở nền),
   * trả sự kiện cho UI. Bù nhiều bước cùng lúc (mở lại sau nền) → chỉ trả sự kiện của trạng thái cuối (`quiet`).
   */
  function tick(s, now) {
    now = nowOf(now);
    var ev = [];
    if (s.undo && now > s.undo.until) s.undo = null;
    if (s.paused) return ev;
    if (s.phase === "count") {
      var left = s.startedAt - now;
      [3, 2, 1].forEach(function (n) { if (left <= n * 1000 && left > (n - 1) * 1000 && s.cue.m.indexOf("c" + n) < 0) { s.cue.m.push("c" + n); ev.push({ type: "cue", n: n }); } });
      if (left > 0) return ev;
      s.phase = "live"; enter(s, 0, s.startedAt); ev.push({ type: "go" });
      ev.push({ type: s.steps[0].t === "rest" ? "rest" : "work", step: 0 });
    }
    if (s.phase !== "live") return ev;
    var moved = 0;
    for (var guard = 0; guard < 2000; guard++) {
      var st = cur(s); if (!st || st.mode === "goal") break;
      var due = s.stepAt + st.dur * 1000;
      if (now < due) break;
      record(s, due, "auto");
      advance(s, due); moved++;
      if (s.phase === "done") break;
    }
    if (moved) {
      s.undo = null; s.savedAt = now;
      if (s.phase === "done") { ev.push({ type: "done", quiet: moved > 1 }); return ev; }
      ev.push({ type: "step", auto: true, quiet: moved > 1 });
      ev.push({ type: s.steps[s.idx].t === "rest" ? "rest" : "work", step: s.idx, quiet: moved > 1 });
    }
    /* nhắc: còn 10 giây (bước ≥ 20 s), 3-2-1 cuối bước có giờ */
    var c = cur(s), rem = remainMs(s, now);
    if (c && rem != null) {
      if (s.cue.i !== s.idx) s.cue = { i: s.idx, m: [] };
      if (c.dur >= 20 && rem <= 10000 && rem > 9000 && s.cue.m.indexOf("t10") < 0) { s.cue.m.push("t10"); ev.push({ type: "ten", step: s.idx }); }
      [3, 2, 1].forEach(function (n) { if (rem <= n * 1000 && rem > (n - 1) * 1000 && c.dur > n && s.cue.m.indexOf("e" + n) < 0) { s.cue.m.push("e" + n); ev.push({ type: "cue", n: n, end: true }); } });
    }
    return ev;
  }

  /* ---------- tạm dừng ---------- */
  function pause(s, now) {
    if (s.paused || !isActive(s)) return false;
    s.paused = true; s.pausedAt = nowOf(now); s.savedAt = s.pausedAt; return true;
  }
  function resume(s, now) {
    if (!s.paused) return false;
    now = nowOf(now);
    var d = Math.max(0, now - s.pausedAt);
    if (s.phase === "count") { s.startedAt += d; s.countAt += d; }
    else { s.shiftMs += d; s.stepAt += d; }
    if (s.undo) s.undo.until += d;
    s.paused = false; s.pausedAt = 0; s.savedAt = now; return true;
  }
  /** Kết thúc sớm: chốt bước đang làm (ghi thời gian thật), lưu phần đã làm */
  function finishEarly(s, now) {
    if (!isActive(s)) return false;
    now = nowOf(now);
    var at = s.paused ? s.pausedAt : now;
    if (s.phase === "count") { s.phase = "ready"; s.paused = false; return false; }
    s.paused = false;
    var st = cur(s);
    if (st && at > s.stepAt) { record(s, at, "end"); s.res[s.res.length - 1].cut = true; }
    s.undo = null; s.partial = true; s.phase = "done"; s.finishedAt = at; s.am = null; s.savedAt = now;
    return true;
  }

  /* ---------- tiến độ (dải chặng toàn buổi) ---------- */
  /** tỉ lệ xong toàn buổi 0..1 theo thời gian ước (bước xong tính đủ, bước đang làm tính theo giờ / ước lượng) */
  function progress(s, now) {
    var est = s.steps.map(function (x) { return Math.max(5, estStep(x, s.paceSec)); }), all = 0, done = 0, i;
    for (i = 0; i < est.length; i++) all += est[i];
    if (s.phase === "done") return 1;
    if (s.phase !== "live") return 0;
    for (i = 0; i < s.idx; i++) done += est[i];
    var st = cur(s), e = est[s.idx], ms = stepMs(s, now) / 1000;
    done += st && st.mode !== "goal" ? Math.min(e, ms) : Math.min(e * 0.95, ms);
    return clamp(done / all, 0, 1);
  }

  /* ---------- kết quả ---------- */
  function buildResult(s) {
    var splits = [], total = 0;
    s.res.forEach(function (r) {
      var st = s.steps[r.i]; if (!st) return;
      var o = { i: r.i, type: st.t === "rest" ? "rest" : st.bt, key: st.key, name: st.name, sec: r.sec, mode: st.mode, how: r.how,
        target: clone(st.target), unit: targetUnit(st.target), round: st.round, rounds: st.rounds, part: st.part };
      if (r.value != null) o.value = r.value;
      if (r.work != null) o.work = r.work;
      if (r.rounds != null) { o.amrapRounds = r.rounds; o.amrapBlocks = r.bi || 0; o.amrapReps = r.reps || 0; }
      if (r.cut) o.cut = true;
      splits.push(o); total += r.sec;
    });
    var wall = s.finishedAt && s.startedAt ? Math.max(0, (s.finishedAt - s.startedAt - s.shiftMs) / 1000) : total;
    var am = null; splits.forEach(function (p) { if (p.amrapRounds != null) am = { rounds: (am ? am.rounds : 0) + p.amrapRounds, blocks: p.amrapBlocks }; });
    return {
      sessionId: s.sid, name: s.name, group: s.group, startedAt: s.startedAt, totalSec: Math.round(wall),
      division: s.division, gender: s.gender, planId: s.planId || null, partial: !!s.partial,
      stepsDone: s.res.filter(function (r) { return !r.cut; }).length, steps: s.steps.length,
      workSteps: s.steps.filter(function (x) { return x.t === "work"; }).length,
      splits: splits, amrap: am, test: s.test ? clone(s.test) : null, finishedAt: s.finishedAt || 0
    };
  }
  /** tổng giây theo loại: run / station / exercise / rest */
  function sums(splits) {
    var o = { run: 0, station: 0, exercise: 0, rest: 0 };
    (splits || []).forEach(function (p) { if (o[p.type] != null) o[p.type] += p.sec || 0; });
    return o;
  }

  /* ---------- lưu / khôi phục ---------- */
  function serialize(s, now) { s.savedAt = nowOf(now); return JSON.stringify(s); }
  function restore(str, now) {
    var s; try { s = typeof str === "string" ? JSON.parse(str) : null; } catch (e) { return null; }
    if (!s || s.v !== 1 || !Array.isArray(s.steps) || !s.steps.length || !Array.isArray(s.res)) return null;
    if (s.phase !== "count" && s.phase !== "live") return null;
    now = nowOf(now);
    if (now - (s.countAt || s.startedAt) > EXPIRE_MS || now < (s.countAt || s.startedAt) - 60000) return null;
    s.vals = s.vals || {}; s.cue = s.cue || { i: -1, m: [] };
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

  /* ---------- định dạng ---------- */
  function fmt(sec, forceH) {
    sec = Math.max(0, Math.floor(num(sec, 0)));
    var h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = sec % 60;
    var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
    return h > 0 || forceH ? h + ":" + p2(m) + ":" + p2(ss) : m + ":" + p2(ss);
  }
  /** đồng hồ đếm ngược hiển thị: làm tròn LÊN (còn 0,2 s vẫn là "0:01") */
  function fmtDown(ms) { return fmt(Math.ceil(Math.max(0, ms) / 1000)); }

  return {
    KEY: KEY, EXPIRE_MS: EXPIRE_MS, UNDO_MS: UNDO_MS, COUNT_MS: COUNT_MS, KINDS: KINDS, TYPES: TYPES,
    normTarget: normTarget, targetText: targetText, targetUnit: targetUnit, targetValue: targetValue,
    compile: compile, estimate: estimate, estStep: estStep, create: create, begin: begin,
    tick: tick, complete: complete, setValue: setValue, undo: undo, canUndo: canUndo,
    pause: pause, resume: resume, finishEarly: finishEarly, isActive: isActive,
    totalMs: totalMs, stepMs: stepMs, remainMs: remainMs, countLeft: countLeft, cur: cur, next: next, nextWork: nextWork, progress: progress,
    buildResult: buildResult, sums: sums, serialize: serialize, restore: restore, save: save, load: load, clear: clear,
    fmt: fmt, fmtDown: fmtDown
  };
});
