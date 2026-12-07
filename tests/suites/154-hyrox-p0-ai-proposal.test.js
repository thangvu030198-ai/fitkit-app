/* 01/12/2026 (P0-2) — thẻ "Đề xuất đổi giáo án" từ Trợ lý AI: schema hx-change, kiểm chứng phía app (id ngoài kho bị loại), Đồng ý / Hoàn tác / Sửa / Bỏ qua,
   luật trên máy khi AI lỗi, không vỡ khi AI không trả JSON. Không sửa Cloud Functions. */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, read } = require("../lib/hyrox-helper");
/* thay cloud.mode / cloud.user (getter) + cloud.fn bằng bản giả; trả về câu trả lời `text` */
const FAKE = text=> `(function(){ window.__req = null;
  try{ var pr = Object.getPrototypeOf(document.getElementById("fkc-wait")), d0 = Object.getOwnPropertyDescriptor(pr, "outerHTML");   /* DOM giả: outerHTML chỉ có getter */
    if(d0 && !d0.set) Object.defineProperty(pr, "outerHTML", { get: d0.get, set: function(){}, configurable: true }); }catch(e){}
  Object.defineProperty(cloud, "mode", { get: function(){ return "firebase"; }, configurable: true });
  Object.defineProperty(cloud, "user", { get: function(){ return { uid:"u1", name:"A" }; }, configurable: true });
  cloud.fn = function(n, d){ if(d && d.ping) return Promise.resolve({ ok:true, enabled:true, left:9, limit:20 }); window.__req = d;
    if(window.__fail) return Promise.reject(new Error("AI đang bận")); return Promise.resolve({ ok:true, text: ${JSON.stringify(text)}, left:8 }); };
  FKCoach._reset(); })()`;
