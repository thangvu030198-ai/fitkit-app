/* 24/11/2026 (T2) — Hyrox buổi tập 3D: máy trạng thái thuần (hyrox/hyrox-workout-core.js) — for time, rounds, EMOM tự chuyển,
   AMRAP đếm vòng, interval, ladder, hoàn tác, tạm dừng, khôi phục / hết hạn 20 giờ, sự kiện cho UI */
"use strict";
const { assert } = require("../lib/framework");
const C = require("../../hyrox/hyrox-workout-core.js");
const T0 = 1795400000000;
const run = m=> ({ type:"run", key:"run", target:{ m } });
const st = (key, t)=> ({ type:"station", key, target:t });
const ex = (key, t)=> ({ type:"exercise", key, target:t });
const live = (sess, t)=>{ const s = C.create(sess, {}); C.begin(s, t); C.tick(s, t + 3000); return s; };
module.exports = {
  name: "Hyrox buổi tập: máy trạng thái (for time, rounds, EMOM, AMRAP, interval, ladder)",
  area: "hyrox/hyrox-workout-core.js",
  async define(t){
    t.test("HWC-01: for time — khối quãng/reps GIỮ tới khi bấm xong (không tự chuyển), ghi đúng thời gian thật; xong khối cuối → done", ()=>{
      const s = live({ id:"x", name:"X", parts:[{ kind:"ft", blocks:[ run(1000), st("wall_ball", { reps:50 }) ] }] }, T0);
      assert.equal(s.phase, "live"); assert.equal(s.idx, 0); assert.equal(s.startedAt, T0 + 3000);
      assert.deepEqual(C.tick(s, T0 + 3000 + 3600e3), [], "khối quãng không tự chuyển kể cả sau 1 giờ");
      assert.equal(s.idx, 0);
      const a = C.complete(s, T0 + 3000 + 300e3); assert.equal(a.type, "step"); assert.equal(a.sec, 300); assert.equal(s.idx, 1);
      const b = C.complete(s, T0 + 3000 + 480e3); assert.equal(b.done, true); assert.equal(s.phase, "done");
      const r = C.buildResult(s);
      assert.equal(r.totalSec, 480); assert.deepEqual(r.splits.map(x=> [x.type, x.key, x.sec]), [["run", "run", 300], ["station", "wall_ball", 180]]);
      assert.equal(r.partial, false); assert.equal(r.workSteps, 2); assert.equal(C.sums(r.splits).run, 300);
    });
    t.test("HWC-02: rounds N vòng + nghỉ giữa vòng (không nghỉ sau vòng cuối); nghỉ tự chuyển ĐÚNG mốc hết giờ", ()=>{
      const sess = { id:"r", parts:[{ kind:"rounds", rounds:3, rest:60, blocks:[ run(400), ex("burpee", { reps:10 }) ] }] };
      const steps = C.compile(sess);
      assert.equal(steps.length, 3 * 2 + 2); assert.deepEqual(steps.map(x=> x.t[0]).join(""), "wwrwwrww");
      assert.deepEqual(steps.filter(x=> x.t === "work").map(x=> x.round), [1, 1, 2, 2, 3, 3]);
      const s = live(sess, T0); let t0 = T0 + 3000;
      C.complete(s, t0 + 90e3); C.complete(s, t0 + 120e3);
      assert.equal(s.steps[s.idx].t, "rest"); assert.equal(s.steps[s.idx].mode, "time");
      const ev = C.tick(s, t0 + 120e3 + 61e3);
      assert.equal(s.idx, 3); assert.ok(ev.some(e=> e.type === "work"));
      assert.equal(s.res[2].sec, 60, "nghỉ chốt đúng 60 s dù tick trễ 1 s"); assert.equal(s.stepAt, t0 + 180e3);
    });
    t.test("HWC-03: EMOM — bấm 'xong' ghi thời gian làm nhưng CHỜ hết phút; hết phút tự sang phút sau; mở lại sau nền → bù nhiều phút một lúc (quiet)", ()=>{
      const s = live({ id:"e", parts:[{ kind:"emom", minutes:4, blocks:[ st("skierg", { cal:12 }), ex("burpee", { reps:10 }) ] }] }, T0);
      const t0 = T0 + 3000;
      assert.deepEqual(s.steps.map(x=> x.key + ":" + x.mode + ":" + x.dur), ["skierg:emom:60", "burpee:emom:60", "skierg:emom:60", "burpee:emom:60"]);
      const a = C.complete(s, t0 + 38e3); assert.equal(a.type, "emom"); assert.equal(a.sec, 38); assert.equal(a.restSec, 22);
      assert.equal(s.idx, 0, "vẫn ở phút 1"); assert.equal(C.complete(s, t0 + 40e3), null, "bấm lần 2 trong cùng phút bị bỏ qua");
      const ev = C.tick(s, t0 + 60e3); assert.equal(s.idx, 1); assert.ok(ev.some(e=> e.type === "work" && !e.quiet));
      assert.equal(s.res[0].work, 38); assert.equal(s.res[0].sec, 60);
      const ev2 = C.tick(s, t0 + 245e3);
      assert.equal(s.phase, "done"); assert.ok(ev2.some(e=> e.type === "done" && e.quiet));
      const r = C.buildResult(s); assert.equal(r.totalSec, 240); assert.equal(r.splits.length, 4);
    });
    t.test("HWC-04: AMRAP — giữ nút sau mỗi khối, đủ khối = +1 vòng; hết giờ tự chốt số vòng + khối dở", ()=>{
      const s = live({ id:"a", parts:[{ kind:"amrap", minutes:10, blocks:[ run(400), st("wall_ball", { reps:15 }), st("sandbag_lunge", { m:20 }) ] }] }, T0);
      const t0 = T0 + 3000; let t = t0;
      assert.equal(s.steps.length, 1); assert.equal(s.steps[0].mode, "amrap"); assert.equal(s.steps[0].dur, 600); assert.equal(s.steps[0].blocks.length, 3);
      for(let i = 0; i < 7; i++){ t += 60e3; C.complete(s, t); }
      assert.equal(s.am.rounds, 2); assert.equal(s.am.bi, 1); assert.equal(s.am.reps, 30, "đếm reps wall ball 2 vòng");
      C.tick(s, t0 + 600e3);
      assert.equal(s.phase, "done");
      const r = C.buildResult(s); assert.deepEqual(r.amrap, { rounds:2, blocks:1 }); assert.equal(r.splits[0].amrapRounds, 2); assert.equal(r.totalSec, 600);
    });
    t.test("HWC-05: interval làm/nghỉ theo giờ (khối không mục tiêu → work giây) + ladder bậc tăng dần", ()=>{
      const iv = C.compile({ parts:[{ kind:"interval", rounds:3, work:20, rest:40, blocks:[ ex("jumping_jack") ] }] });
      assert.deepEqual(iv.map(x=> x.t + x.dur), ["work20", "rest40", "work20", "rest40", "work20"]);
      assert.ok(iv.every(x=> x.mode === "time"));
      const s = C.create({ parts:[{ kind:"interval", rounds:3, work:20, rest:40, blocks:[ ex("jumping_jack") ] }] }, {}); C.begin(s, T0, 0);
      const ev = C.tick(s, T0 + 15e3); assert.ok(!ev.some(e=> e.type === "ten"), "khối < 20 s không nhắc 'còn 10 giây'");
      C.tick(s, T0 + 141e3); assert.equal(s.phase, "done"); assert.equal(C.buildResult(s).totalSec, 140);
      const ld = C.compile({ parts:[{ kind:"ladder", rungs:[5, 10, 15], rest:30, blocks:[ st("wall_ball", { ladder:"reps" }), run(200) ] }] });
      assert.deepEqual(ld.filter(x=> x.key === "wall_ball").map(x=> x.target.reps), [5, 10, 15]);
      assert.equal(ld.filter(x=> x.t === "rest").length, 2); assert.deepEqual(ld.filter(x=> x.key === "run").map(x=> x.target.m), [200, 200, 200]);
    });
    t.test("HWC-06: sự kiện cho UI — đếm 3-2-1 lúc bắt đầu rồi 'go'; khối có giờ: 'còn 10 giây' một lần + 3-2-1 cuối khối; vào nghỉ phát 'rest'", ()=>{
      const s = C.create({ parts:[{ kind:"ft", blocks:[ ex("plank", { sec:45 }), { type:"rest", key:"rest", target:{ sec:30 } }, run(200) ] }] }, {});
      C.begin(s, T0);
      const c = [].concat(C.tick(s, T0), C.tick(s, T0 + 1000), C.tick(s, T0 + 2000), C.tick(s, T0 + 3000));
      assert.deepEqual(c.filter(e=> e.type === "cue").map(e=> e.n), [3, 2, 1]); assert.ok(c.some(e=> e.type === "go"));
      assert.equal(C.countLeft(s, T0 + 3000), 0);
      const t0 = T0 + 3000;
      const a = C.tick(s, t0 + 35200); assert.deepEqual(a.map(e=> e.type), ["ten"]); assert.deepEqual(C.tick(s, t0 + 35500), [], "không nhắc lại");
      const b = [].concat(C.tick(s, t0 + 42500), C.tick(s, t0 + 43500), C.tick(s, t0 + 44500));
      assert.deepEqual(b.filter(e=> e.type === "cue").map(e=> e.n), [3, 2, 1]); assert.ok(b.every(e=> e.end));
      const r = C.tick(s, t0 + 45100); assert.ok(r.some(e=> e.type === "rest")); assert.equal(s.steps[s.idx].t, "rest");
      assert.equal(C.fmtDown(200), "0:01", "đồng hồ đếm ngược làm tròn lên");
    });
    t.test("HWC-07: hoàn tác trong 8 giây (đồng hồ vẫn chạy như chưa bấm); quá 8 giây không hoàn tác; tạm dừng dịch toàn bộ mốc", ()=>{
      const s = live({ parts:[{ kind:"ft", blocks:[ run(1000), run(1000) ] }] }, T0), t0 = T0 + 3000;
      C.complete(s, t0 + 300e3); assert.equal(s.idx, 1);
      assert.ok(C.undo(s, t0 + 305e3)); assert.equal(s.idx, 0); assert.equal(s.res.length, 0); assert.equal(s.stepAt, t0);
      C.complete(s, t0 + 310e3); assert.equal(C.undo(s, t0 + 319e3), false);
      assert.ok(C.pause(s, t0 + 320e3)); assert.equal(C.complete(s, t0 + 330e3), null, "tạm dừng không xong khối được");
      assert.equal(Math.round(C.totalMs(s, t0 + 999e3) / 1000), 320, "đồng hồ đứng khi tạm dừng");
      assert.ok(C.resume(s, t0 + 420e3)); assert.equal(s.shiftMs, 100e3);
      C.complete(s, t0 + 720e3); const r = C.buildResult(s);
      assert.equal(r.splits[1].sec, 310, "khối 2 (bắt đầu 310 s) không tính 100 s tạm dừng"); assert.equal(r.totalSec, 620);
    });
    t.test("HWC-08: nhập kết quả thật (setValue) + kết thúc sớm (khối dở bị đánh dấu cắt, partial)", ()=>{
      const s = live({ parts:[{ kind:"ft", blocks:[ st("row", { m:1000 }), st("wall_ball", { reps:100 }) ] }] }, T0), t0 = T0 + 3000;
      assert.equal(C.setValue(s, "980"), 980); C.complete(s, t0 + 250e3);
      assert.equal(C.setValue(s, 60), 60);
      assert.ok(C.finishEarly(s, t0 + 400e3)); assert.equal(s.phase, "done");
      const r = C.buildResult(s);
      assert.equal(r.partial, true); assert.equal(r.splits[0].value, 980); assert.equal(r.splits[1].cut, true); assert.equal(r.splits[1].value, 60); assert.equal(r.stepsDone, 1);
      assert.equal(C.setValue(s, 99999, 0), 3000, "chặn số vô lý (≤ 3 × mục tiêu)");
    });
    t.test("HWC-09: tuần tự hoá JSON — khôi phục khi mở lại (khối có giờ đã tự chuyển trong lúc tắt app); hết hạn 20 giờ / đã xong / hỏng → null; khoá fk_hyrox_workout_v1", ()=>{
      const mem = { d:{}, getItem(k){ return k in this.d ? this.d[k] : null; }, setItem(k, v){ this.d[k] = String(v); }, removeItem(k){ delete this.d[k]; } };
      const s = live({ id:"en", name:"EMOM", parts:[{ kind:"emom", minutes:10, blocks:[ ex("burpee", { reps:8 }) ] }] }, T0);
      assert.ok(C.save(mem, s, T0 + 5000)); assert.equal(C.KEY, "fk_hyrox_workout_v1"); assert.ok(mem.d.fk_hyrox_workout_v1);
      assert.doesNotThrow(()=> JSON.parse(mem.d.fk_hyrox_workout_v1));
      const r = C.load(mem, T0 + 3000 + 185e3); assert.ok(r); assert.equal(r.sid, "en");
      C.tick(r, T0 + 3000 + 185e3); assert.equal(r.idx, 3, "đã qua 3 phút khi app tắt");
      assert.equal(C.load(mem, T0 + 21 * 3600e3), null); assert.equal(mem.d.fk_hyrox_workout_v1, undefined, "hết hạn → xoá");
      mem.setItem(C.KEY, "{hỏng"); assert.equal(C.load(mem, T0), null);
      const d = live({ parts:[{ kind:"ft", blocks:[ run(200) ] }] }, T0); C.complete(d, T0 + 60e3); C.save(mem, d, T0 + 60e3); assert.equal(mem.getItem(C.KEY), null, "buổi đã xong không lưu");
    });
    t.test("HWC-10: tiến độ toàn buổi tăng dần 0 → 1 và ước lượng thời gian theo pace", ()=>{
      const sess = { parts:[{ kind:"ft", blocks:[ run(1000), st("skierg", { m:1000 }) ] }] };
      assert.equal(C.estimate(C.compile(sess), 300), 300 + 270);
      const s = live(sess, T0), t0 = T0 + 3000;
      const p1 = C.progress(s, t0 + 100e3), p2 = C.progress(s, t0 + 250e3);
      assert.ok(p1 > 0 && p2 > p1 && p2 < 0.6); C.complete(s, t0 + 300e3); C.complete(s, t0 + 560e3); assert.equal(C.progress(s, t0 + 600e3), 1);
    });
  }
};
