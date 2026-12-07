/* 23/11/2026 — Hyrox: trang chủ (§4), mục cần đồng hồ → "Sắp ra mắt" (§6), nút Mô phỏng race nạp động module race */
"use strict";
const { assert } = require("../lib/framework");
const { toHyrox, hookLoader } = require("../lib/hyrox-helper");
const FAKE_RACE = `window.__raceCalls = []; window.FKHyroxRace = { open(o){ __raceCalls.push(["open", JSON.parse(JSON.stringify(o))]); }, resumeIfAny(){ __raceCalls.push(["resume"]); return true; } };`;
module.exports = {
  name: "Hyrox — trang chủ, Sắp ra mắt (đồng hồ), cửa vào Mô phỏng race",
  area: "hyrox/hyrox-home.js, hyrox/hyrox-core.js",
  async define(t){
    t.test("HH-01: chưa nhập ngày đua → gợi ý AIA HYROX Hanoi 6–7/3/2027; nhập rồi → đếm ngược đúng số ngày", async ()=>{
      const app = await t.app(); await toHyrox(app);
      app.setNow("2026-11-23T09:00");
      let h = app.ev(`FKHyroxHome.topHTML()`);
      assert.match(h, /Chưa đặt ngày đua/); assert.match(h, /Hà Nội 6–7\/3\/2027/); assert.match(h, /data-hx-act="hanoi"/);
      assert.match(h, /HYROX · OPEN NAM/); assert.match(h, /1:30:00/); assert.match(h, /Mục tiêu/);
      app.ev(`FKHyrox.setProfile({ raceDate: FKHyrox.HANOI })`);
      assert.equal(app.ev(`FKHyrox.daysToRace()`), 103);
      h = app.ev(`FKHyroxHome.topHTML()`);
      assert.match(h, />103<\/b><span>ngày nữa/); assert.match(h, /06\/03\/2027/); assert.ok(!/Chưa đặt ngày đua/.test(h));
      app.ev(`FKHyrox.setProfile({ raceDate: "khong-hop-le" })`);
      assert.equal(app.ev(`FKHyrox.getProfile().raceDate`), "");
      app.setNow(null);
    });
    t.test("HH-02: lưới PB 8 ô + pace 1 km + nút lớn Mô phỏng race; dự đoán chỉ hiện khi đủ dữ liệu và ghi rõ là ước tính", async ()=>{
      const app = await t.app(); await toHyrox(app);
      let m = app.ev(`FKHyroxHome.midHTML()`);
      assert.equal((m.match(/class="hx-cell/g) || []).length, 8);
      assert.match(m, /data-hx-act="race"/); assert.match(m, /Mô phỏng race/); assert.match(m, /Pace 1 km gần nhất/); assert.match(m, /Chưa có/);
      assert.equal(app.ev(`FKHyrox.predict().sec`), 0);
      assert.match(app.ev(`FKHyroxHome.topHTML()`), /cần pace 1 km/);
      app.ev(`Object.assign(FKHyrox.store(), { runPaceSec: 318, stationPB: { skierg: 268, sled_push: 171, row: 289, wall_ball: 402 } })`);
      m = app.ev(`FKHyroxHome.midHTML()`);
      assert.match(m, /5:18 \/km/); assert.match(m, /4:28/); assert.equal((m.match(/hx-cell has/g) || []).length, 4);
      const p = app.ev(`FKHyrox.predict().sec`);
      assert.ok(p > 4200 && p < 7200, "dự đoán nằm trong khoảng hợp lý: " + p);
      const top = app.ev(`FKHyroxHome.topHTML()`);
      assert.match(top, /Dự đoán/); assert.match(top, /ước tính/);
    });
    t.test("HH-03: trang chủ Hyrox vẽ sau trang chủ Gym — giữ 'Buổi hôm nay' theo giáo án Hyrox, thêm 2 khối Hyrox (không chèn trùng khi vẽ lại)", async ()=>{
      const app = await t.app(); await toHyrox(app);
      app.ev(`goto("home")`); app.ev(`renderHomeScreen()`);
      const r = app.evj(`(()=>{ const el = document.getElementById("home-content"); const k = Array.from(new Set(el.children.filter(c=> /hx-home/.test(c.className || ""))));   /* DOM giả: insertBefore không gỡ chỗ cũ → đếm phần tử duy nhất */ return { n: k.length, zones: k.map(c=> c.getAttribute("data-home-zone")), html: el.innerHTML }; })()`);
      assert.equal(r.n, 2); assert.deepEqual(r.zones, ["primary", "primary"]);
      assert.match(r.html, /Buổi hôm nay/); assert.match(r.html, /week-strip/);
    });
    t.test("HH-04: mục cần đồng hồ = 'Sắp ra mắt', không có nút giả (trang chủ + cài đặt Hyrox)", async ()=>{
      const app = await t.app(); await toHyrox(app);
      const s = app.ev(`FKHyroxHome.soonHTML()`);
      assert.equal((s.match(/hx-soon-row/g) || []).length, 6);
      assert.equal((s.match(/Sắp ra mắt/g) || []).length, 7, "1 nhãn tiêu đề + 6 dòng");
      for(const w of ["Kết nối đồng hồ", "Apple Watch · Garmin · Wear OS", "Nhịp tim trực tiếp", "vùng nhịp tim", "Tự phát hiện xong 1 km", "từ cổ tay", "Đồng bộ buổi tập từ đồng hồ", "HRV"]) assert.ok(s.includes(w), w);
      assert.ok(!/<button|onclick|data-hx-act|href=/.test(s), "không có nút / liên kết trong mục Sắp ra mắt");
      app.ev(`FKHyroxHome.openSettings()`);
      const h = app.lastHtml("sheet-content");
      assert.match(h, /Cài đặt Hyrox/); assert.match(h, /id="hx-race-date"/); assert.match(h, /id="hx-target"/); assert.match(h, /data-hx-div="doubles"/); assert.match(h, /Sắp ra mắt/);
      assert.ok(!/Kết nối<\/button>/.test(h));
    });
    t.test("HH-05: bấm Mô phỏng race → nạp hyrox-race.css, hyrox-race-core.js rồi hyrox-race.js và gọi FKHyroxRace.open({division, gender, targetSec, planId})", async ()=>{
      const app = await t.app();
      const { log } = await toHyrox(app, { fake:{ "hyrox/hyrox-race-core.js":"window.__rc = 1;", "hyrox/hyrox-race.js": FAKE_RACE } });
      app.ev(`FKHyrox.setProfile({ division:"pro", gender:"female", targetSec: 5000 })`);
      assert.ok(!log.some(f=> /race/.test(f)));
      assert.equal(await app.ev(`FKHyrox.openRace()`), true);
      assert.deepEqual(log.slice(-3), ["hyrox/hyrox-race.css", "hyrox/hyrox-race-core.js", "hyrox/hyrox-race.js"]);
      const c = app.evj(`__raceCalls`);
      assert.equal(c.length, 1); assert.equal(c[0][0], "open");
      assert.deepEqual(c[0][1], { division:"pro", gender:"female", targetSec:5000, planId: app.ev(`state.hyrox.planId`) });
      await app.ev(`FKHyrox.openRace()`);
      assert.equal(log.filter(f=> /hyrox-race\.js/.test(f)).length, 1, "không nạp lại module race");
    });
    t.test("HH-06: file race chưa có / lỗi mạng → báo lỗi gọn, không ném; có fk_hyrox_race_v1 lúc vào Hyrox → nạp module và gọi resumeIfAny()", async ()=>{
      const app = await t.app();
      await toHyrox(app, { fail:/hyrox-race/ });
      const ok = await app.ev(`FKHyrox.openRace()`);
      assert.equal(ok, false);
      assert.deepEqual(app.asyncErrors, []);
      const app2 = await t.app({ storage:{ fk_hyrox_race_v1: JSON.stringify({ leg: 3 }) } });
      const { log } = await toHyrox(app2, { fake:{ "hyrox/hyrox-race-core.js":"window.__rc = 1;", "hyrox/hyrox-race.js": FAKE_RACE } });
      await app2.settle(30);
      assert.ok(log.includes("hyrox/hyrox-race.js"));
      assert.deepEqual(app2.evj(`__raceCalls`), [["resume"]]);
      const app3 = await t.app(); const r3 = await toHyrox(app3); await app3.settle(30);
      assert.ok(!r3.log.some(f=> /race/.test(f)), "không có buổi race dở → không nạp module race");
    });
  }
};
