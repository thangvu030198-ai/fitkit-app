/* =========================================================================
   TapEasy · HYROX — KHO BUỔI TẬP (hyrox/hyrox-sessions.js) · T2 · 24/11/2026
   CHỈ nạp khi bộ môn = hyrox (sport-picker.js · HX_FILES). Dữ liệu thuần + giao diện mục "Kho buổi tập" của màn Tập luyện.
   40 buổi có cấu trúc thật, 8 nhóm: chạy sau trạm · kỹ năng trạm · engine (EMOM/AMRAP) · ngưỡng chạy · sức mạnh Hyrox ·
   Roxzone/chuyển trạm · mô phỏng 1/4 – 1/2 race · bài kiểm tra (cập nhật PB + dự đoán).
   Nguyên tắc huấn luyện (báo cáo "Nghiên cứu chế độ HYROX TapEasy"): chạy là trục chính, chạy sau trạm là buổi cốt lõi,
   sức mạnh : sức bền ≈ 1 : 2, mô phỏng nửa race mỗi 2–3 tuần, kiểm tra 5 km đầu/giữa giáo án, taper giữ cường độ giảm khối lượng.
   Khối: {type:'run'|'station'|'exercise'|'rest', key, target:{m|reps|sec|cal}, load?} — load:"race" = mức tạ thi đấu theo hạng
   (FKHyrox.stationSpec), hoặc {om, of, pm, pf} kg cho Open Nam / Open Nữ / Pro Nam / Pro Nữ (Doubles dùng mức Open).
   Máy trạng thái chạy buổi: hyrox/hyrox-workout-core.js · màn chơi: hyrox/hyrox-workout.js (nạp lười khi mở buổi).
   ========================================================================= */
