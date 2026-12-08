/* hyrox-run3d.js — t6.1 (PHA S 07/12: hết nhiễu/giật nền khi chạy — vá z-fighting mặt sàn/vạch kẻ (nâng lớp đồng phẳng), sương khép kín cuối đường (hết "nháy" khi tile mới hiện ở xa),
 *   MSAA mọi mức chất lượng, chất lượng tự động có trễ (hysteresis) + nhớ dpr theo máy + không hạ dpr khi nghẽn CPU, nội suy bậc 3 không cấp phát mỗi khung; xem docs/HYROX-INTEGRATION.md §14)
 * — t6.0 (PHA N: 4 bài còn thiếu — db_thruster, goblet_carry, treadmill_push, cable_hand_over_hand, xem PHASE_N.md) — t5.0 (PHA K: hoạt ảnh gọn hxa + nội suy bậc 3, xem PHASE_K.md) — PHA E3 (sửa kéo sled tay-qua-tay, burpee, xuyên tay) trên nền E2: engine "chạy vô tận" + trạm tập thật có di chuyển + đổi mặt đường (TapEasy).
 * Module ES độc lập, không build. Trang chủ phải có importmap:
 *   "three": ".../three@0.170.0/build/three.module.min.js", "three/addons/": ".../three@0.170.0/examples/jsm/"
 * API:
 *   const hx = await HyroxRun3D.create(container, { assetBase, gender:'m'|'f', quality:'auto'|'low'|'high', onState, autoStart, speedFactor });
 *   hx.start(); hx.completeLeg(); hx.setRunSpeedFactor(k); await hx.setLeg(i); await hx.setGender('f');
 *   hx.getState(); hx.pause(); hx.resume(); hx.resetStats(); hx.dispose();
 * T1 (buổi tập): opts.env 'arena' (mặc định — thi thử, hành vi giữ nguyên) | 'box' (phòng tập nhà kho ban ngày, box_tiles.glb);
 *   hx.setActivity(key, { move }) — 'run' | 'rest' | 'walk' | 'air_squat' | 'push_up' | 'plank' | 'jumping_jack' | 8 khoá trạm
 *   ('skierg','sled_push','sled_pull','burpee_broad_jump','row','farmers_carry','sandbag_lunge','wall_ball'); khoá lạ → 'rest'.
 *   hx.getActivities() → danh sách khoá. Gọi setActivity là chuyển sang "chế độ hoạt động" (không theo chặng 1→8); setLeg() quay về chế độ race.
 * T4: thêm 'back_squat' | 'goblet_squat' | 'deadlift' | 'kb_swing' | 'air_bike' | 'dead_hang' | 'hanging_knee_raise' (bí danh: front_squat→back_squat,
 *   bike/assault_bike→air_bike, hang→dead_hang, knee_raise…). Đạo cụ (thanh đòn, tạ ấm, xe đạp gió, khung xà) nạp lười từ box_props.glb,
 *   gắn vào gốc nhân vật, chạy clip Prop_<Clip>_<M|F> đồng bộ thời gian với clip nhân vật. Work_Plank = plank cẳng tay (khuỷu dưới vai).
 * T5: Work_SkiErg dựng lại theo kỹ thuật (kiễng chân → gập khuỷu → gập hông sâu, đứng sát máy) + bài thay thế khi không có máy:
 *   'slam_ball' (bóng slam rơi/nảy), 'band_ski_pull' (rig + 2 dây chun co giãn), 'straight_arm_pulldown' (cột cáp puli cao + thanh, bí danh lat_pulldown),
 *   'db_bent_over_row' (2 tạ đơn, bí danh db_row), 'plate_push' (đĩa tạ trên khăn, CÓ tịnh tiến — root motion Work_PlatePush). Đạo cụ trong box_props.glb.
 * X (t6.2): Work_SledPush dựng lại đúng kỹ thuật thi đấu (thân thấp ~30°, tay nắm thấp trên cọc xe, khuỷu ~90°, chân sau duỗi, nửa trước bàn chân, bước ngắn đều);
 *   'treadmill_push' dùng clip riêng Work_TreadPush (tay vịn đứng của máy, bước = 1 chu kỳ vạch băng tải). Xem PHASE_X.md.
 * N (t6.0): 'db_thruster' (clip Work_DBThruster + 2 tạ đơn; bí danh thruster), 'goblet_carry' (Work_GobletCarry: ôm tạ ấm trước ngực đi bộ, root motion đều),
 *   'treadmill_push' (dùng lại clip Work_SledPush tại chỗ + máy chạy bộ PX_TM_*: nhân vật được nâng `lift` lên mặt băng tải, vạch băng tải trượt theo bảng
 *   root motion của clip → chân trụ không trượt trên băng), 'cable_hand_over_hand' (dùng lại clip Work_SledPull + cột puli ngang ngực, dây 5 đoạn theo tay; bí danh cable_pull).
 * Trục: glTF Y-up, hướng chạy −Z, nhân vật đứng tại gốc, thế giới trôi về +Z.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const VERSION = 't6.3'; // v115 (QA Q5): góc máy ngang-thấp riêng cho đẩy xe (EX_CAM.sled) — clip/glb KHÔNG đổi (ASSET_V giữ t6.2)
const ASSET_V = 't6.2'; // X: athlete_m/f.glb (Work_SledPush dựng lại + Work_TreadPush mới), props_move.glb (Prop_SledPush), hyrox_run.json đổi → khoá ?v mới (S: tách khỏi VERSION engine)
/* T1: bối cảnh. tiles = node tile A/B/C trong file; look = nền/sương/đèn/exposure */
const ENVS = {
  arena: { file: 'arena_tiles.glb', tiles: ['Tile_A', 'Tile_B', 'Tile_C'], markers: true, gate: true,
    look: { bg: 0x416b75, fog: 0.013, hemi: [0xd8f2f6, 0x7fa6ae, 2.0], sun: [0xfff1dc, 2.0, [1.8, 6, 3.2]], exposure: 1.0, glow: 1.45 } },
  box: { file: 'box_tiles.glb', tiles: ['Box_A', 'Box_B', 'Box_C'], markers: false, gate: false,
    look: { bg: 0xcfc3ae, fog: 0.0135, hemi: [0xfff1dc, 0x8a7a66, 2.05], sun: [0xffe0b0, 2.35, [3.2, 5.5, 2.2]], exposure: 1.02, glow: 1.3 } },
};
/* T1: hoạt động. st = id trạm (logic trạm sẵn có); clip = [clip mới, clip thay thế khi glb cũ chưa có]; cam = góc máy khi tập tại chỗ */
/* ---------- K: nội suy bậc 3 + hoạt ảnh gọn "hxa" ----------
 * Trước K mọi track nội suy TUYẾN TÍNH giữa các khoá 15–30 Hz → vận tốc gãy khúc ở mỗi khoá (thấy rõ trên màn > 30 Hz, tay cầm đạo cụ rung so với tay).
 * K: Catmull-Rom cho vị trí/tỉ lệ (InterpolateSmooth) và cho quaternion (theo thành phần + chuẩn hoá; khoá đã căn dấu liên tiếp); vòng lặp dùng WrapAround. */
class HxQuatCubic extends THREE.CubicInterpolant {
  /* S: cùng công thức CubicInterpolant.interpolate_ của three r170 + chuẩn hoá — viết thẳng (không super, không Math.hypot):
     trước S hàm này cấp phát ~1,7 MB/s (Math.hypot nhận tham số rest → mảng tạm mỗi xương mỗi khung) → GC nhỏ liên tục, giật khung trên điện thoại. */
  interpolate_(i1, t0, t, t1) {
    const r = this.resultBuffer, v = this.sampleValues, n = this.valueSize, o1 = i1 * n, o0 = o1 - n, oP = this._offsetPrev, oN = this._offsetNext,
      wP = this._weightPrev, wN = this._weightNext, p = (t - t0) / (t1 - t0), pp = p * p, ppp = pp * p;
    const sP = -wP * ppp + 2 * wP * pp - wP * p, s0 = (1 + wP) * ppp + (-1.5 - 2 * wP) * pp + (-0.5 + wP) * p + 1, s1 = (-1 - wN) * ppp + (1.5 + wN) * pp + 0.5 * p, sN = wN * ppp - wN * pp;
    for (let i = 0; i !== n; ++i) r[i] = sP * v[oP + i] + s0 * v[o0 + i] + s1 * v[o1 + i] + sN * v[oN + i];
    for (let o = 0; o < n; o += 4) { const a = r[o], b = r[o + 1], c = r[o + 2], d = r[o + 3], q = a * a + b * b + c * c + d * d, l = q > 0 ? 1 / Math.sqrt(q) : 1; r[o] = a * l; r[o + 1] = b * l; r[o + 2] = c * l; r[o + 3] = d * l; }
    return r;
  }
}
function hxSmoothTrack(tr) {
  const v = tr.values, nk = tr.times.length; if (nk < 3 || tr.hxSmooth) return;
  if (tr.getInterpolation && tr.getInterpolation() === THREE.InterpolateDiscrete) return;
  if (tr.ValueTypeName === 'quaternion') {
    for (let i = 4; i < v.length; i += 4) if (v[i] * v[i - 4] + v[i + 1] * v[i - 3] + v[i + 2] * v[i - 2] + v[i + 3] * v[i - 1] < 0) { v[i] = -v[i]; v[i + 1] = -v[i + 1]; v[i + 2] = -v[i + 2]; v[i + 3] = -v[i + 3]; }
    const e = v.length - 4; if (v[0] * v[e] + v[1] * v[e + 1] + v[2] * v[e + 2] + v[3] * v[e + 3] < 0) return; // vòng lặp lật dấu → giữ slerp
    /* khoá thưa / quay nhanh (tay quay, quạt xe đạp gió, bánh đà: bước > ~74° giữa 2 khoá — resample đã bỏ khoá vì slerp là đủ): bậc 3 theo thành phần làm tốc độ quay không đều,
       lệch pha với track vị trí → chi tiết "bay" khỏi trục. Giữ slerp cho các track này. */
    for (let i = 4; i < v.length; i += 4) if (v[i] * v[i - 4] + v[i + 1] * v[i - 3] + v[i + 2] * v[i - 2] + v[i + 3] * v[i - 1] < 0.8) return;
    tr.createInterpolant = function (result) { return new HxQuatCubic(this.times, this.values, 4, result); };
  } else if (tr.ValueTypeName === 'vector') {
    const k = v.length / nk; let jump = 0, step = 0; // track có bước nhảy (dịch chuyển tức thời) → giữ tuyến tính, tránh vọt
    for (let i = k; i < v.length; i++) { const d = Math.abs(v[i] - v[i - k]); if (d > jump) jump = d; step += d; }
    if (jump > 0.35 && jump > 12 * step / (v.length - k)) return;
    tr.setInterpolation(THREE.InterpolateSmooth);
  } else return;
  tr.hxSmooth = true;
}
function hxSmoothClips(clips) { if (clips) for (const c of clips) for (const t of c.tracks) hxSmoothTrack(t); return clips; }
function hxWrap(act) { const st = act && act._interpolantSettings; if (st) { st.endingStart = THREE.WrapAroundEnding; st.endingEnd = THREE.WrapAroundEnding; } if (act) act.zeroSlopeAtStart = act.zeroSlopeAtEnd = false; return act; }
/* hxa (scenes[0].extras.hxa của athlete_*.glb): { qs, ord, tb, bones[], clips[{ n, k, dt, f, o }], bufferView }. Mỗi clip: theo thứ tự xương — xương tb: k×3 float32 (vị trí);
 * cờ f: '0' = tư thế nghỉ (không track), '1' = hằng (4 int16), '2' = động; sau đó khối động: (4 × số xương động) hàng × k int16, sai phân bậc `ord` theo thời gian. */
function hxDecodeAnim(H, buf, root) {
  const dv = new DataView(buf), qs = H.qs || 32767, ord = H.ord == null ? 1 : H.ord, out = [];
  const names = H.bones.map((n) => { const o = root.getObjectByName(n); return o ? o.name : null; });
  for (const c of H.clips) {
    const k = c.k, times = new Float32Array(k), t1 = new Float32Array([0]); for (let i = 0; i < k; i++) times[i] = i * c.dt;
    let o = c.o; const tracks = [], anim = [];
    for (let b = 0; b < names.length; b++) {
      if (b === H.tb) { const p = new Float32Array(k * 3); for (let i = 0; i < k * 3; i++) p[i] = dv.getFloat32(o + i * 4, true); o += k * 12; if (names[b]) tracks.push(new THREE.VectorKeyframeTrack(names[b] + '.position', times, p)); }
      const f = c.f[b];
      if (f === '1') { const q = new Float32Array(4); for (let i = 0; i < 4; i++) q[i] = dv.getInt16(o + i * 2, true) / qs; o += 8; if (names[b]) tracks.push(new THREE.QuaternionKeyframeTrack(names[b] + '.quaternion', t1, q)); }
      else if (f === '2') anim.push(b);
    }
    const row = new Int32Array(k);
    for (let a = 0; a < anim.length; a++) {
      const q = new Float32Array(k * 4);
      for (let ch = 0; ch < 4; ch++) {
        for (let i = 0; i < k; i++) row[i] = dv.getInt16(o + i * 2, true); o += k * 2;
        for (let r = 0; r < ord; r++) for (let i = 1; i < k; i++) row[i] = ((row[i] + row[i - 1]) << 16) >> 16;
        for (let i = 0; i < k; i++) q[i * 4 + ch] = row[i] / qs;
      }
      for (let i = 0; i < k * 4; i += 4) { const l = Math.sqrt(q[i] * q[i] + q[i + 1] * q[i + 1] + q[i + 2] * q[i + 2] + q[i + 3] * q[i + 3]) || 1; q[i] /= l; q[i + 1] /= l; q[i + 2] /= l; q[i + 3] /= l; }
      if (names[anim[a]]) tracks.push(new THREE.QuaternionKeyframeTrack(names[anim[a]] + '.quaternion', times, q));
    }
    out.push(new THREE.AnimationClip(c.n, (k - 1) * c.dt, tracks));
  }
  return out;
}

const ACTS = {
  run: { kind: 'run' },
  rest: { kind: 'rest', clip: ['Rest_Breathe', 'Idle'], blend: 0.55, cam: 'front' },
  walk: { kind: 'exercise', clip: ['Work_Walk', 'Run'], blend: 0.45, rm: 'Work_Walk', cam: 'par' },
  air_squat: { kind: 'exercise', clip: ['Work_AirSquat', 'Work_WallBall'], blend: 0.4, cam: 'front' },
  push_up: { kind: 'exercise', clip: ['Work_PushUp', 'Idle'], blend: 0.5, cam: 'side' },
  plank: { kind: 'exercise', clip: ['Work_Plank', 'Idle'], blend: 0.5, cam: 'side' },
  jumping_jack: { kind: 'exercise', clip: ['Work_JumpingJack', 'Idle'], blend: 0.35, cam: 'front' },
  /* T4: bài có dụng cụ — prop = tên clip đạo cụ trong box_props.glb (Prop_<prop>_<M|F>); clip thay thế (glb cũ) KHÔNG kèm đạo cụ */
  back_squat: { kind: 'exercise', clip: ['Work_BackSquat', 'Work_AirSquat'], blend: 0.45, cam: 'front', prop: 'Work_BackSquat' },
  goblet_squat: { kind: 'exercise', clip: ['Work_GobletSquat', 'Work_AirSquat'], blend: 0.45, cam: 'front', prop: 'Work_GobletSquat' },
  deadlift: { kind: 'exercise', clip: ['Work_Deadlift', 'Idle'], blend: 0.5, cam: 'front', prop: 'Work_Deadlift' },
  kb_swing: { kind: 'exercise', clip: ['Work_KBSwing', 'Idle'], blend: 0.45, cam: 'swing', prop: 'Work_KBSwing' },
  air_bike: { kind: 'exercise', clip: ['Work_AirBike', 'Idle'], blend: 0.5, cam: 'bike', prop: 'Work_AirBike' },
  dead_hang: { kind: 'exercise', clip: ['Work_Hang', 'Idle'], blend: 0.5, cam: 'hang', prop: 'Work_Hang' },
  hanging_knee_raise: { kind: 'exercise', clip: ['Work_HangKneeRaise', 'Work_Hang', 'Idle'], blend: 0.5, cam: 'hang', prop: 'Work_HangKneeRaise' },
  /* T5: bài thay thế khi không có máy (clip thay thế khi glb cũ thiếu clip: KHÔNG kèm đạo cụ) */
  slam_ball: { kind: 'exercise', clip: ['Work_SlamBall', 'Work_WallBall'], blend: 0.4, cam: 'slam', prop: 'Work_SlamBall' },
  band_ski_pull: { kind: 'exercise', clip: ['Work_BandSki', 'Idle'], blend: 0.45, cam: 'band', prop: 'Work_BandSki' },
  straight_arm_pulldown: { kind: 'exercise', clip: ['Work_SAPulldown', 'Idle'], blend: 0.45, cam: 'ski', prop: 'Work_SAPulldown' },
  db_bent_over_row: { kind: 'exercise', clip: ['Work_DBRow', 'Idle'], blend: 0.45, cam: 'swing', prop: 'Work_DBRow' },
  plate_push: { kind: 'exercise', clip: ['Work_PlatePush', 'Idle'], blend: 0.45, rm: 'Work_PlatePush', cam: 'push', prop: 'Work_PlatePush' },
  /* N: 4 bài còn thiếu. lift = nâng gốc nhân vật (m) lên mặt băng tải; belt = node vạch băng tải trượt +Z theo bảng root motion `rm`, lặp mỗi (quãng 1 chu kỳ clip / div) m = đúng bước vạch của node (đã co theo giới trong clip đạo cụ) → 1 chu kỳ clip = div bước vạch */
  db_thruster: { kind: 'exercise', clip: ['Work_DBThruster', 'Work_AirSquat'], blend: 0.45, cam: 'thr', prop: 'Work_DBThruster' },
  goblet_carry: { kind: 'exercise', clip: ['Work_GobletCarry', 'Work_Walk'], blend: 0.45, rm: 'Work_GobletCarry', cam: 'carry', prop: 'Work_GobletCarry' },
  treadmill_push: { kind: 'exercise', clip: ['Work_TreadPush', 'Work_SledPush', 'Idle'], blend: 0.45, cam: 'tread', prop: 'Work_Treadmill', lift: 0.16, belt: { node: 'PX_TM_Belt', rm: 'Work_TreadPush', div: 2 } }, // X: clip riêng (tay nắm tay vịn đứng, bước ngắn = 1 chu kỳ vạch → div 2)
  cable_hand_over_hand: { kind: 'exercise', clip: ['Work_SledPull', 'Idle'], blend: 0.45, cam: 'cable', prop: 'Work_CableHOH' },
  skierg: { kind: 'station', st: 1 }, sled_push: { kind: 'station', st: 2 }, sled_pull: { kind: 'station', st: 3 }, burpee_broad_jump: { kind: 'station', st: 4 },
  row: { kind: 'station', st: 5 }, farmers_carry: { kind: 'station', st: 6 }, sandbag_lunge: { kind: 'station', st: 7 }, wall_ball: { kind: 'station', st: 8 },
};
const ACT_ALIAS = { rowing: 'row', sandbag_lunges: 'sandbag_lunge', wall_balls: 'wall_ball', burpee: 'burpee_broad_jump', burpees: 'burpee_broad_jump', ski: 'skierg', farmers: 'farmers_carry', lunge: 'sandbag_lunge', squat: 'air_squat', pushup: 'push_up', jumpingjack: 'jumping_jack', recovery: 'walk',
  front_squat: 'back_squat', barbell_squat: 'back_squat', goblet: 'goblet_squat', kettlebell_swing: 'kb_swing', kbswing: 'kb_swing', swing: 'kb_swing',
  slam: 'slam_ball', medicine_ball_slam: 'slam_ball', band_ski: 'band_ski_pull', ski_band: 'band_ski_pull', straight_arm: 'straight_arm_pulldown', lat_pulldown: 'straight_arm_pulldown', cable_pulldown: 'straight_arm_pulldown',
  db_row: 'db_bent_over_row', dumbbell_row: 'db_bent_over_row', bent_over_row: 'db_bent_over_row', towel_push: 'plate_push', plate_drive: 'plate_push',
  thruster: 'db_thruster', dumbbell_thruster: 'db_thruster', db_thrusters: 'db_thruster', goblet_walk: 'goblet_carry', treadmill: 'treadmill_push', deadmill_push: 'treadmill_push',
  cable_pull: 'cable_hand_over_hand', hand_over_hand: 'cable_hand_over_hand', cable_hoh: 'cable_hand_over_hand',
  bike: 'air_bike', airbike: 'air_bike', assault_bike: 'air_bike', echo_bike: 'air_bike', hang: 'dead_hang', deadhang: 'dead_hang', knee_raise: 'hanging_knee_raise', hanging_knee_raises: 'hanging_knee_raise' };
