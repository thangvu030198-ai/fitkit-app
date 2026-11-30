/* 26/11/2026 (G2) — Bài máy chạy bộ trong BUỔI PT GIAO (động cơ demo của cloud-social.js): PT đặt mục tiêu dốc / tốc độ / thời gian khi soạn buổi,
   học viên nhập 3 ô như màn tập thường, kết quả gửi về PT có incline / speed / min, PT xem thấy "10 % · 5 km/h · 25 phút ≈ 2,08 km" thay cho 0×0,
   không cộng khối lượng, dữ liệu cloud tương thích ngược (bản ghi cũ thiếu trường / trường lạ từ người khác không lỗi, không chèn HTML). */
"use strict";
const { assert } = require("../lib/framework");
const { scriptOrder } = require("../lib/harness");
const MODS = ["cloud-social.js", "pt-connect.js", "community.js"];
function order(){
  const base = scriptOrder().filter(f=> !MODS.includes(f));
  let i = base.indexOf("pt-pro.js"); if(i < 0) i = base.indexOf("pt.js");
  return base.slice(0, i + 1).concat(MODS, base.slice(i + 1));
}
module.exports = {
  name: "Cardio máy chạy bộ trong buổi PT giao: PT đặt mục tiêu, học viên nhập 3 ô, PT xem đúng kết quả, tương thích ngược",
  area: "pt-connect.js, coach.js (openSessionEditor), cloud-social.js (trainingSync), cardio-machine.js",
  async define(t){
    const app = await t.app({ scripts: order(), settleMs: 120 });
    const run = code=> app.ev(`(async()=>{ ${code} })()`);
    const J = async code=>{ const v = await run(code); return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); };
    const login = email=> run(`await cloud.signOut(); await cloud.signIn(${JSON.stringify(email)}, "matkhau1");`);
    const html = ()=> app.lastHtml("sheet-content");
    const ctx = {};
    const IW = `{ uid:"c1", name:EXERCISES.inclinewalk.name, exId:"inclinewalk", sets:1, reps:"30 phút", restSec:0, muscle:"Tim mạch" }`;

    t.test("PT-01: nhận diện + mục tiêu của bài trong buổi PT giao (theo mã bài, theo tên tự nhập); bài tạ không nhận", ()=>{
      assert.equal(app.ev("cloud.social.engine"), "demo");
      assert.equal(app.ev(`FKCardio.sessKind(${IW})`), "treadmill");
      assert.equal(app.ev(`FKCardio.sessKind({ name:"Đi bộ dốc trên máy", sets:1, reps:"20 phút" })`), "treadmill");
      assert.equal(app.ev(`FKCardio.sessKind({ name:"Walking, Treadmill", exDbId:"Walking_Treadmill", reps:"10" })`), "treadmill");
      assert.equal(app.ev(`FKCardio.sessKind({ name:EXERCISES.benchpress.name, exId:"benchpress", reps:"8-10" })`), "");
      assert.equal(app.ev(`FKCardio.sessKind(null)`), "");
      assert.equal(app.ev(`FKCardio.sessTargetTxt(${IW})`), "12 % · 4,8 km/h · 30 phút");
      assert.equal(app.ev(`FKCardio.sessTargetTxt(Object.assign(${IW}, { cm:{ inc:10, spd:5, min:25 } }))`), "10 % · 5 km/h · 25 phút");
      assert.equal(app.ev(`fkSessCmTxt({ name:"Squat", reps:"5" })`), "");
    });
    t.test("PT-02: trình soạn buổi của PT — bài máy chạy bộ có 3 ô Độ dốc / Tốc độ / Thời gian thay ô 'Lần'; bài tạ giữ Hiệp · Lần · Nghỉ; áp giá trị → e.cm + reps '25 phút'", ()=>{
      app.run(`openSessionEditor(null, { id:null, date: todayStr(), time:"18:00", mode:"offline", title:"Tạ + đi bộ dốc", ptNote:"", repeat:1,
        exercises:[${IW}, { uid:"b1", name:EXERCISES.benchpress.name, exId:"benchpress", sets:2, reps:"8-10", restSec:90 }] })`);
      const h = html();
      assert.match(h, /data-exf-i="0:cm\.inc" value="12"/); assert.match(h, /data-exf-i="0:cm\.spd" value="4,8"/); assert.match(h, /data-exf-i="0:cm\.min" value="30"/);
      assert.match(h, /<label>Dốc %<\/label>/); assert.match(h, /<label>Km\/h<\/label>/); assert.match(h, /<label>Phút<\/label>/); assert.match(h, /aria-label="Tốc độ \(km\/h\)" data-exf-i="0:cm\.spd"/);
      assert.ok(!/class="[^"]*\bcm-plan\b/.test(h), "không dùng lớp .cm-plan của community.css (thẻ có viền)");
      assert.ok(!/data-exf-i="0:reps"/.test(h), "bài cardio không còn ô Lần"); assert.match(h, /data-exf-i="0:sets"/); assert.match(h, /data-exf-i="0:restSec" value="0"/);
      assert.match(h, /data-exf-i="1:reps" value="8-10"/); assert.ok(!/data-exf-i="1:cm/.test(h), "bài tạ không có ô cardio");
      const e = app.evj(`(()=>{ const e = ${IW}; FKCardio.sessApply(e, { inc:"10", spd:"5", min:"25" }); return e; })()`);
      assert.deepEqual(e.cm, { inc: 10, spd: 5, min: 25 }); assert.equal(e.reps, "25 phút");
      const e2 = app.evj(`(()=>{ const e = Object.assign(${IW}, { cm:{ inc:3 } }); FKCardio.sessApply(e, { inc:"", spd:"", min:"" }); return e; })()`);
      assert.ok(!("cm" in e2), "xoá hết 3 ô → bỏ mục tiêu đặt tay"); assert.equal(e2.reps, "30 phút");
      assert.equal(app.ev(`FKCardio.sessApply({ name:"Squat", reps:"5" }, { inc:"1", spd:"2", min:"3" })`), false);
      app.run(`closeSheet()`);
    });
    t.test("PT-03: PT giao buổi có mục tiêu → học viên bắt đầu tập: 3 ô điền sẵn 10 · 5 · 25; trường cm lạ từ cloud bị ép số / kẹp khoảng", async ()=>{
      await run(`await cloud.signUp("pt.g2@tapeasy.vn", "matkhau1", "Huy PT"); await cloud.updateMyProfile({ isPT:true, brandName:"Huy Coaching" });`);
      const c = await J(`return await cloud.createClient({ name:"Mai", startDate:todayStr(), packageTotal:10 })`); ctx.cid = c.id;
      await run(`await cloud.social.sendInvite({ clientId:${JSON.stringify(c.id)}, email:"mai.g2@mail.vn" })`);
      const s = await J(`return await cloud.saveSession(${JSON.stringify(c.id)}, { date: todayStr(), time:"19:00", mode:"offline", status:"scheduled", title:"Tạ + đi bộ dốc",
        exercises:[Object.assign(${IW}, { cm:{ inc:10, spd:5, min:25 }, reps:"25 phút" }), { uid:"b1", name:EXERCISES.benchpress.name, exId:"benchpress", sets:2, reps:"8-10", restSec:90 }] })`);
      ctx.sid = s.id; assert.deepEqual(s.exercises[0].cm, { inc: 10, spd: 5, min: 25 }, "cloud giữ trường cm");
      await run(`await cloud.signOut(); await cloud.signUp("mai.g2@mail.vn", "matkhau1", "Mai Trần"); const l = await cloud.social.myInvites(); await cloud.social.acceptInvite(l[0].id);`);
      assert.deepEqual(app.evj(`TEConnect.toPlanItem({ name:"Đi bộ dốc trên máy", sets:1, reps:"20 phút", cm:{ inc:"<img src=x onerror=1>", spd:999, min:"12,5", x:1 } }, 0).cm`), { spd: 30, min: 12.5 });
      assert.equal(app.ev(`"cm" in TEConnect.toPlanItem({ name:"Squat", sets:3, reps:"5", cm:"abc" }, 0)`), false);
      await run(`state.setLog = state.setLog || {}; delete state.setLog.inclinewalk; delete state.cardioLog; await refreshCoachData(true); TEConnect.startPTSession(${JSON.stringify(ctx.cid)}, ${JSON.stringify(ctx.sid)}); if(session){ session.startedAt = Date.now() - 20 * 60000; if(session._tp) session._tp.startedAt = Date.now() - 20 * 60000; }`);
      assert.ok(app.ev(`!!(session && session._pt)`), "đang tập buổi PT giao");
      assert.deepEqual(app.evj(`session.items[0].cm`), { inc: 10, spd: 5, min: 25 });
      const h = html();
      assert.match(h, /<span>Dốc %<\/span><span>Km\/h<\/span><span>Phút<\/span>/);
      assert.match(h, /data-cm-f="inc" data-cm-i="0" value="10"/); assert.match(h, /data-cm-f="spd" data-cm-i="0" value="5"/); assert.match(h, /data-cm-f="min" data-cm-i="0" value="25"/);
      assert.ok(!/data-kg="0"/.test(h), "không có ô kg × lần cho bài máy");
    });
    t.test("PT-04: học viên tập xong → buổi 'done'; studentLog có incline / speed / min (kg 0, reps 0, timed), khối lượng chỉ tính tạ, result là chữ cardio", async ()=>{
      await run(`const u = session.items[0].uid; session.sets[u][0].cm = { inc:"10", spd:"5", min:"25" }; session.sets[u][0].done = true; document.getElementById("btn-session-done").click();`);
      assert.equal(app.ev(`session && session.idx`), 1);
      await run(`const u = session.items[1].uid, r = session.sets[u]; r[0].kg = 40; r[0].reps = 10; r[0].done = true; r[1].kg = 40; r[1].reps = 8; r[1].done = true;
        const b = document.getElementById("btn-session-done"); b._listeners.click = b._listeners.click.slice(-1); b.click(); await new Promise(r=> setTimeout(r, 150));`);
      assert.equal(app.ev(`session`), null, "buổi kết thúc");
      const after = await J(`return (await cloud.listSessions(${JSON.stringify(ctx.cid)})).find(x=> x.id === ${JSON.stringify(ctx.sid)})`);
      ctx.after = after;
      assert.equal(after.status, "done"); assert.equal(after.completedBy, "student");
      const L = after.studentLog; assert.equal(L.exercises.length, 2); assert.equal(L.volume, 720, "40×10 + 40×8 — cardio không cộng");
      assert.deepEqual(L.exercises[0].sets, [{ kg: 0, reps: 0, incline: 10, speed: 5, min: 25 }]); assert.equal(L.exercises[0].timed, true);
      assert.deepEqual(L.exercises[1].sets.map(x=> [x.kg, x.reps]), [[40, 10], [40, 8]]); assert.ok(!("timed" in L.exercises[1]));
      assert.equal(after.exercises[0].result, "10 % · 5 km/h · 25 phút ≈ 2,08 km"); assert.equal(after.exercises[1].result, "40×10 · 40×8");
      assert.deepEqual(after.exercises[0].cm, { inc: 10, spd: 5, min: 25 }, "mục tiêu PT đặt còn nguyên");
      assert.deepEqual(app.evj(`state.setLog.inclinewalk.sets.map(s=> [s.kg, s.reps, s.incline, s.speed, s.min])`), [[0, 0, 10, 5, 25]]);
      assert.equal(app.ev(`state.cardioLog.inclinewalk.list[0].km`), 2.08);
      assert.equal(app.ev(`!!(state.setHist && state.setHist.inclinewalk)`), false);
    });
    t.test("PT-05: thẻ kết quả (PT và học viên cùng xem) hiện '10 % · 5 km/h · 25 phút ≈ 2,08 km' thay cho 0×0; bài tạ vẫn 40×10 · 40×8", ()=>{
      const h = app.ev(`TEConnect.resultCardHTML(${JSON.stringify(ctx.after)})`);
      assert.match(h, /Kết quả học viên ghi/); assert.match(h, /<b>10 % · 5 km\/h · 25 phút ≈ 2,08 km<\/b>/); assert.match(h, /<b>40×10 · 40×8<\/b>/); assert.match(h, /720 kg/);
      assert.ok(!/0×0/.test(h) && !/<b>✓<\/b>/.test(h));
    });
    t.test("PT-06: tương thích ngược — bản ghi CŨ (0×0 không có trường cardio / timed ✓ / hiệp hỏng / giá trị lạ) vẫn vẽ như trước, không lỗi, không chèn HTML", ()=>{
      const old = { studentLog: { volume: 0, exercises: [
        { name: "Đi bộ dốc 12-3-30 (Incline Treadmill Walk)", sets: [{ kg: 0, reps: 0 }] },
        { name: "Plank", timed: true, sets: [{ kg: 0, reps: 0 }] },
        { name: "Hỏng", sets: [null, "x", { kg: "a" }] },
        { name: "Lạ", sets: [{ kg: 0, reps: 0, incline: "<img src=x onerror=alert(1)>", speed: "9999", min: { a: 1 } }] },
        { name: "Thiếu sets" }] } };
      const h = app.ev(`TEConnect.resultCardHTML(${JSON.stringify(old)})`);
      assert.match(h, /<span>Đi bộ dốc 12-3-30<\/span><b>0×0<\/b>/); assert.match(h, /<span>Plank<\/span><b>✓<\/b>/);
      assert.match(h, /<span>Lạ<\/span><b>30 km\/h<\/b>/, "tốc độ kẹp 30, phần không phải số bị bỏ"); assert.ok(!/<img/.test(h) && !/onerror/.test(h));
      assert.equal(app.ev(`FKCardio.resultTxt(undefined)`), ""); assert.equal(app.ev(`FKCardio.resultTxt([{ kg: 50, reps: 5 }])`), "");
    });
    t.test("PT-07: tóm tắt đồng bộ cho PT — last.s giữ nguyên dạng cũ [[kg, lần]], thêm last.c [[dốc, km/h, phút]]; bảng 'Mức tạ gần nhất' của PT hiện chữ cardio", async ()=>{
      const sum = app.evj(`cloud.social.buildTrainingSummary(state)`);
      assert.deepEqual(sum.ex.inclinewalk.last.s, [[0, 0]]); assert.deepEqual(sum.ex.inclinewalk.last.c, [[10, 5, 25]]);
      assert.ok(!("c" in sum.ex.benchpress.last), "bài tạ không có trường c"); assert.deepEqual(sum.ex.benchpress.last.s, [[40, 10], [40, 8]]);
      const mk = sync=> app.ev(`(()=>{ const b = document.createElement("div"); TEConnect.tabTrack(b, { id:"zz", name:"Mai", trainingSync: ${JSON.stringify(sync)} }); return b.innerHTML; })()`);
      await login("pt.g2@tapeasy.vn");
      const h = mk(sum);
      assert.match(h, /Mức tạ gần nhất/); assert.match(h, /<b>10 % · 5 km\/h · 25 phút ≈ 2,08 km<\/b>/); assert.match(h, /<b>40×10 · 40×8<\/b>/);
      const oldSum = JSON.parse(JSON.stringify(sum)); delete oldSum.ex.inclinewalk.last.c;
      assert.match(mk(oldSum), /<b>0×0<\/b>/, "tóm tắt từ bản app cũ (không có c) hiện như trước");
      const bad = JSON.parse(JSON.stringify(sum)); bad.ex.inclinewalk.last.c = [["<b>x</b>", null, 20], "y"];
      const hb = mk(bad); assert.match(hb, /<b>20 phút<\/b>/); assert.ok(!/&lt;b&gt;x|<b>x<\/b>/.test(hb));
    });
  }
};
