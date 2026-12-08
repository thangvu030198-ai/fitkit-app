/* 07/12/2026 (pha S, v113) — Chủ app trên bản thật v112: "Khi nhân vật chính chạy, đồ hoạ background xung quanh bị nhiễu nhiễu, lag lag."
   Đo bằng Playwright trên engine thật (v113/S_so_do.txt): (1) vạch kẻ sàn / viền phát sáng TRÙNG độ cao với sàn (glb lượng tử hoá) → z-fighting;
   (2) vạch mảnh 3–10 cm < 1 px → đứt quãng, bò lấp lánh dù có MSAA; (3) "low" tắt khử răng cưa → nhấp nháy ×2; (4) cuối hành lang "nháy" mỗi 24 m khi ô tile
   mới hiện (sương chưa kín); (5) auto hạ dpr cả khi nghẽn CPU / khung nạp, không bao giờ nâng lại; (6) nội suy bậc 3 cấp phát 1,7 MB/s (Math.hypot) → GC.
   Test chạy CHÍNH mã engine (hyrox/run3d/hyrox-run3d.js) với three.js thật trong Node (không cần WebGL) qua móc HyroxRun3D._t. */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path"), os = require("os");
const { pathToFileURL } = require("url");
const { read, ROOT } = require("../lib/hyrox-helper");

/* chép engine + three + addon vào thư mục tạm, đổi import "three" → đường dẫn file (Node không có importmap) */
async function loadEngine(){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hx161-")), V = path.join(ROOT, "hyrox", "vendor", "three");
  const threeUrl = pathToFileURL(path.join(dir, "three.module.min.js")).href;
  fs.copyFileSync(path.join(V, "three.module.min.js"), path.join(dir, "three.module.min.js"));
  for(const sub of ["loaders", "utils", "libs"]) fs.mkdirSync(path.join(dir, sub));
  const fix = s=> s.replace(/from\s+'three'/g, `from '${threeUrl}'`);
  fs.writeFileSync(path.join(dir, "loaders", "GLTFLoader.js"), fix(fs.readFileSync(path.join(V, "addons", "loaders", "GLTFLoader.js"), "utf8")));
  fs.writeFileSync(path.join(dir, "utils", "BufferGeometryUtils.js"), fix(fs.readFileSync(path.join(V, "addons", "utils", "BufferGeometryUtils.js"), "utf8")));
  fs.copyFileSync(path.join(V, "addons", "libs", "meshopt_decoder.module.js"), path.join(dir, "libs", "meshopt_decoder.module.js"));
  let eng = read("hyrox/run3d/hyrox-run3d.js").replace(/from\s+'three'/g, `from '${threeUrl}'`)
    .replace("'three/addons/loaders/GLTFLoader.js'", `'${pathToFileURL(path.join(dir, "loaders", "GLTFLoader.js")).href}'`)
    .replace("'three/addons/libs/meshopt_decoder.module.js'", `'${pathToFileURL(path.join(dir, "libs", "meshopt_decoder.module.js")).href}'`);
  fs.writeFileSync(path.join(dir, "engine.mjs"), eng);
  const THREE = await import(threeUrl), M = await import(pathToFileURL(path.join(dir, "engine.mjs")).href);
  return { THREE, H: M.HyroxRun3D, dir };
}
/* mesh ngang từ danh sách hình chữ nhật [x0, z0, x1, z1, y] (2 tam giác / hình), màu đỉnh RGBA như glb */
function rects(THREE, list, col, name, scale){
  const p = [], c = [], s = scale || 1;
  list.forEach(([x0, z0, x1, z1, y])=>{ const v = [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]]; v.forEach(([x, z])=>{ p.push(x / s, y / s, z / s); c.push(col[0], col[1], col[2], 1); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(c), 4));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); m.name = name; m.scale.setScalar(s); return m;
}