const EX_CAM = { // so với gốc nhân vật (nhìn −Z): front = trước-phải 3/4, side = ngang thấp (chống đẩy/plank)
  front: { pos: [1.85, 1.45, -2.55], tgt: [0, 0.92, 0], lens: 30 },
  side: { pos: [3.15, 1.3, -0.55], tgt: [0, 0.3, -0.12], lens: 29, xmax: 3.3 },
  swing: { pos: [2.55, 1.35, -1.6], tgt: [0, 0.85, -0.3], lens: 29 },
  bike: { pos: [2.6, 1.55, -1.25], tgt: [0, 0.95, -0.35], lens: 29 },
  hang: { pos: [2.15, 1.75, -3.1], tgt: [0, 1.5, 0], lens: 27 },
  slam: { pos: [2.1, 1.3, -2.6], tgt: [0, 0.8, -0.2], lens: 29 },          // T5: thấy bóng rơi trước mũi chân
  ski: { pos: [2.9, 1.55, -0.9], tgt: [0, 1.15, -0.35], lens: 27 },         // T5: ngang 3/4 thấy dây chun / cáp tới khung
  band: { pos: [0.95, 1.6, -3.3], tgt: [0, 1.05, -0.3], lens: 27 },        // T5: nhìn qua khoảng giữa 2 cột rig (cột không che người)
  push: { pos: [2.5, 1.15, -1.3], tgt: [0, 0.45, -0.45], lens: 29 },        // T5: đẩy đĩa (thấp, thấy tay + đĩa)
  thr: { pos: [1.95, 1.5, -2.75], tgt: [0, 1.08, 0], lens: 27 },            // N: thruster — đủ cao để thấy tạ lúc khoá tay qua đầu
  carry: { pos: [1.75, 1.4, -2.75], tgt: [0, 0.98, -0.1], lens: 30 },        // N: ôm tạ đi bộ — trước-phải 3/4, thế giới trôi
  tread: { pos: [3.1, 1.45, -1.35], tgt: [0, 0.82, -0.3], lens: 28 },        // N: đẩy máy chạy — ngang 3/4 thấy tay vịn + băng tải
  cable: { pos: [3.3, 1.5, -0.35], tgt: [0, 0.95, -0.95], lens: 27 },        // N: kéo cáp — ngang 3/4 thấy cột puli + dây + cuộn dây
  /* v115 (QA Q5): đẩy xe (trạm 02 thi thử + buổi tập) — góc ngang-thấp gần vuông góc hướng đẩy. Góc chéo 3/4 sau-cao chung (camera.parallel
     [2.4, 1.7, 3.0]) làm thân ~30° so với sàn (đo trên engine: pelvis→neck_01 = 29,9°) HIỆN ra ~52° trên ảnh → QA thấy "~45°". Góc này: ~37° trên ảnh,
     thấy trọn người + xe; x ≤ 2,5 (hàng rào x = 3). */
  sled: { pos: [2.45, 1.25, 1.0], tgt: [0, 0.58, -0.55], lens: 22 },
};
/* Tham số chỉnh được (ghi đè qua opts.tune khi create) */
const TUNE = {
  approach_m: 6.0,          // trạm hiện ra cách nhân vật bao xa lúc bấm "Xong chặng"
  approach_boost: 1.3,      // hệ số tăng tốc khi tiến vào trạm
  lane_lead_m: 2.5,         // Lane_Trans_In nằm trước điểm vào tập (trạm di chuyển)
  lane_out_m: 6.0,          // rời trạm: lane kết thúc trước mặt bao xa
  lane_station_back_m: 4.0, lane_station_front_m: 5.0, // trạm tại chỗ: đoạn Lane_Station quanh máy
  cam_in_s: 1.25, cam_out_s: 1.0,
  work_time_scale: { 2: 1.0, 4: 1.0, 6: 1.0, 7: 1.0 }, // timeScale clip tập (root motion tự theo)
  sled_shake: 0.3,          // độ rung xe đẩy theo nhịp bước (0 = tắt). X: 1.0 → 0.3 — tay nắm cứng trên cọc, rung mạnh làm tay trượt trên cọc ±5 mm
  rope_thick: 1.35,         // hệ số bề dày dây (gốc r = 14 mm)
  run_speed: { M: 1.8467, F: 0 }, // > 0 để ghi đè base_speed_mps của clip Run (nam: Run_e1 = 4.740 m / 2.5667 s; json còn ghi số cũ 1.8249)
  // kéo sled E3: xe tiến ĐÚNG bằng lượng dây tay thu (không nhân hệ số); 1 lượt ≈ bout_s nhờ đặt xe xuất hiện ở arrive + tốc_độ_thu × bout_s
  pull: { time_scale: 1.0, bout_s: 10, back_time_scale: 1.15, fade_s: 0.4, respawn_lead_s: 0.75, sag_taut: 0.006, sag_slack: 0.03, sign_dx: -0.75 },
};
const TILE = 24, NSLOT = 6, NLANE = 6, NROPE = 11; // dây: 5 võng + 1 giữa 2 tay + 4 rủ xuống + 1 trên sàn
const ZAXIS = new THREE.Vector3(0, 0, 1);
const TEAL = 0x5EE6C7;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeOutBack = (t) => { t = clamp(t, 0, 1); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const DEG = Math.PI / 180;

/* ---------- S (07/12): chống nhiễu nền khi chạy ----------
 * 1) Sương khép kín cuối đường: tile xa nhất kết thúc cách camera ≥ 112 m rồi NHẢY thêm 24 m mỗi lần đổi ô; FogExp2 ở 112 m còn ~13 % độ tương phản
 *    → cuối hành lang "nháy" mỗi 24 m. Ép hệ số sương → 1 trong khoảng HX_FOG_END (trước điểm tile xuất hiện; ở 90 m sương vốn đã ~75 %).
 * 2) Lớp đồng phẳng (z-fighting): glb lượng tử hoá (KHR_mesh_quantization, bước ~0,4–1,3 mm) làm vạch kẻ/viền phát sáng TRÙNG ĐÚNG độ cao với sàn
 *    (đo: box A/B/C 37/6/28 m² chồng nhau / ô, arena 12 + 2,2 m² / ô) → vạch trắng/vàng/viền teal lốm đốm đổi mỗi khung. hxFixCoplanar() nâng lớp phụ
 *    HX_DECAL_LIFT m (mesh diện tích lớn nhất ở mỗi độ cao giữ nguyên), lane (lanes.glb, ≥ 3 mm + polygonOffset) vẫn nằm trên. */
const HX_FOG_END = [90, 108];
const HX_DECAL_LIFT = 0.002;
/* chất lượng tự động (xem Engine._adapt) */
const HX_Q = { low: 45, high: 57, downN: 3, upN: 8, upMax: 2, upLock: 12, grace: 3, busy: 0.7 };
const HX_QKEY = 'fk_hx3d_q';
function hxLoadQ() { try { const v = JSON.parse(localStorage.getItem(HX_QKEY) || 'null'); return v && v.v === 1 && Date.now() - v.t < 30 * 864e5 && v.dpr > 0 ? v : null; } catch (e) { return null; } }
function hxSaveQ(cap, dpr) { try { localStorage.setItem(HX_QKEY, JSON.stringify({ v: 1, cap, dpr, t: Date.now() })); } catch (e) { /* */ } }
if (THREE.ShaderChunk && typeof THREE.ShaderChunk.fog_fragment === 'string' && THREE.ShaderChunk.fog_fragment.indexOf('hxFogEnd') < 0) {
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );',
    'fogFactor = max( fogFactor, smoothstep( ' + HX_FOG_END[0].toFixed(1) + ', ' + HX_FOG_END[1].toFixed(1) + ', vFogDepth ) ); // hxFogEnd\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );');
}
/* Nâng lớp đồng phẳng trong 1 cây glb (gọi 1 lần lúc nạp, TRƯỚC khi clone — clone dùng chung geometry). Trả { levels, lifted } để test/đo. */
function hxFixCoplanar(root, lift) {
  lift = lift || HX_DECAL_LIFT;
  let top = root; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  const Q = 1e4, levels = new Map(), meshes = []; // khoá độ cao 0,1 mm → Map(mesh → diện tích mặt ngang)
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return; meshes.push(o);
    const g = o.geometry, pa = g.attributes.position, idx = g.index, e = o.matrixWorld.elements, n = idx ? idx.count : pa.count;
    const wy = (i) => e[1] * pa.getX(i) + e[5] * pa.getY(i) + e[9] * pa.getZ(i) + e[13];
    const wx = (i) => e[0] * pa.getX(i) + e[4] * pa.getY(i) + e[8] * pa.getZ(i) + e[12];
    const wz = (i) => e[2] * pa.getX(i) + e[6] * pa.getY(i) + e[10] * pa.getZ(i) + e[14];
    for (let t = 0; t + 2 < n; t += 3) {
      const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2, ya = wy(a);
      if (Math.abs(ya - wy(b)) > 2e-4 || Math.abs(ya - wy(c)) > 2e-4) continue;
      const ar = Math.abs((wx(b) - wx(a)) * (wz(c) - wz(a)) - (wx(c) - wx(a)) * (wz(b) - wz(a))) / 2; if (ar < 1e-6) continue;
      let k = Math.round(ya * Q); if (!levels.has(k)) { if (levels.has(k - 1)) k--; else if (levels.has(k + 1)) k++; }
      const m = levels.get(k) || new Map(); m.set(o, (m.get(o) || 0) + ar); levels.set(k, m);
    }
  });
  const plan = new Map(), report = []; // mesh → [{ y, dy }]
  for (const [k, m] of levels) {
    if (m.size < 2) continue;
    const arr = [...m.entries()].sort((a, b) => b[1] - a[1]); if (arr[1][1] < 0.05) continue; // lớp phụ < 5 dm² → bỏ qua
    arr.forEach(([o, ar], i) => { if (i === 0) return; const L = plan.get(o) || []; L.push({ y: k / Q, dy: lift }); plan.set(o, L); }); // mọi lớp phụ cùng +lift (không chồng nấc → vẫn dưới lane)
    report.push({ y: +(k / Q).toFixed(4), base: arr[0][0].name, up: arr.slice(1).map(([o, ar]) => o.name + ':' + ar.toFixed(1)) });
  }
  let lifted = 0, thin = 0; const inv = new THREE.Matrix4();
  for (const [o, L] of plan) {
    if (o.geometry.userData.hxLifted) continue; o.geometry.userData.hxLifted = true;
    const g = o.geometry, pa = g.attributes.position, e = o.matrixWorld.elements;
    // thuộc tính lượng tử hoá (int16 chuẩn hoá) / xen kẽ → Float32 (đổi tối thiểu 0,1 mm cần độ phân giải hơn bước lượng tử)
    const f = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { f[i * 3] = pa.getX(i); f[i * 3 + 1] = pa.getY(i); f[i * 3 + 2] = pa.getZ(i); }
    inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < pa.count; i++) {
      const y = e[1] * f[i * 3] + e[5] * f[i * 3 + 1] + e[9] * f[i * 3 + 2] + e[13];
      for (const q of L) if (Math.abs(y - q.y) < 2.5e-4) { // dịch cục bộ = (0, dy, 0) thế giới đổi về hệ mesh (cột 2 của ma trận nghịch đảo; đúng cả khi có xoay/tỉ lệ)
        const lx = inv.elements[4] * q.dy, ly = inv.elements[5] * q.dy, lz = inv.elements[6] * q.dy; f[i * 3] += lx; f[i * 3 + 1] += ly; f[i * 3 + 2] += lz; lifted++; break; }
    }
    g.setAttribute('position', new THREE.BufferAttribute(f, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
  }
  thin = hxSplitThin(root, lift);
  return { levels: report, lifted, thin };
}
/* 3) Vạch kẻ mảnh trên sàn (3–10 cm) ở xa/nhìn xiên chỉ còn < 1 px → MSAA không đủ mẫu, vạch "đứt quãng" và bò lấp lánh khi thế giới trôi
 *    (đo bằng bản đồ lỗi so với khung siêu lấy mẫu: vạch vàng/trắng sàn box, vạch ngang sân cỏ). Kỹ thuật "phone-wire AA": tách tam giác vạch mảnh
 *    (ngang, sát sàn, có nền đỡ ngay dưới, bề rộng < HX_THIN_W — nằm trong mesh sàn hay lớp phụ) ra mesh riêng; vertex shader nới bề rộng tối thiểu HX_THIN_PX px quanh trục vạch, alpha = rộng thật / rộng
 *    đã nới → vạch xa mờ dần liền mạch như ảnh siêu lấy mẫu; gần thì y nguyên. */
