/* 30/11/2026 (v110) — Chủ app (ảnh tapeasy.app v109, Tập luyện → "Bài tập trong buổi"): "Kho thư viện rất nhiều bài tập bị mất ảnh bài,
   và bài tập bị mất video hướng dẫn". "Kéo xô xuống tay hẹp (Lat Pulldown)", "Kéo cáp ngồi (Seated Cable Rows)" ra ô tím "LP"/"SCR",
   "Uốn lưng trên ghế La Mã (Hyperextensions (Back Extensions))" ra ô "NLN"; Plank, Dead Bug có ảnh + nút ▶.
   Gốc: bài đi qua giáo án cộng đồng / kho mẫu / PT giao / bản lưu cũ chỉ còn { custom:{ name } } (mất exDbId + ảnh) → fkThumbForItem
   không biết là bài nào → ô trung tính, guide-links/ex-guide không tìm được video. Nay: MỘT hàm ảnh fkThumbFor cho mọi màn + giải id bài
   từ tên (khớp TRỌN, không đoán), routine/PT giữ exDbId, nút ▶ chỉ khi có video thật, gỡ clip 3D / video YouTube sai bài. */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");
const read = f=> fs.readFileSync(path.join(ROOT, f), "utf8");
const OWNER = [
  ["Kéo xô xuống tay hẹp (Lat Pulldown)", "Close-Grip_Front_Lat_Pulldown", /ex3d\/cable-close-grip-front-lat-pulldown\.jpg$/],
  ["Kéo cáp ngồi (Seated Cable Rows)", "Seated_Cable_Rows", /Seated_Cable_Rows\/0\.jpg$/],
  ["Uốn lưng trên ghế La Mã (Hyperextensions (Back Extensions))", "Hyperextensions_Back_Extensions", /Hyperextensions_Back_Extensions\/0\.jpg$/],
];
module.exports = {
  name: "Ảnh bìa + video hướng dẫn: một hàm cho mọi màn, bài chỉ còn tên vẫn đúng ảnh/video (v110)",
  area: "exdb.js, app.js, guide-links.js, ex-guide.js, video.js, freevideos.js, training-pro.js, plan-tools.js, cloud-social.js, pt-connect.js, community.js",
  async define(t){
    const app = await t.app({ state:{ onboarded:true, authDone:true } });

    t.test("LM-01: 5 bài trong ảnh chủ app — 3 bài 'chỉ còn tên' nay có ảnh THẬT đúng bài; Plank / Dead Bug giữ ảnh thật", ()=>{
      const r = app.evj(`(${JSON.stringify(OWNER.map(o=> o[0]))}).map(n=>{ const it = { uid:"o", exerciseId:null, custom:{ name:n, muscle:"Lưng", equipment:"Cáp" } };
        const t = fkThumbFor(it); return { n, kind:t.kind, src:t.src, id: fkItemExdbId(it), plan: fkPlanThumbSrc(it), meta: getExerciseMeta(it).img, metaId: getExerciseMeta(it).exDbId }; })`);
      r.forEach((x, i)=>{
        assert.ok(x.kind === "ex3d" || x.kind === "exdb", x.n + " → " + x.kind);
        assert.equal(x.id, OWNER[i][1], x.n);
        assert.ok(OWNER[i][2].test(x.src), x.n + ": " + x.src);
        assert.equal(x.plan, x.src, "fkPlanThumbSrc ≠ fkThumbFor: " + x.n);
        assert.equal(x.meta, x.src, "getExerciseMeta.img ≠ fkThumbFor: " + x.n);
        assert.equal(x.metaId, OWNER[i][1], "getExerciseMeta.exDbId: " + x.n);
      });
      const core = app.evj(`["plank","deadbug"].map(k=> fkThumbFor({ uid:k, exerciseId:k, custom:null }))`);
      core.forEach(t=> assert.ok(t.kind === "exdb" || t.kind === "ex3d", JSON.stringify(t)));
    });

    t.test("LM-02: màn 'Bài tập trong buổi' + màn sửa giáo án vẽ CÙNG ảnh cho đúng 5 bài (không còn ô LP/SCR/NLN)", ()=>{
      const items = OWNER.map((o, i)=> ({ uid:"ow" + i, exerciseId:null, custom:{ name:o[0], muscle:"Lưng", equipment:"Cáp" }, sets:3, reps:"10", restSec:60, clipId:null }))
        .concat([{ uid:"owp", exerciseId:"plank", custom:null, sets:3, reps:"45s", restSec:45, clipId:null }, { uid:"owd", exerciseId:"deadbug", custom:null, sets:3, reps:"10", restSec:45, clipId:null }]);
      app.run(`state.plans.__ow = { id:"__ow", name:"Giáo án chia sẻ", builtin:false, days:{} }; ["T2","T3","T4","T5","T6","T7","CN"].forEach(k=> state.plans.__ow.days[k] = { title:"Lưng", intensity:"Vừa", duration:45, items: ${JSON.stringify(items)}.map(x=> JSON.parse(JSON.stringify(x))) });
        state.activePlanId = "__ow"; state.selectedDay = todayDayKey(); renderWorkoutScreen();`);
      const html = app.lastHtml("exercise-list");
      assert.ok(!/data-thumb-src="neutral"/.test(html), "còn ô trung tính trong Bài tập trong buổi");
      assert.ok(!/<b>(LP|SCR|NLN|UNL)<\/b>/.test(html), "còn chữ tắt LP/SCR/NLN");
      OWNER.forEach(o=> assert.ok(o[2].test((html.match(new RegExp('<img src="([^"]*' + o[1].replace(/[-()]/g, "\\$&") + '[^"]*)"')) || [])[1] || "") || new RegExp(o[2].source.replace(/\$$/, "")).test(html), "thiếu ảnh " + o[1]));
      const srcs = app.evj(`state.plans.__ow.days[todayDayKey()].items.map(it=> fkThumbFor(it).src)`);
      srcs.forEach(s=> assert.ok(html.includes(s), "màn buổi tập không dùng fkThumbFor: " + s));
      /* màn sửa giáo án (renderPlansScreen) — cùng ảnh */
      let plans = "";
      app.run(`plansUI.mode = "detail"; plansUI.planId = "__ow"; plansUI.day = todayDayKey(); renderPlansScreen();`); plans = app.lastHtml("plans-content");
      assert.ok(plans.length > 200, "màn giáo án không vẽ");
      srcs.forEach(s=> assert.ok(plans.includes(s), "màn giáo án khác ảnh: " + s));
      assert.ok(!/data-thumb-src="neutral"/.test(plans), "màn giáo án còn ô trung tính");
    });

    t.test("LM-03: mọi đường vẽ ảnh bài dùng chung fkThumbFor (mã nguồn)", ()=>{
      const appSrc = read("app.js"), ex = read("exdb.js");
      assert.ok(/function fkThumbFor\(x\)/.test(ex), "exdb.js thiếu fkThumbFor");
      assert.ok(!/fkThumbHTML\(fkThumbForItem\(/.test(appSrc), "app.js còn vẽ ô trung tính bằng hàm khác");
      assert.ok(/function fkPlanThumbSrc\(item\)\{[\s\S]{0,120}fkThumbFor\(item\)/.test(appSrc), "fkPlanThumbSrc chưa đi qua fkThumbFor");
      assert.ok(/img: \(typeof fkThumbFor === "function" \? fkThumbFor\(item\)\.src/.test(appSrc), "getExerciseMeta.img chưa đi qua fkThumbFor");
      assert.ok(/fkThumbFor\(it\)/.test(read("training-pro.js")), "superset chưa dùng fkThumbFor");
      assert.ok(/fkThumbFor\(/.test(read("plan-tools.js")), "plan-tools (đổi dụng cụ) chưa dùng fkThumbFor");
      assert.ok(/fkThumbForLib\(x\)/.test(read("library.js")) && /if\(x && \(x\.src === "fitkit" \|\| x\.src === "exdb"\)[^\n]*fkThumbForLib\(x\)/.test(ex), "thư viện chưa nối vào fkThumbFor");
      assert.ok(/fkThumbExactSrc/.test(read("pt-connect.js")) && /fkThumbExactSrc/.test(read("community.js")), "PT / kho mẫu chưa dùng hàm ảnh chung");
      const same = app.evj(`(()=>{ const x = libItems(null).find(x=> x.src === "exdb" && x.ex && x.ex.id === "Seated_Cable_Rows"); return x ? [fkThumbFor(x).src, fkThumbForLib(x).src] : null; })()`);
      if(same) assert.equal(same[0], same[1]);
    });

    t.test("LM-04: giải tên CHẶT — không đoán, không mượn ảnh bài khác tay cầm; id lạ bị bỏ; bài gốc không ảnh → ô trung tính (không URL 404)", ()=>{
      const r = app.evj(`({
        generic: fkThumbFor({ custom:{ name:"Lat Pulldown", equipment:"Cáp" } }).kind,
        close: fkItemExdbId({ custom:{ name:"Kéo xô xuống tay hẹp (Lat Pulldown)" } }),
        coreExact: fkThumbFor({ custom:{ name:"Kéo cáp ngồi (Seated Cable Row)" } }).ref,
        en: fkExdbIdByName("Barbell Bench Press - Medium Grip"),
        vi_unknown: fkExdbIdByName("Bài tự đặt tên (Odd Thing Row)"),
        evil: fkThumbFor({ custom:{ name:"x", exDbId:"../../evil/x" } }).src,
        halo: fkThumbFor({ custom:{ name:"Xoay tạ ấm quanh đầu (Kettlebell Halo)", exDbId:"Kettlebell_Halo" } }),
        halo2: fkThumbFor({ custom:{ name:"Xoay tạ ấm quanh đầu (Kettlebell Halo)" } }).kind })`);
      assert.equal(r.generic, "neutral", "'Lat Pulldown' trống tay cầm → không đoán");
      assert.equal(r.close, "Close-Grip_Front_Lat_Pulldown");
      assert.equal(r.coreExact, "cable-straight-back-seated-row-v-grip", "trùng trọn tên bài lõi → ảnh bài lõi");
      assert.equal(r.en, "Barbell_Bench_Press_-_Medium_Grip");
      assert.equal(r.vi_unknown, "");
      assert.ok(!/evil/.test(r.evil), r.evil);
      assert.equal(r.halo.kind, "neutral"); assert.ok(!/raw\.githubusercontent/.test(r.halo.src));
      assert.equal(r.halo2, "neutral");
    });

    t.test("LM-05: nút ▶ trên ảnh bìa CHỈ khi có video thật (clip đã gắn / 3D / YouTube đã kiểm) — bài chỉ có link tìm kiếm thì không", ()=>{
      const r = app.evj(`({
        clip: fkHasGuideVideo({ exerciseId:"bulgarian", stock:{ url:"https://tapeasy.app/media/wger/x.mp4" } }),
        e3: fkHasGuideVideo({ exerciseId:"squat" }),
        own: fkHasGuideVideo({ exerciseId:null, custom:{ name:"Kéo xô xuống tay hẹp (Lat Pulldown)" } }),
        none: fkHasGuideVideo({ exerciseId:null, custom:{ name:"Bài tự đặt (Odd Thing)" } }),
        badgeNone: fkPlayBadge({ exerciseId:null, custom:{ name:"Bài tự đặt (Odd Thing)" } }),
        badgeClip: fkPlayBadge({ exerciseId:"bulgarian", stock:{ url:"https://x/y.mp4" } }) })`);
      assert.equal(r.clip, "clip"); assert.equal(r.e3, "3d"); assert.equal(r.own, "3d");
      assert.equal(r.none, ""); assert.equal(r.badgeNone, "");
      assert.ok(/cam-badge play/.test(r.badgeClip));
      assert.ok(/fkPlayBadge\(item\)/.test(read("app.js")) && /fkPlayBadge\(it\)/.test(read("app.js")));
    });

    t.test("LM-06: video theo bài chỉ còn tên — guide-links / ex-guide dùng id giải từ tên; không mượn video bài lõi khác tay cầm", ()=>{
      const r = app.evj(`({
        cablerow: FKYT.exKeyOf({ exerciseId:null, custom:{ name:"Kéo cáp ngồi (Seated Cable Rows)" } }),
        close: FKYT.exKeyOf({ exerciseId:null, custom:{ name:"Kéo xô xuống tay hẹp (Lat Pulldown)" } }) })`);
      assert.equal(r.cablerow, "cablerow", "Seated_Cable_Rows ↔ bài lõi cablerow (alias đã kiểm)");
      assert.notEqual(r.close, "latpulldown", "tay hẹp không được ăn video kéo xô tay rộng");
      assert.ok(/fkItemExdbId\(item\)/.test(read("ex-guide.js")), "ex-guide chưa giải id từ tên");
      assert.ok(/Xem video trên YouTube/.test(read("guide-links.js")));
      assert.ok(!/Chưa có clip mẫu đúng động tác này trong app/.test(read("video.js")), "khung video còn câu 'Chưa có clip…' gây hiểu là mất video");
    });

    t.test("LM-07: luật khớp chặt — gỡ clip 3D sai (index cũ trên tapeasy.app) + video YouTube tự tìm sai bài", ()=>{
      const r = app.evj(`({
        kneel: fvEx3dFix({ slug:"cable-seated-high-row-v-bar", ids:["Kneeling_High_Pulley_Row"], core:[] }).ids,
        ohp: fvEx3dFix({ slug:"military-press", ids:["Seated_Barbell_Military_Press"], core:["overheadpress"] }).core,
        push: fvEx3dFix({ slug:"push-ups", ids:["Pushups","Single-Arm_Push-Up"] }).ids,
        same: fvEx3dFix({ slug:"barbell-curl", ids:["Barbell_Curl"] }).ids,
        deny: Object.keys(FKYT.YT_DENY).length })`);
      assert.deepEqual(r.kneel, []); assert.deepEqual(r.ohp, []); assert.deepEqual(r.push, ["Pushups"]); assert.deepEqual(r.same, ["Barbell_Curl"]);
      assert.ok(r.deny >= 50, "YT_DENY " + r.deny);
      assert.equal(app.evj(`FKYT.idsFor("x:Standing_Leg_Curl").indexOf("vl5nUdE9mWM")`), -1, "video nằm sấp gắn cho bài đứng");
    });

    t.test("LM-08: giáo án cộng đồng / PT giao giữ id bài thư viện (không còn rơi về ô trung tính)", ()=>{
      const r = app.evj(`(()=>{
        const L = cloud.social.logic;
        const plan = { name:"Chia sẻ thử", days:{ T2:{ title:"Lưng", intensity:"Vừa", duration:40, items:[
          { uid:"a", exerciseId:null, custom:{ name:"Kéo cáp ngồi (Seated Cable Rows)", exDbId:"Seated_Cable_Rows" }, sets:3, reps:"10", restSec:60 },
          { uid:"b", exerciseId:null, custom:{ name:"Uốn lưng trên ghế La Mã (Hyperextensions (Back Extensions))" }, sets:3, reps:"12", restSec:60 } ] } } };
        const rt = L.routineFromPlan(plan, { title:"Chia sẻ thử" });
        const back = L.planFromRoutine(Object.assign({}, rt, { days: Object.assign({}, rt.days, { T3:{ title:"x", ex:[{ name:"Bad", x:"../evil" }] } }) }));
        const pt = TEConnect.toPlanItem({ name:"Kéo xô xuống tay hẹp (Lat Pulldown)", sets:3, reps:"10" }, 0);
        return { x: rt.days.T2.ex.map(e=> e.x), back: back.days.T2.items.map(i=> i.custom.exDbId), bad: back.days.T3.items[0].custom.exDbId || null, pt: pt.custom && pt.custom.exDbId };
      })()`);
      assert.deepEqual(r.x, ["Seated_Cable_Rows", "Hyperextensions_Back_Extensions"]);
      assert.deepEqual(r.back, ["Seated_Cable_Rows", "Hyperextensions_Back_Extensions"]);
      assert.equal(r.bad, null, "id lạ từ dữ liệu người khác phải bị bỏ");
      assert.equal(r.pt, "Close-Grip_Front_Lat_Pulldown");
    });

    t.test("LM-09: đo toàn bộ (scripts/library-audit.js) — mọi bài có ảnh thật ở thư viện/giáo án/khi chia sẻ (trừ ≤ 11 bài chưa có ảnh đúng); bài phổ biến đều có video thật", async ()=>{
      const A = require(path.join(ROOT, "scripts/library-audit.js"));
      const rows = await A.run(); const s = A.summary(rows);
      assert.ok(s.tong >= 940, "tổng " + s.tong);
      assert.ok(s.anh_chia_se_that >= s.tong - 11, "ảnh khi chia sẻ " + s.anh_chia_se_that);
      assert.equal(s.anh_chia_se_that, s.anh_thu_vien_that, "chia sẻ ≠ thư viện");
      assert.ok(s.video_chia_se_that >= s.video_that - 1, "video khi chia sẻ " + s.video_chia_se_that + " / " + s.video_that);
      const pop = rows.filter(r=> r.pop && r.scope !== "thư viện 800+");
      assert.ok(pop.every(r=> r.video !== "tim_kiem"), "bài lõi chỉ có link tìm: " + pop.filter(r=> r.video === "tim_kiem").map(r=> r.id));
    });
  }
};
