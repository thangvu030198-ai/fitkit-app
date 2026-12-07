/* 23/11/2026 (H3) — Chia sẻ: bài/buổi Hyrox lên cộng đồng & thẻ tổng kết luôn có nhãn "Hyrox"; buổi/giáo án Gym không đổi */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
module.exports = {
  name: "Hyrox — nhãn 'Hyrox' khi chia sẻ (thẻ tổng kết, câu chữ, giáo án cộng đồng)",
  area: "hyrox/hyrox-core.js, training-pro.js, community.js, hyrox/hyrox-race.js",
  async define(t){
    const app = await t.app(); await toHyrox(app);
    await app.ev(`FKHyrox.loadRace().then(function(){ return 1; })`); await app.settle(10);
    const RES = `(function(){ var C = FKHyroxRaceCore, s = C.create({}), t = 1795400000000; C.start(s, t); for(var i = 0; i < 8; i++){ t += 300000; C.completeLeg(s, t); t += 240000; C.completeLeg(s, t); } return C.buildResult(s); })()`;
    t.test("HS-01: FKHyrox.shareRace(id, result) mở thẻ tổng kết sẵn có (FKTP.openShareCard) với buổi có sport hyrox + nhãn Hyrox", ()=>{
      const r = app.evj(`(function(){ var res = ${RES}, id = FKHyrox.saveRaceResult(res), got = null, o = FKTP.openShareCard; FKTP.openShareCard = function(e){ got = { sport:e.sport, planName:e.planName, title:e.title, id:e.id }; };
        var how = FKHyrox.shareRace(id, res); FKTP.openShareCard = o; return { how:how, got:got, id:id, label: FKTP.shareSportLabel(got), text: FKTP.shareTextFor(FKTP.store().log.slice(-1)[0]) }; })()`);
      assert.equal(r.how, "card"); assert.equal(r.got.id, r.id); assert.equal(r.got.sport, "hyrox");
      assert.match(r.got.planName, /Hyrox/); assert.match(r.label, /Hyrox/); assert.match(r.got.title, /Mô phỏng race/);
      assert.match(r.text, /^\[Hyrox\] /);
      /* thẻ ảnh: buổi race có ô Chạy 8 km / Chặng / 8 trạm thay cho khối lượng / số hiệp */
      const e = app.evj(`(function(){ var e = FKTP.store().log.slice(-1)[0]; return { kind:e.kind, hx:e.hx }; })()`);
      assert.equal(e.kind, "hyrox-race"); assert.equal(e.hx.run, 2400); assert.ok(e.hx.station > 0);
      assert.match(read("training-pro.js"), /const tiles = hxr \? \[\s*\["CHẠY 8 KM"/);
    });
    t.test("HS-02: không có thẻ tổng kết → chia sẻ chữ, câu chữ có 'Hyrox' + #Hyrox; id lạ không ném lỗi", ()=>{
      const r = app.evj(`(function(){ var res = ${RES}, o = FKTP.openShareCard, st = window.shareText, got = null; FKTP.openShareCard = null; window.shareText = function(a, b){ got = [a, b]; };
        var how = FKHyrox.shareRace("khong-co", res); FKTP.openShareCard = o; window.shareText = st; return { how:how, got:got, txt: FKHyrox.raceShareText(res), none: FKHyrox.raceShareText(null) }; })()`);
      assert.equal(r.how, "text"); assert.match(r.got[0], /Hyrox/); assert.match(r.got[1], /Hyrox · Mô phỏng race \(Open Nam\): 1:12:00/); assert.match(r.got[1], /#Hyrox/);
      assert.match(r.txt, /chạy 40:00, 8 trạm 2[0-9]:\d\d, roxzone/); assert.equal(typeof r.none, "string");
    });
    t.test("HS-03: màn tổng kết gọi FKHyrox.shareRace khi có (không tự chia sẻ riêng)", ()=>{
      const js = read("hyrox/hyrox-race.js");
      assert.match(js, /G\.FKHyrox\.shareRace\(summary\.extra\.id, res\)/);
    });
    t.test("HS-04: thẻ tổng kết buổi tập — buổi theo giáo án Hyrox có nhãn 'Hyrox'; buổi Gym giữ nguyên tên giáo án", ()=>{
      const r = app.evj(`(function(){ var hp = FKHyrox.store().planId; return {
        a: FKTP.shareSportLabel({ sport:"hyrox", planName:"8 tuần — lần đầu về đích" }), b: FKTP.shareSportLabel({ sport:"hyrox", planName:"Hyrox 12 tuần" }), c: FKTP.shareSportLabel({ planName:"PPL 6 buổi" }),
        d: FKTP.shareSportLabel({ planId: hp, planName:"Của tôi" }), e: FKTP.shareSportLabel({ sport:"hyrox" }), f: FKTP.shareSportLabel({}),
        tg: FKTP.shareTextFor({ title:"Ngực", completed:5, total:5, sets:15, volume:0, dur:60 }), th: FKTP.shareTextFor({ sport:"hyrox", title:"Chạy nền", completed:1, total:1, sets:1, volume:0, dur:60 }) }; })()`);
      assert.equal(r.a, "Hyrox · 8 tuần — lần đầu về đích"); assert.equal(r.b, "Hyrox 12 tuần"); assert.equal(r.c, "PPL 6 buổi"); assert.equal(r.d, "Hyrox · Của tôi"); assert.equal(r.e, "Hyrox"); assert.equal(r.f, "");
      assert.ok(!/Hyrox/.test(r.tg)); assert.match(r.th, /^\[Hyrox\] /);
    });
    t.test("HS-05: đăng giáo án lên cộng đồng — giáo án Hyrox luôn có thẻ 'Hyrox' (không trùng); giáo án Gym không bị thêm", ()=>{
      const r = app.evj(`(function(){ var T = window.TECommunity || null; var f = T && T.sportTags; if(!f) return null;
        return { a: f({ sport:"hyrox" }, []), b: f({ sport:"hyrox" }, ["hyrox", "8 tuần"]), c: f({ sport:"hyrox" }, ["tại nhà"]), d: f({}, ["tại nhà"]), e: f({ sport:"gym" }, []), g: f(null, null) }; })()`);
      const src = read("community.js");
      assert.match(src, /tags: fkSportTags\(p, /, "meta() của form đăng dùng fkSportTags");
      assert.match(src, /value="\$\{p\.sport === "hyrox" \? "Hyrox" : ""\}"/, "ô thẻ điền sẵn Hyrox");
      if(r){ assert.deepEqual(r.a, ["Hyrox"]); assert.deepEqual(r.b, ["hyrox", "8 tuần"]); assert.deepEqual(r.c, ["Hyrox", "tại nhà"]); assert.deepEqual(r.d, ["tại nhà"]); assert.deepEqual(r.e, []); assert.deepEqual(r.g, []); }
      else assert.match(src, /function fkSportTags\(plan, tags\)\{[^}]*plan\.sport === "hyrox"[^}]*\["Hyrox"\]\.concat\(tags\)/);
    });
  }
};