const HX_THIN_W = 0.25, HX_THIN_PX = 0.6;
const GETC = ['getX', 'getY', 'getZ', 'getW'];
function hxSplitThin(root, lift) {
  let top = root; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  const meshes = []; root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && !o.geometry.attributes.hxO) meshes.push(o); });
  const tw = (o, i, out) => { const e = o.matrixWorld.elements, pa = o.geometry.attributes.position, x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    out[0] = e[0] * x + e[4] * y + e[8] * z + e[12]; out[1] = e[1] * x + e[5] * y + e[9] * z + e[13]; out[2] = e[2] * x + e[6] * y + e[10] * z + e[14]; return out; };
  // 1) mọi tam giác NGANG gần sàn: mỏng (vạch) hay nền (đỡ)
  const sup = [], cand = [], P = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const o of meshes) {
    const g = o.geometry, idx = g.index, n = idx ? idx.count : g.attributes.position.count;
    for (let t = 0; t + 2 < n; t += 3) {
      const v = [idx ? idx.getX(t) : t, idx ? idx.getX(t + 1) : t + 1, idx ? idx.getX(t + 2) : t + 2]; tw(o, v[0], P[0]); tw(o, v[1], P[1]); tw(o, v[2], P[2]);
      const y = P[0][1]; if (Math.abs(y) > 0.06 || Math.abs(y - P[1][1]) > 2e-4 || Math.abs(y - P[2][1]) > 2e-4) continue;
      const ar = Math.abs((P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) - (P[2][0] - P[0][0]) * (P[1][2] - P[0][2])) / 2; if (ar < 1e-7) continue;
      let L = 0, lx = 0, lz = 0; for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, dx = P[b][0] - P[a][0], dz = P[b][2] - P[a][2], l = Math.sqrt(dx * dx + dz * dz); if (l > L) { L = l; lx = dx / l; lz = dz / l; } }
      const w = 2 * ar / L, cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cz = (P[0][2] + P[1][2] + P[2][2]) / 3;
      if (w < HX_THIN_W && L > 3 * w) cand.push({ o, t, v, y, cx, cz, dx: -lz, dz: lx });
      else sup.push({ o, v, y, x0: P[0][0], z0: P[0][2], x1: P[1][0], z1: P[1][2], x2: P[2][0], z2: P[2][2] });
    }
  }
  if (!cand.length || !sup.length) return 0;
  const G = new Map(), CS = 0.5, key = (i, j) => i * 100003 + j;
  for (const s of sup) { const i0 = Math.floor(Math.min(s.x0, s.x1, s.x2) / CS), i1 = Math.floor(Math.max(s.x0, s.x1, s.x2) / CS), j0 = Math.floor(Math.min(s.z0, s.z1, s.z2) / CS), j1 = Math.floor(Math.max(s.z0, s.z1, s.z2) / CS);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); const L = G.get(k); if (L) L.push(s); else G.set(k, [s]); } }
  const inside = (s, x, z) => { const d1 = (x - s.x1) * (s.z0 - s.z1) - (s.x0 - s.x1) * (z - s.z1), d2 = (x - s.x2) * (s.z1 - s.z2) - (s.x1 - s.x2) * (z - s.z2), d3 = (x - s.x0) * (s.z2 - s.z0) - (s.x2 - s.x0) * (z - s.z0);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
  // 2) vạch mảnh có nền đỡ ngay dưới (≤ 8 mm) → tách ra lớp vạch (nâng ≥ lift so với nền); không có nền đỡ → giữ nguyên (tránh thủng sàn)
  const byMesh = new Map(); let total = 0;
  for (const c of cand) {
    const L = G.get(key(Math.floor(c.cx / CS), Math.floor(c.cz / CS))); if (!L) continue;
    let sy = null, sb = null; for (const s of L) if (s.y <= c.y + 1e-4 && s.y >= c.y - 0.008 && inside(s, c.cx, c.cz) && (sy === null || s.y > sy)) { sy = s.y; sb = s; }
    if (sy === null) continue;
    { const ca = sb.o.geometry.attributes.color; c.bg = [0, 0, 0]; for (const i of sb.v) for (let q = 0; q < 3; q++) c.bg[q] += (ca ? ca[GETC[q]](i) : 0.5) / 3; } // màu nền dưới vạch (vertex color)
    c.dy = Math.max(0, sy + lift - c.y); const M = byMesh.get(c.o) || []; M.push(c); byMesh.set(c.o, M); total++;
  }
  for (const [o, T] of byMesh) {
    // vạch mảnh nằm TẠI CHỖ trong mesh gốc (không thêm draw call): đỉnh riêng cho mỗi tam giác vạch (nhân bản nếu chỉ mục dùng chung),
    // thuộc tính hxO = lệch (hệ mesh) từ trục vạch tới đỉnh theo phương bề rộng (đỉnh thường: 0 → shader không đụng), nâng dy lên trên nền.
    const g = o.geometry, idx = g.index, names = Object.keys(g.attributes), n0 = g.attributes.position.count, add = idx ? T.length * 3 : 0, N = n0 + add;
    const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), ie = inv.elements, arrs = {};
    for (const nm of names) { const a = g.attributes[nm], k = a.itemSize, arr = new Float32Array(N * k); for (let i = 0; i < n0; i++) for (let q = 0; q < k; q++) arr[i * k + q] = a[GETC[q]](i);
      if (idx) { let j = n0 * k; for (const c of T) for (const i of c.v) for (let q = 0; q < k; q++) arr[j++] = a[GETC[q]](i); } arrs[nm] = arr; }
    const pos = arrs.position, off = new Float32Array(N * 3), bgc = new Float32Array(N * 3), index = idx ? Array.from(idx.array) : null;
    T.forEach((c, ti) => {
      tw(o, c.v[0], P[0]); tw(o, c.v[1], P[1]); tw(o, c.v[2], P[2]);
      const sv = P.map((p) => p[0] * c.dx + p[2] * c.dz), mid = (Math.min(sv[0], sv[1], sv[2]) + Math.max(sv[0], sv[1], sv[2])) / 2;
      for (let q = 0; q < 3; q++) {
        const vi = idx ? n0 + ti * 3 + q : c.v[q]; if (idx) index[c.t + q] = vi;
        const d = sv[q] - mid, wx = c.dx * d, wz = c.dz * d;
        off[vi * 3] = ie[0] * wx + ie[8] * wz; off[vi * 3 + 1] = ie[1] * wx + ie[9] * wz; off[vi * 3 + 2] = ie[2] * wx + ie[10] * wz;
        bgc[vi * 3] = c.bg[0]; bgc[vi * 3 + 1] = c.bg[1]; bgc[vi * 3 + 2] = c.bg[2];
        pos[vi * 3] += ie[4] * c.dy; pos[vi * 3 + 1] += ie[5] * c.dy; pos[vi * 3 + 2] += ie[6] * c.dy;
      }
    });
    for (const nm of names) g.setAttribute(nm, new THREE.BufferAttribute(arrs[nm], g.attributes[nm].itemSize));
    g.setAttribute('hxO', new THREE.BufferAttribute(off, 3)); g.setAttribute('hxB', new THREE.BufferAttribute(bgc, 3)); if (index) g.setIndex(index); g.computeBoundingSphere(); g.computeBoundingBox();
  }
  return total;
}
const HX_THIN_RES = { value: new THREE.Vector2(1, 1) };
/* Gắn vào vật liệu dùng chung HXM_* (sàn/khán đài/khung…): đỉnh có hxO ≠ 0 (vạch mảnh) được nới tối thiểu HX_THIN_PX px quanh trục vạch; độ phủ
   cov = rộng thật / rộng nới → màu = mix(màu nền dưới vạch hxB, màu vạch, cov) ("trộn sẵn" như lọc hộp) — VẪN ĐỤC: không alpha-to-coverage
   (đo: A2C trên vật liệu chung +15 % thời gian khung — tắt early-Z), không trong suốt, không thêm draw call. Mesh không có hxO (trạm, đạo cụ, lane) → y nguyên. */
function hxThinHook(m) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.hxRes = HX_THIN_RES;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 hxO;\nattribute vec3 hxB;\nuniform vec2 hxRes;\nvarying float vHxCov;\nvarying vec3 vHxB;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vHxCov = 1.0; vHxB = hxB;
  if ( dot( hxO, hxO ) > 0.0 ) {
    vec4 hxC = modelMatrix * vec4( transformed - hxO, 1.0 );
    vec3 hxD = ( modelMatrix * vec4( hxO, 0.0 ) ).xyz;
    vec4 hxP0 = projectionMatrix * viewMatrix * hxC, hxP1 = projectionMatrix * viewMatrix * vec4( hxC.xyz + hxD, 1.0 );
    float hxK = 1.0;
    if ( hxP0.w > 0.05 && hxP1.w > 0.05 ) { float hpx = length( ( hxP1.xy / hxP1.w - hxP0.xy / hxP0.w ) * 0.5 * hxRes ); hxK = clamp( ${HX_THIN_PX.toFixed(2)} / max( hpx, 1e-4 ), 1.0, 40.0 ); }
    vHxCov = 1.0 / hxK;
    mvPosition = viewMatrix * vec4( hxC.xyz + hxD * hxK, 1.0 );
    gl_Position = projectionMatrix * mvPosition;
  }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHxCov;\nvarying vec3 vHxB;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tif ( vHxCov < 0.999 ) diffuseColor.rgb = mix( vHxB, diffuseColor.rgb, vHxCov );');
  };
  m.customProgramCacheKey = () => 'hxthin3';
  return m;
}

function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function isSupported() {
  try { const c = document.createElement('canvas'); const gl = c.getContext('webgl2'); if (!gl) return false; const e = gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); return true; } catch (e) { return false; }
}