(function(G){
"use strict";
const H = ()=> G.FKHyrox;
const esc = s=> String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- danh mục bài (ngoài 8 trạm + chạy) ----------
   anim = khoá hoạt động của engine 3D (setActivity) — null = không có clip (màn chơi ẩn khung 3D cho khối đó).
   T4: mọi bài đều có clip; bài có tạ dùng clip CÓ dụng cụ (back_squat/goblet_squat/deadlift/kb_swing có đạo cụ thật; thruster tạ đơn →
   wall_ball (bóng), lunge tạ đơn → sandbag_lunge (bao cát), slam_ball → wall_ball (bóng), goblet_carry → farmers_carry (xách tạ)) — test 140.
   N (05/12, engine t6.0): 4 bài cuối có clip RIÊNG đúng dụng cụ — thruster → db_thruster (2 tạ đơn), goblet_carry → goblet_carry (ôm tạ ấm),
   treadmill_push → treadmill_push (máy chạy bộ, băng tải quay theo bước), cable_pull → cable_hand_over_hand (cột puli + dây theo tay). Không còn bài nào mượn clip.
   gym  = id bài trong kho Fitness (giáo án / lịch sử dùng chung) · hx = id bài trong kho Hyrox (hyrox-exercises.js) */
const STATION_KEYS = ["skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball"];
const ST_HX = { skierg:"hx-skierg", sled_push:"hx-sled-push", sled_pull:"hx-sled-pull", burpee_broad_jump:"hx-bbj", row:"hx-row", farmers_carry:"hx-farmers", sandbag_lunge:"hx-lunge", wall_ball:"hx-wallball" };
const LOADED = { sled_push:1, sled_pull:1, farmers_carry:1, sandbag_lunge:1, wall_ball:1 };
const EX = {
  run:            { vi:"Chạy",                  en:"Run",                 anim:"run" },
  walk:           { vi:"Đi bộ hồi phục",        en:"Recovery Walk",       anim:"walk",          gym:"walking" },
  air_squat:      { vi:"Squat tay không",       en:"Air Squat",           anim:"air_squat",     m3d:"air_squat" },
  push_up:        { vi:"Hít đất",               en:"Push-up",             anim:"push_up",       gym:"pushup" },
  plank:          { vi:"Plank",                 en:"Plank",               anim:"plank",         gym:"plank" },
  jumping_jack:   { vi:"Bật nhảy dang tay",     en:"Jumping Jack",        anim:"jumping_jack",  m3d:"jumping_jack" },
  burpee:         { vi:"Burpee",                en:"Burpee",              anim:"burpee_broad_jump", gym:"burpee" },
  lunge:          { vi:"Lunge bước đi",         en:"Walking Lunge",       anim:"sandbag_lunge", hx:"hx-walk-lunge" },
  kb_swing:       { vi:"Swing tạ ấm",           en:"Kettlebell Swing",    anim:"kb_swing",            gym:"kbswing" },
  thruster:       { vi:"Thruster tạ đơn",       en:"Dumbbell Thruster",   anim:"db_thruster",   hx:"hx-thruster" },
  goblet_squat:   { vi:"Goblet squat",          en:"Goblet Squat",        anim:"goblet_squat",  gym:"gobletsquat" },
  back_squat:     { vi:"Squat đòn sau",         en:"Back Squat",          anim:"back_squat",    gym:"squat" },
  deadlift:       { vi:"Deadlift",              en:"Deadlift",            anim:"deadlift",      gym:"deadlift" },
  slam_ball:      { vi:"Ném bóng slam",         en:"Medicine Ball Slam",  anim:"slam_ball",     hx:"hx-alt-slam" },
  treadmill_push: { vi:"Đẩy máy chạy tắt điện", en:"Treadmill Push",      anim:"treadmill_push", hx:"hx-tm-push" },
  cable_pull:     { vi:"Kéo cáp tay đổi tay",   en:"Hand-over-Hand Pull", anim:"cable_hand_over_hand", hx:"hx-cable-pull" },
  broad_jump:     { vi:"Bật xa",                en:"Broad Jump",          anim:"burpee_broad_jump", hx:"hx-broad-jump" },
  dead_hang:      { vi:"Treo xà",               en:"Dead Hang",           anim:"dead_hang",     hx:"hx-hang" },
  goblet_carry:   { vi:"Đi bộ ôm tạ",           en:"Goblet Carry",        anim:"goblet_carry",  hx:"hx-goblet-carry" },
  mountain_climber:{ vi:"Leo núi",              en:"Mountain Climber",    anim:"plank",         gym:"mountainclimber" },
  bike:           { vi:"Xe đạp gió",            en:"Air Bike",            anim:"air_bike",      m3d:"air_bike" },
  /* T5: bài thay thế khi không có máy — clip 3D đúng dụng cụ (bóng slam, 2 dây chun trên rig, puli cao, tạ đơn, đĩa trên khăn) */
  band_ski_pull:  { vi:"Kéo dây chun kiểu ski", en:"Band Ski Pull",       anim:"band_ski_pull", hx:"hx-alt-band-ski" },
  straight_arm_pulldown:{ vi:"Kéo cáp tay thẳng", en:"Straight-Arm Cable Pulldown", anim:"straight_arm_pulldown", hx:"hx-alt-sa-pulldown" },
  lat_pulldown:   { vi:"Kéo xô máy",            en:"Lat Pulldown",        anim:"straight_arm_pulldown", hx:"hx-alt-lat-pulldown", gym:"latpulldown" },
  db_row:         { vi:"Row tạ đơn cúi người",  en:"Dumbbell Bent-Over Row", anim:"db_bent_over_row", hx:"hx-alt-db-row" },
  plate_push:     { vi:"Đẩy đĩa tạ trên khăn",  en:"Plate Push",          anim:"plate_push",    hx:"hx-alt-plate-push" },
  rope_pull:      { vi:"Kéo dây thừng buộc tạ", en:"Rope Pull with Weight", anim:"sled_pull",   hx:"hx-alt-rope-pull" }
};
const ST_VI = { skierg:"SkiErg", sled_push:"Đẩy xe trượt", sled_pull:"Kéo xe trượt", burpee_broad_jump:"Burpee bật xa", row:"Chèo thuyền", farmers_carry:"Xách tạ đi bộ", sandbag_lunge:"Lunge bao cát", wall_ball:"Ném bóng tường" };
const ST_EN = { skierg:"SkiErg", sled_push:"Sled Push", sled_pull:"Sled Pull", burpee_broad_jump:"Burpee Broad Jump", row:"Rowing", farmers_carry:"Farmers Carry", sandbag_lunge:"Sandbag Lunge", wall_ball:"Wall Balls" };
/* bài thay thế khi thiếu máy (báo cáo nghiên cứu: giống mẫu vận động → giống thời lượng → giống RPE 7–8; KHÔNG quy đổi kg tạ đơn sang lực cản xe) */
const SUBS = {
  skierg:"Không có SkiErg → máy chèo cùng quãng, Air bike (≈ 1 cal / 12 m) hoặc ném bóng slam 6–10 kg (1000 m ≈ 70 lần).",
  sled_push:"Không có xe trượt → đẩy máy chạy bộ TẮT điện (≈ 40 giây cho 12,5 m) hoặc đặt bánh tạ lên khăn đẩy 15–25 m.",
  sled_pull:"Không có xe trượt → kéo cáp tay đổi tay ở tư thế ĐỨNG, 40–60 kg (≈ 10 lần cho 12,5 m). Luật cấm ngồi kéo.",
  burpee_broad_jump:"Sân hẹp → burpee tại chỗ + bật xa tách riêng (1 lần ≈ 1,6 m; 80 m ≈ 50 lần).",
  row:"Không có máy chèo → swing tạ ấm 16–24 kg (1000 m ≈ 80 lần) hoặc deadlift + row tạ đơn.",
  farmers_carry:"Không có tạ ấm → tạ đơn / trap bar đúng mức tạ, hoặc xô cát 25–30 kg.",
  sandbag_lunge:"Không có bao cát → lunge bước đi, tạ đơn / đòn tạ / áo tạ đặt TRÊN VAI, đúng 100 m.",
  wall_ball:"Không có đích ném → thruster tạ đơn cùng số lần, hoặc ném bóng lên mốc vẽ sẵn ngoài trời.",
  run:"Trời nóng ẩm → máy chạy dốc 1% hoặc chạy sáng sớm.",
  bike:"Không có Air bike → máy chèo hoặc SkiErg cùng số cal."
};
const GROUPS = [
  { id:"comp",      label:"Chạy sau trạm",      sub:"Compromised running — buổi cốt lõi của Hyrox", icon:"directions_run" },
  { id:"skill",     label:"Kỹ năng trạm",       sub:"Kỹ thuật + khối lượng từng trạm",              icon:"flag" },
  { id:"engine",    label:"Engine",             sub:"EMOM · AMRAP · sức bền hỗn hợp",               icon:"bolt" },
  { id:"threshold", label:"Ngưỡng chạy",        sub:"Biến tốc · tempo · nền Zone 2",                icon:"show_chart" },
  { id:"strength",  label:"Sức mạnh Hyrox",     sub:"Squat · lunge · carry · đẩy",                  icon:"fitness_center" },
  { id:"roxzone",   label:"Roxzone",            sub:"Chuyển trạm không đứng thở",                   icon:"swap_horiz" },
  { id:"sim",       label:"Mô phỏng race",      sub:"1/4 và 1/2 race",                              icon:"sports_score" },
  { id:"test",      label:"Bài kiểm tra",       sub:"Cập nhật PB + dự đoán thời gian thi",          icon:"timer" },
  { id:"nomach",    label:"Không có máy",       sub:"Chỉ tạ đơn · bóng slam · dây chun · thân người", icon:"swap_horiz" }
];

/* ---------- dựng khối ---------- */
const O = (a, b)=> Object.assign(a, b || {});
const run  = (m, o)=> O({ type:"run", key:"run", target:{ m } }, o);
const runT = (sec, o)=> O({ type:"run", key:"run", target:{ sec } }, o);
const st   = (key, tgt, o)=> O(LOADED[key] ? { type:"station", key, target:tgt, load:"race" } : { type:"station", key, target:tgt }, o);
const ex   = (key, tgt, load, o)=> O(load ? { type:"exercise", key, target:tgt, load } : { type:"exercise", key, target:tgt }, o);
const rest = sec=> ({ type:"rest", key:"rest", target:{ sec } });
const L = (om, of, pm, pf, o)=> O({ om, of, pm, pf }, o);       // kg theo hạng: Open Nam · Open Nữ · Pro Nam · Pro Nữ
const m = v=> ({ m:v }), n = v=> ({ reps:v }), s = v=> ({ sec:v }), cal = v=> ({ cal:v });
const ft = (blocks, o)=> O({ kind:"ft", blocks }, o);
const rounds = (k, blocks, o)=> O({ kind:"rounds", rounds:k, blocks }, o);
const interval = (k, blocks, o)=> O({ kind:"interval", rounds:k, blocks }, o);
const emom = (min, blocks, o)=> O({ kind:"emom", minutes:min, blocks }, o);
const amrap = (min, blocks, o)=> O({ kind:"amrap", minutes:min, blocks }, o);
const ladder = (rungs, blocks, o)=> O({ kind:"ladder", rungs, blocks }, o);

/* ---------- T5: "Tôi không có máy" — đổi khối cần máy sang bài thay thế, GIỮ cấu trúc + thời lượng ----------
   NEED: khoá khối → thiết bị (id trong FKHyroxEx.EQUIP; hồ sơ Hyrox "Dụng cụ có ở phòng tập"). SWAP: bài thay chính + quy đổi
   (per = giây/lần → số lần theo thời gian ước của khối gốc · keepM = giữ nguyên quãng m · spm = giây/m). Quy đổi là ƯỚC LƯỢNG. */
const NEED = { skierg:"skierg", row:"rower", sled_push:"sled", sled_pull:"sled", bike:"air_bike", treadmill_push:"treadmill", wall_ball:"wallball", sandbag_lunge:"sandbag" };
const SWAP = {
  skierg:        { to:"slam_ball", per:2.6, load:L(9, 6, 10, 8, { note:"bóng slam" }) },
  row:           { to:"db_row", per:4.0, load:L(17.5, 10, 22.5, 15, { pair:true }) },
  sled_push:     { to:"plate_push", keepM:true, load:L(25, 20, 25, 20, { note:"đĩa trên khăn" }) },
  sled_pull:     { to:"rope_pull", keepM:true, load:L(30, 20, 40, 30, { note:"tạ buộc đầu dây" }) },
  bike:          { to:"run", spm:0.30 },
  treadmill_push:{ to:"plate_push", spm:1.5, load:L(25, 20, 25, 20, { note:"đĩa trên khăn" }) },
  wall_ball:     { to:"thruster", keepN:true, load:L(10, 7.5, 12.5, 10, { pair:true }) },
  sandbag_lunge: { to:"lunge", keepM:true, load:L(10, 7.5, 12.5, 10, { pair:true, note:"tạ đơn trên vai" }) }
};
/* W1 (09/12/2026) — "DỤNG CỤ CỦA TÔI": ngoài 7 máy (NEED, FKHyroxEx.EQUIP) còn dụng cụ nhỏ (KIT_NEED, FKHyroxEx.KIT: tạ ấm, tạ đơn, thanh đòn,
   dây kháng lực, bóng slam, đĩa tạ, máy cáp, xà đơn, dây thừng). Mỗi phần tử "a|b" = cần MỘT trong các thứ.
   CHAIN[khoá] = bài thay thế theo thứ tự ưu tiên (giống mẫu vận động → giống thời lượng → giống RPE 7–8; bài cuối luôn không cần dụng cụ).
   Mỗi mục: { id?, to (khoá EX / trạm / "run") | improv (giữ động tác, đổi vật nặng), cách quy đổi: keepM · keepN (nMul) · keepSec · per (giây/lần)
   · spm (giây/m) · mPer (m/lần) · cal (giây/cal), load?, note?, why = giải thích ngắn tương đương thế nào }. Mục ĐẦU của 8 khoá máy = SWAP cũ (T5). */
const KIT_NEED = { kb_swing:["kettlebell|dumbbell"], thruster:["dumbbell|kettlebell"], goblet_squat:["kettlebell|dumbbell"], back_squat:["barbell"], deadlift:["barbell"],
  slam_ball:["slamball"], dead_hang:["pullbar"], cable_pull:["cable"], lat_pulldown:["cable"], straight_arm_pulldown:["cable"], db_row:["dumbbell|kettlebell"],
  plate_push:["plate"], rope_pull:["rope", "plate|kettlebell"], band_ski_pull:["band"], goblet_carry:["kettlebell|dumbbell"], farmers_carry:["kettlebell|dumbbell"] };
const W_BW = "Không cần dụng cụ";
const CHAIN = {
  skierg: [
    { to:"slam_ball", per:2.6, load:L(9, 6, 10, 8, { note:"bóng slam" }), why:"Cùng chuỗi vươn tay qua đầu → gập hông kéo xuống như SkiErg; số lần quy theo thời gian làm việc" },
    { to:"band_ski_pull", per:1.9, why:"Sát kỹ thuật SkiErg nhất: 2 pha gập khuỷu → gập hông; số lần quy theo thời gian" },
    { to:"row", keepM:true, why:"Máy tim mạch kéo cùng quãng — cùng nhóm lưng xô, cùng thời lượng (~4–5 phút/km)" },
    { to:"bike", cal:4.2, why:"Máy tim mạch cùng thời gian, nhịp tim tương đương (không luyện kỹ thuật kéo)" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim; không luyện được kỹ thuật kéo" } ],
  row: [
    { to:"db_row", per:4.0, load:L(17.5, 10, 22.5, 15, { pair:true }), why:"Cùng mẫu kéo về hông của chèo; số lần quy theo ~4–4,5 phút/km" },
    { to:"kb_swing", per:2.2, load:L(24, 16, 32, 20), why:"Bật hông mạnh như pha đạp chân của chèo; giữ thời gian làm việc" },
    { to:"skierg", keepM:true, why:"Máy tim mạch kéo cùng quãng — nhịp tim và thời lượng tương đương" },
    { to:"bike", cal:4.2, why:"Máy tim mạch cùng thời gian, RPE 7–8" },
    { to:"run", keepM:true, why: W_BW + ": chạy cùng quãng ở RPE 7–8 (1000 m chèo ≈ 1000 m chạy)" } ],
  sled_push: [
    { to:"plate_push", keepM:true, load:L(25, 20, 25, 20, { note:"đĩa trên khăn" }), why:"Cùng tư thế đẩy thấp, bước ngắn bằng nửa trước bàn chân; giữ nguyên quãng" },
    { to:"treadmill_push", keepSec:true, why:"Đẩy máy chạy TẮT điện cùng thời gian — cùng tư thế và nhóm cơ như đẩy xe" },
    { id:"hill", to:"run", keepSec:true, note:"chạy dốc / cầu thang nước rút", why: W_BW + ": chạy dốc nước rút cùng thời gian — cùng nhóm đùi trước, mông, bắp chân" } ],
  sled_pull: [
    { to:"rope_pull", keepM:true, load:L(30, 20, 40, 30, { note:"tạ buộc đầu dây" }), why:"Cùng động tác kéo dây tay đổi tay, ngả người lùi; giữ nguyên quãng" },
    { to:"cable_pull", mPer:1.25, load:L(40, 30, 50, 40, { note:"cáp, đứng kéo" }), why:"Kéo cáp tay đổi tay ở tư thế ĐỨNG (≈ 10 lần cho 12,5 m)" },
    { to:"db_row", per:2.3, load:L(22.5, 12.5, 27.5, 17.5, { pair:true }), why:"Cùng nhóm lưng + tay trước; số lần quy theo thời gian, RPE 8" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim; tập kéo khi có dây / tạ" } ],
  farmers_carry: [
    { id:"carry_plate", improv:"plate", keepM:true, note:"xách 2 đĩa tạ (kẹp mép đĩa)", why:"Cùng động tác xách đi bộ — luyện nắm + thân; giữ nguyên quãng" },
    { id:"carry_none", improv:"none", keepM:true, note:"xách 2 can nước / ba lô nặng", why: W_BW + " chuyên dụng: xách vật nặng trong nhà, cùng quãng" } ],
  sandbag_lunge: [
    { id:"lunge_db", to:"lunge", keepM:true, load:L(10, 7.5, 12.5, 10, { pair:true, note:"tạ đơn trên vai" }), why:"Cùng lunge bước đi, tạ đặt trên vai như bao cát; giữ nguyên quãng" },
    { id:"lunge_bw", to:"lunge", keepM:true, note:"tay không (đeo ba lô nếu có)", why: W_BW + ": cùng quãng lunge, gối sau chạm sàn — nhẹ hơn, tăng nhịp" } ],
  wall_ball: [
    { to:"thruster", keepN:true, load:L(10, 7.5, 12.5, 10, { pair:true }), why:"Cùng squat → đẩy qua đầu; giữ nguyên số lần" },
    { to:"slam_ball", keepN:true, nMul:0.8, load:L(9, 6, 10, 8, { note:"bóng slam" }), why:"Squat nhặt bóng + ném; 100 wall ball ≈ 80 slam" },
    { to:"air_squat", keepN:true, why: W_BW + ": squat sâu cùng số lần — giữ khối lượng đùi; thêm bật nhảy nếu dễ" } ],
  bike: [
    { to:"run", spm:0.30, why:"Chạy cùng thời gian ở RPE 7–8 (≈ 1 cal ≈ 14 m)" },
    { to:"row", keepSec:true, why:"Máy tim mạch cùng thời gian" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  treadmill_push: [
    { to:"plate_push", spm:1.5, load:L(25, 20, 25, 20, { note:"đĩa trên khăn" }), why:"Cùng tư thế đẩy thấp; quãng quy theo thời gian (40 giây ≈ 25 m)" },
    { id:"hill", to:"run", keepSec:true, note:"chạy dốc / cầu thang nước rút", why: W_BW + ": chạy dốc cùng thời gian — cùng nhóm cơ đẩy" } ],
  kb_swing: [ { to:"broad_jump", per:3.0, why: W_BW + ": bật hông bùng nổ như swing; số lần quy theo thời gian" } ],
  thruster: [ { to:"air_squat", keepN:true, nMul:1.5, why: W_BW + ": squat sâu, nhiều hơn 1,5 lần số lần để giữ khối lượng" } ],
  goblet_squat: [ { to:"air_squat", keepN:true, nMul:1.5, why: W_BW + ": squat tay không, 1,5 lần số lần, xuống chậm 3 giây" } ],
  back_squat: [
    { to:"goblet_squat", keepN:true, load:L(24, 16, 32, 20), why:"Cùng squat có tải, nhẹ hơn — giữ số lần, tăng chậm pha hạ" },
    { to:"air_squat", keepN:true, nMul:2, why: W_BW + ": gấp đôi số lần, xuống chậm 3 giây" } ],
  deadlift: [
    { to:"kb_swing", keepN:true, nMul:2, load:L(24, 16, 32, 20), why:"Cùng mẫu gập hông (hinge); gấp đôi số lần vì tải nhẹ hơn" },
    { to:"broad_jump", keepN:true, why: W_BW + ": duỗi hông bùng nổ cùng số lần" } ],
  slam_ball: [
    { to:"band_ski_pull", per:1.9, why:"Cùng kéo từ trên cao xuống + gập hông; quy theo thời gian" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  dead_hang: [ { to:"plank", keepSec:true, why: W_BW + ": giữ thân cùng thời gian (không luyện được sức nắm)" } ],
  cable_pull: [
    { to:"rope_pull", keepSec:true, load:L(30, 20, 40, 30, { note:"tạ buộc đầu dây" }), why:"Cùng kéo tay đổi tay; quy theo thời gian" },
    { to:"db_row", keepN:true, load:L(22.5, 12.5, 27.5, 17.5, { pair:true }), why:"Cùng nhóm lưng + tay trước; giữ số lần" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  lat_pulldown: [
    { to:"band_ski_pull", per:1.9, why:"Kéo dây chun từ trên cao — cùng lưng xô; quy theo thời gian" },
    { to:"db_row", keepN:true, load:L(17.5, 10, 22.5, 15, { pair:true }), why:"Cùng nhóm lưng; giữ số lần" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  straight_arm_pulldown: [
    { to:"band_ski_pull", per:1.9, why:"Cùng kéo tay thẳng từ trên cao bằng lưng xô" },
    { to:"slam_ball", per:2.6, load:L(9, 6, 10, 8, { note:"bóng slam" }), why:"Cùng kéo từ trên cao xuống" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  db_row: [
    { to:"band_ski_pull", per:1.9, why:"Kéo dây chun — cùng lưng xô; quy theo thời gian" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian; tập kéo khi có tạ / dây" } ],
  plate_push: [
    { to:"treadmill_push", keepSec:true, why:"Đẩy máy chạy tắt điện cùng thời gian" },
    { id:"hill", to:"run", keepSec:true, note:"chạy dốc / cầu thang nước rút", why: W_BW + ": chạy dốc cùng thời gian" } ],
  rope_pull: [
    { to:"cable_pull", mPer:1.25, load:L(40, 30, 50, 40, { note:"cáp, đứng kéo" }), why:"Kéo cáp tay đổi tay (≈ 10 lần cho 12,5 m)" },
    { to:"db_row", per:2.3, load:L(22.5, 12.5, 27.5, 17.5, { pair:true }), why:"Cùng nhóm lưng + tay trước, RPE 8" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  band_ski_pull: [
    { to:"slam_ball", per:2.6, load:L(9, 6, 10, 8, { note:"bóng slam" }), why:"Cùng vươn cao → gập hông kéo xuống" },
    { to:"burpee", per:4.0, why: W_BW + ": giữ thời gian + nhịp tim" } ],
  goblet_carry: [
    { id:"carry_plate", improv:"plate", keepM:true, note:"ôm 1 đĩa tạ trước ngực", why:"Cùng động tác ôm vật nặng đi bộ; giữ nguyên quãng" },
    { id:"carry_none", improv:"none", keepM:true, note:"ôm ba lô / can nước trước ngực", why: W_BW + " chuyên dụng: ôm vật nặng trong nhà, cùng quãng" } ],
  lunge: [ { id:"lunge_bw", to:"lunge", keepM:true, keepN:true, noLoad:true, note:"tay không (đeo ba lô nếu có)", why: W_BW + ": cùng động tác, bỏ tạ — tăng nhịp" },
    { to:"air_squat", per:2.0, why:"Đau gối khi bước / chỗ hẹp: squat tay không cùng thời gian — cùng nhóm đùi, mông" } ],
  /* UI-D2 (12/12/2026): bài KHÔNG cần dụng cụ cũng có nút "Đổi bài" (đau cổ tay / gối, sân hẹp, muốn đổi nhịp) — chỉ đổi tay: luật tự động
     (swapBlock) không đụng vì khối không thiếu dụng cụ. minSec = chỉ cho đổi khi khối dài ít nhất ngần ấy giây (đi bộ hồi phục giữa hiệp không đổi).
     Chạy GIỮ NGUYÊN không có nút đổi: chạy là trục chính của Hyrox (≈ nửa thời gian thi); thay chạy khi trời nóng có ở "Thiếu máy? Bài thay thế" (SUBS.run). */
  burpee_broad_jump: [
    { to:"burpee", mPer:1.6, why:"Sân hẹp: burpee tại chỗ, 1 lần ≈ 1,6 m (80 m ≈ 50 lần) — giữ nhịp tim, bỏ pha bật xa" },
    { to:"broad_jump", mPer:1.6, why:"Đau cổ tay / vai: bỏ pha nằm sấp, bật xa liên tục cùng số lần — giữ sức bật hông" } ],
  burpee: [
    { to:"mountain_climber", per:1.0, why:"Đau gối / sàn hẹp: cùng tư thế chống tay, giữ nhịp tim; số lần (2 chân = 1) quy theo thời gian" },
    { to:"jumping_jack", per:1.0, why:"Đau cổ tay / vai: không chống tay, giữ nhịp tim cùng thời gian" },
    { to:"air_squat", per:2.0, why:"Nhẹ hơn: squat sâu nhịp đều cùng thời gian — giữ khối lượng chân" } ],
  air_squat: [
    { to:"lunge", keepN:true, why:"Cùng nhóm đùi, mông — lunge tại chỗ, tổng số lần hai chân bằng số squat" },
    { to:"jumping_jack", keepN:true, nMul:1.5, why:"Đau gối khi gập sâu: bật nhảy dang tay, 1,5 lần số lần — giữ nhịp tim" } ],
  push_up: [
    { to:"plank", keepSec:true, why:"Đau cổ tay / vai yếu: plank cẳng tay cùng thời gian — giữ thân và vai, không gập khuỷu" },
    { to:"mountain_climber", per:1.0, why:"Cùng tư thế chống tay, thêm nhịp tim; số lần quy theo thời gian" } ],
  plank: [
    { to:"mountain_climber", keepSec:true, why:"Plank động: cùng tư thế chống tay, cùng thời gian — khó hơn, thêm nhịp tim" },
    { to:"dead_hang", keepSec:true, why:"Đau cổ tay khi chống: treo xà cùng thời gian — vẫn siết thân, thêm sức nắm" } ],
  jumping_jack: [
    { to:"mountain_climber", keepN:true, why:"Không bật nhảy được (đau gối / ở chung cư): leo núi cùng số lần — giữ nhịp tim" },
    { to:"air_squat", keepN:true, nMul:0.67, why:"Không bật nhảy: squat tay không, 2/3 số lần — nhẹ khớp hơn" } ],
  walk: [
    { to:"bike", keepSec:true, minSec:300, why:"Không có chỗ đi bộ: đạp xe gió rất nhẹ cùng thời gian (Zone 1–2, nói chuyện được)" },
    { to:"row", keepSec:true, minSec:300, why:"Chèo rất nhẹ cùng thời gian, thở bằng mũi — hồi phục chủ động như đi bộ" } ]
};
CHAIN.lunge[0].when = b=> !!b.load;   // lunge tay không vốn không cần dụng cụ → bỏ tạ chỉ có nghĩa khi khối có tạ
Object.keys(CHAIN).forEach(k=> CHAIN[k].forEach(c=>{ if(!c.id) c.id = c.to || c.improv; }));
const KIT_IDS = ()=> ((G.FKHyroxEx && G.FKHyroxEx.KIT) || []).map(e=> e.id);
function equipOf(o){ const E = (G.FKHyroxEx && G.FKHyroxEx.EQUIP) || []; const out = {}; E.forEach(e=> out[e.id] = !(o && o[e.id] === false)); KIT_IDS().forEach(k=> out[k] = !(o && o[k] === false)); return out; }
const NONE = ()=>{ const o = {}; ((G.FKHyroxEx && G.FKHyroxEx.EQUIP) || []).forEach(e=> o[e.id] = false); return o; };
/** thiết bị (máy lớn) buổi x cần (id) — giữ nguyên nghĩa T5: CHỈ máy. Dụng cụ nhỏ: kitOf(x) */
function needsOf(x){ const out = []; (x.parts || []).forEach(p=> (p.blocks || []).forEach(b=>{ const n = NEED[b.key]; if(n && out.indexOf(n) < 0) out.push(n); })); return out; }
/** dụng cụ (máy + dụng cụ nhỏ) MỘT khối cần: ["skierg"] · ["kettlebell|dumbbell"] … */
function blockNeeds(b){
  if(!b || b.type === "rest" || b.improv) return [];
  const out = []; if(NEED[b.key]) out.push(NEED[b.key]);
  (KIT_NEED[b.key] || []).forEach(n=> out.push(n));
  if(b.key === "lunge" && b.load) out.push("dumbbell|kettlebell|plate");
  return out;
}
/** dụng cụ nhỏ buổi x cần ("a|b" giữ nguyên) */
function kitOf(x){ const out = []; (x.parts || []).forEach(p=> (p.blocks || []).forEach(b=> blockNeeds(b).forEach(n=>{ if(!NEED[b.key] || n !== NEED[b.key]) if(out.indexOf(n) < 0) out.push(n); }))); return out; }
const haveAll = (need, eq)=> (need || []).every(n=> String(n).split("|").some(k=> eq[k] !== false));
const missingOf = (need, eq)=> (need || []).filter(n=> !String(n).split("|").some(k=> eq[k] !== false));
const blockOk = (b, eq)=> haveAll(blockNeeds(b), eq);
/** bài thay thế hợp lệ cho khối b (theo khoá gốc); mỗi mục kèm need[] + ok theo eq */
function candsOf(b, eq){
  const L0 = CHAIN[b.key] || []; eq = eq || {};
  return L0.filter(c=> (!c.when || c.when(b)) && (!c.minSec || estB(b) >= c.minSec)).map(c=>{
    const need = c.improv ? (c.improv === "plate" ? ["plate"] : []) : blockNeeds({ type:"exercise", key:c.to, load: c.noLoad ? null : c.load });
    return { c, need, ok: haveAll(need, eq), miss: missingOf(need, eq) };
  });
}
const r5 = v=> v > 20 ? Math.round(v / 5) * 5 : Math.max(5, Math.round(v));
/** quy đổi mục tiêu khối b sang bài c — giữ THỜI LƯỢNG / KHỐI LƯỢNG tương đương (ước lượng) */
function convTarget(b, c){
  const t = b.target || {}, sec = estB(b);
  if(t.sec || t.ladder) return Object.assign({}, t);
  if(c.keepSec) return { sec: Math.max(10, Math.round(sec / 5) * 5) };
  if(c.keepM && t.m) return { m: t.m };
  if(c.keepN && t.reps) return { reps: Math.max(1, Math.round(t.reps * (c.nMul || 1))) };
  if(c.mPer && t.m) return { reps: r5(t.m / c.mPer) };
  if(c.cal) return { cal: Math.max(5, Math.round(sec / c.cal)) };
  if(c.spm) return { m: Math.max(10, Math.round(sec / c.spm / 10) * 10) };
  if(c.keepM && SPM[c.to]) return { m: Math.max(10, Math.round(sec / SPM[c.to] / 10) * 10) };
  if(c.per) return { reps: r5(sec / c.per) };
  if(c.keepN) return { reps: r5(sec / 2.5) };
  return { sec: Math.max(10, Math.round(sec)) };
}
function convert(b, c, manual){
  const t = b.target || {}, sec = estB(b), tgt = convTarget(b, c);
  const from = exInfo(b.key), ft = tgtTxt(t);
  let nb;
  if(c.improv) nb = { type:"exercise", key:b.key, target:tgt, improv:c.improv };
  else if(c.to === "run") nb = { type:"run", key:"run", target: tgt.m || tgt.sec ? tgt : { m: Math.max(100, Math.round(sec / 0.33 / 10) * 10) } };
  else nb = { type:"exercise", key:c.to, target:tgt };
  if(c.load && !c.noLoad && nb.type === "exercise" && !c.improv) nb.load = c.load;
  nb.note = "thay " + (from ? from.vi : b.key) + (ft ? " " + ft : "") + (c.note ? " · " + c.note : "");
  nb.swapFor = b.key; nb.swapId = c.id; nb.why = c.why || ""; if(manual) nb.manual = true;
  return nb;
}
/** T5 (giữ API): đổi 1 khối khi THIẾU dụng cụ → bài đầu tiên trong CHAIN có đủ dụng cụ (cuối chuỗi luôn không cần dụng cụ) */
function swapBlock(b, eq){
  if(!b || b.type === "rest" || blockOk(b, eq)) return null;
  const L0 = candsOf(b, eq), hit = L0.find(z=> z.ok);
  return hit ? convert(b, hit.c, false) : null;
}
/** bản sao buổi đã đổi khối thiếu dụng cụ (eq = {skierg:false, dumbbell:false…}); picks = { "phần:khối": id bài thay | "orig" } do người dùng
    chọn tay ("Đổi bài") — thắng luật tự động. swaps = [{part, i, from, to, id, manual}] — cấu trúc phần / vòng / nghỉ giữ nguyên */
function adapt(x, eq, picks){
  eq = equipOf(eq); const swaps = [];
  const parts = (x.parts || []).map((p, pi)=> Object.assign({}, p, { blocks: (p.blocks || []).map((b, i)=>{
    const pk = picks && typeof picks === "object" ? picks[pi + ":" + i] : null;
    let nb = null;
    if(pk === "orig") nb = null;
    else if(pk){ const z = candsOf(b, eq).find(q=> q.c.id === pk); nb = z ? convert(b, z.c, true) : swapBlock(b, eq); }
    else nb = swapBlock(b, eq);
    if(!nb) return b; swaps.push({ part:pi, i, from:b.key, to:nb.key, id:nb.swapId, manual: !!nb.manual }); return nb; }) }));
  return { x: swaps.length ? Object.assign({}, x, { parts, adapted:true }) : x, swaps };
}
/** tên + mục tiêu của một bài thay thế (cho sheet "Đổi bài") */
function candLabel(b, c){ const nb = convert(b, c, true); return { name: c.improv ? (exInfo(b.key) || {}).vi + " · " + c.note : blockName(nb), target: tgtTxt(nb.target || {}), block: nb }; }

const W_RUN = ["5 phút chạy rất nhẹ", "Xoay hông – gối – cổ chân, 10 lần mỗi chiều", "3 × 20 m tăng tốc dần"];
const W_ST  = ["5 phút chèo hoặc SkiErg nhẹ", "10 squat tay không + 10 hít đất + 10 swing nhẹ", "Làm thử 1 lượt nhẹ mỗi trạm sắp tập"];
const W_STR = ["5 phút xe đạp / chèo nhẹ", "Mở hông: 8 lunge xoay thân mỗi bên", "2 hiệp khởi động tăng dần cho bài nặng đầu tiên"];
const C_RUN = ["5 phút đi bộ / chạy rất nhẹ", "Giãn bắp chân, gân kheo, đùi trước — 30 giây mỗi bên"];
const C_ALL = ["5 phút đi bộ, thở chậm bằng mũi", "Giãn đùi trước, gân kheo, hông, ngực — 30 giây mỗi chỗ"];

/* ====================== 40 BUỔI ======================
   int = cường độ (Nhẹ / Vừa / Cao / Rất cao) cho thẻ & giáo án; thời lượng hiển thị = ước lượng từ các khối + 10 phút khởi động/thả lỏng (minutesOf) */
const LIST = [
  /* ---- CHẠY SAU TRẠM (compromised running) ---- */
  { id:"cr-4x1k", group:"comp", name:"Chạy sau trạm · 4 vòng", level:"Mới", int:"Cao",
    goal:"Buổi cốt lõi: chạy 1 km NGAY sau mỗi trạm, không nghỉ. Ghi split từng km để thấy chân \"nặng\" tụt bao nhiêu so với lúc tươi.",
    warm:W_RUN, cool:C_RUN,
    parts:[ ft([ run(1000), st("row", m(1000)), run(1000), st("farmers_carry", m(200)), run(1000), st("sandbag_lunge", m(100)), run(1000), st("burpee_broad_jump", m(80)) ]) ],
    tips:["Chạy km đầu ở pace race, không đua", "Ra khỏi trạm: 100 m đầu ngắn bước, nhịp chân nhanh"] },
  { id:"cr-wb-sandwich", group:"comp", name:"Kẹp wall ball · 3 vòng", level:"Trung bình", int:"Cao",
    goal:"Wall ball là trạm cuối và nặng nhất về đùi. Tập chạy rồi ném, ném rồi chạy để quen cảm giác đùi cháy mà vẫn giữ pace.",
    warm:W_RUN, cool:C_RUN,
    parts:[ rounds(3, [ run(1000), st("wall_ball", n(30)) ], { rest:60 }) ],
    tips:["Chia 30 quả thành 15-15, nghỉ 5 giây", "Rời bóng là chạy ngay, không đứng thở"] },
  { id:"cr-sled-run", group:"comp", name:"Chân nặng: xe trượt + chạy", level:"Nâng cao", int:"Rất cao",
    goal:"Hai trạm xe trượt làm đùi \"đơ\" rõ nhất. Buổi này dạy bạn chạy lại pace race chỉ sau 200 m.",
    warm:W_ST, cool:C_RUN,
    parts:[ rounds(4, [ st("sled_push", m(25)), run(600), st("sled_pull", m(25)), run(600) ], { rest:90 }) ],
    tips:["Đẩy: tay nắm thấp trên cọc, thân 30–45°, bước ngắn bằng nửa trước bàn chân", "Kéo: ngả người lùi trong ô, dây gọn trong làn"] },
  { id:"cr-bbj-run5", group:"comp", name:"Chạy 5 sau burpee", level:"Trung bình", int:"Cao",
    goal:"Chạy 5 (ngay sau burpee bật xa) là km chậm nhất của đa số người thi. Tập riêng đoạn này để giới hạn mức tụt trong 10 giây.",
    warm:W_RUN, cool:C_RUN,
    parts:[ rounds(3, [ st("burpee_broad_jump", m(40)), run(1000, { note:"pace race" }) ], { rest:120 }) ],
    tips:["Burpee đều nhịp, đừng bật quá xa", "Km sau burpee: thả lỏng vai, thở sâu 30 giây đầu"] },

  /* ---- KỸ NĂNG TRẠM ---- */
  { id:"sk-intro-a", group:"skill", name:"Làm quen trạm A + sức mạnh", level:"Mới", int:"Vừa",
    goal:"Kỹ thuật SkiErg, đẩy xe trượt, xách tạ — rồi nền sức mạnh chân và thân. Tập nhẹ nhàng, ưu tiên làm đúng.",
    warm:W_ST, cool:C_ALL,
    parts:[ rounds(2, [ st("skierg", m(500), { note:"35–40 nhịp/phút" }) ], { rest:90, label:"SkiErg" }),
      rounds(4, [ st("sled_push", m(12.5)) ], { rest:60, label:"Đẩy xe 4 lượt" }),
      rounds(2, [ st("farmers_carry", m(100)) ], { rest:60, label:"Xách tạ" }),
      rounds(3, [ ex("back_squat", n(8), L(50, 35, 70, 45, { note:"hoặc ~65% 1RM" })), ex("plank", s(45)) ], { rest:90, label:"Sức mạnh" }) ],
    tips:["SkiErg: gập hông, siết bụng, tay đi sát đùi", "Xe trượt: tay nắm thấp, thân đổ 30–45°, đạp bằng nửa trước bàn chân"] },
  { id:"sk-intro-b", group:"skill", name:"Làm quen trạm B", level:"Mới", int:"Vừa",
    goal:"Chèo, lunge bao cát, wall ball, burpee bật xa — bốn trạm của nửa sau race, kỹ thuật trước, tốc độ sau.",
    warm:W_ST, cool:C_ALL,
    parts:[ rounds(2, [ st("row", m(500), { note:"24–28 nhịp/phút" }) ], { rest:90, label:"Chèo" }),
      rounds(2, [ st("sandbag_lunge", m(50)) ], { rest:60, label:"Lunge bao cát" }),
      rounds(3, [ st("wall_ball", n(20)) ], { rest:60, label:"Wall ball" }),
      rounds(2, [ st("burpee_broad_jump", m(20)) ], { rest:60, label:"Burpee bật xa" }),
      rounds(3, [ ex("deadlift", n(8), L(60, 40, 80, 55, { note:"lưng phẳng, ~65% 1RM" })) ], { rest:90, label:"Thân sau" }) ],
    tips:["Chèo: chân → lưng → tay, trả về ngược lại", "Wall ball: hông thấp hơn gối mới tính"] },
  { id:"sk-sled", group:"skill", name:"Xe trượt đủ cự ly", level:"Trung bình", int:"Cao",
    goal:"Đẩy và kéo đúng 50 m mức tạ thi, chia lượt 12,5 m như race. Học nhịp nghỉ ở vạch thay vì dừng giữa lượt.",
    warm:W_ST, cool:C_ALL,
    parts:[ rounds(3, [ st("sled_push", m(50)), rest(60), st("sled_pull", m(50)) ], { rest:150 }) ],
    tips:["Đẩy: 4 lượt × 12,5 m, nghỉ ≤ 5 giây ở vạch", "Kéo: đứng trong ô, cấm ngồi"] },
  { id:"sk-wallball", group:"skill", name:"100 wall ball chia hiệp", level:"Trung bình", int:"Cao",
    goal:"Học chiến thuật chia hiệp cho 100 quả: 5 × 20 với nghỉ ngắn có kiểm soát, rồi một hiệp dài kiểm tra sức bền vai.",
    warm:W_ST, cool:C_ALL,
    parts:[ interval(5, [ st("wall_ball", n(20)) ], { rest:40 }), ft([ rest(120), st("wall_ball", n(30), { note:"không đặt bóng" }) ]) ],
    tips:["Bắt bóng là xuống squat luôn", "Thở ra khi ném, hít vào khi bóng rơi"] },
  { id:"sk-carry-lunge", group:"skill", name:"Sức nắm + lunge chuẩn", level:"Trung bình", int:"Vừa",
    goal:"Xách tạ và lunge bao cát là hai trạm \"mất phút\" vì tuột tạ và bị bắt lỗi. Buổi này xây sức nắm và lunge đúng chuẩn.",
    warm:W_ST, cool:C_ALL,
    parts:[ rounds(3, [ st("farmers_carry", m(100)), st("sandbag_lunge", m(25)), ex("dead_hang", s(40)) ], { rest:90 }) ],
    tips:["Đặt tạ xuống nghỉ 5 giây tốt hơn tuột tạ", "Bao trên HAI vai suốt trạm"] },

  { id:"tp-light", group:"skill", name:"Trạm nhẹ trước đua", level:"Mới", int:"Nhẹ",
    goal:"Tuần taper: chạm vào mọi kỹ năng với nửa khối lượng, giữ cường độ vừa. Kết thúc với cảm giác còn sức.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ st("skierg", m(500)), rest(60), st("sled_push", m(25)), rest(60), st("farmers_carry", m(100)) ]), interval(2, [ st("wall_ball", n(20)) ], { rest:60 }) ],
    tips:["Không làm tới mỏi — đây là buổi nhắc kỹ thuật"] },
  /* ---- ENGINE: EMOM / AMRAP ---- */
  { id:"en-emom-20", group:"engine", name:"EMOM 20 · 4 trạm xoay vòng", level:"Trung bình", int:"Cao",
    goal:"Mỗi phút một trạm, làm xong thì nghỉ tới hết phút. Rèn khả năng hồi sức nhanh giữa các nỗ lực ngắn — đúng nhịp race.",
    warm:W_ST, cool:C_ALL,
    parts:[ emom(20, [ st("skierg", cal(12)), st("wall_ball", n(15)), st("row", cal(14)), ex("burpee", n(10)) ]) ],
    tips:["Mỗi phút nên xong trong 35–45 giây", "Không xong kịp → giảm 20% số lần ở vòng sau"] },
  { id:"en-amrap-20", group:"engine", name:"AMRAP 20 · động cơ Hyrox", level:"Trung bình", int:"Cao",
    goal:"Tối đa vòng trong 20 phút: chạy 400 m, 15 wall ball, 20 m lunge bao cát. Giữ nhịp đều — vòng cuối phải nhanh bằng vòng đầu.",
    warm:W_RUN, cool:C_ALL,
    parts:[ amrap(20, [ run(400), st("wall_ball", n(15)), st("sandbag_lunge", m(20)) ]) ],
    tips:["Mục tiêu: 5–7 vòng (Open)", "Ghi số vòng để so lần sau"] },
  { id:"en-amrap-bw", group:"engine", name:"AMRAP 12 không dụng cụ", level:"Mới", int:"Vừa",
    goal:"Tập ở nhà hoặc khi phòng tập đông: burpee, squat, bật nhảy, hít đất — xây nền tim phổi và sức bền cơ.",
    warm:["3 phút bật nhảy nhẹ + xoay khớp", "10 squat chậm + 5 hít đất"], cool:C_ALL,
    parts:[ amrap(12, [ ex("burpee", n(8)), ex("air_squat", n(20)), ex("jumping_jack", n(30)), ex("push_up", n(10)) ]) ],
    tips:["Burpee: ngực chạm sàn mỗi lần", "Mục tiêu: 5+ vòng"] },
  /* ---- NGƯỠNG CHẠY ---- */
  { id:"th-6x400", group:"threshold", name:"Biến tốc 6 × 400 m", level:"Mới", int:"Cao",
    goal:"6 lần 400 m nhanh hơn pace race 10–15 giây/km, nghỉ đi bộ 90 giây. Lần cuối phải giữ được tốc độ như lần đầu.",
    warm:W_RUN, cool:C_RUN,
    parts:[ interval(6, [ run(400, { note:"nhanh hơn pace race" }) ], { rest:90 }) ],
    tips:["Tụt quá 5 giây so với lần đầu thì dừng"] },
  { id:"th-8x400", group:"threshold", name:"Biến tốc 8 × 400 m", level:"Trung bình", int:"Cao",
    goal:"Khối lượng tốc độ của giai đoạn chuyên biệt: 8 lần 400 m, nghỉ 75 giây — nâng trần tốc độ để pace race trở nên dễ thở.",
    warm:W_RUN, cool:C_RUN,
    parts:[ interval(8, [ run(400, { note:"pace 5 km" }) ], { rest:75 }) ],
    tips:["Giữ đều — chênh giữa các lần ≤ 3 giây"] },
  { id:"th-4x1k", group:"threshold", name:"4 × 1 km pace race", level:"Trung bình", int:"Cao",
    goal:"Khoá pace race: 4 lần 1 km đúng pace mục tiêu, nghỉ 2 phút. Cảm nhận nhịp này để không xuất phát quá nhanh ngày thi.",
    warm:W_RUN, cool:C_RUN,
    parts:[ interval(4, [ run(1000, { note:"đúng pace mục tiêu" }) ], { rest:120 }) ],
    tips:["Pace mục tiêu ≈ pace bán marathon", "Ghi từng km — app cập nhật pace gần nhất"] },
  { id:"th-tempo", group:"threshold", name:"Chạy tempo 25 phút", level:"Trung bình", int:"Vừa",
    goal:"25 phút ở mức \"khó nhưng nói được từng câu ngắn\" (RPE 6–7). Nâng ngưỡng lactate để pace race thấp tim hơn.",
    warm:W_RUN, cool:C_RUN,
    parts:[ ft([ runT(300, { name:"Chạy nhẹ" }), runT(1500, { name:"Chạy tempo", note:"RPE 6–7" }), runT(300, { name:"Chạy nhẹ" }) ]) ],
    tips:["Không nhìn pace — nghe hơi thở"] },
  { id:"th-z2", group:"threshold", name:"Chạy nền Zone 2 · 40 phút", level:"Mới", int:"Nhẹ",
    goal:"Nền sức bền quyết định thành tích Hyrox nhiều hơn sức mạnh. Chạy rất nhẹ, nói chuyện được cả câu dài.",
    warm:["Đi bộ nhanh 3 phút", "Xoay khớp cổ chân, gối, hông"], cool:C_RUN,
    parts:[ ft([ runT(2400, { name:"Chạy Zone 2", note:"nói được cả câu" }) ]) ],
    tips:["Đừng biến buổi này thành chạy nhanh"] },
  { id:"th-shake", group:"threshold", name:"Chạy nhẹ 20 phút + 4 lần tăng tốc", level:"Mới", int:"Nhẹ",
    goal:"Buổi giảm tải (taper): giữ cảm giác chân nhanh mà không mỏi — 20 phút nhẹ, 4 lần 20 giây tăng tốc.",
    warm:["Đi bộ 3 phút"], cool:C_RUN,
    parts:[ ft([ runT(1200, { name:"Chạy nhẹ" }) ]), interval(4, [ runT(20, { name:"Tăng tốc", note:"95% sức" }), ex("walk", s(40)) ]) ],
    tips:["Tăng tốc mượt, không nước rút hết sức"] },
  { id:"th-openers", group:"threshold", name:"Mở chân 4 × 400 m", level:"Mới", int:"Vừa",
    goal:"2–3 ngày trước đua: 4 lần 400 m ở pace race, nghỉ dài. Nhắc cơ thể nhịp thi mà không gây mỏi.",
    warm:W_RUN, cool:C_RUN,
    parts:[ interval(4, [ run(400, { note:"pace race" }) ], { rest:120 }) ],
    tips:["Kết thúc với cảm giác còn sức"] },
  { id:"rc-walk", group:"threshold", name:"Hồi phục chủ động", level:"Mới", int:"Nhẹ",
    goal:"Đi bộ + giãn cơ sau buổi nặng. Máu lưu thông giúp hồi phục nhanh hơn nằm nghỉ.",
    warm:["Không cần khởi động"], cool:["Giãn toàn thân 10 phút"],
    parts:[ ft([ ex("walk", s(1500), null, { note:"đi bộ nhanh vừa" }), ex("plank", s(30)), ex("air_squat", n(15), null, { note:"chậm, biên độ đủ" }) ]) ],
    tips:["Nhịp thở mũi suốt buổi"] },

  /* ---- SỨC MẠNH HYROX ---- */
  { id:"st-legs", group:"strength", name:"Sức mạnh chân cho xe trượt", level:"Trung bình", int:"Vừa",
    goal:"Squat nặng + lunge + đẩy xe: lực đạp chân là thứ quyết định trạm 2 và 7. Nghỉ đủ để mỗi hiệp chất lượng.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(4, [ ex("back_squat", n(6), L(70, 45, 90, 60, { note:"~75% 1RM" })) ], { rest:150, label:"Squat nặng" }),
      rounds(3, [ ex("lunge", m(20), L(16, 10, 22, 14, { pair:true })) ], { rest:90, label:"Lunge tạ đơn" }),
      rounds(3, [ st("sled_push", m(25)) ], { rest:120, label:"Đẩy xe" }) ],
    tips:["Squat: 2 giây xuống, đứng lên dứt khoát"] },
  { id:"st-post", group:"strength", name:"Thân sau + sức nắm", level:"Trung bình", int:"Vừa",
    goal:"Deadlift, swing, xách tạ, treo xà — chuỗi sau và cẳng tay cho kéo xe, chèo và xách tạ.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(4, [ ex("deadlift", n(5), L(90, 60, 120, 80, { note:"~80% 1RM" })) ], { rest:150, label:"Deadlift" }),
      rounds(3, [ ex("kb_swing", n(20), L(24, 16, 32, 20)), st("farmers_carry", m(50)), ex("dead_hang", s(40)) ], { rest:90, label:"Mạch sức nắm" }) ],
    tips:["Swing: lực từ hông, tay chỉ dẫn hướng"] },
  { id:"st-push", group:"strength", name:"Đẩy + thân giữa vững", level:"Mới", int:"Vừa",
    goal:"Thruster, hít đất, plank, wall ball — vai và thân giữa chịu được 100 quả bóng cuối race.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(4, [ ex("thruster", n(12), L(15, 10, 20, 12.5, { pair:true })), ex("push_up", n(12)), ex("plank", s(45)) ], { rest:90 }),
      ft([ st("wall_ball", n(40), { note:"không đặt bóng nếu được" }) ]) ],
    tips:["Thruster liền nhịp: squat bật lên đẩy tạ"] },
  { id:"st-circuit", group:"strength", name:"Mạch sức mạnh toàn thân", level:"Nâng cao", int:"Cao",
    goal:"Goblet squat, lunge bao cát, kéo xe, hít đất — 4 vòng sức mạnh-bền đúng các mẫu vận động của Hyrox.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(4, [ ex("goblet_squat", n(12), L(24, 16, 32, 20)), st("sandbag_lunge", m(20)), st("sled_pull", m(25)), ex("push_up", n(12)) ], { rest:120 }) ],
    tips:["Giữ kỹ thuật dù mỏi — giảm tạ trước khi gãy form"] },

  /* ---- ROXZONE / CHUYỂN TRẠM ---- */
  { id:"rx-transitions", group:"roxzone", name:"Chuyển trạm không đứng thở", level:"Trung bình", int:"Cao",
    goal:"Roxzone tính giờ riêng và ngốn 5–8 phút cả race. Chạy 200 m → vào trạm ngay → ra chạy tiếp, không dừng ở cửa trạm.",
    warm:W_RUN, cool:C_RUN,
    parts:[ rounds(5, [ run(200), st("wall_ball", n(10)), run(200), ex("burpee", n(6)) ], { rest:60 }) ],
    tips:["Đi bộ nhanh còn hơn đứng thở"] },
  { id:"rx-in-out", group:"roxzone", name:"Vào – ra trạm: 4 vòng", level:"Trung bình", int:"Cao",
    goal:"Chạy 400 m vào máy chèo 250 m, chạy 400 m vào xách tạ 50 m. Tập bước đầu tiên ra khỏi trạm thật nhanh.",
    warm:W_RUN, cool:C_RUN,
    parts:[ rounds(4, [ run(400), st("row", m(250)), run(400), st("farmers_carry", m(50)) ]) ],
    tips:["Rời máy chèo: đứng dậy, 3 bước chạy ngay"] },
  { id:"rx-pace-lock", group:"roxzone", name:"Khoá pace sau trạm", level:"Nâng cao", int:"Cao",
    goal:"15 wall ball rồi chạy 300 m đúng pace race — học giữ pace khi tim còn cao, không bù bằng chạy nhanh rồi gục.",
    warm:W_RUN, cool:C_RUN,
    parts:[ interval(6, [ st("wall_ball", n(15)), run(300, { note:"pace race" }) ], { rest:60 }) ],
    tips:["300 m pace 5:00/km ≈ 1:30"] },

  /* ---- MÔ PHỎNG 1/4 – 1/2 RACE ---- */
  { id:"sim-q1", group:"sim", name:"1/4 race đầu · 2 km + 2 trạm", level:"Mới", int:"Cao",
    goal:"Hai km đầu và hai trạm đầu ở mức tạ thi: SkiErg và đẩy xe. Tập xuất phát có kiểm soát.",
    warm:W_ST, cool:C_RUN,
    parts:[ ft([ run(1000), st("skierg", m(1000)), run(1000), st("sled_push", m(50)) ]) ],
    tips:["Km 1 chậm hơn pace race 5 giây"] },
  { id:"sim-q4", group:"sim", name:"1/4 race cuối · 2 km + 2 trạm", level:"Trung bình", int:"Rất cao",
    goal:"Hai km cuối và hai trạm nặng nhất: lunge bao cát, wall ball. Làm khi đã mỏi (sau buổi chạy nhẹ) để giống race.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), st("sandbag_lunge", m(100)), run(1000), st("wall_ball", n(100)) ]) ],
    tips:["Wall ball: chia 25-25-20-15-15"] },
  { id:"sim-half-a", group:"sim", name:"Nửa đầu race · 4 km + 4 trạm", level:"Nâng cao", int:"Rất cao",
    goal:"Mô phỏng trạm 1–4 đủ cự ly, mức tạ thi. Làm mỗi 2–3 tuần ở giai đoạn chuyên biệt để chốt chiến thuật pace.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), st("skierg", m(1000)), run(1000), st("sled_push", m(50)), run(1000), st("sled_pull", m(50)), run(1000), st("burpee_broad_jump", m(80)) ]) ],
    tips:["So split với buổi trước — chạy 4 đừng tụt quá 15%"] },
  { id:"sim-half-b", group:"sim", name:"Nửa sau race · 4 km + 4 trạm", level:"Nâng cao", int:"Rất cao",
    goal:"Mô phỏng trạm 5–8: chèo, xách tạ, lunge, wall ball — nửa race quyết định thành tích.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), st("row", m(1000)), run(1000), st("farmers_carry", m(200)), run(1000), st("sandbag_lunge", m(100)), run(1000), st("wall_ball", n(100)) ]) ],
    tips:["Chèo như trạm hồi sức, không dốc sức"] },
  { id:"sim-full", group:"sim", name:"Mô phỏng race đủ · 8 km + 8 trạm", level:"Nâng cao", int:"Rất cao",
    goal:"Một lần duy nhất, cách ngày thi 3–4 tuần: đủ 8 km + 8 trạm theo đúng thứ tự. Cần 3–5 ngày hồi phục sau đó.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), st("skierg", m(1000)), run(1000), st("sled_push", m(50)), run(1000), st("sled_pull", m(50)), run(1000), st("burpee_broad_jump", m(80)),
      run(1000), st("row", m(1000)), run(1000), st("farmers_carry", m(200)), run(1000), st("sandbag_lunge", m(100)), run(1000), st("wall_ball", n(100)) ]) ],
    tips:["Có thể dùng \"Mô phỏng race\" trên trang chủ để đo cả roxzone"] },


  /* ---- T5: KHÔNG CÓ MÁY — chỉ tạ đơn, bóng slam, dây chun, thân người ---- */
  { id:"nm-ski", group:"nomach", name:"SkiErg không máy · slam + dây chun", level:"Mới", int:"Cao",
    goal:"Thay SkiErg bằng hai bài cùng mẫu kéo: ném bóng slam (gập hông dồn trọng lượng) và kéo dây chun kiểu ski (gập khuỷu rồi gập hông), xen chạy ngắn như race.",
    warm:["3 phút chạy nhẹ + xoay vai", "10 slam nhẹ + 10 kéo dây chun chậm", "5 gập hông tay không (good morning)"], cool:C_ALL,
    parts:[ rounds(4, [ ex("slam_ball", n(20), L(9, 6, 10, 8, { note:"bóng slam" })), ex("band_ski_pull", n(30)), run(400) ], { rest:60 }) ],
    tips:["Slam: vươn cao + kiễng chân rồi mới đập", "Dây chun: tay kết thúc sát đùi, hồi chậm hơn kéo"] },
  { id:"nm-row", group:"nomach", name:"Chèo không máy · row tạ đơn + chạy", level:"Mới", int:"Vừa",
    goal:"Thay máy chèo bằng row tạ đơn cúi người — cùng nhóm cơ lưng, tay trước, thân sau — xen chạy 400 m để giữ phần tim mạch của trạm chèo.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(5, [ ex("db_row", n(15), L(17.5, 10, 22.5, 15, { pair:true })), run(400), ex("burpee", n(8)) ], { rest:60 }) ],
    tips:["Lưng phẳng, gập hông ~45°", "Kéo tạ về hông, không giật thân"] },
  { id:"nm-sled", group:"nomach", name:"Chân xe trượt không máy · đẩy đĩa + lunge", level:"Trung bình", int:"Cao",
    goal:"Đẩy đĩa tạ trên khăn (hoặc tạ đơn trên khăn) thay xe đẩy, lunge tạ đơn thay đoạn chân nặng — tập chạy lại khi đùi đã mỏi.",
    warm:W_ST, cool:C_RUN,
    parts:[ rounds(4, [ ex("plate_push", m(12.5), L(25, 20, 25, 20, { note:"đĩa / tạ đơn trên khăn" })), ex("lunge", m(20), L(10, 7.5, 12.5, 10, { pair:true })), run(400) ], { rest:90 }) ],
    tips:["Đẩy: thân nghiêng, bước ngắn bằng mũi chân", "Không có sàn trơn: đẩy tường 20 giây"] },
  { id:"nm-amrap", group:"nomach", name:"AMRAP 16 không máy", level:"Trung bình", int:"Cao",
    goal:"Động cơ Hyrox chỉ với bóng, dây chun và thân người: chạy, slam, kéo dây kiểu ski, burpee — giữ nhịp đều như race.",
    warm:W_RUN, cool:C_ALL,
    parts:[ amrap(16, [ run(200), ex("slam_ball", n(12), L(9, 6, 10, 8, { note:"bóng slam" })), ex("band_ski_pull", n(20)), ex("burpee", n(8)) ]) ],
    tips:["Mục tiêu: 6+ vòng", "Ghi số vòng để so lần sau"] },
  { id:"nm-emom", group:"nomach", name:"EMOM 20 không máy", level:"Trung bình", int:"Cao",
    goal:"Mỗi phút một bài thay thế trạm: slam (SkiErg), row tạ đơn (chèo), đẩy đĩa (xe đẩy), kéo dây chun — hồi sức nhanh giữa các nỗ lực ngắn.",
    warm:W_ST, cool:C_ALL,
    parts:[ emom(20, [ ex("slam_ball", n(15), L(9, 6, 10, 8, { note:"bóng slam" })), ex("db_row", n(15), L(17.5, 10, 22.5, 15, { pair:true })), ex("plate_push", m(12.5), L(25, 20, 25, 20, { note:"đĩa / tạ đơn trên khăn" })), ex("band_ski_pull", n(25)) ]) ],
    tips:["Mỗi phút xong trong 35–45 giây", "Không kịp → giảm 20% số lần"] },
  { id:"nm-strength", group:"nomach", name:"Sức mạnh tạ đơn cho Hyrox", level:"Mới", int:"Vừa",
    goal:"Một đôi tạ đơn là đủ: row, thruster, lunge, plank — nền sức mạnh cho kéo xe, wall ball và lunge bao cát khi phòng tập thiếu dụng cụ.",
    warm:W_STR, cool:C_ALL,
    parts:[ rounds(4, [ ex("db_row", n(12), L(20, 12.5, 25, 15, { pair:true })), ex("thruster", n(10), L(12.5, 7.5, 15, 10, { pair:true })), ex("lunge", m(20), L(12.5, 7.5, 15, 10, { pair:true })), ex("plank", s(40)) ], { rest:90 }) ],
    tips:["Tạ vừa sức: còn 2 lần trong bình", "Thruster: đẩy tạ bằng lực chân"] },
  { id:"nm-sim-half", group:"nomach", name:"Mô phỏng nửa race không máy · 4 km", level:"Nâng cao", int:"Rất cao",
    goal:"Mô phỏng trạm 1–4 không cần máy: slam thay SkiErg, đẩy đĩa thay đẩy xe, row tạ đơn nặng thay kéo xe, burpee bật xa — đủ 4 km chạy xen kẽ.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), ex("slam_ball", n(100), L(9, 6, 10, 8, { note:"bóng slam" })), run(1000), ex("plate_push", m(50), L(25, 20, 25, 20, { note:"đĩa / tạ đơn trên khăn" })),
      run(1000), ex("db_row", n(40), L(22.5, 15, 27.5, 17.5, { pair:true, note:"nặng" })), run(1000), st("burpee_broad_jump", m(80)) ]) ],
    tips:["Slam chia 25-25-25-25", "So split với buổi mô phỏng có máy"] },
  { id:"nm-sim-full", group:"nomach", name:"Mô phỏng race không máy · 8 km + 8 trạm thay thế", level:"Nâng cao", int:"Rất cao",
    goal:"Race đủ 8 km với 8 trạm thay thế chỉ dùng tạ đơn, bóng và thân người — đúng thứ tự thi. Một lần, cách ngày thi 3–4 tuần.",
    warm:W_ST, cool:C_ALL,
    parts:[ ft([ run(1000), ex("slam_ball", n(100), L(9, 6, 10, 8, { note:"bóng slam" })), run(1000), ex("plate_push", m(50), L(25, 20, 25, 20, { note:"đĩa / tạ đơn trên khăn" })),
      run(1000), ex("db_row", n(40), L(22.5, 15, 27.5, 17.5, { pair:true, note:"nặng" })), run(1000), st("burpee_broad_jump", m(80)),
      run(1000), ex("db_row", n(65), L(15, 10, 17.5, 12.5, { pair:true })), run(1000), st("farmers_carry", m(200), { note:"2 tạ đơn" }),
      run(1000), ex("lunge", m(100), L(10, 7.5, 12.5, 10, { pair:true })), run(1000), ex("thruster", n(100), L(10, 7.5, 12.5, 10, { pair:true })) ]) ],
    tips:["Ghi split từng km như race thật", "Cần 3–5 ngày hồi phục sau buổi"] },

  /* ---- BÀI KIỂM TRA (cập nhật PB + dự đoán) ---- */
  { id:"t-1k", group:"test", name:"Kiểm tra chạy 1 km", level:"Mới", int:"Cao", test:{ kind:"run", m:1000 },
    goal:"Chạy 1 km hết sức có kiểm soát. Kết quả thành \"pace 1 km gần nhất\" trên trang chủ và dùng để dự đoán thời gian thi.",
    warm:W_RUN, cool:C_RUN, parts:[ ft([ run(1000, { note:"hết sức có kiểm soát" }) ]) ], tips:["Khởi động kỹ, 2 lần tăng tốc 100 m"] },
  { id:"t-5k", group:"test", name:"Kiểm tra chạy 5 km", level:"Trung bình", int:"Cao", test:{ kind:"run", m:5000 },
    goal:"Bài kiểm tra sức bền chuẩn ở tuần 1 và giữa giáo án. Pace 5 km cập nhật pace chạy của bạn.",
    warm:W_RUN, cool:C_RUN, parts:[ ft([ run(5000, { note:"đều sức, km cuối nhanh nhất" }) ]) ], tips:["Chia đều: 5 km chênh nhau ≤ 10 giây"] },
  { id:"t-ski", group:"test", name:"Kiểm tra 1000 m SkiErg", level:"Mới", int:"Cao", test:{ kind:"station", key:"skierg" },
    goal:"1000 m SkiErg hết sức. Ghi PB trạm 1 — trạm này chênh rất ít giữa người nhanh và chậm, đừng dốc sức ngày thi.",
    warm:W_ST, cool:C_ALL, parts:[ ft([ st("skierg", m(1000)) ]) ], tips:["500 m đầu giữ pace, 500 m sau tăng dần"] },
  { id:"t-row", group:"test", name:"Kiểm tra 1000 m chèo", level:"Mới", int:"Cao", test:{ kind:"station", key:"row" },
    goal:"1000 m chèo hết sức, damper 6. Ghi PB trạm 5.",
    warm:W_ST, cool:C_ALL, parts:[ ft([ st("row", m(1000)) ]) ], tips:["Nhịp 28–32 khi kiểm tra"] },
  { id:"t-wb", group:"test", name:"Kiểm tra 100 wall ball", level:"Trung bình", int:"Cao", test:{ kind:"station", key:"wall_ball" },
    goal:"100 quả wall ball đúng mức tạ hạng thi, tính giờ. Ghi PB trạm 8.",
    warm:W_ST, cool:C_ALL, parts:[ ft([ st("wall_ball", n(100)) ]) ], tips:["Chia hiệp từ đầu, đừng ném tới kiệt"] },
  { id:"t-bbj", group:"test", name:"Kiểm tra 80 m burpee bật xa", level:"Trung bình", int:"Cao", test:{ kind:"station", key:"burpee_broad_jump" },
    goal:"80 m burpee bật xa đúng chuẩn (ngực chạm sàn, hai chân song song). Ghi PB trạm 4.",
    warm:W_ST, cool:C_ALL, parts:[ ft([ st("burpee_broad_jump", m(80)) ]) ], tips:["Nhịp đều, không bật quá xa"] },
  { id:"t-farmers", group:"test", name:"Kiểm tra 200 m xách tạ", level:"Mới", int:"Vừa", test:{ kind:"station", key:"farmers_carry" },
    goal:"200 m xách tạ mức thi. Ghi PB trạm 6 — và biết mình phải đặt tạ xuống mấy lần.",
    warm:W_ST, cool:C_ALL, parts:[ ft([ st("farmers_carry", m(200)) ]) ], tips:["Bước ngắn, nhanh; vai kéo ra sau"] },
];

const byId = id=> LIST.find(x=> x.id === id) || null;
const exInfo = key=> STATION_KEYS.includes(key) ? { vi: ST_VI[key], en: ST_EN[key], anim:key, hx: ST_HX[key] } : (EX[key] || null);
/* M (01/12): ảnh bài của MỘT khối (màn giới thiệu buổi) — CÙNG nguồn với kho bài / chi tiết / giáo án (exdb.js fkThumbFor + FKHyroxEx.mediaFor):
   trạm / bài kho Hyrox → ảnh bìa 3D TapEasy (hoặc ảnh đúng bài khi không có 3D); bài Gym → ảnh bài Gym; bài chỉ có trong khối (squat tay không,
   bật nhảy dang tay, xe đạp gió, chạy) → 3D TapEasy theo m3d. Không có ảnh ĐÚNG bài → "" (giữ chấm màu như trước, KHÔNG mượn ảnh bài khác). */
function blockThumb(key){
  try{
    const E = G.FKHyroxEx, e = exInfo(key) || {}, W = G;
    if(key === "rest") return "";
    /* M3 (02/12): khối Burpee (ghi lịch sử vào bài Gym "burpee") dùng ảnh burpee RIÊNG của Hyrox — ảnh Gym dùng chung dính cột biển trạm sau lưng */
    if(key === "burpee" && E && E.mediaOfAct){ const m = E.mediaOfAct("burpee"); if(m) return m.small; }
    const hx =e.hx || (key === "run" ? "hx-run-1k" : "");
    if(hx && H() && H().makeItem && typeof W.fkThumbFor === "function"){ const t = W.fkThumbFor(H().makeItem(hx)); return t && t.kind !== "neutral" ? (t.small || t.src) : ""; }
    if(e.gym && typeof W.fkThumbFor === "function"){ const t = W.fkThumbFor(e.gym); return t && t.kind !== "neutral" ? (t.small || t.src) : ""; }
    if(e.m3d && E && E.mediaOfAct){ const m = E.mediaOfAct(e.m3d); return m ? m.small : ""; }
  }catch(err){}
  return "";
}

/* ---------- mức tạ theo hạng ---------- */
function tierKey(division, gender){ const f = gender === "female"; return division === "pro" ? (f ? "pf" : "pm") : (f ? "of" : "om"); }
const vn = x=> String(x).replace(".", ",");
/** {kg, text, note} hoặc null — "race" lấy đúng mức tạ thi đấu của hạng */
function loadFor(block, division, gender){
  const ld = block && block.load; if(!ld) return null;
  if(ld === "race"){
    const sp = H() && H().stationSpec ? H().stationSpec(block.key, division, gender) : null;
    return sp && sp.loadKg ? { kg: sp.loadKg, text: sp.loadText.replace(" (cả xe)", " cả xe") } : null;
  }
  const kg = Number(ld[tierKey(division, gender)]); if(!(kg > 0)) return null;
  return { kg, text: (ld.pair ? `2 × ${vn(kg)} kg` : `${vn(kg)} kg`) + (ld.note ? ` · ${ld.note}` : ""), note: ld.note || "" };
}
function blockName(b){ if(b.name) return b.name; const e = exInfo(b.key); return e ? e.vi : b.key === "rest" ? "Nghỉ" : b.key; }
/* S (07/12, v113) — VIDEO HƯỚNG DẪN YouTube cho khối buổi tập / trạm thi thử / buổi đề xuất: dùng ĐÚNG thành phần Gym (guide-links.js FKYT):
   có ID đã kiểm oEmbed → khối "Video hướng dẫn kỹ thuật · 2 góc quay" (FKYT.stripHTML, phát nhúng youtube-nocookie khi chạm);
   chưa có → nút "Xem video trên YouTube" tìm theo tên tiếng Anh (FKYT.button). Không bịa ID.
   videoRef(type, key, name, ctx) → { yt, name, hx, en }: type "station" | "run" | "exercise"; ctx "race" → chạy = chạy sau trạm (compromised running). */
const VID_GYM = { air_squat:"bwsquat" };   // squat tay không = bài Gym "Squat thể trọng" (2 góc đã kiểm) — cùng động tác, cùng dụng cụ
function videoRef(type, key, name, ctx){
  const E = G.FKHyroxEx, Y = G.FKYT; key = String(key || ""); type = String(type || "");
  let hx = "", gym = "", vi = "", en = "";
  if(type === "run" || key === "run"){ hx = ctx === "race" ? "hx-run-comp" : "hx-run-1k"; vi = ctx === "race" ? "Chạy sau trạm" : "Chạy"; en = ctx === "race" ? "HYROX Compromised Running" : "HYROX Running Technique"; }
  else { const e = exInfo(key); if(e){ hx = e.hx || ""; gym = e.gym || VID_GYM[key] || ""; vi = e.vi; en = e.en; } else { vi = String(name || key); } }
  let yt = "";
  try{ if(hx && E && E.ytKey) yt = E.ytKey(hx) || ""; }catch(e){ yt = ""; }
  try{ if(yt && Y && Y.idsFor && !Y.idsFor(yt).length) yt = ""; if(!yt && gym && Y && Y.idsFor && Y.idsFor(gym).length) yt = gym; }catch(e){ yt = ""; }
  const nm = en && en !== vi ? vi + " (" + en + ")" : (vi || en);
  return { yt, name: nm, hx, en, vi };
}
/** HTML khối video (giống chi tiết bài Gym): 2 góc quay nếu có ID, không thì nút tìm YouTube; "" khi app chưa nạp guide-links.js */
function videoHTML(ref){
  const Y = G.FKYT; if(!ref || !Y) return "";
  try{ return (ref.yt && Y.stripHTML ? Y.stripHTML(ref.yt, ref.name) : "") || (Y.button ? Y.button(ref.name, "hx-vid-search") : ""); }catch(e){ return ""; }
}
/** các khối CHÍNH của một buổi (bỏ nghỉ, không trùng, tối đa n) → [{ type, key, ref }] — dùng cho thẻ đề xuất AI */
function videoRefsOf(x, n){
  const out = [], seen = {};
  ((x && x.parts) || []).forEach(p=> (p.blocks || []).forEach(b=>{ if(b.type === "rest") return; const k = (b.type === "run" ? "run" : b.key); if(seen[k]) return; seen[k] = 1; out.push({ type: b.type, key: k, ref: videoRef(b.type, k, blockName(b)) }); }));
  return out.slice(0, n || 4);
}
/** điền tên + mức tạ theo hạng cho máy trạng thái (compile · opts.fill) */
function filler(division, gender){
  return b=>{ const ld = loadFor(b, division, gender), e = exInfo(b.key);
    return Object.assign({}, b, { name: blockName(b), en: e ? e.en : "", anim: b.type === "rest" ? "rest" : (e ? e.anim : null), load: ld }); };
}

/* ---------- kiểm tra hợp lệ (test 136) ---------- */
function validate(){
  const bad = [], tiers = ["om", "of", "pm", "pf"];
  const ids = new Set();
  LIST.forEach(x=>{
    if(ids.has(x.id)) bad.push(x.id + ": trùng id"); ids.add(x.id);
    if(!GROUPS.some(g=> g.id === x.group)) bad.push(x.id + ": nhóm lạ");
    if(!x.name || !x.goal || !x.int || !x.level || !Array.isArray(x.warm) || !Array.isArray(x.cool) || !x.parts || !x.parts.length) bad.push(x.id + ": thiếu trường");
    x.parts.forEach((p, pi)=> (p.blocks || []).forEach((b, bi)=>{
      const at = `${x.id}[${pi}.${bi}]`;
      if(!["run", "station", "exercise", "rest"].includes(b.type)) bad.push(at + ": type");
      if(b.type === "station" && !STATION_KEYS.includes(b.key)) bad.push(at + ": khoá trạm " + b.key);
      if(b.type === "exercise" && !EX[b.key]) bad.push(at + ": khoá bài " + b.key);
      if(b.type === "run" && b.key !== "run") bad.push(at + ": khoá chạy");
      const t = b.target || {}, k = Object.keys(t).filter(z=> z !== "ladder");
      if(!(k.length === 1 && ["m", "reps", "sec", "cal"].includes(k[0]) && t[k[0]] > 0) && !(p.kind === "ladder" && t.ladder)) bad.push(at + ": mục tiêu");
      if(b.load){
        if(b.load === "race"){ if(!LOADED[b.key]) bad.push(at + ": load race cho trạm không tạ"); }
        else if(!tiers.every(z=> Number(b.load[z]) > 0)) bad.push(at + ": thiếu mức tạ 4 hạng");
      } else if(LOADED[b.key]) bad.push(at + ": trạm có tạ nhưng thiếu load");
    }));
  });
  return bad;
}

/* ---------- cấu trúc / ước lượng ---------- */
const PEN = { ft:"Lần lượt", rounds:"vòng", interval:"lần", emom:"EMOM", amrap:"AMRAP", ladder:"Thang" };
function partLabel(p){
  if(p.kind === "rounds") return `${p.rounds} vòng${p.rest ? ` · nghỉ ${secTxt(p.rest)}` : ""}`;
  if(p.kind === "interval") return `${p.rounds} lần${p.rest ? ` · nghỉ ${secTxt(p.rest)}` : ""}`;
  if(p.kind === "emom") return `EMOM ${p.minutes} phút`;
  if(p.kind === "amrap") return `AMRAP ${p.minutes} phút`;
  if(p.kind === "ladder") return `Thang ${(p.rungs || []).join("-")}`;
  return "Làm liên tục";
}
function secTxt(sec){ return sec >= 60 ? (sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : `${sec / 60} phút`) : `${sec} giây`; }
function core(){ return G.FKHyroxWorkoutCore || null; }
/** các bước đã trải (cần hyrox-workout-core.js; chưa nạp → ước lượng thô theo khối) */
function stepsOf(x, division, gender){
  const C = core(); const p = H() ? H().getProfile() : { division:"open", gender:"male" };
  if(C) return C.compile(x, { fill: filler(division || p.division, gender || p.gender) });
  return roughSteps(x);
}
/* bản rút gọn của compile() để vẽ dải chặng khi lõi chưa nạp (thẻ kho buổi tập) — chỉ cần loại + thời lượng ước */
const SPM = { plate_push:1.5, rope_pull:4.5, run:0.33, skierg:0.27, row:0.26, sled_push:3.4, sled_pull:5.2, burpee_broad_jump:3.8, farmers_carry:0.75, sandbag_lunge:2.9, walk:0.8, lunge:2.6, treadmill_push:3.2, goblet_carry:0.8 };
function estB(b){ const t = b.target || {}; if(t.sec) return t.sec; if(t.m) return t.m * (SPM[b.key] || 1.2); if(t.cal) return t.cal * 4.2; if(t.reps) return t.reps * (b.key === "wall_ball" ? 3.2 : 2.5); return 60; }
function roughSteps(x){
  const out = [];
  (x.parts || []).forEach((p, pi)=>{
    const B = p.blocks || [];
    const push = (b, o)=> out.push(Object.assign({ t: b.type === "rest" ? "rest" : "work", bt: b.type, key: b.key, sec: estB(b), part: pi }, o || {}));
    if(p.kind === "emom"){ for(let r = 0; r < p.minutes; r++){ const b = B[r % B.length]; push(b, { sec:60 }); } }
    else if(p.kind === "amrap"){ push(B[0], { sec: p.minutes * 60, amrap:true }); }
    else if(p.kind === "ladder"){ (p.rungs || [1]).forEach(v=> B.forEach(b=> push(b, { sec: estB(Object.assign({}, b, { target: b.target && b.target.ladder ? { reps:v } : b.target })) }))); }
    else { const N = p.kind === "ft" ? 1 : p.rounds; for(let r = 1; r <= N; r++){ B.forEach(b=> push(b)); if(p.rest && r < N) push(rest(p.rest)); } }
    if(p.restAfter) push(rest(p.restAfter));
  });
  return out;
}
const stepSec = s=> s.sec != null ? s.sec : (core() ? core().estStep(s, H() ? H().getProfile().runPaceSec : 0) : 60);
function estimateSec(x){ return Math.round(stepsOf(x).reduce((a, s)=> a + stepSec(s), 0)); }
/** loại màu của một bước trong dải chặng */
const segType = s=> s.t === "rest" ? "rest" : s.bt === "run" ? "run" : s.bt === "station" ? "station" : "exercise";
/** dải chặng: các đoạn tỉ lệ thời gian ước; gộp đoạn liền kề cùng loại cho gọn (thẻ thu nhỏ) */
function stripHTML(x, o){
  o = o || {};
  const S = Array.isArray(x) ? x : stepsOf(x), segs = [];
  S.forEach((s, i)=>{ const t = segType(s), w = Math.max(4, stepSec(s)); const last = segs[segs.length - 1];
    if(o.merge && last && last.t === t) last.w += w; else segs.push({ t, w, i, amrap: s.mode === "amrap" || s.amrap }); });
  const all = segs.reduce((a, g)=> a + g.w, 0) || 1;
  return `<div class="hxs-strip${o.big ? " is-big" : ""}" aria-hidden="true">${segs.map(g=> `<i class="hxs-seg is-${g.t}${g.amrap ? " is-amrap" : ""}" data-seg="${g.i}" style="flex-grow:${(g.w / all * 1000).toFixed(0)}"></i>`).join("")}</div>`;
}
/* UI-D2 (12/12/2026): chú thích dải chặng THEO ĐÚNG loại khối có trong buổi (trước: luôn đủ 4 mục → "Chạy" hiện ở buổi không có khối chạy).
   steps = các bước đã dựng (compile / roughSteps) của chính buổi đang xem; không truyền → đủ 4 mục (chú thích chung của Kho nhiều buổi). */
const LEGEND = [["run", "Chạy"], ["station", "Trạm"], ["exercise", "Bài bổ trợ"], ["rest", "Nghỉ"]];
function legendTypes(steps){ if(!Array.isArray(steps)) return LEGEND.map(z=> z[0]); const has = {}; steps.forEach(s=> has[segType(s)] = 1); return LEGEND.map(z=> z[0]).filter(t=> has[t]); }
function legendHTML(steps){ const T = legendTypes(steps); return T.length ? `<div class="hxs-legend">${LEGEND.filter(z=> T.includes(z[0])).map(z=> `<span><i class="is-${z[0]}"></i>${z[1]}</span>`).join("")}</div>` : ""; }
/* UI-D2: viên cấu trúc của thẻ buổi — các phần CÙNG kiểu nhưng khác số (phần 1 "2 vòng", phần 2 "3 vòng") gộp thành MỘT viên khoảng "2–3 vòng"
   (trước: 2 viên "2 vòng" + "3 vòng" cạnh nhau, đọc như hai lựa chọn). Số vòng của từng phần vẫn ở viên của phần đó trong màn giới thiệu buổi. */
function structChips(x){
  const out = [], byKind = {};
  (x.parts || []).forEach(p=>{
    const k = p.kind, v = k === "rounds" || k === "interval" ? p.rounds : k === "emom" || k === "amrap" ? p.minutes : null;
    if(v != null){ const g = byKind[k]; if(g){ g.min = Math.min(g.min, v); g.max = Math.max(g.max, v); } else out.push(byKind[k] = { kind:k, min:v, max:v }); return; }
    const l = partLabel(p); if(!out.some(g=> g.label === l)) out.push({ label:l });
  });
  const r = g=> g.min === g.max ? String(g.min) : `${g.min}–${g.max}`;
  return out.map(g=> g.label || (g.kind === "rounds" ? `${r(g)} vòng` : g.kind === "interval" ? `${r(g)} lần` : g.kind === "emom" ? `EMOM ${r(g)} phút` : `AMRAP ${r(g)} phút`)).slice(0, 3);
}
const groupOf = id=> GROUPS.find(g=> g.id === id) || GROUPS[0];
/** thời lượng hiển thị (phút): ước lượng thật từ các bước + 10 phút khởi động/thả lỏng, làm tròn 5 */
/* v115 (QA Q4d): MỘT hàm cho mọi nơi hiện "~phút" của buổi (thẻ ngày, lịch tuần, kho buổi, giới thiệu buổi, AI) — trước: giới thiệu buổi chỉ tính phần
   chính (~22) còn thẻ ngoài +10′ khởi động/thả lỏng (~30). steps (tuỳ chọn) = các bước đã dựng của CHÍNH lần chơi (bài thay thế, hạng). */
const WARM_COOL_MIN = 10;
function minutesOf(x, steps){
  const sec = Array.isArray(steps) ? Math.round(steps.reduce((a, s)=> a + stepSec(s), 0)) : estimateSec(x);
  return Math.max(15, Math.round((sec / 60 + WARM_COOL_MIN) / 5) * 5);
}

/* ---------- giáo án: buổi → danh sách bài của ngày tập (lịch tuần, màn Tập luyện, lịch sử Gym dùng chung) ---------- */
const tgtTxt = t=> t.m ? (t.m >= 1000 && t.m % 1000 === 0 ? `${t.m / 1000} km` : `${vn(t.m)} m`) : t.reps ? `${t.reps} lần` : t.cal ? `${t.cal} cal` : t.sec ? (t.sec >= 60 ? `${Math.round(t.sec / 60)} phút` : `${t.sec} giây`) : "";
function runHx(b, x){
  const t = b.target || {};
  if(x.group === "roxzone") return "hx-roxzone";
  if(t.sec) return t.sec >= 1800 ? "hx-run-z2" : "hx-run-tempo";
  if(x.group === "comp" && t.m >= 1000) return "hx-run-comp";
  return t.m >= 1000 ? "hx-run-1k" : "hx-run-interval";
}
/** [{hx|gym, sets, reps, restSec}] — một mục cho mỗi bài khác nhau, số hiệp = số lần xuất hiện trong buổi */
function planEx(x){
  const out = [], idx = {};
  (x.parts || []).forEach(p=>{
    const B = p.blocks || [];
    const times = b=> p.kind === "rounds" || p.kind === "interval" ? (p.rounds || 1) : p.kind === "ladder" ? (p.rungs || [1]).length
      : p.kind === "emom" ? B.reduce((a, z, i)=> a + (z === b ? Math.ceil((p.minutes - i) / B.length) : 0), 0) : 1;
    B.forEach(b=>{
      if(b.type === "rest") return;
      let id = null, kind = "hx";
      if(b.type === "run") id = runHx(b, x);
      else if(b.type === "station") id = ST_HX[b.key];
      else { const e = EX[b.key]; if(e && e.hx) id = e.hx; else if(e && e.gym){ id = e.gym; kind = "gym"; } }
      if(!id) return;
      const k = kind + ":" + id, n = Math.max(1, times(b));
      if(idx[k] != null){ out[idx[k]].sets += n; return; }
      idx[k] = out.length;
      const t = b.target && b.target.ladder ? { reps: (p.rungs || [1])[0] } : (b.target || {});
      out.push({ [kind]: id, sets:n, reps: tgtTxt(t) || "—", restSec: p.rest || 0 });
    });
  });
  return out;
}

/* =========================== GIAO DIỆN: KHO BUỔI TẬP ===========================
   Mục trên màn Tập luyện Hyrox (dưới thẻ "Buổi hôm nay"): lọc theo nhóm, thẻ buổi có dải chặng thu nhỏ, chạm → màn giới thiệu buổi (màn chơi 3D). */
const lib = { grp:"all", more:false };
function cardHTML(x, o){
  o = o || {};
  const g = groupOf(x.group), p = H().getProfile();
  return `<div class="card hxs-card${o.today ? " is-today" : ""}" data-hs-open="${esc(x.id)}" role="button" tabindex="0" aria-label="Mở buổi ${esc(x.name)}">
    <div class="hxs-card-top"><span class="hxs-grp"><span class="material-symbols-rounded" aria-hidden="true">${g.icon}</span>${esc(g.label)}</span>${x.test ? `<span class="pill hxs-pill-pb">Cập nhật PB</span>` : ""}<span class="pill">${esc(x.level)}</span></div>
    <div class="hxs-card-main"><div class="hxs-card-txt"><b class="hxs-name">${esc(x.name)}</b><small class="hxs-goal">${esc(x.goal)}</small></div>
      <span class="hxs-play" aria-hidden="true"><span class="material-symbols-rounded">play_arrow</span></span></div>
    ${stripHTML(x, { merge:true })}
    <div class="hxs-meta"><span>~${minutesOf(x)} phút</span>${structChips(x).map(c=> `<span>${esc(c)}</span>`).join("")}<span>${esc(H().divisionLabel(p.division, p.gender))}</span></div>
  </div>`;
}
function listFor(grp){ return grp === "all" ? LIST : LIST.filter(x=> x.group === grp); }
function sectionHTML(){
  const L = listFor(lib.grp), cap = lib.grp === "all" && !lib.more ? 6 : 99;
  return `<div class="section-title hxs-sec"><h3><span class="material-symbols-rounded" aria-hidden="true">view_week</span>Kho buổi tập</h3><small>${LIST.length} buổi · ${GROUPS.length} nhóm</small></div>
    <p class="small-note hxs-intro">Mỗi buổi là một màn chơi 3D: đồng hồ, giọng đọc, nhân vật tập cùng bạn. Mức tạ theo hạng của bạn.</p>
    <div class="exlib-chips hxs-chips" role="group" aria-label="Nhóm buổi tập">${[{ id:"all", label:"Tất cả" }].concat(GROUPS).map(g=> `<button type="button" class="pill ${lib.grp === g.id ? "active" : ""}" data-hs-grp="${g.id}" aria-pressed="${lib.grp === g.id}">${esc(g.label)}</button>`).join("")}</div>
    ${lib.grp !== "all" ? `<p class="small-note hxs-gsub">${esc(groupOf(lib.grp).sub)}</p>` : ""}
    <div class="hxs-list">${L.slice(0, cap).map(x=> cardHTML(x)).join("")}</div>
    ${L.length > cap ? `<button type="button" class="btn btn-outline btn-block hxs-more" data-hs-more="1">Xem thêm ${L.length - cap} buổi</button>` : ""}`;
}
let libEl = null;
function onLibClick(e){
  const t = e.target && e.target.closest ? e.target : null; if(!t || !H() || !H().active()) return;
  const c = t.closest("[data-hs-grp]"); if(c){ lib.grp = c.dataset.hsGrp; lib.more = false; renderLib(); return; }
  if(t.closest("[data-hs-more]")){ lib.more = true; renderLib(); return; }
  const o = t.closest("[data-hs-open]"); if(o) H().openWorkout(o.dataset.hsOpen, { from:"lib" }, o);
}
function onLibKey(e){ if((e.key === "Enter" || e.key === " ") && e.target && e.target.matches && e.target.matches("[data-hs-open]")){ e.preventDefault(); e.target.click(); } }
/** vẽ (hoặc vẽ lại) mục Kho buổi tập ngay sau #today-card của màn Tập luyện */
function renderLib(){
  const D = document, anchor = D.getElementById("today-card"); if(!anchor || !H() || !H().active()) return;
  if(!libEl || !libEl.parentNode){
    libEl = D.createElement("section"); libEl.id = "hx-sess-lib"; libEl.className = "hxs-lib";
    libEl.addEventListener("click", onLibClick); libEl.addEventListener("keydown", onLibKey);
    if(anchor.parentNode && anchor.parentNode.insertBefore) anchor.parentNode.insertBefore(libEl, anchor.nextSibling); else D.body.appendChild(libEl);
  }
  libEl.innerHTML = sectionHTML();
}
function clearLib(){ try{ if(libEl && libEl.parentNode) libEl.parentNode.removeChild(libEl); }catch(e){} libEl = null; }

/* icon nét (bộ icon app không có hình khối 3D) — 24×24 stroke như FK_LINE */
const IC3D = '<svg class="hx-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20 7.3v9.4L12 21.2 4 16.7V7.3z"/><path d="M4 7.3l8 4.6 8-4.6"/><path d="M12 11.9v9.3"/></svg>';
G.FKHyroxSessions = { NEED, SWAP, KIT_NEED, CHAIN, blockNeeds, kitOf, candsOf, convert, candLabel, haveAll, missingOf, equipOf, NONE, needsOf, swapBlock, adapt, IC3D, GROUPS, LIST, EX, SUBS, STATION_KEYS, LOADED, byId, exInfo, blockThumb, loadFor, tierKey, blockName, filler, validate, partLabel, stepsOf, roughSteps,
  estimateSec, minutesOf, stripHTML, legendHTML, legendTypes, structChips, groupOf, planEx, cardHTML, sectionHTML, renderLib, clearLib, lib, videoRef, videoHTML, videoRefsOf };
})(typeof window !== "undefined" ? window : globalThis);