module.exports = {
  name: "Hyrox 3D — hết nhiễu/giật nền khi chạy: z-fighting, vạch mảnh, MSAA, sương cuối đường, chất lượng tự động có trễ, gốc thế giới, không cấp phát (pha S)",
  area: "hyrox/run3d/hyrox-run3d.js, hyrox/hyrox-race.js, hyrox/hyrox-workout.js",
  async define(t){
    const src = read("hyrox/run3d/hyrox-run3d.js");
    const { THREE, H } = await loadEngine(), T = H._t;

    t.test("RS-01: cấu hình kết xuất — MSAA mọi mức (cả 'low'), texture môi trường mipmap + anisotropy theo máy (≤ 8), engine t6.2 / tài nguyên ?v=t6.2 (X: glb đổi), app nạp ?v=t6.2", ()=>{
      assert.equal(H.VERSION, "t6.3"); /* v115: t6.3 — chỉ góc máy đẩy xe (EX_CAM.sled); tài nguyên giữ ?v=t6.2 */ assert.equal(T.ASSET_V, "t6.2", "X: athlete/props_move/json đổi → khoá ?v mới");
      assert.match(src, /new THREE\.WebGLRenderer\(\{ canvas, antialias: true,/); assert.ok(!/antialias:\s*!this\.low/.test(src), "low không được tắt khử răng cưa");
      assert.match(src, /this\.aniso = Math\.max\(1, Math\.min\(8, renderer\.capabilities\.getMaxAnisotropy/);
      assert.match(src, /t\.anisotropy = this\.aniso; t\.colorSpace = THREE\.SRGBColorSpace; t\.generateMipmaps = true; t\.minFilter = THREE\.LinearMipmapLinearFilter;/);
      assert.match(src, /fetch\(this\.base \+ name \+ '\?v=' \+ ASSET_V\)/);
      for(const f of ["hyrox/hyrox-race.js", "hyrox/hyrox-workout.js"]){ const js = read(f); assert.match(js, /hyrox-run3d\.js\?v=t6\.3/, f); assert.ok(!/hyrox-run3d\.js\?v=t6\.[012]/.test(js), f); }
      /* dpr: trần 2 (auto) / 1,5 (low); các nấc giảm dần, không trùng */
      assert.match(src, /this\.dprCap = this\.low \? 1\.5 : 2;/);
      assert.match(src, /this\.dprSteps = \[dmax, 1\.5, 1\.25, 1\]\.filter/);
    });

    t.test("RS-02: sương khép kín cuối đường TRƯỚC điểm tile mới hiện (hết 'nháy' mỗi 24 m); chunk fog của three đã vá đúng 1 lần", ()=>{
      const fr = THREE.ShaderChunk.fog_fragment;
      assert.equal((fr.match(/hxFogEnd/g) || []).length, 1);
      assert.match(fr, /fogFactor = max\( fogFactor, smoothstep\( 90\.0, 108\.0, vFogDepth \) \);/);
      /* tile xa nhất kết thúc ≥ NSLOT·TILE − 37 m trước nhân vật; camera sau lưng 4,8 m (hyrox_run.json) nhìn chúc ~6° → độ sâu ≥ 0,99 × (… + 4,8) */
      const cam = JSON.parse(read("hyrox/run3d/hyrox_run.json")).camera.follow.position_offset[2];
      const minDepth = (T.NSLOT * T.TILE - 37 + cam) * 0.99;
      assert.ok(T.HX_FOG_END[1] < minDepth, `sương kín (${T.HX_FOG_END[1]} m) phải trước nơi tile hiện (${minDepth.toFixed(1)} m)`);
      assert.ok(T.HX_FOG_END[0] >= 80, "không làm mờ cảnh gần");
    });

    t.test("RS-03: lớp đồng phẳng — vạch phụ TRÙNG độ cao sàn được nâng 2 mm; vạch mảnh có nền đỡ nhận hxO (nới bề rộng) + hxB (màu nền); vạch không nền đỡ giữ nguyên", ()=>{
      const root = new THREE.Group(); root.name = "Tile"; const sc = new THREE.Scene(); sc.add(root);
      const Y = 0.0025;
      const floor = rects(THREE, [[-9, -24, 9, 0, Y]], [0.1, 0.1, 0.1], "Floor", 42.4);                       // sàn tối, mesh lượng tử hoá tỉ lệ 42,4 như box_tiles
      const lines = rects(THREE, [[-6, -20, -5.96, -2, Y], [2, -10, 4, -8, Y], [20, -5, 20.05, 5, Y]], [0.8, 0.5, 0.04], "Lines", 42.4);   // vạch vàng 4 cm · ô 2×2 m · vạch NGOÀI sàn
      const strip = rects(THREE, [[0, -24, 0.05, 0, Y]], [0.7, 0.72, 0.66], "FloorStrip");                   // vạch trắng 5 cm NẰM TRONG mesh sàn khác
      root.add(floor, lines, strip);
      const r = T.hxFixCoplanar(root);
      assert.ok(r.levels.some(l=> Math.abs(l.y - Y) < 2e-4 && l.base === "Floor"), JSON.stringify(r.levels));
      sc.updateMatrixWorld(true);
      const wy = (m, i)=> new THREE.Vector3().fromBufferAttribute(m.geometry.attributes.position, i).applyMatrix4(m.matrixWorld).y;
      const P = lines.geometry.attributes.position;
      const ys = new Set(); for(let i = 0; i < P.count; i++) ys.add(wy(lines, i).toFixed(4));
      assert.deepEqual([...ys].sort(), [(Y + T.HX_DECAL_LIFT).toFixed(4)], "mọi đỉnh lớp phụ ở sàn + 2 mm (một lần, không cộng dồn)");
      for(let i = 0; i < floor.geometry.attributes.position.count; i++) assert.equal(wy(floor, i).toFixed(4), Y.toFixed(4), "sàn giữ nguyên");
      /* vạch mảnh: hxO ≠ 0 đúng ở 2 tam giác vạch 4 cm trong sàn (ô 2×2 m không mảnh, vạch ngoài sàn không có nền đỡ) */
      const O = lines.geometry.attributes.hxO, B = lines.geometry.attributes.hxB; assert.ok(O && B, "có hxO + hxB");
      const ia = g=> g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i)=> i);
      const idx = ia(lines.geometry), thinVerts = new Set();
      for(let k = 0; k < idx.length; k++){ const v = idx[k], len = Math.hypot(O.getX(v), O.getY(v), O.getZ(v)) * 42.4; if(len > 0){ thinVerts.add(v); assert.ok(Math.abs(len - 0.02) < 1e-3, "nửa bề rộng 2 cm: " + len); } }
      assert.equal(thinVerts.size, 6, "chỉ 2 tam giác vạch 4 cm");
      thinVerts.forEach(v=> assert.deepEqual([B.getX(v), B.getY(v), B.getZ(v)].map(x=> +x.toFixed(3)), [0.1, 0.1, 0.1], "màu nền = sàn"));
      /* vạch trắng trong mesh sàn khác: được tách đỉnh, nâng ≥ 2 mm trên sàn, có hxO */
      const sO = strip.geometry.attributes.hxO; assert.ok(sO); let up = 0;
      const sIdx = ia(strip.geometry); for(let k = 0; k < sIdx.length; k++){ const v = sIdx[k]; if(Math.hypot(sO.getX(v), sO.getY(v), sO.getZ(v)) > 0){ up++; assert.ok(wy(strip, v) >= Y + T.HX_DECAL_LIFT - 1e-6, "vạch trên sàn ≥ 2 mm"); } }
      assert.equal(up, 6); assert.equal(r.thin, 4, "2 tam giác vạch vàng + 2 tam giác vạch trắng");
      /* lane (lanes.glb ≥ 3 mm + polygonOffset) phải nằm TRÊN vạch đã nâng: arena sàn ≤ 0,8 mm → vạch ≤ 2,8 mm < 3 mm; box nâng lane +3 mm */
      assert.ok(0.0008 + T.HX_DECAL_LIFT < 0.003); assert.match(src, /this\.laneLift = this\.envKey === 'box' \? 0\.003 : 0;/);
    });

    t.test("RS-04: vật liệu chung nới vạch mảnh trong vertex shader + trộn màu theo độ phủ, VẪN ĐỤC (không alpha-to-coverage / trong suốt — giữ early-Z, không thêm draw call)", ()=>{
      for(const [M, lib] of [[THREE.MeshStandardMaterial, "physical"], [THREE.MeshBasicMaterial, "basic"], [THREE.MeshLambertMaterial, "lambert"]]){
        const m = T.hxThinHook(new M({ vertexColors: true })); const L = THREE.ShaderLib[lib];
        const sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; m.onBeforeCompile(sh);
        assert.match(sh.vertexShader, /attribute vec3 hxO;/, lib); assert.match(sh.vertexShader, /if \( dot\( hxO, hxO \) > 0\.0 \)/, lib);
        assert.match(sh.vertexShader, /hxK = clamp\( 0\.60 \/ max\( hpx, 1e-4 \), 1\.0, 40\.0 \)/, lib);
        assert.match(sh.fragmentShader, /diffuseColor\.rgb = mix\( vHxB, diffuseColor\.rgb, vHxCov \)/, lib);
        assert.ok(sh.uniforms.hxRes, lib); assert.equal(m.alphaToCoverage, false, lib); assert.equal(m.transparent, false, lib);
        assert.equal(m.customProgramCacheKey(), "hxthin3");
      }
      assert.match(src, /hxThinHook\(m\); \/\/ S: vạch mảnh/);
    });

    t.test("RS-05: chất lượng tự động có TRỄ — bỏ cửa sổ có khung nạp > 100 ms, hạ 1 nấc sau 3 cửa sổ < 45 fps, KHÔNG hạ khi nghẽn CPU, nâng lại sau 8 cửa sổ ≥ 57 fps (tối đa 2 lần, khoá 12 s sau khi hạ) — không nhảy lên/xuống liên tục", ()=>{
      const E = T.Engine.prototype; let resizes = 0;
      const mk = ()=> ({ stats: { low: 0, high: 0, qAt: 0, downAt: -1e9, qChanges: 0, ups: 0, cpuBound: 0, warm: 9, winN: 0, winT: 0, winCpu: 0, winMax: 0, frames: 0, sumDt: 0, fps: 0 },
        adaptive: true, dpr: 2, dprCap: 2, dprSteps: [2, 1.5, 1.25, 1], composer: null, sun: { castShadow: false }, _resize(){ resizes++; }, _adapt: E._adapt, _downgrade: E._downgrade });
      const win = (e, fps, busy, now)=> e._adapt.call(e, fps, busy, now);
      let e = mk();
      win(e, 30, 0.3, 10); win(e, 30, 0.3, 11); assert.equal(e.dpr, 2, "2 cửa sổ chậm chưa đủ");
      win(e, 30, 0.3, 12); assert.equal(e.dpr, 1.5, "cửa sổ thứ 3 → hạ 1 nấc");
      win(e, 30, 0.3, 13); win(e, 30, 0.3, 14); assert.equal(e.dpr, 1.5, "trong 3 s chờ sau khi đổi: không đổi tiếp");
      for(let s = 15; s < 24; s++) win(e, 60, 0.3, s); assert.equal(e.dpr, 1.5, "chưa qua khoá 12 s sau khi hạ → không nâng");
      for(let s = 24; s < 33; s++) win(e, 60, 0.3, s); assert.equal(e.dpr, 2, "8 cửa sổ ≥ 57 fps sau khoá → nâng lại");
      assert.equal(e.stats.qChanges, 2);
      /* nghẽn CPU (JS ≥ 70 % khung) → không hạ */
      e = mk(); for(let s = 10; s < 30; s++) win(e, 25, 0.85, s); assert.equal(e.dpr, 2); assert.ok(e.stats.cpuBound >= 1); assert.equal(e.stats.qChanges, 0);
      /* không bao giờ nâng quá 2 lần trong 1 phiên (máy dao động quanh ngưỡng) */
      e = mk(); let t0 = 10;
      for(let k = 0; k < 6; k++){ for(let i = 0; i < 4; i++) win(e, 30, 0.3, t0++); t0 += 13; for(let i = 0; i < 9; i++) win(e, 60, 0.3, t0++); }
      assert.ok(e.stats.ups <= 2, "nâng ≤ 2 lần: " + e.stats.ups); assert.ok(e.stats.qChanges <= 7, "≤ 3 nấc xuống + 2 lần lên/xuống lại: " + e.stats.qChanges);
      /* _measure: cửa sổ có khung > 100 ms (nạp trạm / biên dịch shader) bị bỏ qua */
      e = mk(); e._measure = E._measure; let called = 0; e._adapt = function(){ called++; };
      for(let i = 0; i < 45; i++) e._measure.call(e, 1 / 30, 0.005);
      const c1 = called; assert.ok(c1 >= 1, "cửa sổ sạch được đánh giá");
      e._measure.call(e, 0.25, 0.01); for(let i = 0; i < 20; i++) e._measure.call(e, 1 / 30, 0.005);
      assert.equal(called, c1, "cửa sổ có khung > 100 ms (nạp/biên dịch) bị bỏ qua");
      assert.match(src, /const HX_Q = \{ low: 45, high: 57, downN: 3, upN: 8, upMax: 2, upLock: 12, grace: 3, busy: 0\.7 \};/);
      assert.match(src, /hxSaveQ\(this\.dprCap, this\.dpr\)/); assert.match(src, /if \(this\.adaptive\) \{ const L = hxLoadQ\(\);/);
    });

    t.test("RS-06: gốc thế giới — nhân vật đứng tại gốc, thế giới trôi theo dist: ở dist = 10 000 000 m tile vẫn đặt trong [−131, 37] m quanh camera, đúng nhịp 24 m", ()=>{
      const E = T.Engine.prototype;
      const slots = Array.from({ length: T.NSLOT }, ()=> ({ grp: { position: { z: 0 } }, kinds: { A: { visible: false }, B: { visible: false }, C: { visible: false } }, k: -1e9, type: "" }));
      const e = { slots, dist: 1e7, low: false, forceA: -1, _setSlot: E._setSlot, _tileType: E._tileType, _updateTiles: E._updateTiles };
      for(const d of [1e7, 1e7 + 0.37, 1e7 + 23.9, 1e7 + 24.1]){
        e.dist = d; e._updateTiles.call(e);
        const zs = slots.map(s=> s.grp.position.z).sort((a, b)=> a - b);
        zs.forEach(z=> assert.ok(z >= -131 - 1e-6 && z <= 37 + 1e-6, "z " + z));
        for(let i = 1; i < zs.length; i++) assert.ok(Math.abs(zs[i] - zs[i - 1] - 24) < 1e-6, "khoảng cách tile 24 m");
        zs.forEach(z=> assert.ok(Math.abs(Math.fround(z) - z) < 1e-5, "float32 trên GPU giữ được < 0,01 mm: " + z));
      }
      assert.match(src, /s\.grp\.position\.z = this\.dist - s\.k \* TILE;/);
    });

    t.test("RS-07: nội suy bậc 3 quaternion KHÔNG cấp phát (không Math.hypot / super) và cho kết quả trùng CubicInterpolant của three (đã chuẩn hoá)", ()=>{
      const body = /class HxQuatCubic[\s\S]*?\n\}/.exec(src)[0].replace(/\/\*[\s\S]*?\*\//g, "");
      assert.ok(!/Math\.hypot|super\./.test(body), "không hypot / super trong vòng lặp mỗi khung");
      const n = 9, times = new Float32Array(n), vals = new Float32Array(n * 4);
      for(let i = 0; i < n; i++){ times[i] = i / 15; const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(i * 0.2, i * 0.13, -i * 0.07)); q.toArray(vals, i * 4); }
      const a = new T.HxQuatCubic(times, vals, 4, new Float32Array(4)), b = new THREE.CubicInterpolant(times, vals, 4, new Float32Array(4));
      for(let k = 0; k <= 100; k++){
        const tt = k / 100 * times[n - 1], ra = Array.from(a.evaluate(tt)), rb = Array.from(b.evaluate(tt)), l = Math.hypot(...rb) || 1;
        ra.forEach((x, i)=> assert.ok(Math.abs(x - rb[i] / l) < 1e-5, `t=${tt}`)); assert.ok(Math.abs(Math.hypot(...ra) - 1) < 1e-5);
      }
    });
  }
};
