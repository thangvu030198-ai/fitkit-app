/* 23/11/2026 (H3) — Thanh hiệp ở đáy (session-focus.js) với bài Hyrox tính quãng / thời gian: hiện đúng đơn vị (m · phút:giây · kg · lần)
   thay cho "– lần"; −/+ đổi đúng ô; bài Gym không đổi hành vi. */
"use strict";
const { assert } = require("../lib/framework");
module.exports = {
  name: "Thanh hiệp đáy: đơn vị bài Hyrox (m / phút:giây / kg), bài Gym giữ nguyên",
  area: "session-focus.js, hyrox/hyrox-core.js",
  async define(t){
    const app = await t.app();
    /* hàng hiệp giả lập như suite 114: querySelector theo bảng chọn */
    const mk = (kind, vals)=> app.run(`(()=>{
      const inp = (v)=>{ const el = document.createElement("input"); el.value = v; el.ev = []; const d = el.dispatchEvent.bind(el); el.dispatchEvent = e=>{ el.ev.push(e.type); return d(e); }; return el; };
      const row = ()=>{ const r = document.createElement("div"); r.classList.add("set-row"); const chk = document.createElement("button"); chk.clicks = 0; chk.click = ()=>{ chk.clicks++; r.classList.toggle("done"); };
        const v = ${JSON.stringify(vals)}; const m = { "[data-done]": chk };
        if(${JSON.stringify(kind)} === "hx"){ Object.keys(v).forEach(f=>{ m['[data-hx-f="' + f + '"]'] = inp(v[f]); }); m["[data-hx-f]"] = m[Object.keys(m)[1]]; }
        else { m["input[data-kg]"] = inp(v.kg); m["input[data-reps]"] = inp(v.reps); }
        r.querySelector = sel=> m[sel] || null; r.m = m; return r; };
      window.__R = [row(), row()]; return true; })()`);
    const C = `({ list: window.__R, i: 0, row: window.__R[0] })`;
    const act = (attrs)=> app.run(`(()=>{ const at = ${JSON.stringify(attrs)}; const b = document.createElement("button"); b.getAttribute = n=> n in at ? at[n] : null; b.hasAttribute = n=> n in at; b.dataset = { sf: at["data-sf"] }; FKFocus.act(b, ${C}); })()`);
    const val = sel=> app.ev(`window.__R[0].m[${JSON.stringify(sel)}].value`);

    t.test("FU-01: trạm có m + thời gian + kg (đẩy xe trượt) → 'XONG HIỆP 1 · 50 m · 152 kg · -:--', có ô M / KG / PHÚT:GIÂY, KHÔNG còn '– lần'", ()=>{
      mk("hx", { m:"50", t:"", kg:"152" });
      assert.equal(app.ev(`FKFocus.isHx(window.__R[0])`), true);
      const h = app.ev(`FKFocus.barHTML(${C})`);
      assert.match(h, /Hiệp 1\/2/); assert.match(h, /XONG HIỆP 1<small>50 m · 152 kg · -:--<\/small>/);
      assert.ok(!/– lần/.test(h) && !/>LẦN</.test(h), "không hiện đơn vị 'lần' cho bài tính quãng");
      assert.match(h, /<small>M<\/small>/); assert.match(h, /<small>KG /); assert.match(h, /<small>PHÚT:GIÂY<\/small>/);
      assert.match(h, /data-sf="hx:m:\+"/); assert.match(h, /data-sf="hx:kg:-"/); assert.match(h, /data-sf-hxfocus="t"/);
    });
    t.test("FU-02: đã ghi thời gian → nút tóm tắt đủ 3 đơn vị; chạy 1 km (m + thời gian) không có ô kg", ()=>{
      mk("hx", { m:"50", t:"2:35", kg:"152" });
      assert.equal(app.ev(`FKFocus.hxSummary(window.__R[0])`), "50 m · 152 kg · 2:35");
      mk("hx", { m:"1000", t:"5:10" });
      const h = app.ev(`FKFocus.barHTML(${C})`);
      assert.match(h, /XONG HIỆP 1<small>1000 m · 5:10<\/small>/); assert.ok(!/KG/.test(h));
    });
    t.test("FU-03: wall ball (số lần + kg + thời gian) → đơn vị 'lần' đúng chỗ; −/+ đổi ĐÚNG ô và phát sự kiện input/change", ()=>{
      mk("hx", { n:"100", t:"", kg:"6" });
      const h = app.ev(`FKFocus.barHTML(${C})`);
      assert.match(h, /XONG HIỆP 1<small>100 lần · 6 kg · -:--<\/small>/); assert.match(h, /<small>LẦN<\/small>/);
      act({ "data-sf":"hx:n:-" }); assert.equal(val('[data-hx-f="n"]'), "95", "≥ 30 lần → bước 5");
      act({ "data-sf":"hx:kg:+" }); assert.ok(Number(val('[data-hx-f="kg"]')) > 6);
      assert.deepEqual(app.evj(`window.__R[0].m['[data-hx-f="n"]'].ev`), ["input", "change"]);
      mk("hx", { m:"500", t:"" });
      act({ "data-sf":"hx:m:+" }); assert.equal(val('[data-hx-f="m"]'), "600", "≥ 400 m → bước 100");
      mk("hx", { m:"50", t:"" });
      act({ "data-sf":"hx:m:-" }); assert.equal(val('[data-hx-f="m"]'), "25"); act({ "data-sf":"hx:m:-" }); assert.equal(val('[data-hx-f="m"]'), "", "về 0 → để trống");
    });
    t.test("FU-04: XONG HIỆP vẫn bấm ✓ của hàng; xong hết → nút sang bài tiếp như cũ", ()=>{
      mk("hx", { m:"1000", t:"5:10" });
      act({ "data-sf-done":"" });
      assert.equal(app.ev(`window.__R[0].m["[data-done]"].clicks`), 1);
    });
    t.test("FU-05: bài Gym (kg × lần) — thanh y như trước: KG, LẦN, '70 kg × 12 lần', không có ô Hyrox", ()=>{
      mk("gym", { kg:"70", reps:"12" });
      assert.equal(app.ev(`FKFocus.isHx(window.__R[0])`), false);
      const h = app.ev(`FKFocus.barHTML(${C})`);
      assert.match(h, /XONG HIỆP 1<small>70 kg × 12 lần<\/small>/); assert.match(h, /<small>LẦN<\/small>/); assert.match(h, /data-sf="kg\+"/); assert.match(h, /data-sf="r-"/);
      assert.ok(!/hx:/.test(h) && !/PHÚT:GIÂY/.test(h));
      act({ "data-sf":"r+" }); assert.equal(val("input[data-reps]"), "13");
    });
  }
};