const BLOCK = '```hx-change\n{"changes":[{"day":"T6","to":"st-push","reason":"Gối đau <b>: giữ thân trên"},{"day":"T7","to":"sk-fake-1","reason":"id lạ"},{"day":"T2","to":"rc-walk","reason":"ngày đã qua"}]}\n```';
module.exports = {
  name: "Hyrox P0-2 — đề xuất đổi giáo án từ Trợ lý AI (kiểm chứng, áp dụng, hoàn tác, luật trên máy)",
  area: "hyrox/hyrox-p0.js (parseReply, validate, applyProposal, localPropose), hyrox/hyrox-p0-ui.js (cardHTML, onCard), ai-coach.js",
  async define(t){
    t.test("PA-01: parseReply tách khối ```hx-change``` khỏi chữ; JSON hỏng → chữ vẫn hiện, không có đề xuất; không có khối → nguyên văn", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const r = app.evj(`FKHyroxP0.parseReply(${JSON.stringify("Bạn nên nghỉ chân.\n\n" + BLOCK)})`);
      assert.equal(r.text, "Bạn nên nghỉ chân."); assert.equal(r.raw.changes.length, 3);
      const bad = app.evj(`FKHyroxP0.parseReply(${JSON.stringify("Chữ ổn.\n```hx-change\n{\"changes\":[{day:T5}]}\n```")})`);
      assert.equal(bad.raw, null); assert.equal(bad.text, "Chữ ổn.");
      const plain = app.evj(`FKHyroxP0.parseReply("Chỉ trả lời chữ, không đổi gì.")`);
      assert.deepEqual(plain, { text:"Chỉ trả lời chữ, không đổi gì.", raw:null });
      const bare = app.evj(`FKHyroxP0.parseReply('Ok {"changes":[{"day":"T6","to":"rest"}]}')`);
      assert.equal(bare.raw.changes[0].to, "rest"); assert.equal(bare.text, "Ok");
      app.setNow(null);
    });
    t.test("PA-02: validate — CHỈ buổi có trong kho; id lạ / ngày đã qua / ngày đã tập / trùng ngày / không đổi gì bị loại; lý do được làm sạch; equip chỉ nhận khoá biết", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const v = app.evj(`FKHyroxP0.validate(FKHyroxP0.parseReply(${JSON.stringify(BLOCK)}).raw)`);
      assert.equal(v.changes.length, 1); assert.equal(v.dropped, 2);
      assert.deepEqual([v.changes[0].day, v.changes[0].from, v.changes[0].to], ["T6", "", "st-push"]);
      assert.ok(!/[<>]/.test(v.changes[0].reason));
      assert.equal(app.ev(`FKHyroxP0.validate({ changes:[{ day:"T7", to:"sk-intro-b" }, { day:"T4", to:"rest" }, { day:"XX", to:"st-push" }] })`), null, "không đổi gì → không có thẻ");
      assert.equal(app.ev(`FKHyroxP0.validate({ changes:[{ day:"T6", to:"st-push" }, { day:"T6", to:"st-legs" }] }).changes.length`), 1);
      const eq = app.evj(`FKHyroxP0.validate({ equip:{ skierg:false, hack:true, rower:"no" } })`);
      assert.deepEqual(eq.equip, { skierg:false }); assert.equal(eq.changes.length, 0);
      app.ev(`FKHyroxP0.setDone(getActivePlan(), "T5", true)`);
      assert.equal(app.ev(`FKHyroxP0.validate({ changes:[{ day:"T5", to:"rc-walk" }] })`), null, "buổi đã tập hôm nay không đổi");
      app.setNow(null);
    });
    t.test("PA-03: Đồng ý → áp vào giáo án (giữ chữ ký → 'Bắt đầu' vẫn mở màn chơi 3D) + dụng cụ; Hoàn tác trả lại y nguyên", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      const before = app.ev(`JSON.stringify(getActivePlan().days)`);
      app.ev(`window.__u = FKHyroxP0.applyProposal(FKHyroxP0.validate({ changes:[{ day:"T6", to:"st-push" }, { day:"T7", to:"rest" }], equip:{ skierg:false } }))`);
      const r = app.evj(`(function(){ var p = getActivePlan(); return { t6: FKHyroxPlans.sessionOfDay(p, "T6"), t7: p.days.T7.items.length, note: p.hx.ovr.note.T6, ski: FKHyrox.getProfile().equip.skierg }; })()`);
      assert.deepEqual(r, { t6:"st-push", t7:0, note:"ai", ski:false });
      app.ev(`FKHyroxPlans.sync()`); assert.equal(app.ev(`FKHyroxPlans.sessionOfDay(getActivePlan(), "T6")`), "st-push", "đồng bộ tuần (sync) không xoá thay đổi");
      app.ev(`window.__u()`);
      assert.equal(app.ev(`JSON.stringify(getActivePlan().days)`), before); assert.equal(app.ev(`FKHyrox.getProfile().equip.skierg`), true);
      app.setNow(null);
    });
    t.test("PA-04: Trợ lý AI ở Hyrox — gửi kèm cách trả đề xuất + kho buổi (không lưu vào lịch sử); câu trả lời có khối → thẻ Đồng ý / Sửa / Bỏ qua, id ngoài kho bị bỏ", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(FAKE("Gối đau thì giảm chạy.\n" + BLOCK));
      await app.ev(`FKCoach.send("Gối hơi đau")`);
      const q = app.evj(`(function(){ var d = window.__req, last = d.messages[d.messages.length - 1].content; return { note: /hx-change/.test(last) && /KHO BUỔI TẬP HYROX/.test(last), ctx: /KHO BUỔI TẬP HYROX/.test(d.context) && /st-push \\|/.test(d.context) && /LỊCH HYROX TUẦN NÀY/.test(d.context), len: last.length }; })()`);
      assert.ok(q.note, "ghi chú định dạng gửi kèm"); assert.ok(q.ctx, "ngữ cảnh có kho buổi + lịch tuần"); assert.ok(q.len <= 2000, "không vượt MSG_MAX máy chủ");
      const m = app.evj(`(function(){ var c = state.aiCoach.chat; return { u: c[c.length - 2].content, a: c[c.length - 1].content, hx: c[c.length - 1].hx, at: c[c.length - 1].at }; })()`);
      assert.equal(m.u, "Gối hơi đau", "lịch sử lưu đúng câu người dùng gõ");
      assert.ok(!/```|hx-change/.test(m.a)); assert.equal(m.hx.p.changes.length, 1); assert.equal(m.hx.p.dropped, 2); assert.equal(m.hx.src, "ai");
      const card = app.ev(`FKHyroxP0UI.cardHTML(state.aiCoach.chat[state.aiCoach.chat.length - 1])`);
      for(const w of ["Đề xuất đổi giáo án", "Thứ 6", "Đẩy + thân giữa vững", "SỨC MẠNH", "phút", "khối", "Đồng ý", "Sửa", "Bỏ qua", "Giáo án chỉ đổi khi bạn bấm Đồng ý", "bỏ 2 mục không hợp lệ"]) assert.ok(card.includes(w), w);
      assert.match(card, /<s>Nghỉ \/ hồi phục<\/s>/, "buổi cũ gạch ngang");
      app.setNow(null);
    });
    t.test("PA-05: bấm Đồng ý / Hoàn tác / Bỏ qua trên thẻ; Sửa mở danh sách CHỈ gồm buổi trong kho (lọc gợi ý + nhóm)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(FAKE("Ok\n" + BLOCK)); await app.ev(`FKCoach.send("Gối hơi đau")`);
      const click = act=> app.ev(`(function(){ var c = state.aiCoach.chat, m = c[c.length - 1]; return FKHyroxP0UI.onCard({ dataset:{ hxp:${JSON.stringify(act)}, hxpAt: String(m.hx.id) } }, c, function(){}); })()`);
      assert.equal(click("ok"), true); assert.equal(app.ev(`FKHyroxPlans.sessionOfDay(getActivePlan(), "T6")`), "st-push");
      assert.match(app.ev(`FKHyroxP0UI.cardHTML(state.aiCoach.chat[state.aiCoach.chat.length - 1])`), /Đã áp dụng vào giáo án[\s\S]*Hoàn tác/);
      assert.equal(click("undo"), true); assert.equal(app.ev(`getActivePlan().days.T6.items.length`), 0);
      assert.equal(click("edit"), false);
      const ids = app.evj(`(function(){ var h = document.getElementById("sheet-content").innerHTML, out = [], re = /data-hxpk="([^"]+)"/g, m; while((m = re.exec(h))) out.push(m[1]); return out; })()`);
      assert.ok(ids.length >= 3 && ids.includes("rest"));
      assert.ok(ids.every(id=> id === "rest" || app.ev(`!!FKHyroxSessions.byId(${JSON.stringify(id)})`)), "chỉ buổi trong kho");
      assert.match(app.lastHtml("sheet-content"), /Gợi ý/);
      assert.equal(click("no"), true); assert.match(app.ev(`FKHyroxP0UI.cardHTML(state.aiCoach.chat[state.aiCoach.chat.length - 1])`), /Đã bỏ qua/);
      app.setNow(null);
    });
    t.test("PA-06: AI lỗi / không đăng nhập → luật trên máy (đau gối · bận · thiếu máy · muốn tập nhẹ); đau nhói / sưng → khuyên đi khám, KHÔNG đề xuất; AI trả chữ thường → không vỡ", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(`getActivePlan().startedAt = "2026-11-30"`);
      const L = q=> app.evj(`(function(){ var r = FKHyroxP0UI.localReply(${JSON.stringify(q)}); return r ? { c: r.content, hx: r.hx && r.hx.p } : null; })()`);
      const knee = L("Gối hơi đau mấy hôm nay"); assert.ok(knee.hx.changes.every(c=> c.to === "rc-walk")); assert.match(knee.c, /Đồng ý/);
      const busy = L("Tuần này bận chỉ tập 1 buổi"); assert.ok(busy.hx.changes.every(c=> c.to === ""), "bận → nghỉ bớt");
      assert.ok(!busy.hx.changes.some(c=> c.from === "t-5k"), "giữ buổi ưu tiên cao nhất (kiểm tra 5 km)");
      const eq = L("Phòng tập không có SkiErg"); assert.deepEqual(eq.hx.equip, { skierg:false });
      const light = L("Hôm nay mệt, muốn tập nhẹ"); assert.deepEqual(light.hx.changes.map(c=> [c.day, c.to]), [["T5", "rc-walk"]]);
      const red = L("Gối đau nhói và sưng"); assert.equal(red.hx, null); assert.match(red.c, /dừng tập/);
      assert.equal(L("Ăn gì trước khi tập?"), null, "không khớp → trả lời kho kiến thức như cũ");
      /* đường ai-coach: AI lỗi → luật trên máy, có thẻ */
      app.ev(FAKE("x")); app.ev(`window.__fail = true`); await app.ev(`FKCoach.send("Gối hơi đau")`);
      const m = app.evj(`state.aiCoach.chat[state.aiCoach.chat.length - 1]`); assert.equal(m.src, "local"); assert.ok(m.hx && m.hx.p.changes.length >= 1);
      /* AI trả chữ, không JSON → chữ bình thường */
      app.ev(`window.__fail = false`); app.ev(FAKE("Bạn cứ tập như giáo án.")); await app.ev(`FKCoach.send("Tuần này ổn không?")`);
      const m2 = app.evj(`state.aiCoach.chat[state.aiCoach.chat.length - 1]`); assert.equal(m2.content, "Bạn cứ tập như giáo án."); assert.ok(!m2.hx);
      /* AI đề xuất nhưng người dùng nói đau nhói → bỏ thẻ, thêm khuyên đi khám */
      app.ev(FAKE("Ok\n" + BLOCK)); await app.ev(`FKCoach.send("Gối đau nhói, hơi sưng")`);
      const m3 = app.evj(`state.aiCoach.chat[state.aiCoach.chat.length - 1]`); assert.ok(!m3.hx); assert.match(m3.content, /đi khám/);
      app.setNow(null);
    });
    t.test("PA-07: Gửi cho PT duyệt — chỉ hiện khi có PT; gửi bằng luồng nhắn PT sẵn có (cloud.social.sendMessage, vai học viên)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      app.ev(FAKE("Ok\n" + BLOCK)); await app.ev(`FKCoach.send("Gối hơi đau")`);
      const card = ()=> app.ev(`FKHyroxP0UI.cardHTML(state.aiCoach.chat[state.aiCoach.chat.length - 1])`);
      assert.ok(!/Gửi cho PT duyệt/.test(card()));
      app.ev(`ptData.asStudent = [{ id:"c1" }]; window.__pt = null; cloud.social.sendMessage = function(cid, m, role){ window.__pt = [cid, role, m.text]; return Promise.resolve(); }`);
      assert.match(card(), /Gửi cho PT duyệt/);
      app.ev(`(function(){ var c = state.aiCoach.chat, m = c[c.length - 1]; FKHyroxP0UI.onCard({ dataset:{ hxp:"pt", hxpAt:String(m.hx.id) } }, c, function(){}); })()`); await app.settle(5);
      const pt = app.evj(`window.__pt`); assert.equal(pt[0], "c1"); assert.equal(pt[1], "student"); assert.match(pt[2], /Thứ 6: Nghỉ → Đẩy \+ thân giữa vững/);
      assert.equal(app.ev(`state.aiCoach.chat[state.aiCoach.chat.length - 1].hx.sent`), true);
      app.setNow(null);
    });
    t.test("PA-08: Fitness không đổi — không gửi ghi chú Hyrox, không thẻ; Cloud Functions KHÔNG sửa (app gửi qua câu hỏi + ngữ cảnh)", async ()=>{
      const app = await t.app(); app.setNow("2026-12-03T09:00"); await toHyrox(app);
      await app.ev(`FKSport.set("fitness")`);
      app.ev(FAKE("Ok\n" + BLOCK)); await app.ev(`FKCoach.send("Gối hơi đau")`);
      const r = app.evj(`(function(){ var d = window.__req, c = state.aiCoach.chat, m = c[c.length - 1]; return { note: /hx-change|KHO BUỔI TẬP HYROX/.test(JSON.stringify(d)), hx: !!m.hx }; })()`);
      assert.deepEqual(r, { note:false, hx:false });
      assert.ok(!/hx-change|Hyrox/i.test(read("functions/aicoach.js")), "functions/aicoach.js giữ nguyên");
      const src = read("ai-coach.js"); assert.match(src, /G\.FKHyrox && G\.FKHyrox\.active && G\.FKHyrox\.active\(\) && G\.FKHyroxP0UI/);
      app.setNow(null);
    });
  }
};