/* Hiệu ứng "mở màn": cắt theo độ cao thế giới + viền teal quét + ám màu hologram */
const HX_NOZ = { value: new THREE.Vector2(-1e5, 0) };
function addRevealHook(mat, U) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHxH = U.h; sh.uniforms.uHxTint = U.tint; sh.uniforms.uHxCol = U.col; sh.uniforms.uHxZ = U.z || HX_NOZ;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHxYZ;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 hxW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  hxW = instanceMatrix * hxW;
  #endif
  vHxYZ = (modelMatrix * hxW).yz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vHxYZ;\nuniform float uHxH;\nuniform float uHxTint;\nuniform vec3 uHxCol;\nuniform vec2 uHxZ;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHxYZ.x > uHxH || vHxYZ.y < uHxZ.x) discard;')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  float hxL = dot(gl_FragColor.rgb, vec3(0.3333));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHxCol * (0.16 + 1.1 * hxL), uHxTint);
  gl_FragColor.rgb += uHxCol * (smoothstep(uHxH - 0.18, uHxH, vHxYZ.x) * 1.5 + (1.0 - smoothstep(uHxZ.x, uHxZ.x + 1.2, vHxYZ.y)) * uHxZ.y);`);
  };
  mat.customProgramCacheKey = () => 'hxrv2';
}
function mergeTune(t) {
  const o = JSON.parse(JSON.stringify(TUNE)); if (!t) return o;
  for (const k in t) { if (t[k] && typeof t[k] === 'object' && o[k] && typeof o[k] === 'object') Object.assign(o[k], t[k]); else o[k] = t[k]; }
  return o;
}

class Engine {
  constructor(container, opts) {
    this.container = container;
    this.opts = opts;
    this.base = (opts.assetBase || './').replace(/\/?$/, '/');
    this.gender = (opts.gender === 'f' || opts.gender === 'F') ? 'F' : 'M';
    this.onState = typeof opts.onState === 'function' ? opts.onState : null;
    this.k = clamp(opts.speedFactor || 1.25, 0.5, 2.2);
    this.tune = mergeTune(opts.tune); this.lanes = []; this.mp = null; this.movePack = null;
    this.envKey = opts.env === 'box' ? 'box' : 'arena'; this.env = ENVS[this.envKey];
    this.actMode = false; this.act = null; this.actId = 0; this.pending = null; this.ex = null; this.noScroll = false;
    this.bytes = 0; this.bytesFirst = 0;
    this.leg = 0; this.phase = 'loading';
    this.dist = 0; this.legDist = 0; this.v = 0;
    this.tweens = []; this.epoch = 0; this.queued = false;
    this.station = null; this.gate = null; this.preload = new Map();
    this.paused = false; this.disposed = false; this.running = false; this.ctxLost = false;
    this.cam = { w: 0, wTo: 0, dur: 1.2, pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 54, spec: null };
    this.stats = { fps: 0, fpsAvg: 0, fpsMin: 0, frames: 0, sumDt: 0, calls: 0, tris: 0, winN: 0, winT: 0, winCpu: 0, winMax: 0, low: 0, high: 0, warm: 0, busy: 0, qChanges: 0, ups: 0, cpuBound: 0, qAt: 0, downAt: -1e9 };
    this._v1 = new THREE.Vector3(); this._v2 = new THREE.Vector3(); this._v3 = new THREE.Vector3(); this._v4 = new THREE.Vector3();
    this._m1 = new THREE.Matrix4(); this._m2 = new THREE.Matrix4(); this._q1 = new THREE.Quaternion(); this._q2 = new THREE.Quaternion();
    this._loop = this._loop.bind(this);
  }

  /* ---------- nạp ---------- */
  async _buf(name) {
    const r = await fetch(this.base + name + '?v=' + ASSET_V); // E3: chống cache khi đổi phiên bản tài nguyên (S: tách khỏi VERSION engine)
    if (!r.ok) throw new Error('HyroxRun3D: không tải được ' + name + ' (' + r.status + ')');
    const b = await r.arrayBuffer(); this.bytes += b.byteLength; return b;
  }
  async _gltf(name) { const b = await this._buf(name); return await this.loader.parseAsync(b, this.base); }
  async _tex(name) {
    const b = await this._buf(name);
    let img;
    try { img = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
    catch (e) { img = await new Promise((res, rej) => { const i = new Image(); const u = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; }); }
    const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
  }

  async init() {
    const o = this.opts, c = this.container;
    const ua = navigator.userAgent || '';
    const mobile = (window.matchMedia && matchMedia('(pointer:coarse)').matches) || /Android|iPhone|iPad|Mobile/i.test(ua);
    const q = this.quality = (o.quality === 'low' || o.quality === 'high') ? o.quality : 'auto';
    this.low = q === 'low';
    this.fxWanted = o.fx !== false && (q === 'high' || (q === 'auto' && !mobile));   // H3: app truyền fx:false → không nạp addon hậu kỳ (chưa vendor)
    this.adaptive = q !== 'high';
    this.dprCap = this.low ? 1.5 : 2;
    /* S: các nấc dpr (giảm dần) + dpr đã học của máy này (lần trước tự hạ) → phiên sau bắt đầu luôn ở nấc đó, không hạ lại giữa lúc chạy */
    const dmax = Math.min(window.devicePixelRatio || 1, this.dprCap);
    this.dprSteps = [dmax, 1.5, 1.25, 1].filter((d, i, a) => d <= dmax + 1e-6 && a.indexOf(d) === i);
    this.dprStart = dmax;
    if (this.adaptive) { const L = hxLoadQ(); if (L && L.cap === this.dprCap && L.dpr < dmax) this.dprStart = this.dprSteps.find((d) => d <= L.dpr + 1e-6) || dmax; }
    this.dpr = this.dprStart;
    this.laneLift = this.envKey === 'box' ? 0.003 : 0;

    const canvas = this.canvas = document.createElement('canvas');
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:manipulation';
    c.appendChild(canvas);
    /* S: MSAA (antialias của framebuffer mặc định, WebGL2) ở MỌI mức — cả 'low': GPU điện thoại (tile-based) khử răng cưa gần như miễn phí,
       còn tắt AA thì dàn đèn/khung sắt/khán đài/vạch kẻ mảnh lấp lánh khi thế giới trôi (đo: nhấp nháy ×2). */
    const renderer = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    try { const gl = renderer.getContext(); this.samples = gl.getParameter(gl.SAMPLES) | 0; } catch (e) { this.samples = 0; }
    this.aniso = Math.max(1, Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const LK = this.env.look;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = LK.exposure;
    renderer.info.autoReset = false;
    renderer.setPixelRatio(this.dpr);
    this._onLost = (e) => { e.preventDefault(); this.ctxLost = true; this._stopLoop(); this._emit('contextlost'); };
    this._onRestored = () => { this.ctxLost = false; this._emit('contextrestored'); this._startLoop(); };
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);

    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const scene = this.scene = new THREE.Scene();
    const fogCol = this.fogCol = new THREE.Color(LK.bg);
    scene.background = fogCol.clone();
    scene.fog = new THREE.FogExp2(fogCol.getHex(), LK.fog);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 140);
    const hemi = this.hemi = new THREE.HemisphereLight(LK.hemi[0], LK.hemi[1], LK.hemi[2]);
    const sun = this.sun = new THREE.DirectionalLight(LK.sun[0], LK.sun[1]);
    sun.position.set(LK.sun[2][0], LK.sun[2][1], LK.sun[2][2]); sun.target.position.set(0, 0.8, -0.4);
    scene.add(hemi, sun, sun.target);

    // manifest + bối cảnh (arena | box) + nhân vật song song; box lỗi tải → dùng arena để vẫn chạy được
    const envGltf = this.envKey === 'arena' ? this._gltf(this.env.file)
      : this._gltf(this.env.file).catch((e) => { console.warn('HyroxRun3D: box_tiles lỗi, dùng arena', e); this.envKey = 'arena'; this.env = Object.assign({}, ENVS.arena, { look: this.env.look }); return this._gltf(ENVS.arena.file); });
    const [man, arena] = await Promise.all([
      this._buf('hyrox_run.json').then((b) => JSON.parse(new TextDecoder().decode(b))),
      envGltf,
      this._loadAthlete(this.gender).then((a) => { this._pendingAthlete = a; }),
    ]);
    if (this.disposed) return;
    this.man = man;
    this._setupArena(arena);
    this._setAthlete(this._pendingAthlete); this._pendingAthlete = null;
    this._setupBlob();
    this.bytesFirst = this.bytes;

    this._ro = new ResizeObserver(() => this._resize()); this._ro.observe(c);
    this._onVis = () => { if (document.hidden) this._stopLoop(); else if (!this.paused) this._startLoop(); };
    document.addEventListener('visibilitychange', this._onVis);
    this._resize();
    if (this.fxWanted) await this._enableFx().catch(() => { this.fxWanted = false; });
    await this.setLeg(clamp(o.leg | 0, 0, 16), true);
    try { this.renderer.compile(this.scene, this.camera); } catch (e) { /* bỏ qua */ }
    this._startLoop();
    if (o.activity) this.setActivity(o.activity, { move: o.move !== false });
    else if (o.autoStart && this.leg === 0) this.start();
    return this;
  }

  /* ---------- vật liệu dùng chung ---------- */
  _libMat(src) {
    const lib = this.lib || (this.lib = {});
    const name = src.name || 'mat';
    if (lib[name]) return lib[name];
    let m;
    if (name === 'HXM_Glow') { m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.color.setScalar(this.low ? 1.25 : this.env.look.glow); }
    else if (this.low) { m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); }
    else { m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: src.roughness !== undefined ? src.roughness : 0.8, metalness: 0 }); }
    hxThinHook(m); // S: vạch mảnh chống răng cưa (xem hxSplitThin)
    m.name = name; lib[name] = m; return m;
  }
  _useLib(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const conv = (mm) => (/^HXM_/.test(mm.name) ? this._libMat(mm) : mm);
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });
  }

  /* ---------- nhà thi đấu: tile, cổng, cột mốc ---------- */
  _setupArena(g) {
    const sc = g.scene; this._useLib(sc);
    const world = this.world = new THREE.Group(); world.name = 'hx_world'; this.scene.add(world);
    const get = (n) => sc.getObjectByName(n), TN = this.env.tiles;
    this.arenaSrc = { A: get(TN[0]), B: get(TN[1]), C: get(TN[2]) || get(TN[0]), gs: get('Gate_Start'), gf: get('Gate_Finish'), cf: get('Finish_Confetti'), mk: get('Marker') };
    // S: vá z-fighting sàn/vạch kẻ TRƯỚC khi clone (clone dùng chung geometry)
    this.coplanar = {}; for (const key of ['A', 'B', 'C']) { const r = this.arenaSrc[key]; if (r) this.coplanar[key] = hxFixCoplanar(r); }
    this.arenaGeos = []; sc.traverse((o) => { if (o.isMesh) this.arenaGeos.push(o.geometry); });
    this.arenaMats = []; sc.traverse((o) => { if (o.isMesh && !/^HXM_/.test(o.material.name) && !this.arenaMats.includes(o.material)) this.arenaMats.push(o.material); });
    // S: texture môi trường (atlas box): mipmap bậc 3 + anisotropy theo máy (≤ 8) — sàn nhìn xiên không lấp lánh/nhoè
    this.arenaMats.forEach((m) => { if (m.map) { const t = m.map; t.anisotropy = this.aniso; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; } });
    this.rand = mulberry32(20261123);
    this.slots = [];
    for (let i = 0; i < NSLOT; i++) {
      const grp = new THREE.Group(); const kinds = {};
      for (const key of ['A', 'B', 'C']) {
        const m = this.arenaSrc[key].clone(); m.updateMatrix(); m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = true;
        kinds[key] = m; grp.add(m);
      }
      world.add(grp); this.slots.push({ grp, kinds, k: 0, type: '' });
    }
    // cổng xuất phát (box không có → Group rỗng)
    const gs = this.gateStart = new THREE.Group(); if (this.arenaSrc.gs) gs.add(this.arenaSrc.gs.clone()); gs.visible = false; world.add(gs);
    // cột mốc cự ly: 2 bản, mỗi bản 1 CanvasTexture bảng + 1 decal (chỉ arena)
    this.markers = [];
    for (let i = 0; i < (this.env.markers && this.arenaSrc.mk ? 2 : 0); i++) {
      const grp = new THREE.Group(); const m = this.arenaSrc.mk.clone(true); grp.add(m); grp.visible = false; world.add(grp);
      const mkTex = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return { cv, t }; };
      const P = mkTex(256, 128), D = mkTex(512, 256);
      const panel = m.getObjectByName('Marker_Panel'), decal = m.getObjectByName('Marker_Decal');
      const pm = new THREE.MeshBasicMaterial({ map: P.t, side: THREE.DoubleSide }); pm.name = 'hx_marker_panel';
      const dm = new THREE.MeshBasicMaterial({ map: D.t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); dm.name = 'hx_marker_decal';
      if (panel) panel.material = pm; if (decal) { decal.material = dm; decal.renderOrder = 1; }
      this.markers.push({ grp, P, D, pm, dm, m: -1 });
    }
  }
  /* loại tile xác định theo chỉ số k (đi lùi rồi tiến lại vẫn gặp đúng tile cũ) */
  _tileType(k) {
    if (k === this.forceA) return 'A';
    const raw = (q) => { const r = mulberry32(Math.imul(q, 0x9E3779B1) ^ 20261123)(); return this.low ? (r < 0.6 ? 'A' : 'B') : (r < 0.5 ? 'A' : (r < 0.8 ? 'B' : 'C')); };
    const t = raw(k); return (t !== 'A' && raw(k - 1) === t) ? 'A' : t;
  }
  _setSlot(s, k, type) { s.k = k; if (s.type !== type) { if (s.type) s.kinds[s.type].visible = false; s.kinds[type].visible = true; s.type = type; } }
  _layoutTiles() {
    // tile k phủ z ∈ [dist − 24k, dist − 24k − 24]
    const k0 = Math.floor((this.dist + 11) / TILE) - 1; this.forceA = k0 + 1;
    for (const s of this.slots) s.k = -1e9;
    this._updateTiles();
  }
  _updateTiles() {
    const k0 = Math.floor((this.dist + 11) / TILE) - 1, k1 = k0 + NSLOT - 1;
    for (const s of this.slots) {
      if (s.k < k0 || s.k > k1) { // ngoài tầm (khuất sau camera hoặc quá xa khi lùi) → nhận chỉ số còn trống
        let k = k0; while (this.slots.some((o) => o.k === k)) k++;
        this._setSlot(s, k, this._tileType(k));
      }
      s.grp.position.z = this.dist - s.k * TILE;
    }
  }
  _drawMarker(mk, meters) {
    const txt = String(meters);
    let c = mk.P.cv.getContext('2d'); let W = mk.P.cv.width, H = mk.P.cv.height;
    c.fillStyle = '#06202b'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#5EE6C7'; c.lineWidth = 8; c.strokeRect(4, 4, W - 8, H - 8);
    c.fillStyle = '#5EE6C7'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 84px system-ui,Segoe UI,Roboto,Arial,sans-serif'; c.fillText(txt, W / 2 - 22, H / 2 + 4);
    c.font = '700 38px system-ui,Segoe UI,Roboto,Arial,sans-serif'; c.fillStyle = '#eafffa'; c.fillText('m', W - 40, H / 2 + 22);
    mk.P.t.needsUpdate = true;
    c = mk.D.cv.getContext('2d'); W = mk.D.cv.width; H = mk.D.cv.height;
    c.clearRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '900 190px system-ui,Segoe UI,Roboto,Arial,sans-serif'; c.fillStyle = 'rgba(40,190,160,0.82)'; c.fillText(txt, W / 2, H / 2 + 8);
    mk.D.t.needsUpdate = true;
  }
  _updateMarkers() {
    if (!this.markers.length) return;
    const run = this.leg % 2 === 0 && this.leg < 16 || this.phase === 'approach' || this.phase === 'entering';
    const m0 = Math.max(1, Math.ceil((this.legDist - 12) / 100));
    for (const mk of this.markers) mk.keep = false;
    if (run && this.phase !== 'ready') for (let m = m0; m <= m0 + 1; m++) {
      const z = -(m * 100 - this.legDist); if (z < -116 || z > 12) continue;
      if (this.station && this.station.legAt !== undefined && Math.abs(m * 100 - this.station.legAt) < 9) continue;
      const mk = this.markers[m % 2];
      if (mk.m !== m) { mk.m = m; this._drawMarker(mk, ((m * 100 - 1) % 1000) + 1); }
      mk.grp.position.z = z; mk.keep = true;
    }
    for (const mk of this.markers) mk.grp.visible = mk.keep;
  }

  /* ---------- nhân vật ---------- */
  async _loadAthlete(G) {
    const key = G === 'F' ? 'f' : 'm';
    const [g, tex] = await Promise.all([this._gltf('athlete_' + key + '.glb'), this._tex('tex/' + key + '_hero.webp')]);
    let hxa = null; // K: hoạt ảnh gọn trong extras (glb cũ không có → dùng g.animations)
    try {
      const js = g.parser && g.parser.json, ex = js && js.scenes && js.scenes[js.scene || 0].extras;
      if (ex && ex.hxa) hxa = hxDecodeAnim(ex.hxa, await g.parser.getDependency('bufferView', ex.hxa.bufferView), g.scene);
    } catch (e) { console.warn('HyroxRun3D: hxa lỗi — dùng animation glTF', e); hxa = null; }
    return { G, g, tex, hxa };
  }
  _setAthlete(A) {
    const old = this.ath;
    const def = this.man.athlete[A.G], root = A.g.scene;
    const geos = [], mats = [], texs = [A.tex];
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = true; o.receiveShadow = false;
      if (def.hide.includes(o.name)) { o.visible = false; }
      geos.push(o.geometry); if (!mats.includes(o.material)) mats.push(o.material);
      const m = o.material;
      if (m.name === 'Body') { m.map = A.tex; m.roughness = 0.7; m.needsUpdate = true; }
      else if (m.name === 'Hair') { if (!m.userData.hx) { m.color.multiplyScalar(1.6); m.userData.hx = 1; } if (m.map && !texs.includes(m.map)) texs.push(m.map); }
    });
    const mixer = new THREE.AnimationMixer(root);
    const clips = {}; for (const c of hxSmoothClips((A.hxa || []).concat(A.g.animations || []))) if (!clips[c.name]) clips[c.name] = c;
    const ath = { G: A.G, root, mixer, clips, actions: {}, cur: null, curName: '', geos, mats, texs, baseSpeed: this.tune.run_speed[A.G] > 0 ? this.tune.run_speed[A.G] : this.man.run[A.G].base_speed_mps, runDur: clips.Run.duration, pelvis: root.getObjectByName('pelvis') };
    this.ath = ath; this.scene.add(root);
    if (old) {
      ath.root.position.copy(old.root.position); ath.root.rotation.y = old.root.rotation.y;
      const t = old.cur ? old.cur.time : 0; this._play(clips[old.curName] ? old.curName : 'Idle', 0); if (ath.cur) ath.cur.time = Math.min(t, ath.cur.getClip().duration - 0.001);
      this._disposeAthlete(old);
    }
  }
  _disposeAthlete(a) {
    this.scene.remove(a.root); a.mixer.stopAllAction(); a.mixer.uncacheRoot(a.root);
    a.geos.forEach((g) => g.dispose()); a.mats.forEach((m) => m.dispose()); a.texs.forEach((t) => { if (t.image && t.image.close) try { t.image.close(); } catch (e) { /* */ } t.dispose(); });
    a.root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); });
  }
  _action(name) { const a = this.ath; return a.actions[name] || (a.actions[name] = hxWrap(a.mixer.clipAction(a.clips[name]))); }
  _play(name, fade) {
    const a = this.ath, next = this._action(name), cur = a.cur;
    if (cur === next) return next;
    /* K: chuyển clip bằng trọng số smoothstep tự quản (_fadeStep, trước mixer.update). Trước K: fadeIn/fadeOut tuyến tính của three → vận tốc gãy ở đầu/cuối đoạn chuyển;
       đổi bài GIỮA lúc đang chuyển làm trọng số clip cũ nhảy về 1 (giật). Giờ: mọi clip đang có trọng số cùng giảm dần từ giá trị hiện tại, tổng luôn = 1. */
    const wN = (a.fade && next.isRunning()) ? next.getEffectiveWeight() : 0;
    if (wN <= 0.001) { next.reset(); next._hxV = 0; }
    next.enabled = true; next.setEffectiveTimeScale(1); next.setLoop(THREE.LoopRepeat, Infinity);
    const items = [];
    for (const k in a.actions) { const ac = a.actions[k]; if (ac === next || !ac.isRunning()) continue; const w = ac.getEffectiveWeight(); if (cur && fade > 0 && w > 0.001) items.push({ ac, w0: w, v0: a.fade ? (ac._hxV || 0) : 0, tgt: 0 }); else ac.stop(); }
    if (items.length) { items.push({ ac: next, w0: Math.max(wN, 0), v0: (a.fade && wN > 0.001) ? (next._hxV || 0) : 0, tgt: 1 }); next.setEffectiveWeight(Math.max(wN, 0)); a.fade = { t: 0, T: fade, items }; }
    else { a.fade = null; next.setEffectiveWeight(1); }
    next.play(); a.cur = next; a.curName = name; return next;
  }
  /* trọng số theo Hermite bậc 3 từ (w0, v0) → (đích, 0) trong T giây: v0 = 0 thì đúng bằng smoothstep; đổi bài giữa chừng thì giữ luôn vận tốc trọng số (C1) */
  _fadeStep(dt) {
    const a = this.ath, F = a && a.fade; if (!F) return;
    F.t += dt; const u = Math.min(1, F.t / F.T), u2 = u * u, u3 = u2 * u; let sum = 0;
    for (const o of F.items) { o.w = Math.max(0, o.w0 * (2 * u3 - 3 * u2 + 1) + o.v0 * F.T * (u3 - 2 * u2 + u) + o.tgt * (3 * u2 - 2 * u3)); sum += o.w; }
    for (const o of F.items) { const w = sum > 1e-6 ? o.w / sum : o.tgt, p = o.ac.getEffectiveWeight(); o.ac.setEffectiveWeight(w); o.ac._hxV = dt > 0 ? (w - p) / dt : 0; }
    if (u >= 1) { for (const o of F.items) { o.ac._hxV = 0; if (o.tgt) o.ac.setEffectiveWeight(1); else o.ac.stop(); } a.fade = null; }
  }
  _setupBlob() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(0,0,0,0.44)'); g.addColorStop(0.5, 'rgba(0,0,0,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    const t = this.blobTex = new THREE.CanvasTexture(cv);
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    this.blob = new THREE.Mesh(geo, m); this.blob.renderOrder = 2; this.scene.add(this.blob);
    this.blob2 = new THREE.Mesh(geo, m); this.blob2.renderOrder = 2; this.blob2.visible = false; this.scene.add(this.blob2); // bóng giả dưới xe tạ
    // cột sáng teal báo vị trí trạm/cổng lúc "mở màn" (1 quad additive, dùng lại)
    const bc = document.createElement('canvas'); bc.width = 32; bc.height = 64; const b2 = bc.getContext('2d');
    const gx = b2.createLinearGradient(0, 0, 32, 0); gx.addColorStop(0, 'rgba(94,230,199,0)'); gx.addColorStop(0.5, 'rgba(94,230,199,1)'); gx.addColorStop(1, 'rgba(94,230,199,0)');
    b2.fillStyle = gx; b2.fillRect(0, 0, 32, 64); b2.globalCompositeOperation = 'destination-in';
    const gy = b2.createLinearGradient(0, 0, 0, 64); gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.55, 'rgba(0,0,0,0.75)'); gy.addColorStop(1, 'rgba(0,0,0,1)');
    b2.fillStyle = gy; b2.fillRect(0, 0, 32, 64);
    this.beamTex = new THREE.CanvasTexture(bc); this.beamTex.colorSpace = THREE.SRGBColorSpace;
    const bg = new THREE.PlaneGeometry(1, 1); bg.translate(0, 0.5, 0);
    this.beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ map: this.beamTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
    this.beam.visible = false; this.beam.renderOrder = 3; this.world.add(this.beam);
  }

  /* ---------- hiệu ứng hiện/ẩn ---------- */
  _makeReveal(parts, topY) {
    const rv = { parts: [], mats: [], top: topY };
    for (const p of parts) {
      if (!p) continue;
      const U = { h: { value: 1e4 }, tint: { value: 0 }, col: { value: new THREE.Color(TEAL) } };
      const wrap = new THREE.Group(); wrap.name = 'hx_rv'; const par = p.parent; par.add(wrap); wrap.add(p);
      const local = new Map();
      p.traverse((o) => {
        if (!o.isMesh) return; o.receiveShadow = true;
        const src = /^HXM_/.test(o.material.name) ? this._libMat(o.material) : o.material;
        let m = local.get(src); if (!m) { m = src.clone(); m.name = src.name; addRevealHook(m, U); local.set(src, m); rv.mats.push(m); }
        o.material = m;
      });
      rv.parts.push({ node: p, wrap, U });
    }
    return rv;
  }
  _revealIn(rv, instant) {
    rv.parts.forEach((p, i) => {
      if (instant) { p.U.h.value = 1e4; p.U.tint.value = 0; p.wrap.position.y = 0; p.wrap.scale.setScalar(1); p.wrap.visible = true; return; }
      p.U.h.value = -0.3; p.U.tint.value = 1; p.wrap.position.y = rv.flat ? 0 : -0.3; p.wrap.scale.setScalar(rv.flat ? 1 : 0.9); p.wrap.visible = true;
      const top = rv.top + 0.35;
      this._tween(rv.dur || 0.85, i * (rv.stagger === undefined ? 0.16 : rv.stagger), (u) => {
        p.U.h.value = u >= 1 ? 1e4 : lerp(-0.2, top, smooth(u * 1.12));
        p.U.tint.value = 1 - smooth((u - 0.45) / 0.55);
        if (!rv.flat) { p.wrap.position.y = lerp(-0.3, 0, easeOutCubic(u * 1.6)); p.wrap.scale.setScalar(lerp(0.9, 1, easeOutBack(u * 1.25))); }
      });
    });
  }
  _beamAt(obj, w, h) {
    const b = this.beam; b.visible = true; b.scale.set(w, h, 1); b.userData.zf = typeof obj === 'function' ? obj : () => (obj.parent ? obj.position.z : null);
    this._tween(1.25, 0, (u) => { b.material.opacity = 0.85 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (1 - 0.4 * u); b.scale.x = w * (1.25 - 0.6 * u); if (u >= 1) { b.visible = false; b.userData.zf = null; } });
  }
  _revealOut(p, top, dur) {
    this._tween(dur, 0, (u) => { p.U.h.value = lerp(top + 0.3, -0.25, smooth(u)); p.U.tint.value = smooth(u * 2.2); if (u >= 1) p.wrap.visible = false; });
  }
  _tween(dur, delay, fn) { this.tweens.push({ t: -delay, dur, fn, ep: this.epoch }); }
  _after(delay, fn) { this.tweens.push({ t: -delay, dur: 0, fn: () => fn(), ep: this.epoch, once: true }); }
  _runTweens(dt) {
    const tw = this.tweens;
    for (let i = tw.length - 1; i >= 0; i--) {
      const w = tw[i]; if (w.ep !== this.epoch) { tw.splice(i, 1); continue; }
      w.t += dt; if (w.t < 0) continue;
      const u = w.dur > 0 ? Math.min(1, w.t / w.dur) : 1;
      w.fn(u); if (u >= 1) tw.splice(tw.indexOf(w), 1);
    }
  }

  /* ---------- trạm ---------- */
  /* gói "di chuyển": props_move.glb + lanes.glb, nạp 1 lần (nạp nền cùng trạm đầu tiên) */
  _loadMovePack() {
    if (!this.movePack) {
      this.movePack = Promise.all([this._gltf('props_move.glb'), this._gltf('lanes.glb')]).then(([p, l]) => {
        const geos = []; [p, l].forEach((g) => g.scene.traverse((o) => { if (o.isMesh) geos.push(o.geometry); }));
        if (this.disposed) { geos.forEach((g) => g.dispose()); return false; }
        this._useLib(p.scene); this._useLib(l.scene);
        [p, l].forEach((g) => g.scene.traverse((o) => o.updateMatrix()));
        this.mp = { props: p.scene, clips: hxSmoothClips(p.animations), lanes: l.scene, geos };
        return true;
      });
      this.movePack.catch(() => { this.movePack = null; });
    }
    return this.movePack;
  }
  _preloadStation(id) {
    if (id < 1 || id > 8 || this.preload.has(id)) return this.preload.get(id);
    const def = this.man.stations[id - 1];
    const p = Promise.all([this._gltf(def.file), this._loadMovePack()]).then(([g]) => ({ id, def, g }));
    p.catch(() => { this.preload.delete(id); });
    this.preload.set(id, p); return p;
  }

  /* ---------- mặt đường theo bài (lanes.glb) ---------- */
  _laneMat(src, U) { const m = src.clone(); m.name = src.name; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; if (U) addRevealHook(m, U); return m; }
  _firstMesh(root) { let r = null; root.traverse((o) => { if (!r && o.isMesh) r = o; }); return r; }
  _buildLane(type, z0, end, instant, follow) {
    const mp = this.mp, src = this._firstMesh(mp.lanes.getObjectByName(type));
    const U = { h: { value: 1e4 }, tint: { value: 0 }, col: { value: new THREE.Color(TEAL) }, z: { value: new THREE.Vector2(-1e5, 0) } };
    const mats = [this._laneMat(src.material, U)];
    const inst = new THREE.InstancedMesh(src.geometry, mats[0], NLANE); inst.frustumCulled = false; inst.receiveShadow = true; inst.name = 'hx_lane';
    const local = new Map();
    const mk = (name) => {
      const g = new THREE.Group(), c = mp.lanes.getObjectByName(name).clone(true);
      c.traverse((o) => { if (!o.isMesh) return; let m = local.get(o.material); if (!m) { m = this._laneMat(o.material, null); local.set(o.material, m); mats.push(m); } o.material = m; o.receiveShadow = true; });
      g.add(c); g.visible = false; this.scene.add(g); return g;
    };
    const L = { type, z0, end: end == null ? null : end, U, mats, inst, base: src.matrix.clone(), tin: mk('Lane_Trans_In'), tout: mk('Lane_Trans_Out'), follow: !!follow, front: instant ? 1e9 : z0, grow: instant ? 0 : 1 };
    // S: sàn box nằm ở +0…2,5 mm (+ vạch đã nâng HX_DECAL_LIFT) → nâng lane thêm laneLift để luôn trên vạch sàn (arena: 0)
    if (this.laneLift) { L.base.elements[13] += this.laneLift; L.tin.position.y = L.tout.position.y = this.laneLift; }
    this.scene.add(inst); this.lanes.push(L); this._updateLanes(0); return L;
  }
  _endLane(L, end) {
    if (L.end != null) return; L.end = end; L.follow = false;
    if (L.front > end) { L.front = Math.min(L.front, this.dist + 115); L.grow = -1; }
  }
  _updateLanes(dt) {
    const d = this.dist, m = this._m1;
    for (let i = this.lanes.length - 1; i >= 0; i--) {
      const L = this.lanes[i];
      if (L.follow && d - L.z0 < 8) L.z0 -= TILE; // bài kéo: nhân vật lùi dần → nối dài lane ra phía sau (khuất sau camera)
      if (L.grow > 0) { L.front += dt * 80; if (L.front > d + 125) { L.grow = 0; L.front = 1e9; } }
      else if (L.grow < 0) { L.front -= dt * 170; if (L.front <= L.end) { L.front = L.end; L.grow = 0; } }
      const far = L.grow < 0 ? L.front : Math.min(L.front, L.end == null ? 1e9 : L.end);
      L.U.z.value.set(far > 1e8 ? -1e5 : -(far - d), L.grow !== 0 ? 1.4 : 0);
      const k0 = Math.max(0, Math.floor((d - 14 - L.z0) / TILE));
      for (let j = 0; j < NLANE; j++) {
        const zs = L.z0 + (k0 + j) * TILE;
        if (zs >= far) m.makeScale(0, 0, 0); else m.makeTranslation(0, 0, -(zs - d)).multiply(L.base);
        L.inst.setMatrixAt(j, m);
      }
      L.inst.instanceMatrix.needsUpdate = true;
      const zi = -(L.z0 - d); L.tin.visible = zi < 9 && zi > -130; L.tin.position.z = zi;
      const out = L.end != null && L.grow >= 0 && far >= L.end - 1e-3; L.tout.visible = out; if (out) L.tout.position.z = -(L.end - d);
      if (L.end != null && d - L.end > 16) { this._disposeLane(L); this.lanes.splice(i, 1); }
    }
  }
  _disposeLane(L) { this.scene.remove(L.inst, L.tin, L.tout); L.inst.dispose(); L.mats.forEach((m) => m.dispose()); }
  _disposeLanes() { this.lanes.forEach((L) => this._disposeLane(L)); this.lanes.length = 0; (this.fadeLanes || []).forEach((L) => this._disposeLane(L)); this.fadeLanes = []; this._disposeFading(); }

  /* ---------- trạm ---------- */
  _buildStation(L, r, instant) {
    const def = L.def, g = L.g, T = this.tune;
    const root = g.scene.getObjectByName(def.root_node) || g.scene;
    const group = new THREE.Group(); group.name = 'hx_station'; group.add(root);
    const geos = []; root.traverse((o) => { if (o.isMesh && !geos.includes(o.geometry)) geos.push(o.geometry); });
    const parts = def.reveal_nodes.map((n) => root.getObjectByName(n));
    const rv = this._makeReveal(parts, def.bbox_max[1]);
    const hidden = (def.props_hidden_until_work || []).map((n) => root.getObjectByName(n)).filter(Boolean);
    hidden.forEach((n) => { n.visible = false; });
    const st = { id: def.id, def, group, root, geos, rv, hidden, mixer: null, prop: null, at: this.dist + r, legAt: this.legDist + r, clips: hxSmoothClips(g.animations),
      move: (def.mode === 'move' && this.mp) ? def.move : null, propAt: this.dist + r, moved: 0, pb: 0, pbTo: 0, rm: null, ts: 1, ground: [], noScroll: this.actMode && this.noScroll };
    const lt = def.lane || (this.man.lanes && this.man.lanes.by_station && this.man.lanes.by_station[def.id]);
    if (this.mp && lt) st.lane = st.move ? this._buildLane(lt, st.at - T.lane_lead_m, null, instant, def.id === 3) : this._buildLane(lt, st.at - T.lane_station_back_m, st.at + T.lane_station_front_m, instant, false);
    if (st.move) {
      this._buildMove(st);
      if (def.id === 3) { const sg = rv.parts.find((p) => /_Sign$/.test(p.node.name)); if (sg) sg.wrap.position.x = T.pull.sign_dx; } // biển trạm 03 dời khỏi làn giữa
    }
    this._bindProp(st);
    this.world.add(group); group.position.z = -r;
    this.station = st; return st;
  }
  /* đạo cụ của trạm di chuyển: bản sao node từ props_move.glb, đặt trong không gian gốc nhân vật (pgroup) */
  _buildMove(st) {
    const mp = this.mp, def = st.def, pg = st.pgroup = new THREE.Group(); pg.name = 'hx_props'; this.scene.add(pg);
    const nodes = []; st.pnodes = {};
    const add = (name) => { const n = mp.props.getObjectByName(name).clone(true); n.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); pg.add(n); nodes.push(n); st.pnodes[name] = n; return n; };
    if (def.id === 3) {
      const cfg = this.man.sled_pull, sled = add(cfg.node);
      const rs = this._firstMesh(mp.props.getObjectByName(cfg.rope_node));
      const rope = new THREE.InstancedMesh(rs.geometry, rs.material, NROPE); rope.frustumCulled = false; rope.name = 'hx_rope'; pg.add(rope); nodes.push(rope);
      const coil = add(cfg.coil_node); coil.position.fromArray(cfg.coil_pos);
      const d0 = this._pullStart(this.gender);
      st.pull = { state: 'idle', d: d0, d0, sled, coil, rope, base: rs.matrix.clone(), rp: null, gain: 1, t: 0, backT: 0, spawned: false, tension: 0, vr: 0,
        src: 'ground', prev: null, gb: 1, bouts: 0, pts: Array.from({ length: NROPE + 1 }, () => new THREE.Vector3()), a: new THREE.Vector3(), b: new THREE.Vector3(),
        gp: { F: new THREE.Vector3(), R: new THREE.Vector3(), wF: 1, wR: 1 }, gq: { F: new THREE.Vector3(), R: new THREE.Vector3(), wF: 1, wR: 1 } };
    } else {
      for (const n of def.move.props) add(n);
      if (def.id === 6 || def.id === 7) for (const n of nodes) { // tạ / bao cát nằm sẵn dưới sàn, vào tập thì "nhấc lên" (nội suy sang tư thế clip)
        const me = this._firstMesh(n); me.geometry.computeBoundingBox(); const bb = new THREE.Box3().copy(me.geometry.boundingBox).applyMatrix4(me.matrix);
        st.ground.push({ node: n, gp: new THREE.Vector3(n.position.x * 1.18, 0.01 - bb.min.y, def.id === 7 ? -0.5 : -0.38), gq: new THREE.Quaternion(), ap: n.position.clone(), aq: n.quaternion.clone() });
      }
    }
    st.prv = this._makeReveal(nodes, def.id === 3 ? 1.25 : 1.9); st.prv.flat = true;
    if (st.pull) this._updateRope(st, 0);
    this._blendProps(st);
  }
  _bindProp(st) {
    const root = st.move ? st.pgroup : st.root;
    if (st.mixer) { st.mixer.stopAllAction(); st.mixer.uncacheRoot(root); st.mixer = null; st.prop = null; }
    const pcs = st.move ? st.move.prop_clip : st.def.prop_clip, pc = pcs && pcs[this.gender];
    const clip = pc && (st.move ? this.mp.clips : st.clips).find((c) => c.name === pc);
    if (clip) {
      for (const g of st.ground) { g.node.position.copy(g.ap); g.node.quaternion.copy(g.aq); }
      st.mixer = new THREE.AnimationMixer(root);
      st.prop = hxWrap(st.mixer.clipAction(clip)); st.prop.setLoop(THREE.LoopRepeat, Infinity); st.prop.play();
      st.prop.time = (st.working && this.ath.cur) ? this.ath.cur.time % clip.duration : 0; st.mixer.update(0);
      for (const g of st.ground) { g.ap.copy(g.node.position); g.aq.copy(g.node.quaternion); }
      this._blendProps(st);
    }
    if (st.move) this._bindMove(st);
  }
  /* bảng root motion / dây kéo theo giới (gọi khi vào tập và khi đổi giới) */
  _rm(tbl, t) { const r = { tbl, total: tbl.total_m !== undefined ? tbl.total_m : tbl.dist[tbl.dist.length - 1], acc: 0, prevT: t || 0, s: 0 }; r.s = this._rmAt(r, r.prevT); return r; }
  _rmAt(r, t) { // K: Catmull-Rom trên bảng quãng đường 30 Hz (trước: tuyến tính → vận tốc thế giới nhảy bậc mỗi 1/30 s); nối vòng bằng total
    const d = r.tbl.dist, n = d.length - 1, f = clamp(t * 30, 0, n), i = Math.min(n - 1, Math.floor(f)), u = f - i, T = d[n] - d[0];
    const p1 = d[i], p2 = d[i + 1], p0 = i > 0 ? d[i - 1] : d[n - 1] - T, p3 = i + 2 <= n ? d[i + 2] : d[1] + T;
    return r.acc + 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); }
  _rmStep(r, t) { if (t < r.prevT - 1e-5) r.acc += r.total; r.prevT = t; const s = this._rmAt(r, t), ds = s - r.s; r.s = s; return ds; }
  _bindMove(st) {
    const G = this.gender, man = this.man, mv = st.move, a = this.ath, P = st.pull;
    const t = (st.working && a.cur) ? a.cur.time : 0;
    if (st.working && a.cur) a.cur.timeScale = st.ts;
    if (P) {
      const cfg = man.sled_pull, T = this.tune.pull;
      P.gain = 1; // E3: xe tiến đúng bằng lượng dây tay thu
      const d0 = this._pullStart(G); if (P.state === 'idle') P.d = d0; else if (P.d > d0) P.d = d0; P.d0 = d0;
      P.backT = cfg.back.cycles * a.clips[cfg.back.clip].duration / T.back_time_scale;
      if (st.working) {
        if (P.state === 'back') st.rm = this._rm(man.root_motion[cfg.back.clip][G], t); else P.rp = this._rm(cfg.rope_pull[G], t);
        if (P.src !== 'ground') P.src = { name: a.curName, act: a.cur }; P.prev = null; P.gb = 1;
      }
    } else if (st.working && mv.root_motion) st.rm = this._rm(man.root_motion[mv.root_motion][G], t);
  }
  _blendProps(st) {
    if (!st.ground.length) return; const e = smooth(st.pb);
    for (const g of st.ground) { g.node.position.lerpVectors(g.gp, g.ap, e); g.node.quaternion.slerpQuaternions(g.gq, g.aq, e); }
  }
  /* đạo cụ mỗi khung: đồng bộ clip đạo cụ với clip tập, nhấc/đặt tạ, rung xe đẩy */
  _updateProps(st, dt) {
    const a = this.ath;
    if (st.pb !== st.pbTo) st.pb = st.pb < st.pbTo ? Math.min(st.pbTo, st.pb + dt / 0.38) : Math.max(st.pbTo, st.pb - dt / 0.38);
    if (st.prop && st.working && a.cur) {
      for (const g of st.ground) { g.node.position.copy(g.ap); g.node.quaternion.copy(g.aq); }
      st.prop.time = a.cur.time % st.prop.getClip().duration; st.mixer.update(0);
      for (const g of st.ground) { g.ap.copy(g.node.position); g.aq.copy(g.node.quaternion); }
    }
    this._blendProps(st);
    if (st.id === 2 && st.prv) { // xe rung nhẹ theo nhịp bước (2 bước / chu kỳ clip)
      const w = st.prv.parts[0].wrap, k = st.working ? this.tune.sled_shake : 0, ph = a.cur ? a.cur.time / a.cur.getClip().duration * Math.PI * 4 : 0;
      w.rotation.z = Math.sin(ph + 0.6) * 0.0035 * k; w.rotation.x = Math.max(0, Math.sin(ph)) * 0.003 * k; w.position.z = Math.sin(ph * 2 + 1.1) * 0.0025 * k;
    }
    if (st.pull) this._updatePull(st, dt);
    st.pgroup.position.z = -(st.propAt - this.dist);
  }

  /* ---------- 03 kéo sled: máy trạng thái idle → pull → arrive → back → (respawn) → pull … ---------- */
  _updatePull(st, dt) {
    const P = st.pull, cfg = this.man.sled_pull, T = this.tune.pull, a = this.ath, parts = st.prv.parts;
    if (st.working) {
      if (P.state === 'pull') {
        const dr = this._rmStep(P.rp, a.cur.time) * P.gain; P.vr = dt > 0 ? dr / dt : 0;
        P.d = Math.max(cfg.arrive_distance_m, P.d - dr);
        if (P.d <= cfg.arrive_distance_m + 1e-4) { P.state = 'arrive'; P.t = 0; P.vr = 0; parts.forEach((p) => this._revealOut(p, st.prv.top, T.fade_s)); }
      } else if (P.state === 'arrive') {
        P.t += dt;
        if (P.t >= T.fade_s + 0.05) {
          P.state = 'back'; P.t = 0; P.spawned = false; P.bouts++;
          const act = this._play(cfg.back.clip, cfg.back.blend_s); st.ts = T.back_time_scale; act.timeScale = st.ts;
          st.rm = this._rm(this.man.root_motion[cfg.back.clip][this.gender], 0);
          P.prev = P.src; P.src = { name: cfg.back.clip, act }; P.gb = 0;
        }
      } else if (P.state === 'back') {
        P.t += dt;
        if (!P.spawned && P.t >= P.backT - T.respawn_lead_s) { // xe + dây mới hiện ra ở xa
          P.spawned = true; P.d = P.d0; this._updateRope(st, 0);
          this._revealIn(st.prv, false); this._beamAt(() => (st.pgroup.parent ? st.pgroup.position.z - P.d : null), 1.8, 6);
        }
        if (P.t >= P.backT) {
          st.rm = null; P.state = 'pull';
          const act = this._play(st.def.athlete_clip[this.gender], cfg.back.blend_s); st.ts = T.time_scale; act.timeScale = st.ts;
          P.rp = this._rm(cfg.rope_pull[this.gender], 0); P.prev = P.src; P.src = { name: st.def.athlete_clip[this.gender], act }; P.gb = 0;
        }
      }
    }
    if (P.state !== 'gone' && (P.state !== 'back' || P.spawned) && P.state !== 'arrive') this._updateRope(st, dt);
  }
  /* điểm xe xuất hiện: arrive + tốc độ thu dây thật × bout_s (E3: không kéo xe nhanh hơn tay) */
  _pullStart(G) {
    const cfg = this.man.sled_pull, T = this.tune.pull, a = this.ath;
    const dur = (a && a.clips && a.clips.Work_SledPull) ? a.clips.Work_SledPull.duration : 1.8667;
    const rate = cfg.pull_per_cycle_m[G] / dur * T.time_scale;
    return clamp(cfg.arrive_distance_m + rate * T.bout_s, 4, 14);
  }
  /* điểm nắm 2 tay + trọng số "đang nắm dây" (wL/wR trong grips; thiếu thì = 1). O = { F, R, wF, wR }: F = tay trước (z nhỏ hơn) */
  _gripPts(src, O) {
    if (src === 'ground') { O.F.set(-0.05, 0.03, -0.8); O.R.set(0.02, 0.03, -0.3); O.wF = O.wR = 1; return; }
    const g = this.man.grips[src.name][this.gender], n = g.L.length - 1, f = clamp(src.act.time * 30, 0, n), i = Math.min(n - 1, Math.floor(f)), u = f - i;
    const l = g.L[i], l2 = g.L[i + 1], r = g.R[i], r2 = g.R[i + 1];
    const wl = g.wL ? lerp(g.wL[i], g.wL[i + 1], u) : 1, wr = g.wR ? lerp(g.wR[i], g.wR[i + 1], u) : 1;
    const lz = lerp(l[2], l2[2], u), rz = lerp(r[2], r2[2], u), lf = lz <= rz;
    (lf ? O.F : O.R).set(lerp(l[0], l2[0], u), lerp(l[1], l2[1], u), lz); (lf ? O.R : O.F).set(lerp(r[0], r2[0], u), lerp(r[1], r2[1], u), rz);
    O.wF = lf ? wl : wr; O.wR = lf ? wr : wl;
  }
  /* dây (11 đoạn): móc xe → 5 đoạn võng → tay trước đang nắm → tay sau đang nắm → 4 đoạn rủ cong xuống sàn → cuộn dây dưới chân.
     Tay không nắm (đang vươn lên) thì điểm dây trượt về tay kia theo trọng số → dây không "nhảy". */
  _updateRope(st, dt) {
    const P = st.pull, cfg = this.man.sled_pull, T = this.tune.pull, pts = P.pts, NS = 5;
    P.sled.position.set(0, 0, -P.d);
    const prog = clamp((P.d0 - P.d) / Math.max(0.5, P.d0 - cfg.arrive_distance_m), 0, 1);
    P.coil.scale.setScalar(0.15 + 0.85 * prog);
    if (P.gb < 1) P.gb = Math.min(1, P.gb + dt / 0.3);
    const O = P.gp; this._gripPts(P.src, O);
    if (P.gb < 1 && P.prev) {
      const Q = P.gq, e = smooth(P.gb); this._gripPts(P.prev, Q);
      O.F.lerpVectors(Q.F, O.F, e); O.R.lerpVectors(Q.R, O.R, e); O.wF = lerp(Q.wF, O.wF, e); O.wR = lerp(Q.wR, O.wR, e);
    }
    const F = pts[NS], R = pts[NS + 1];
    // tay có trọng số thấp hơn trượt về tay kia (đoạn F→R co lại khi chỉ 1 tay nắm)
    if (O.wF >= O.wR) { F.copy(O.F); R.lerpVectors(O.F, O.R, smooth(O.wR)); } else { R.copy(O.R); F.lerpVectors(O.R, O.F, smooth(O.wF)); }
    // đoạn thừa: từ tay sau rủ xuống (cong) chạm sàn rồi vào cuộn dây
    const cp = cfg.coil_pos, fl = pts[NS + 5].set(lerp(R.x, cp[0], 0.45), 0.025, lerp(R.z, cp[2], 0.45));
    for (let k = 1; k <= 3; k++) { const t = k / 4, h = Math.pow(t, 2.2); pts[NS + 1 + k].set(lerp(R.x, fl.x, h), lerp(R.y, 0.025, 1 - Math.pow(1 - t, 1.7)), lerp(R.z, fl.z, h)); }
    pts[NROPE].set(cp[0] + 0.04, 0.03, cp[2] + 0.1 * P.coil.scale.x);
    const hook = pts[0].set(cfg.hook_local[0], cfg.hook_local[1], cfg.hook_local[2] - P.d);
    const taut = (P.state === 'pull' && P.vr > 0.25) ? 1 : 0; P.tension += (taut - P.tension) * Math.min(1, dt * 9);
    const len = hook.distanceTo(F), sag = len * lerp(T.sag_slack, T.sag_taut, P.tension) * (P.src === 'ground' ? 2.2 : 1);
    for (let i = 1; i < NS; i++) { const t = i / NS, p = pts[i].lerpVectors(hook, F, t); p.y = Math.max(0.02, p.y - 4 * sag * t * (1 - t)); }
    const th = this.tune.rope_thick, m = this._m1;
    for (let i = 0; i < NROPE; i++) {
      const A = pts[i], d = this._v1.subVectors(pts[i + 1], A), l = d.length();
      if (l < 1e-4) m.makeScale(0, 0, 0); else { this._q1.setFromUnitVectors(ZAXIS, d.divideScalar(l)); m.compose(A, this._q1, this._v2.set(th, th, l)).multiply(P.base); }
      P.rope.setMatrixAt(i, m);
    }
    P.rope.instanceMatrix.needsUpdate = true;
  }
  _disposeStation() {
    const st = this.station; if (!st) return; this.station = null;
    this._disposeStationObj(st);
  }
  _disposeFading() { (this.fading || []).slice().forEach((st) => this._disposeStationObj(st)); this.fading = []; }
  _disposeStationObj(st) {
    if (!st || st.disposed) return; st.disposed = true;
    if (this.fading) { const i = this.fading.indexOf(st); if (i >= 0) this.fading.splice(i, 1); }
    if (st.mixer) { st.mixer.stopAllAction(); st.mixer.uncacheRoot(st.move ? st.pgroup : st.root); }
    this.world.remove(st.group);
    st.geos.forEach((g) => g.dispose()); st.rv.mats.forEach((m) => m.dispose());
    if (st.pgroup) { this.scene.remove(st.pgroup); st.prv.mats.forEach((m) => m.dispose()); if (st.pull) st.pull.rope.dispose(); }
    if (st.lane && st.lane.end == null) { const i = this.lanes.indexOf(st.lane); if (i >= 0) { this._disposeLane(st.lane); this.lanes.splice(i, 1); } }
    this.blob2.visible = false;
  }
  _dropPreloads() { for (const [, p] of this.preload) p.then((L) => L.g.scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); })).catch(() => {}); this.preload.clear(); }

  /* ---------- cổng đích ---------- */
  _buildFinish(r) {
    const group = new THREE.Group(); group.name = 'hx_finish';
    const gf = this.arenaSrc.gf ? this.arenaSrc.gf.clone() : new THREE.Group(); group.add(gf); // box: không có cổng đích
    const rv = this._makeReveal([gf], 5.6);
    const conf = new THREE.Group(); conf.visible = false; group.add(conf);
    const pieces = [];
    for (let i = 0; i < (this.arenaSrc.cf ? 3 : 0); i++) { const w = new THREE.Group(); const c = this.arenaSrc.cf.clone(); c.material = this._libMat(c.material); w.add(c); w.rotation.y = i * 2.1; w.position.z = -1.6 * (i - 1) - 2.2; conf.add(w); pieces.push(w); }
    this.world.add(group); group.position.z = -r;
    this.gate = { group, rv, conf, pieces, at: this.dist + r, t: 0 };
    return this.gate;
  }
  _disposeFinish() { const g = this.gate; if (!g) return; this.gate = null; this.world.remove(g.group); g.rv.mats.forEach((m) => m.dispose()); }

  /* ---------- trạng thái ---------- */
  _kind() {
    if (this.actMode) { const A = ACTS[this.act || 'rest']; return A.kind === 'station' ? 'station' : A.kind; }
    return this.leg >= 16 ? 'finish' : (this.leg % 2 ? 'station' : 'run');
  }
  _stationId() {
    if (this.actMode) return this.actId || null;
    return this.leg >= 16 ? null : (this.leg % 2 ? (this.leg + 1) / 2 : this.leg / 2 + 1);
  }
  _emit(phase) {
    if (phase && phase !== 'contextlost' && phase !== 'contextrestored') this.phase = phase;
    if (!this.onState) return;
    const s = { leg: this.leg, kind: this._kind(), stationId: this._stationId(), phase: phase || this.phase, gender: this.gender === 'F' ? 'f' : 'm' };
    if (this.actMode) { s.activity = this.act; s.env = this.envKey; }
    try { this.onState(s); } catch (e) { console.error(e); }
  }
  getState() {
    const s = this.stats, mem = this.renderer.info.memory;
    return {
      env: this.envKey, activity: this.actMode ? (this.pending ? this.pending.key : this.act) : null, move: this.actMode ? !(this.pending ? !this.pending.move : this.noScroll) : true,
      exercise: this.ex ? { key: this.ex.key, clip: this.ex.clip, prop: this.exProp ? this.exProp.prop : null } : null,
      leg: this.leg, kind: this._kind(), stationId: this._stationId(), phase: this.phase, gender: this.gender === 'F' ? 'f' : 'm',
      legDistance: this.legDist, totalDistance: this.dist, speed: this.v,
      mode: this.station ? (this.station.move ? 'move' : 'in_place') : null, workDistance: this.station ? this.station.moved : 0,
      pull: this.station && this.station.pull ? { state: this.station.pull.state, distance: this.station.pull.d, bouts: this.station.pull.bouts } : null, speedFactor: this.k, paused: this.paused, quality: this.quality,
      stats: { fps: s.fps, fpsAvg: s.frames ? s.frames / s.sumDt : 0, fpsMin: s.fpsMin, drawCalls: s.calls, triangles: s.tris, geometries: mem.geometries, textures: mem.textures, programs: this.renderer.info.programs ? this.renderer.info.programs.length : 0, dpr: this.dpr, fx: !!this.composer, bytesFirst: this.bytesFirst, bytesTotal: this.bytes,
        msaa: this.samples, aniso: this.aniso, dprStart: this.dprStart, dprSteps: this.dprSteps, qChanges: s.qChanges, cpuBound: s.cpuBound, busy: s.busy },
    };
  }
  resetStats() { const s = this.stats; s.frames = 0; s.sumDt = 0; s.fpsMin = 0; }
  setRunSpeedFactor(k) { this.k = clamp(+k || 1, 0.5, 2.2); return this.k; }
  _v0() { return this.ath.baseSpeed * this.k; }

  start() {
    if (this.actMode) { this.setActivity('run'); return; }
    if (this.phase !== 'ready') return;
    this._play('Run', 0.3); this.v = this._v0() * 0.35;
    this._preloadStation(1); this._emit('running');
  }

  /* ================= T1: hoạt động tự do (buổi tập) ================= */
  getActivities() { return Object.keys(ACTS); }
  _normAct(key) {
    let k = String(key == null ? '' : key).trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (ACT_ALIAS[k]) k = ACT_ALIAS[k];
    return ACTS[k] ? k : 'rest';
  }
  _exClip(A) { const c = this.ath.clips; return A.clip.find((n) => c[n]) || 'Idle'; }
  setActivity(key, o) {
    const k = this._normAct(key), move = !(o && o.move === false);
    if (!this.man || this.disposed) return null;
    if (!this.actMode) { // vào chế độ hoạt động: bỏ cổng xuất phát / cột mốc / cổng đích của race
      this.actMode = true; this.queued = false; this.gateStart.visible = false; if (this.gate) this._disposeFinish();
      if (this.phase === 'celebrate' || this.phase === 'finish-approach') { this.epoch++; this.tweens.length = 0; this.phase = 'ready'; this.ath.root.rotation.y = 0; this._camTo(0, 0); }
    }
    if (k === this.act && !this.pending) {
      this.noScroll = !move; if (this.station) this.station.noScroll = this.noScroll;
      return this.getState();
    }
    this.pending = { key: k, move }; this._applyPending();
    return this.getState();
  }
  /* thực hiện hoạt động đang chờ khi trạng thái cho phép (gọi lại sau khi rời trạm xong) */
  _applyPending() {
    const P = this.pending; if (!P) return;
    const A = ACTS[P.key]; let ph = this.phase, st = this.station;
    if (ph === 'loading') return; // setLeg đang nạp trạm → gọi lại sau
    if (ph === 'leaving') { // đang chạy rời trạm
      if (A.kind === 'run') { this.pending = null; this.act = 'run'; this.actId = 0; this.noScroll = !P.move; return; } // cứ chạy tiếp
      if (A.kind === 'station' || !st) return; // đợi rời xong (_frame gọi lại)
      this._fadeStation(st, 0.35); this.station = null; st = null; this.phase = ph = 'running'; // bài tại chỗ: dừng luôn
    }
    // đang ở / đang tới một trạm
    if (st) {
      if (A.kind === 'station' && A.st === st.id) { // cùng trạm: chỉ đổi move
        this.pending = null; this.act = P.key; this.noScroll = st.noScroll = !P.move; return;
      }
      if (st.working || ph === 'entering' || ph === 'approach' || ph === 'working') { this._leaveFor(P); return; }
    }
    this.pending = null;
    const prevEx = this.ex; this.act = P.key; this.noScroll = !P.move;
    if (prevEx && (A.kind === 'run' || A.kind === 'station') && Math.abs(this.ath.root.position.y) > 1e-4) { // N: rời máy chạy (lift) sang chạy / trạm → hạ về mặt sàn
      const y0 = this.ath.root.position.y; this._tween(0.35, 0, (u) => { this.ath.root.position.y = lerp(y0, 0, smooth(u)); });
    }
    if (A.kind === 'run') {
      this._dropExProp(); this.ex = null; this.actId = 0;
      if (this.wait) this.wait = false;
      if (ph !== 'running') { this._play('Run', prevEx ? 0.35 : 0.3); this.v = Math.max(this.v, this._v0() * 0.3); this._camTo(0, prevEx ? 0.9 : 0.6); }
      this._emit('running');
    } else if (A.kind === 'station') {
      this._dropExProp(); this.ex = null; this.actId = A.st;
      if (ph !== 'running' && ph !== 'approach') { this._play('Run', prevEx ? 0.35 : 0.3); this.v = Math.max(this.v, this._v0() * 0.3); this._camTo(0, prevEx ? 0.9 : 0.6); }
      this.wait = true; this._preloadStation(A.st); this._emit('approach');
    } else this._beginExercise(P.key);
  }
  /* rời trạm hiện tại để sang hoạt động P: bài tại chỗ → máy tan tại chỗ (không chạy đi); run / trạm khác → chạy rời như race */
  _leaveFor(P) {
    const st = this.station, A = ACTS[P.key];
    if (this.phase === 'approach' || this.phase === 'entering') { // chưa vào tập: trạm tan ngay
      this._fadeStation(st, 0.4); this.station = null; this.ent = null;
      this.phase = 'running'; this._applyPending(); return;
    }
    if (A.kind === 'exercise' || A.kind === 'rest') {
      this._fadeStation(st, 0.45); this.station = null;
      if (st.prop) st.prop.paused = true;
      const p0 = this.ath.root.position.clone(), r0 = this.ath.root.rotation.y;
      this._tween(0.45, 0, (u) => { this.ath.root.position.lerpVectors(p0, this._v3.set(0, 0, 0), smooth(u)); this.ath.root.rotation.y = lerp(r0, 0, smooth(u)); });
      this.phase = 'running'; this.v = 0; this._applyPending(); return;
    }
    this._leaveStation();
  }
  /* trạm tan biến tại chỗ rồi giải phóng (không chặn hoạt động kế) */
  _fadeStation(st, dur) {
    if (!st) return;
    st.working = false; st.rm = null; if (st.pull) st.pull.state = 'gone'; st.pbTo = 0;
    const parts = st.rv.parts.concat(st.prv ? st.prv.parts : []);
    parts.forEach((p) => { if (p.wrap.visible) this._revealOut(p, (st.prv && st.prv.parts.includes(p)) ? st.prv.top : st.rv.top, dur); });
    const L = st.lane; st.lane = null;
    if (L) { // mặt đường của trạm tan cùng máy (không để lại dải thảm dưới chân)
      const i = this.lanes.indexOf(L); if (i >= 0) this.lanes.splice(i, 1);
      L.tin.visible = false; L.tout.visible = false; L.U.z.value.set(-1e5, 0);
      (this.fadeLanes = this.fadeLanes || []).push(L);
      this._revealOut({ U: L.U, wrap: L.inst }, 0.05, dur); this._after(dur + 0.08, () => { const j = this.fadeLanes.indexOf(L); if (j >= 0) { this.fadeLanes.splice(j, 1); this._disposeLane(L); } });
    }
    this.blob2.visible = false;
    const ep = this.epoch; st.fading = true; this.fading = this.fading || []; this.fading.push(st);
    this._after(dur + 0.08, () => { if (ep === this.epoch) this._disposeStationObj(st); });
  }
  _beginExercise(key) {
    const A = ACTS[key], name = this._exClip(A), a = this.ath;
    const act = this._play(name, A.blend); act.timeScale = 1;
    if (name === 'Run' && key === 'walk') act.timeScale = 0.55; // glb cũ chưa có Work_Walk
    const tbl = A.rm && this.man.root_motion && this.man.root_motion[A.rm] && this.man.root_motion[A.rm][this.gender];
    this.ex = { key, clip: name, rm: (tbl && name === A.rm) ? this._rm(tbl, 0) : null, v0: this.v, walkV: name === 'Run' ? this._v0() * 0.45 : 0 };
    this.actId = 0; this.wait = false;
    this._dropExProp(); if (A.prop && name === A.clip[0]) this._exProp(key, A.prop, A.blend);
    const p0 = a.root.position.clone(), r0 = a.root.rotation.y, ly = A.lift || 0; // N: lift = đứng trên mặt băng tải máy chạy
    if (Math.abs(p0.x) + Math.abs(p0.y - ly) + Math.abs(p0.z) > 1e-4 || Math.abs(r0) > 1e-4) this._tween(0.4, 0, (u) => { a.root.position.lerpVectors(p0, this._v3.set(0, ly, 0), smooth(u)); a.root.rotation.y = lerp(r0, 0, smooth(u)); });
    if (A.cam === 'par') this._camTo(0, 0.8); else this._camTo(1, 1.1, { kind: 'ex', ...EX_CAM[A.cam] });
    this._emit('working');
  }

  /* ---------- T4: đạo cụ bài tập (box_props.glb, nạp lười 1 lần) ---------- */
  _loadProps() {
    if (!this.propsPack) {
      this.propsPack = this._gltf('box_props.glb').then((gl) => {
        const geos = []; gl.scene.traverse((o) => { if (o.isMesh) { geos.push(o.geometry); o.castShadow = true; o.frustumCulled = false; } });
        if (this.disposed) { geos.forEach((g) => g.dispose()); return null; }
        this._useLib(gl.scene); this.pp = { scene: gl.scene, clips: hxSmoothClips(gl.animations), geos }; return this.pp;
      });
      this.propsPack.catch((e) => { console.warn('HyroxRun3D: box_props lỗi — bài tập không có đạo cụ', e); this.propsPack = null; });
    }
    return this.propsPack;
  }
  _exProp(key, prop, blend) {
    const tok = this.exPropTok = (this.exPropTok || 0) + 1;
    this._loadProps().then((pp) => {
      if (!pp || tok !== this.exPropTok || this.disposed || !this.ex || this.ex.key !== key) return;
      const clip = pp.clips.find((c) => c.name === 'Prop_' + prop + '_' + this.gender); if (!clip) return;
      const names = [...new Set(clip.tracks.map((t) => t.name.split('.')[0]))];
      const grp = new THREE.Group(); grp.name = 'hx_exprop';
      for (const n of names) { const src = pp.scene.getObjectByName(n); if (src) grp.add(src.clone(true)); }
      const mixer = new THREE.AnimationMixer(grp), act = hxWrap(mixer.clipAction(clip)); act.play();
      const P = this.exProp = { key, prop, grp, mixer, act, dur: clip.duration, t: 0, show: Math.max(0.12, (blend || 0.4) * 0.55), s: 0 };
      const B = ACTS[key].belt, bt = B && this.man.root_motion && this.man.root_motion[B.rm] && this.man.root_motion[B.rm][this.gender]; // N: băng tải máy chạy
      if (bt) { const bn = grp.getObjectByName(B.node); if (bn) { mixer.update(0); P.belt = { node: bn, z0: bn.position.z, period: (bt.total_m !== undefined ? bt.total_m : bt.dist[bt.dist.length - 1]) / (B.div || 4), s: 0, rm: this._rm(bt, this.ath.cur ? this.ath.cur.time : 0) }; } }
      /* N: đạo cụ CẦM CỨNG trong tay (man.props.hold[prop][giới] = { node: { bone, m[16] } }): mỗi khung đặt node = ma trận xương bàn tay × m → không lệch tay ở mọi tần số quét
         (track đạo cụ 30 Hz nội suy vị trí ≠ tay nội suy góc khớp: lệch tới ~6 mm giữa 2 khoá khi tay đi nhanh). Thiếu dữ liệu → dùng track như cũ. */
      const HD = this.man.props && this.man.props.hold && this.man.props.hold[prop] && this.man.props.hold[prop][this.gender];
      if (HD) { P.hold = []; for (const n in HD) { const node = grp.getObjectByName(n), bone = this.ath.root.getObjectByName(HD[n].bone); if (node && bone) { node.matrixAutoUpdate = false; P.hold.push({ node, bone, m: new THREE.Matrix4().fromArray(HD[n].m) }); } } }
      grp.scale.setScalar(0.001); this.ath.root.add(grp); this._syncExProp(0); P.grp.visible = true;
    }).catch(() => { /* đã cảnh báo */ });
  }
  _syncExProp(dt) {
    const P = this.exProp, a = this.ath; if (!P || !a || !a.cur) return;
    if (P.grp.parent !== a.root) a.root.add(P.grp);      // đổi giới: gắn sang nhân vật mới
    P.act.time = a.cur.time % P.dur; P.mixer.update(0);
    if (P.belt) { const b = P.belt; b.s += this._rmStep(b.rm, a.cur.time); b.node.position.z = b.z0 + ((b.s % b.period) + b.period) % b.period; } // vạch băng tải trôi về sau đúng bằng quãng chân trụ
    P.t += dt; const u = clamp((P.t - P.show) / 0.22, 0, 1); P.grp.scale.setScalar(u <= 0 ? 0.001 : 0.86 + 0.14 * smooth(u));
    if (P.hold && P.hold.length) { // N: đạo cụ cầm cứng theo xương bàn tay (cùng khung với nhân vật)
      P.grp.updateWorldMatrix(true, false); const inv = this._m1.copy(P.grp.matrixWorld).invert();
      for (const h of P.hold) { h.bone.updateWorldMatrix(true, false); h.node.matrix.multiplyMatrices(inv, h.bone.matrixWorld).multiply(h.m); h.node.matrixWorldNeedsUpdate = true; }
    }
  }
  _dropExProp() {
    this.exPropTok = (this.exPropTok || 0) + 1; const P = this.exProp; if (!P) return; this.exProp = null;
    P.mixer.stopAllAction(); P.mixer.uncacheRoot(P.grp); if (P.grp.parent) P.grp.parent.remove(P.grp);
  }

  completeLeg() {
    const ph = this.phase;
    if (this.actMode) { // buổi tập: app dùng setActivity; completeLeg chỉ bỏ qua chuyển cảnh vào trạm
      if ((ph === 'approach' || ph === 'entering') && this.station) this._snapWork();
      return this.getState();
    }
    if (ph === 'ready') { this.start(); return this.getState(); }
    if (ph === 'running' && this.leg < 16) {
      const id = this._stationId(); this.leg++; this.wait = true;
      this._preloadStation(id); this._emit('approach');
    } else if (ph === 'approach' || ph === 'entering') {
      if (this.station) this._snapWork();
    } else if (ph === 'working') {
      this.leg++; this._leaveStation();
    } else if (ph === 'leaving') {
      if (this.leg < 16) this.queued = true;
    } else if (ph === 'finish-approach') {
      this._snapFinish();
    }
    return this.getState();
  }

  _spawnStation(L) {
    const st = this._buildStation(L, this.tune.approach_m, false); this.preload.delete(L.id);
    this._revealIn(st.rv, false); if (st.prv) this._revealIn(st.prv, false);
    this.wait = false; this._beamAt(st.group, 2.6, 9);
  }
  _beginWork(st) {
    const def = st.def;
    const act = this._play(def.athlete_clip[this.gender], def.blend_in_s); act.time = 0;
    st.hidden.forEach((n) => { n.visible = true; });
    if (st.prop) { st.prop.time = 0; st.mixer.update(0); }
    st.working = true;
    if (st.move) {
      st.ts = st.pull ? this.tune.pull.time_scale : (this.tune.work_time_scale[st.id] || 1); st.pbTo = 1;
      if (st.pull) { const P = st.pull; P.state = 'pull'; P.prev = 'ground'; P.src = { name: def.athlete_clip[this.gender], act }; P.gb = 0; }
      this._bindMove(st);
    }
  }
  _snapWork() {
    const st = this.station; this.epoch++; this.tweens.length = 0; this.beam.visible = false;
    this._revealIn(st.rv, true); if (st.prv) this._revealIn(st.prv, true);
    if (st.lane && st.lane.grow > 0) { st.lane.grow = 0; st.lane.front = 1e9; }
    const to = Math.max(this.dist, st.at + st.moved), d = to - this.dist; this.dist = to; this.legDist += d; this.v = 0; st.propAt = to;
    const off = st.def.athlete_offset[this.gender]; this.ath.root.position.set(off[0], off[1], off[2]);
    this.ath.root.rotation.y = -(st.def.athlete_heading_deg[this.gender] || 0) * DEG;
    if (!st.working) this._beginWork(st);
    st.pb = st.pbTo; if (st.pull) { st.pull.gb = 1; }
    this._camTo(1, 0, this._camSpec(st)); this._emit('working');
  }
  _leaveStation() {
    const st = this.station, def = st.def, T = this.tune;
    this._play('Run', def.blend_out_s); this.v = Math.max(this.v, this._v0() * 0.3);
    if (st.prop) st.prop.paused = true; st.working = false;
    if (st.move) { // đạo cụ ở lại trên sàn (khoá theo thế giới) rồi tan; lane kết thúc phía trước
      st.leftAt = this.dist; st.rm = null; st.pbTo = 0; if (st.pull) st.pull.state = 'gone';
      st.prv.parts.forEach((p) => { if (p.wrap.visible) this._revealOut(p, st.prv.top, 0.5); });
      if (st.lane) this._endLane(st.lane, Math.max(this.dist + T.lane_out_m, st.pull ? st.at + 3 : 0));
    } else {
      const eq = st.rv.parts.find((p) => /_Equip$/.test(p.node.name)); if (eq) this._revealOut(eq, st.rv.top, 0.5);
    }
    const p0 = this.ath.root.position.clone(), r0 = this.ath.root.rotation.y;
    this._tween(0.4, 0, (u) => { this.ath.root.position.lerpVectors(p0, this._v3.set(0, 0, 0), smooth(u)); this.ath.root.rotation.y = lerp(r0, 0, smooth(u)); });
    this._camTo(0, T.cam_out_s);
    this.legDist = 0; this.markers.forEach((m) => { m.m = -1; });
    if (!this.actMode && this.leg < 16) this._preloadStation(this._stationId());
    this._emit('leaving');
  }
  _snapFinish() {
    this.epoch++; this.tweens.length = 0; this.beam.visible = false;
    if (this.station) this._disposeStation();
    if (!this.gate) this._buildFinish(0);
    this._revealIn(this.gate.rv, true);
    this.dist = this.gate.at + 2.6; this.v = 0; this.ath.root.position.set(0, 0, 0); this.ath.root.rotation.y = 170 * DEG;
    this._play('Celebrate', 0.2); this.gate.conf.visible = true;
    this._camTo(1, 0, this._finishSpec()); this._emit('celebrate');
  }
  _workSpec(st) {
    const c = st.def.camera_work;
    return { st, pos: c.position, tgt: c.target, fovSq: c.vfov_deg_square || 54.4, kind: 'work' };
  }
  _parSpec(st) { if (st.id === 2) return { st, ...EX_CAM.sled, kind: 'par' }; // v115 (QA Q5): đẩy xe — góc ngang-thấp (thân thấp hiện đúng)
    const P = this.man.camera.parallel, c = (st.id === 3 && P.pull) ? P.pull : P; return { st, pos: c.position_offset, tgt: c.target_offset, lens: c.lens_mm || P.lens_mm || 30, kind: 'par' }; }
  _camSpec(st) { return st.move ? this._parSpec(st) : this._workSpec(st); }
  _finishSpec() { return { gate: true, pos: [1.0, 1.45, 3.4], tgt: [0, 2.15, -1.0], fovSq: 62, kind: 'finish' }; } // gần hơn gợi ý D1 (6.6 m) để nhân vật đủ to trên màn dọc
  _camTo(w, dur, spec) {
    const c = this.cam;
    if (this.actMode && dur > 0 && c.lastT && this.camera && spec && c.w > 0.02 && spec !== c.spec) { // T1: chụp góc hiện tại để trộn
      c.from = c.from || { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 55 };
      c.from.pos.copy(this.camera.position); c.from.tgt.copy(c.lastT); c.from.fov = this.camera.fov; c.fw = 1; c.fdur = dur;
      if (spec) c.w = 1; // góc mới hiện ra qua trộn từ góc cũ
    }
    if (spec) c.spec = spec; c.wTo = w; c.dur = dur; if (!dur) { c.w = w; c.fw = 0; }
  }

  async setLeg(index, _init) {
    index = clamp(index | 0, 0, 16);
    const ep = ++this.epoch; this.tweens.length = 0; this.queued = false; this.wait = false; if (this.beam) this.beam.visible = false;
    this._dropExProp(); this.actMode = false; this.act = null; this.actId = 0; this.pending = null; this.ex = null; this.noScroll = false; // về chế độ race
    this._disposeStation(); this._disposeLanes(); this._disposeFinish(); if (!_init) this._dropPreloads();
    this.leg = index; this.v = 0; this.legDist = 0; this.dist = Math.round(this.dist / TILE) * TILE; // giữ mốc tile
    this.ath.root.position.set(0, 0, 0); this.ath.root.rotation.y = 0;
    this.cam.spec = null; this.cam.w = this.cam.wTo = 0; this.markers.forEach((m) => { m.m = -1; });
    this.gateStart.visible = false; this._layoutTiles();
    if (index === 0) {
      this.gateStartAt = this.dist + 1.1; this.gateStart.visible = this.env.gate;
      this._play('Idle', 0); if (this.envKey === 'arena' || !this.opts.activity) this._preloadStation(1); this._emit('ready');
    } else if (index === 16) {
      this._buildFinish(0); this._snapFinish();
    } else if (index % 2 === 0) {
      this._play('Run', 0); this.v = this._v0(); this._preloadStation(this._stationId()); this._emit('running');
    } else {
      this.phase = 'loading';
      const L = await this._preloadStation(this._stationId());
      if (ep !== this.epoch || this.disposed) return this.getState();
      this._buildStation(L, 0, true); this.preload.delete(L.id); this._snapWork();
    }
    return this.getState();
  }

  async setGender(g) {
    const G = (g === 'f' || g === 'F') ? 'F' : 'M';
    if (G === this.gender || this._gBusy) return this.getState();
    this._gBusy = true;
    try {
      const A = await this._loadAthlete(G); if (this.disposed) return;
      this.gender = G; this._setAthlete(A);
      if (this.exProp) { const P = this.exProp; this._dropExProp(); if (this.ex && this.ex.key === P.key) this._exProp(P.key, P.prop, 0); }
      if (this.ex) { const AX = ACTS[this.ex.key], tbl = AX.rm && this.man.root_motion[AX.rm]; this.ex.rm = (tbl && tbl[G] && this.ath.cur && this.ex.clip === AX.rm) ? this._rm(tbl[G], this.ath.cur.time) : null; }
      const st = this.station;
      if (st) {
        this._bindProp(st); if (st.move) this._updateProps(st, 0);
        if (this.phase === 'working') { const off = st.def.athlete_offset[G]; this.ath.root.position.set(off[0], off[1], off[2]); }
      }
      this._emit(this.phase);
    } finally { this._gBusy = false; }
    return this.getState();
  }

  /* ---------- vòng lặp ---------- */
  pause() { this.paused = true; this._stopLoop(); }
  resume() { if (!this.paused) return; this.paused = false; if (!document.hidden && !this.ctxLost) this._startLoop(); }
  _startLoop() { if (this.running || this.disposed) return; this.running = true; this._last = performance.now(); this.stats.warm = 0; this._raf = requestAnimationFrame(this._loop); }
  _stopLoop() { this.running = false; if (this._raf) cancelAnimationFrame(this._raf); this._raf = 0; }
  _loop(now) {
    if (!this.running) return;
    this._raf = requestAnimationFrame(this._loop);
    const raw = (now - this._last) / 1000; this._last = now;
    if (raw <= 0) return;
    const t0 = performance.now();
    this._frame(Math.min(raw, 0.1));
    this._measure(raw, (performance.now() - t0) / 1000);
  }

  _frame(dt) {
    const a = this.ath, v0 = this._v0(); let ph = this.phase;
    this._runTweens(dt);
    // --- máy trạng thái chuyển động ---
    if (ph === 'running') {
      this.v += (v0 - this.v) * Math.min(1, dt * 3.5);
    } else if (ph === 'approach') {
      if (!this.station) {
        this.v += (v0 - this.v) * Math.min(1, dt * 3.5);
        if (this.wait && this.preload.has(this._stationId())) { const id = this._stationId(), ep = this.epoch; this.wait = false; this.preload.get(id).then((L) => { if (ep === this.epoch && !this.station && this.phase === 'approach') { if (L.id === this._stationId()) this._spawnStation(L); else this.wait = true; } }).catch((e) => { console.error(e); this.wait = true; }); }
      } else {
        const st = this.station, r = st.at - this.dist;
        const bo = this.tune.approach_boost, tv = r > 3.2 ? v0 * bo : lerp(v0 * 0.72, v0 * bo, smooth((r - 0.55) / 2.65));
        this.v += (tv - this.v) * Math.min(1, dt * 5);
        if (r < 3.4 && this.cam.wTo !== 1) this._camTo(1, this.tune.cam_in_s, this._camSpec(st));
        if (r <= 0.55) {
          const def = st.def, T = Math.max(0.3, 2 * r / Math.max(0.4, this.v));
          this.ent = { t: 0, T, ez: 0, r, v: this.v, started: false, blendAt: Math.max(0, T - def.blend_in_s) };
          this._emit('entering'); ph = 'entering';
        }
      }
    }
    if (ph === 'entering') {
      const e = this.ent, st = this.station, def = st.def; e.t += dt; const u = Math.min(1, e.t / e.T);
      const ez = 1 - (1 - u) * (1 - u), dd = e.r * (ez - e.ez); e.ez = ez; this.dist += dd; this.legDist += dd; this.v = e.v * (1 - u);
      const off = def.athlete_offset[this.gender]; a.root.position.set(off[0] * u, off[1] * smooth(u), off[2] * u);
      a.root.rotation.y = -(def.athlete_heading_deg[this.gender] || 0) * DEG * u;
      if (!e.started && e.t >= e.blendAt) { e.started = true; this._beginWork(st); }
      if (u >= 1) { if (!st.move) this.dist = st.at; this.v = 0; this._emit('working'); }
    } else if (ph === 'leaving') {
      this.v += (v0 - this.v) * Math.min(1, dt * 2.6);
      const st = this.station;
      if (!st || this.dist - Math.max(st.at, st.leftAt === undefined ? -1e9 : st.leftAt) > 9.5) {
        this._disposeStation();
        if (this.actMode) { this.phase = 'running'; if (this.pending) this._applyPending(); else this._emit('running'); }
        else if (this.leg >= 16) { this._buildFinish(17); this._revealIn(this.gate.rv, false); this._beamAt(this.gate.group, 6.5, 10); this._emit('finish-approach'); }
        else { this._emit('running'); if (this.queued) { this.queued = false; this.completeLeg(); } }
      }
    } else if (ph === 'finish-approach') {
      const g = this.gate, r2 = g.at + 2.6 - this.dist;
      const tv = r2 > 3.2 ? v0 * 1.15 : lerp(v0 * 0.5, v0 * 1.15, smooth((r2 - 0.5) / 2.7));
      this.v += (tv - this.v) * Math.min(1, dt * 4);
      if (r2 < 6.5 && this.cam.wTo !== 1) this._camTo(1, 1.5, this._finishSpec());
      if (r2 <= 0.5) {
        const d0 = this.dist, vv = this.v, T = Math.max(0.3, 2 * r2 / Math.max(0.4, vv));
        this._play('Celebrate', this.man.celebrate.blend_in_s || 0.4); g.conf.visible = true;
        this._tween(T, 0, (u) => { this.dist = d0 + r2 * (1 - (1 - u) * (1 - u)); this.v = 0; });
        this._tween(0.7, 0, (u) => { a.root.rotation.y = 170 * DEG * smooth(u); });
        this.v = 0; this._emit('celebrate');
      }
    }
    if (ph === 'running' || ph === 'approach' || ph === 'leaving' || ph === 'finish-approach') {
      const d = this.v * dt;
      if (!(this.actMode && this.noScroll && ph === 'running')) { this.dist += d; if (this.leg % 2 === 0 || ph === 'approach') this.legDist += d; } // move:false → chạy tại chỗ
    } else if (ph === 'working' && this.ex && !this.station) { // T1: bài tại chỗ / đi bộ hồi phục
      const ex = this.ex; let d = 0;
      if (ex.rm && a.cur) { const ds = this._rmStep(ex.rm, a.cur.time); d = ds; if (dt > 0) this.v += (ds / dt - this.v) * Math.min(1, dt * 12); }
      else if (ex.walkV) { this.v += (ex.walkV - this.v) * Math.min(1, dt * 3); d = this.v * dt; }
      else { this.v += (0 - this.v) * Math.min(1, dt * 5); if (this.v < 0.02) this.v = 0; d = this.v * dt; }
      if (!this.noScroll) { this.dist += d; this.legDist += d; }
    }
    // --- hoạt ảnh ---
    const run = a.actions.Run;
    if (run && a.cur === run) run.timeScale = clamp(this.v / a.baseSpeed, 0.45, 2.6);
    else if (run) run.timeScale = clamp(this.v / a.baseSpeed, 0.45, 2.6);
    this._fadeStep(dt); a.mixer.update(dt);
    if (this.exProp) this._syncExProp(dt);
    const st = this.station;
    if (st && st.working && st.rm && a.cur) { // root motion: thế giới trôi đúng theo bước chân của clip tập
      const ds = this._rmStep(st.rm, a.cur.time); st.moved += ds;
      if (!st.noScroll) { this.dist += ds; st.propAt += ds; } // move:false → tập tại chỗ (thế giới đứng yên)
      if (this.phase === 'working' && dt > 0) this.v += (ds / dt - this.v) * Math.min(1, dt * 12);
    } else if (st && st.working && this.phase === 'working') this.v = 0;
    if (st) { if (st.move) this._updateProps(st, dt); else if (st.prop && st.working && a.cur) { st.prop.time = a.cur.time % st.prop.getClip().duration; st.mixer.update(0); } }
    // --- thế giới ---
    this._updateTiles(); this._updateMarkers(); this._updateLanes(dt);
    if (this.gateStart.visible) { const z = -(this.gateStartAt - this.dist); this.gateStart.position.z = z; if (z > 14) this.gateStart.visible = false; }
    if (st) st.group.position.z = -(st.at - this.dist);
    if (this.fading) for (const f of this.fading) { f.group.position.z = -(f.at - this.dist); if (f.pgroup) f.pgroup.position.z = -(f.propAt - this.dist); }
    if (this.beam.visible) { const zf = this.beam.userData.zf, z = zf ? zf() : null; if (z != null) this.beam.position.z = z - 0.4; else this.beam.visible = false; }
    const g = this.gate;
    if (g) {
      g.group.position.z = -(g.at - this.dist);
      if (g.conf.visible) { g.t += dt; g.pieces.forEach((p, i) => { const u = ((g.t * 0.2 + i / 3) % 1); p.position.y = lerp(5.5, -6.5, u); p.rotation.y += dt * (0.25 + i * 0.12); }); }
    }
    // bóng tròn giả bám hông
    if (a.pelvis) {
      const p = a.pelvis.getWorldPosition(this._v1); const low = clamp(1.05 - p.y, 0, 0.9);
      const moving = Math.abs(this.v) > 0.3 ? 1 : 0;
      this.blob.position.set(p.x, a.root.position.y + 0.016, p.z + 0.02); this.blob.scale.set(0.82 + low * 0.9, 1, 0.86 + low * 1.0 + moving * 0.22);
    }
    // bóng giả dưới xe tạ (đẩy / kéo)
    let sb = null;
    if (st && st.move && st.prv) { if (st.id === 2 && st.working) sb = st.pnodes.Sled_Push; else if (st.pull && (st.pull.state === 'pull' || st.pull.state === 'idle')) sb = st.pull.sled; }
    if (sb) { const p = sb.getWorldPosition(this._v1); this.blob2.position.set(p.x, 0.02, p.z); this.blob2.scale.set(1.25, 1, 1.55); }
    this.blob2.visible = !!sb;
    this._updateCamera(dt);
    this._render();
  }
  _parFov(lens, asp) { const v = 2 * Math.atan(18 / lens), hf = Math.tan(v / 2) * 9 / 16; return clamp(2 * Math.atan(hf / Math.max(asp, 0.4)) / DEG, 44, v / DEG); }

  _followFov(asp) { const hf = Math.tan(69.4 * DEG / 2) * 9 / 16; return clamp(2 * Math.atan(hf / asp) / DEG, 55, 69.4); }
  _specFov(sq, asp) { return asp >= 1 ? clamp(sq * 0.92, 36, 60) : clamp(2 * Math.atan(Math.tan(sq * DEG / 2) / asp) / DEG, 40, 60); }
  _updateCamera(dt) {
    const c = this.cam, cam = this.camera, a = this.ath, asp = cam.aspect;
    if (c.w !== c.wTo) { const s = dt / Math.max(0.001, c.dur); c.w = c.w < c.wTo ? Math.min(c.wTo, c.w + s) : Math.max(c.wTo, c.w - s); }
    // bám sau lưng + lắc rất nhẹ theo nhịp bước (6 bước / clip Run)
    const F = this.man.camera.follow; let bob = 0, sway = 0;
    const run = a.actions.Run;
    if (run && this.v > 0.3) { const phs = run.time / a.runDur * Math.PI * 2; const amp = clamp(this.v / 2.2, 0, 1.3); bob = Math.sin(phs * 6) * 0.014 * amp; sway = Math.sin(phs * 3) * 0.010 * amp; }
    const fp = this._v1.set(sway, F.position_offset[1] + bob, F.position_offset[2]);
    const ft = this._v2.set(0, F.target_offset[1] + bob * 0.4, F.target_offset[2]);
    let fov = this._followFov(asp);
    const e = smooth(c.w);
    if (e > 0 && c.spec) {
      const s = c.spec; let az = 0;
      if (s.kind === 'par' || s.kind === 'ex') { // góc chéo 3/4 đi song song / góc bài tại chỗ (T1): bám gốc nhân vật (thế giới trôi)
        const xm = s.xmax || 2.5; fp.lerp(this._v3.set(clamp(s.pos[0], -xm, xm), s.pos[1], s.pos[2]), e); ft.lerp(this._v3.set(s.tgt[0], s.tgt[1], s.tgt[2]), e);
        fov = lerp(fov, this._parFov(s.lens, asp), e);
      } else {
        if (s.kind === 'work') { if (s.st === this.station && this.phase !== 'leaving') s.az = s.st.group.position.z; az = s.az || 0; }
        else if (this.gate) az = Math.min(this.gate.group.position.z, 2.6);
        // không để camera vượt hàng rào (x=±3) / xuyên vật thể ngoài đường chạy
        const px = clamp(s.pos[0], -2.2, 2.2), k = s.pos[0] !== 0 ? 1 + (Math.abs(s.pos[0]) - Math.abs(px)) * 0.25 : 1;
        const zf = s.kind === 'work' && asp < 1 ? (s.st.id === 4 ? 1 : 0.84) : 1; // khung dọc: kéo camera lại gần để người + máy to rõ
        const tx = s.tgt[0], ty = s.tgt[1], tz = s.tgt[2];
        fp.lerp(this._v3.set(tx + (px - tx) * zf, ty + (s.pos[1] - ty) * zf, az + tz + (s.pos[2] * k - tz) * zf), e);
        ft.lerp(this._v3.set(tx, ty, az + tz), e);
        fov = lerp(fov, this._specFov(s.fovSq, asp), e);
      }
    }
    // T1: đổi góc máy giữa chừng (vd trạm → bài tại chỗ) — trộn từ ảnh chụp góc cũ, không giật
    if (c.fw > 0) {
      c.fw = Math.max(0, c.fw - dt / Math.max(0.05, c.fdur)); const w = smooth(c.fw);
      fp.lerp(c.from.pos, w); ft.lerp(c.from.tgt, w); fov = lerp(fov, c.from.fov, w);
    }
    (c.lastT || (c.lastT = new THREE.Vector3())).copy(ft);
    cam.position.copy(fp); cam.lookAt(ft);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  _render() {
    const r = this.renderer; r.info.reset();
    if (this.composer) this.composer.render(); else r.render(this.scene, this.camera);
    this.stats.calls = r.info.render.calls; this.stats.tris = r.info.render.triangles;
  }

  /* S: chất lượng tự động CÓ TRỄ (hysteresis). Trước S: 2 cửa sổ 1 s liền < 45 fps → hạ dpr ngay (khung nạp trạm/biên dịch shader cũng tính) và
     không bao giờ nâng lại; nghẽn CPU cũng hạ dpr (vô ích — chỉ làm hình nhoè). Nay:
     - cửa sổ 1 s có khung > 100 ms (nạp/biên dịch) → bỏ qua; sau mỗi lần đổi chờ Q_GRACE s;
     - HẠ 1 nấc khi Q_DOWN_N cửa sổ liền < Q_LOW fps VÀ CPU không phải nút cổ chai (thời gian JS/khung < Q_BUSY × khoảng khung);
     - NÂNG 1 nấc khi Q_UP_N cửa sổ liền ≥ Q_HIGH fps, tối đa Q_UP_MAX lần, không nâng trong Q_UP_LOCK s sau khi vừa hạ → không nhảy lên/xuống liên tục;
     - nhớ dpr theo máy (localStorage fk_hx3d_q) → phiên sau bắt đầu đúng nấc. */
  _measure(raw, cpu) {
    const s = this.stats;
    s.fps = s.fps ? lerp(s.fps, 1 / raw, 0.08) : 1 / raw;
    s.warm += raw; if (s.warm < 1.5) return; // bỏ khung khởi động
    s.frames++; s.sumDt += raw; s.winN++; s.winT += raw; s.winCpu += cpu || 0; if (raw > s.winMax) s.winMax = raw;
    if (s.winT >= 1) {
      const f = s.winN / s.winT, busy = s.winCpu / s.winT, hitch = s.winMax > 0.1; s.winN = 0; s.winT = 0; s.winCpu = 0; s.winMax = 0;
      if (!s.fpsMin || f < s.fpsMin) s.fpsMin = f;
      s.busy = busy;
      if (this.adaptive && !hitch) this._adapt(f, busy, performance.now() / 1000);
    }
  }
  _adapt(f, busy, now) {
    const s = this.stats, Q = HX_Q;
    if (now - (s.qAt || 0) < Q.grace) return;
    if (f < Q.low) { s.low++; } else s.low = 0;
    if (f >= Q.high) s.high++; else s.high = 0;
    if (s.low >= Q.downN) {
      s.low = 0;
      if (busy >= Q.busy) { s.cpuBound = (s.cpuBound || 0) + 1; return; } // nghẽn CPU: hạ dpr không giúp gì
      if (this._downgrade()) { s.qAt = now; s.downAt = now; }
    } else if (s.high >= Q.upN) {
      s.high = 0;
      const i = this.dprSteps.indexOf(this.dpr);
      if (i > 0 && (s.ups || 0) < Q.upMax && now - (s.downAt || -1e9) > Q.upLock) {
        this.dpr = this.dprSteps[i - 1]; s.ups = (s.ups || 0) + 1; s.qAt = now; s.qChanges = (s.qChanges || 0) + 1; this._resize(); hxSaveQ(this.dprCap, this.dpr);
      }
    }
  }
  _downgrade() {
    if (this.composer || this.sun.castShadow) { this._disableFx(); return true; }
    const i = this.dprSteps.indexOf(this.dpr), next = i >= 0 ? this.dprSteps[i + 1] : this.dprSteps.find((d) => d < this.dpr - 0.01);
    if (next) { this.dpr = next; this.stats.qChanges = (this.stats.qChanges || 0) + 1; this._resize(); hxSaveQ(this.dprCap, this.dpr); return true; }
    return false;
  }

  async _enableFx() {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
    if (this.disposed) return;
    const r = this.renderer, sz = r.getSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(Math.max(2, sz.x * this.dpr), Math.max(2, sz.y * this.dpr), { type: THREE.HalfFloatType, samples: 4 });
    const comp = new EffectComposer(r, rt); comp.setPixelRatio(this.dpr); comp.setSize(Math.max(2, sz.x), Math.max(2, sz.y));
    comp.addPass(new RenderPass(this.scene, this.camera));
    const bloom = this.bloom = new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), 0.32, 0.55, 1.02);
    comp.addPass(bloom); comp.addPass(new OutputPass());
    this.composer = comp;
    // 1 shadow map 1024 chỉ cho nhân vật (đèn đứng yên vì nhân vật luôn ở gốc)
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(1024, 1024);
    const cam = s.shadow.camera; cam.left = -2.6; cam.right = 2.6; cam.top = 2.8; cam.bottom = -2.8; cam.near = 0.5; cam.far = 14; cam.updateProjectionMatrix();
    s.shadow.bias = -0.0015; s.shadow.normalBias = 0.02;
    this.blob.material.opacity = 0.55;
    this._resize();
  }
  _disableFx() {
    if (this.composer) { this.composer.passes.forEach((p) => p.dispose && p.dispose()); this.composer.dispose(); this.composer = null; this.bloom = null; }
    if (this.sun.castShadow) { this.sun.castShadow = false; if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } this.renderer.shadowMap.enabled = false; this.scene.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; }); }
    this.blob.material.opacity = 0.85;
  }

  _resize() {
    if (this.disposed) return;
    const w = Math.max(2, this.container.clientWidth), h = Math.max(2, this.container.clientHeight);
    this.renderer.setPixelRatio(this.dpr); this.renderer.setSize(w, h, false);
    this.renderer.getDrawingBufferSize(HX_THIN_RES.value);
    if (this.composer) { this.composer.setPixelRatio(this.dpr); this.composer.setSize(w, h); }
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (!this.running && this.ath && !this.ctxLost && this.man) { this._updateCamera(0); this._render(); }
  }

  dispose() {
    if (this.disposed) return; this.disposed = true; this._stopLoop(); this.epoch++; this.tweens.length = 0;
    if (this._ro) this._ro.disconnect();
    document.removeEventListener('visibilitychange', this._onVis);
    this.canvas.removeEventListener('webglcontextlost', this._onLost); this.canvas.removeEventListener('webglcontextrestored', this._onRestored);
    this._disposeStation(); this._disposeLanes(); this._disposeFinish(); this._dropPreloads();
    if (this.mp) { this.mp.geos.forEach((g) => g.dispose()); this.mp = null; }
    this._dropExProp(); if (this.pp) { this.pp.geos.forEach((g) => g.dispose()); this.pp = null; }
    if (this.composer || this.sun.castShadow) this._disableFx();
    if (this.ath) this._disposeAthlete(this.ath);
    (this.arenaGeos || []).forEach((g) => g.dispose()); (this.arenaMats || []).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    if (this.ex) this.ex = null;
    (this.markers || []).forEach((m) => { m.P.t.dispose(); m.D.t.dispose(); m.pm.dispose(); m.dm.dispose(); });
    if (this.blob) { this.blob.geometry.dispose(); this.blob.material.dispose(); this.blobTex.dispose(); }
    if (this.beam) { this.beam.geometry.dispose(); this.beam.material.dispose(); this.beamTex.dispose(); }
    for (const k in (this.lib || {})) this.lib[k].dispose();
    this.renderer.dispose();
    try { this.renderer.forceContextLoss(); } catch (e) { /* */ }
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.onState = null;
  }
}

function showFallback(container, msg) {
  const d = document.createElement('div');
  d.className = 'hx-fallback';
  d.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px;background:#061A24;color:#bfeee2;font:600 15px/1.5 system-ui,Segoe UI,Roboto,sans-serif';
  d.textContent = msg; if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.appendChild(d); return d;
}

async function create(container, opts = {}) {
  if (!container) throw new Error('HyroxRun3D.create: thiếu container');
  if (!isSupported()) {
    showFallback(container, 'Thiết bị/trình duyệt này không hỗ trợ WebGL2 nên không hiển thị được đường chạy 3D. Bạn vẫn bấm giờ từng chặng bình thường.');
    const e = new Error('HyroxRun3D: WebGL2 không khả dụng'); e.code = 'NO_WEBGL2'; throw e;
  }
  const eng = new Engine(container, opts);
  try { await eng.init(); } catch (e) {
    try { eng.dispose(); } catch (e2) { /* */ }
    showFallback(container, 'Không tải được cảnh 3D (' + (e && e.message ? e.message : 'lỗi') + ').');
    throw e;
  }
  // mặt API công khai gọn
  return {
    start: () => eng.start(),
    completeLeg: () => eng.completeLeg(),
    setRunSpeedFactor: (k) => eng.setRunSpeedFactor(k),
    setLeg: (i) => eng.setLeg(i),
    setGender: (g) => eng.setGender(g),
    setActivity: (key, o) => eng.setActivity(key, o),
    getActivities: () => eng.getActivities(),
    getState: () => eng.getState(),
    resetStats: () => eng.resetStats(),
    pause: () => eng.pause(),
    resume: () => eng.resume(),
    dispose: () => eng.dispose(),
    _engine: eng,
  };
}

/* S: móc cho test 161 (Node + three thật, không WebGL) — không dùng trong app */
const _t = { hxFixCoplanar, hxSplitThin, hxThinHook, HxQuatCubic, Engine, HX_Q, HX_FOG_END, HX_DECAL_LIFT, HX_THIN_PX, TILE, NSLOT, ASSET_V };
export const HyroxRun3D = { create, isSupported, VERSION, _t };
export default HyroxRun3D;
if (typeof globalThis !== 'undefined') globalThis.HyroxRun3D = HyroxRun3D;
