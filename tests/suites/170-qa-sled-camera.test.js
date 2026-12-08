/* v115 (08/12/2026) — QA v114 mục 5: "thân khi đẩy xe trong thi thử trông ~45° trong khi clip mới ~30°" — XÁC MINH bằng số trên engine thật.
   Đo (Playwright, engine hyrox-run3d + glb ?v=t6.2 của app, trình duyệt riêng; tools\q_angle.js):
     clip đang chạy ở trạm 02 thi thử (nhà thi đấu) và buổi tập (Box) = Work_SledPush MỚI (41 khung = 1,333 s — không phải clip cũ);
     thân (pelvis → neck_01) so với sàn = 29,9° (29,8–29,9° cả chu kỳ) ở CẢ HAI nơi.
     Nhưng góc máy chéo 3/4 sau-cao chung (camera.parallel [2,4; 1,7; 3,0]) chiếu đoạn thân đó lên màn thành ~52° → QA thấy "~45°".
   Sửa góc máy (không đổi clip/glb): EX_CAM.sled ngang-thấp [2,45; 1,25; 1,0] → thân hiện ~37° trên ảnh, thấy trọn người + xe; x ≤ 2,5 (hàng rào x = 3).
   Engine t6.3 (?v=t6.3 ở race / workout / viewer); tài nguyên giữ ASSET_V t6.2 → máy đã cài KHÔNG tải lại 3D. */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const ROOT = path.join(__dirname, "..", "..");
const read = f=> fs.readFileSync(path.join(ROOT, f), "utf8");
function glbJson(f){ const b = fs.readFileSync(path.join(ROOT, f)); const L = b.readUInt32LE(12); return JSON.parse(b.slice(20, 20 + L).toString("utf8")); }
module.exports = {
  name: "QA v114 #5 — đẩy xe: clip mới ~30° (đo trên engine) + góc máy ngang-thấp để thân hiện đúng",
  area: "hyrox/run3d/hyrox-run3d.js (EX_CAM.sled, _parSpec), hyrox/hyrox-race.js, hyrox/hyrox-workout.js, media/hyrox/run/viewer.html",
  async define(t){
    const eng = read("hyrox/run3d/hyrox-run3d.js");
    t.test("SC-01: trạm 02 (thi thử + buổi tập, cùng _parSpec) dùng góc máy riêng EX_CAM.sled — ngang-thấp, trong hàng rào", ()=>{
      const m = /sled: \{ pos: \[([^\]]+)\], tgt: \[([^\]]+)\], lens: (\d+) \}/.exec(eng); assert.ok(m, "EX_CAM.sled");
      const pos = m[1].split(",").map(Number), tgt = m[2].split(",").map(Number);
      assert.ok(Math.abs(pos[0]) <= 2.5, "x ≤ 2,5 (hàng rào x = 3)"); assert.ok(pos[1] <= 1.3, "máy thấp (≤ 1,3 m) — nhìn ngang thân");
      assert.ok(Math.abs(pos[2] - tgt[2]) < 2, "gần vuông góc hướng đẩy (lệch dọc < 2 m)");
      assert.match(eng, /_parSpec\(st\) \{ if \(st\.id === 2\) return \{ st, \.\.\.EX_CAM\.sled, kind: 'par' \};/);
      /* hình học: góc thân 30° nhìn từ máy này ≈ 30–40° trên ảnh (máy chéo cũ: ~52°) */
      const dir = [tgt[0] - pos[0], tgt[1] - pos[1], tgt[2] - pos[2]], side = Math.atan2(Math.abs(dir[2]), Math.abs(dir[0])) * 180 / Math.PI;
      assert.ok(side < 40, "hướng nhìn lệch khỏi vuông góc < 40° (" + side.toFixed(1) + "°)");
    });
    t.test("SC-02: clip vẫn là Work_SledPush mới (41 khung, thân ~30°) — không dùng clip cũ; engine t6.3, tài nguyên ?v=t6.2 (không tải lại 3D)", ()=>{
      assert.match(eng, /const VERSION = 't6\.3';/); assert.match(eng, /const ASSET_V = 't6\.2';/);
      for(const f of ["hyrox/hyrox-race.js", "hyrox/hyrox-workout.js"]) assert.match(read(f), /hyrox-run3d\.js\?v=t6\.3/, f);
      const J = JSON.parse(read("hyrox/run3d/hyrox_run.json"));
      assert.deepEqual(J.athlete.clips.Work_SledPush, { frames: 41, duration_s: 1.3333, key_hz: 30 });
      for(const g of ["m", "f"]){ const hx = glbJson("hyrox/run3d/athlete_" + g + ".glb").scenes[0].extras.hxa; assert.equal(hx.clips.find(x=> x.n === "Work_SledPush").k, 41, g); }
    });
  }
};
