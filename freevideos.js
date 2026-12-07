/* =========================================================================
   TapEasy — Video HƯỚNG DẪN BÀI TẬP miễn phí, dùng thương mại được
   1. YMove — 25 video quay thật, miễn phí thương mại, BẮT BUỘC ghi
      "Exercise video by Your Move" + link ymove.app (https://ymove.app/free-exercise-videos)
   2. wger.de — video bài tập của cộng đồng mã nguồn mở, giấy phép CC BY-SA 4.0
      (đã nén nhẹ bằng workflow "Media — video wger", lưu trong repo, phát qua jsDelivr)
   Khi mở 1 bài, app ưu tiên video khớp tên bài từ 2 nguồn này; chỉ khi không có mới
   dùng kho Pixabay làm video tham khảo.
   ========================================================================= */
/* Media lưu trong repo, phát qua GitHub Pages (cập nhật sau ~1–2 phút, không bị cache lâu như jsDelivr @main) */
const FV_REPO_CDN = "https://tapeasy.app/";

const YMOVE_FREE = [
  ["fd0eaa34-d14b-4421-b41c-1669f93253b3","Barbell Back Squat"],
  ["dd7e706c-2086-4f4b-867f-d7fece2f720d","Barbell Bench Press"],
  ["b59952ca-1551-4c07-835d-ab78bfe9953c","Barbell Deadlift"],
  ["a16f0235-20eb-4306-b9cc-c01ae51b3b9b","Dumbbell Lateral Raise"],
  ["b11e6c6f-b2e8-44ca-95dc-adf0dcd34426","Hammer Curls"],
  ["d3fece95-c7e2-4794-ba8f-65a5b3e30a28","Single Arm Dumbbell Row"],
  ["a2a797d0-f6f6-436e-8616-6c1d93e73d67","Dumbbell Goblet Squat"],
  ["13263f92-5fe2-4d92-bec0-808f8b315620","Kettlebell Swing"],
  ["3880aaa4-e1c0-4153-95d0-da44ea01e099","Kettlebell Push Press"],
  ["e7175536-9d7d-4f5d-8d49-26c3411eac80","Kettlebell Romanian Deadlift"],
  ["198d4a7d-bc23-41f8-ad67-4fe9ab876b89","Kettlebell Goblet Squat"],
  ["e2b1d801-055a-4dc5-ad6e-486e3dbfcfb7","Cable Crossover"],
  ["856b4128-b57d-4b08-b0de-7f19b4553020","Lying Cable Leg Curl"],
  ["02f17b45-d37d-4452-9082-4679e06f8c03","Cable Woodchop"],
  ["5971eaa2-5264-49cc-99c2-1310305c5342","Lat Pulldown"],
  ["77976f52-b13a-4fd0-addf-f4404e3a8e95","Seated Cable Row"],
  ["20cc4825-dd52-4887-99db-c492546741dc","Seated Machine Chest Press"],
  ["710d4aa4-e4ea-4fad-8930-a7b9bf582cae","Cable Lateral Raise"],
  ["d9b9cf47-c5ff-4672-b8a8-2fe5f4845231","Cable Face Pull"],
  ["f32940f7-7da6-4741-a72f-13e52c56a79c","Cable Bicep Curl"],
  ["3875dae4-14a6-4533-84d3-ef9acbadbaea","Cable Tricep Pushdown"],
  ["a1c3384e-62db-4595-9b97-df2e7f131234","Overhead Cable Tricep Extension"],
  ["af0c3d19-5ee2-4a19-8688-f8504bb33e3c","Leg Extension"],
  ["d0bc669e-0d78-46f0-95f1-86503ab746e1","Leg Press"],
  ["5611abf4-57f7-4153-b29d-a17cd7e2907d","Glute Kickback Machine"],
].map(([id, name])=>({
  provider:"YMove", name, url:`https://ymove.app/api/free/${id}`, thumb:`https://ymove.app/api/free/${id}?type=thumbnail`,
  author:"Exercise video by Your Move", authorUrl:"https://ymove.app/exercise-api", pageUrl:"https://ymove.app/free-exercise-videos",
  license:"YMove free licence", tags:"", duration:15, portrait:true,
}));

/* integrator (FIX-core vòng 2 #5): mất mạng → mỗi bài trong giáo án gọi lại loadWgerIndex/loadExtraIndex → ~55 request index.json / 10 s.
   NHỚ LỖI + lùi dần: sau 1 lần lỗi KHÔNG tải lại trước 60 s (lỗi liên tiếp 60 → 120 → 240 s … ≤ 10 phút); trình duyệt báo có mạng lại
   (sự kiện "online") → xoá nhớ lỗi, lần sau tải ngay. navigator.onLine === false → không gửi request. Vẫn không cache mảng rỗng (BUG-15). */
const FV_IDX_FAIL = { extra:{ at:0, n:0 }, wger:{ at:0, n:0 } }, FV_BACKOFF_MIN = 60e3, FV_BACKOFF_MAX = 600e3;
function fvIdxWait(k){ const f = FV_IDX_FAIL[k]; return f && f.n ? Math.min(FV_BACKOFF_MAX, FV_BACKOFF_MIN * Math.pow(2, f.n - 1)) : 0; }
function fvIdxBlocked(k){
  try{ if(typeof navigator !== "undefined" && navigator && navigator.onLine === false) return true; }catch(e){}
  const f = FV_IDX_FAIL[k]; return !!(f && f.n && Date.now() - f.at < fvIdxWait(k));
}
function fvIdxFail(k){ const f = FV_IDX_FAIL[k]; f.n = Math.min(f.n + 1, 8); f.at = Date.now(); }
function fvIdxOk(k){ const f = FV_IDX_FAIL[k]; f.n = 0; f.at = 0; }
try{ if(typeof window !== "undefined" && typeof window.addEventListener === "function") window.addEventListener("online", ()=>{ fvIdxOk("extra"); fvIdxOk("wger"); if(FV_IDX_FAIL.ex3d) fvIdxOk("ex3d"); }); }catch(e){}

/* 21/11: clip bổ sung không ghi dụng cụ → gán tay để không gắn clip tay không cho bài dùng máy (vd "Hip Abduction" Pexels = nằm nâng chân, ≠ máy mở hông) */
const FV_EXTRA_EQUIP = { abduction:"bodyweight", bwsquat:"bodyweight", pushup:"bodyweight", inclinepushup:"bodyweight", plank:"bodyweight", sideplank:"bodyweight",
  glutebridge:"bodyweight", mountainclimber:"bodyweight", crunch:"bodyweight", burpee:"bodyweight", hangingleg:"bodyweight", "ai-deadbug-1":"bodyweight", "ai-deadbug-2":"bodyweight" };
/* 3. Video bổ sung chọn tay (Pexels License / Wikimedia Commons CC BY, CC BY-SA, Public domain) */
let _extraIdx = null, _extraLoading = null;
/* Lỗi mạng: KHÔNG ghi đè cache bằng mảng rỗng (BUG-15) → lần tìm sau tự tải lại index */
async function loadExtraIndex(){
  if(_extraIdx) return _extraIdx;
  if(_extraLoading) return _extraLoading;
  if(fvIdxBlocked("extra")) return [];
  _extraLoading = (async ()=>{
    try{
      const r = await fetch(FV_REPO_CDN + "media/extra/index.json");
      if(!r.ok) throw new Error("HTTP " + r.status);
      _extraIdx = (await r.json()).map(x=>({
        provider:x.provider, name:x.name, alias:(x.alias||[]).map(a=>String(a).toLowerCase()), equip: x.equip || FV_EXTRA_EQUIP[x.key] || "", url:FV_REPO_CDN+"media/extra/"+x.file, thumb:FV_REPO_CDN+"media/extra/"+x.thumb,
        author:x.author, authorUrl:x.licenseUrl, pageUrl:x.source, license:x.license, duration:x.duration, tags:"",
      }));
      fvIdxOk("extra");
      return _extraIdx;
    }catch(e){ fvIdxFail("extra"); return []; }
    finally{ _extraLoading = null; }
  })();
  return _extraLoading;
}

/* wger không ghi dụng cụ → gán tay theo tên video (BUG-10) để lọc đúng dụng cụ */
const WGER_EQUIP = {
  "Seated Hip Adduction":"machine", "Barbell Lunges Standing":"barbell", "Barbell Lunges Walking":"barbell", "Bench Press":"barbell",
  "Benchpress Dumbbells":"dumbbell", "Bent-over Lateral Raises":"dumbbell", "Biceps Curls With Barbell":"barbell", "Biceps Curls With Dumbbell":"dumbbell",
  "Biceps Curl With Cable":"cable", "Dips":"bodyweight", "Dumbbell Lunges Standing":"dumbbell", "Dumbbell Lunges Walking":"dumbbell",
  "Dumbbell Triceps Extension":"dumbbell", "Facepull":"cable", "Skullcrusher Dumbbells":"dumbbell", "Skullcrusher SZ-bar":"barbell",
  "Front Squats":"barbell", "Hammer Curls":"dumbbell", "Hammercurls on Cable":"cable", "Hip Thrust":"barbell", "Squats on Multipress":"smith",
  "Lateral Raises":"dumbbell", "Lateral Rows on Cable, One Armed":"cable", "Leg Curls (laying)":"machine", "Leg Curls (sitting)":"machine",
  "Leg Curls (standing)":"machine", "Leg Press":"machine", "Leg Presses (wide)":"machine", "Leg Press on Hackenschmidt Machine":"machine",
  "Preacher Curls":"barbell", "Pull-ups":"bodyweight", "Pull Ups on Machine":"machine", "Romanian Deadlift":"barbell",
  "Rowing seated, narrow grip":"cable", "Incline Bench Press - Dumbbell":"dumbbell", "Incline Bench Press - Barbell":"barbell",
  "Shoulder Press, on Machine":"machine", "Shoulder Press, Dumbbells":"dumbbell", "Shoulder Shrug":"dumbbell", "Shrugs on Multipress":"smith",
  "Single-arm Preacher Curl":"dumbbell", "Sitting Calf Raises":"machine", "Standing Calf Raises":"machine", "Tricep Dumbbell Kickback":"dumbbell",
  "Triceps Extensions on Cable":"cable", "One Arm Triceps Extensions on Cable":"cable",
};
let _wgerIdx = null, _wgerLoading = null;
/* 19/11/2026 — VIDEO 3D (media/ex3d/index.json): clip hoạt hình 3D có giấy phép của chủ app (kho E:\khovideogym) + bổ sung từ
   free-exercise-db-with-videos. Mỗi clip gắn CHÍNH XÁC theo id bài (ids = id free-exercise-db, core = id bài trong EXERCISES)
   → ưu tiên tuyệt đối khi khớp id; không khớp id thì vẫn so tên như nguồn khác. */
let _ex3dIdx = null, _ex3dLoading = null;
FV_IDX_FAIL.ex3d = { at:0, n:0 };
/* 30/11 (v110): media/ex3d/index.json đang chạy trên tapeasy.app (301 clip) vẫn là bản TRƯỚC đợt rà 21/11 (thư mục media/ không đi theo gói
   deploy; workflow media-ex3d chỉ nối thêm mục "hv" — và gán id cho mục "hv" bằng tên đã BỎ các từ một tay/ngồi/đứng/nằm).
   → gỡ ngay trong app các id / bài lõi sai tư thế, một–hai tay, dụng cụ (luật khớp chặt §5 DEV-NOTES). drop: id free-exercise-db; dropCore: bài lõi. */
const FV_EX3D_FIX = {
  "cable-seated-high-row-v-bar": { drop:["Kneeling_High_Pulley_Row"] },                              // clip NGỒI ≠ bài QUỲ
  "cable-standing-one-arm-triceps-extension": { drop:["Standing_Low-Pulley_One-Arm_Triceps_Extension"] }, // cáp cao ≠ cáp thấp
  "classic-barbell-squat": { drop:["Weighted_Squat"] },                                              // back squat ≠ belt squat
  "lever-leg-extension": { drop:["Single-Leg_Leg_Extension"] },                                      // 2 chân ≠ 1 chân
  "treadmill-running": { drop:["Walking_Treadmill"] },                                               // chạy ≠ đi bộ
  "military-press": { dropCore:["overheadpress"] },                                                  // NGỒI ≠ đẩy vai ĐỨNG
  "dumbbell-bent-over-row": { name:"One-Arm Dumbbell Row" },                                          // clip thực tế 1 tay tì ghế
  "dumbbell-close-grip-press": { name:"Dumbbell Close-Grip Bench Press" },
  "barbell-seated-behind-head-military-press": { drop:["Standing_Barbell_Press_Behind_Neck"] },      // ngồi ≠ đứng
  "cable-standing-crunch": { drop:["Cable_Crunch", "Cable_Seated_Crunch"] },                         // đứng ≠ quỳ / ngồi
  "dumbbell-bench-seated-press": { drop:["Dumbbell_One-Arm_Shoulder_Press"] },                       // 2 tay ≠ 1 tay
  "dumbbell-seated-calf-raise": { drop:["Calf_Raise_On_A_Dumbbell", "Standing_Dumbbell_Calf_Raise"] }, // ngồi ≠ đứng
  "dumbbell-single-leg-calf-raise": { drop:["Dumbbell_Seated_One-Leg_Calf_Raise"] },                 // đứng ≠ ngồi
  "dumbbell-seated-preacher-curl": { drop:["One_Arm_Dumbbell_Preacher_Curl"] },                      // 2 tay ≠ 1 tay
  "dumbbell-upright-row": { drop:["Dumbbell_One-Arm_Upright_Row"] },                                 // 2 tay ≠ 1 tay
  "push-ups": { drop:["Single-Arm_Push-Up"] },                                                       // 2 tay ≠ 1 tay
  "stretching-hamstring-stretch": { drop:["Hamstring_Stretch"] },                                    // đứng ≠ nằm ngửa dùng dây
  "cable-one-arm-forward-raise": { drop:["Front_Cable_Raise"] },                                     // v112: clip MỘT tay ≠ Front Cable Raise (test 113 VM-03)
};
/* 07/12 (v112): các luật trên đã được ghi thẳng vào media/ex3d/index.json trên GitHub (gói media v112 — 301 mục, mục "local" = bản rà 21/11).
   Giữ bảng này để app vẫn đúng nếu workflow media-ex3d chạy lại scripts/ex3d_github.py và sinh lại ánh xạ "hv" sai. */
function fvEx3dFix(x){
  const f = FV_EX3D_FIX[x && x.slug]; if(!f) return x;
  const y = Object.assign({}, x);
  if(f.drop) y.ids = (x.ids || []).filter(id=> f.drop.indexOf(String(id)) < 0);
  if(f.dropCore) y.core = (x.core || []).filter(k=> f.dropCore.indexOf(String(k)) < 0);
  if(f.name) y.name = f.name;
  return y;
}
async function loadEx3dIndex(){
  if(_ex3dIdx) return _ex3dIdx;
  if(_ex3dLoading) return _ex3dLoading;
  if(fvIdxBlocked("ex3d")) return [];
  _ex3dLoading = (async ()=>{
    try{
      const r = await fetch(FV_REPO_CDN + "media/ex3d/index.json");
      if(!r.ok) throw new Error("HTTP " + r.status);
      _ex3dIdx = (await r.json()).filter(x=> x && x.file && /^[\w.-]+$/.test(x.file)).map(fvEx3dFix).map(x=>({
        provider:"TapEasy 3D", name:x.name, equip:x.equip || "", ids:(x.ids||[]).map(String), core:(x.core||[]).map(String), ex3d:true,
        url:FV_REPO_CDN+"media/ex3d/"+x.file, thumb:FV_REPO_CDN+"media/ex3d/"+(x.thumb||""), author:"TapEasy", authorUrl:"", pageUrl:"", license:"", duration:x.duration||0, tags:"",
      }));
      fvIdxOk("ex3d");
      return _ex3dIdx;
    }catch(e){ fvIdxFail("ex3d"); return []; }
    finally{ _ex3dLoading = null; }
  })();
  return _ex3dLoading;
}
function fvSameName(target, v){
  if(!fvAttrOk(target, v.name)) return false;   // 21/11: một tay ↔ hai tay, quỳ ↔ ngồi… phải khớp
  const t = fvTokens(target), c = fvTokens(v.name);
  const k = x=> x.core.concat(x.equip).sort().join(" ");
  if(v.equip && !c.equip.includes(v.equip) && v.equip !== "machine") c.equip.push(v.equip);
  return !!c.core.length && (k(t) === k(c) || (t.core.slice().sort().join(" ") === c.core.slice().sort().join(" ") && !t.equip.length));
}
/* Bài cốt lõi của app ↔ id free-exercise-db tương ứng (để video 3D gắn theo id exdb cũng hiện cho bài cốt lõi) */
const FV_CORE_EXDB = { benchpress:"Barbell_Bench_Press_-_Medium_Grip", inclinedb:"Incline_Dumbbell_Press", pushup:"Pushups", cablefly:"Cable_Crossover",
  pullup:"Pullups", bentoverrow:"Bent_Over_Barbell_Row", latpulldown:"Wide-Grip_Lat_Pulldown", deadlift:"Barbell_Deadlift", overheadpress:"Standing_Military_Press",
  lateralraise:"Side_Lateral_Raise", facepull:"Face_Pull", squat:"Barbell_Squat", legpress:"Leg_Press", lunges:"Dumbbell_Lunges", legcurl:"Lying_Leg_Curls",
  calfraise:"Standing_Calf_Raises", bicepcurl:"Dumbbell_Bicep_Curl", hammercurl:"Hammer_Curls", tricepdip:"Dips_-_Triceps_Version", tricepsdown:"Triceps_Pushdown",
  plank:"Plank", hangingleg:"Hanging_Leg_Raise", russiantwist:"Russian_Twist", crunch:"Crunches", running:"Running_Treadmill", jumprope:"Rope_Jumping", rowing:"Rowing_Stationary" };
function fvCoreId(m){
  try{ if(m && typeof EXERCISES !== "undefined") for(const k in EXERCISES){ if(EXERCISES[k] === m || (EXERCISES[k] && m.name && EXERCISES[k].name === m.name)) return k; } }catch(e){}
  return "";
}
async function loadWgerIndex(){
  if(_wgerIdx) return _wgerIdx;
  if(_wgerLoading) return _wgerLoading;
  if(fvIdxBlocked("wger")) return [];
  _wgerLoading = (async ()=>{
    try{
      const r = await fetch(FV_REPO_CDN + "media/wger/index.json");
      if(!r.ok) throw new Error("HTTP " + r.status);
      const arr = await r.json();
      _wgerIdx = arr.map(x=>({
        provider:"wger", name:x.name, equip: x.equip || WGER_EQUIP[x.name] || "", url:FV_REPO_CDN+"media/wger/"+x.file, thumb:FV_REPO_CDN+"media/wger/"+x.thumb,
        author:`${x.author} · ${x.license}`, authorUrl:x.licenseUrl, pageUrl:x.source, license:x.license, duration:x.duration, tags:"",
      }));
      fvIdxOk("wger");
      return _wgerIdx;
    }catch(e){ fvIdxFail("wger"); return []; }
    finally{ _wgerLoading = null; }
  })();
  return _wgerLoading;
}

/** integrator: cả 2 index đã tải được chưa (tải nếu cần — tôn trọng nhớ lỗi) → refreshPlanVideos chỉ chạy khi có đủ dữ liệu */
async function fvIndexesReady(){ await Promise.all([loadWgerIndex(), loadExtraIndex(), loadEx3dIndex()]); return !!(_wgerIdx && _extraIdx); }

/* ---- So khớp tên bài ---- */
const FV_SYN = [
  /* Kéo người dưới xà thấp: cùng mẫu chuyển động với Australian pull-up / body row / TRX (suspension) row.
     Gom về 1 token "invertedrow" → chỉ khớp video ĐÚNG động tác này (không ăn theo "row"/"rowing"/"pull-up"). */
  [/inverted ?rows?|australian ?pull[- ]?ups?|australian ?chin[- ]?ups?|body ?weight ?rows?|bodyweight ?rows?|body ?rows?|trx ?rows?|suspension ?(trainer )?rows?|ring ?rows?|kéo người dưới xà( thấp)?/g,"invertedrow"],
  [/jump ?ropes?|rope ?jumping|skipping ?rope/g,"jumprope"], [/weighted ?squats?|belt ?squats?/g,"beltsquat"], [/kettlebells/g,"kettlebell"], [/farmer'?s? ?(walks?|carry)/g,"farmerwalk"],   // 21/11: Jump Squat ≠ Jump Rope · Belt Squat ≠ Back Squat
  [/rowing seated|seated rowing/g,"row"], [/incline (db|dumbbells?) press/g,"incline dumbbell benchpress"],
  [/bench ?press|benchpress/g,"benchpress"], [/pull[- ]?ups?|chin[- ]?ups?/g,"pullup"], [/push[- ]?ups?/g,"pushup"],
  [/lat ?pull ?downs?|pulldowns?/g,"pulldown"], [/sit[- ]?ups?/g,"situp"], [/face ?pulls?|facepull/g,"facepull"],
  [/push ?downs?/g,"pushdown"], [/skull ?crushers?/g,"skullcrusher"], [/hammer ?curls?|hammercurls/g,"hammercurl"],
  [/leg ?press(es)?/g,"legpress"], [/leg ?curls?/g,"legcurl"], [/leg ?extensions?/g,"legextension"],
  [/hip ?thrusts?/g,"hipthrust"], [/calf ?raises?/g,"calfraise"], [/lateral ?raises?|side ?raises?/g,"lateralraise"],
  [/romanian ?deadlifts?|\brdl\b/g,"rdl"], [/goblet ?squats?/g,"gobletsquat"], [/front ?squats?/g,"frontsquat"],
  [/kettlebell ?swings?/g,"kbswing"], [/cable ?crossovers?|cable ?fl(y|ies)/g,"cablefly"], [/wood ?chops?/g,"woodchop"],
  [/shoulder ?press|overhead ?press|military ?press/g,"ohpress"], [/push ?press/g,"pushpress"], [/kick ?backs?/g,"kickback"],
  [/triceps?/g,"tricep"], [/biceps?/g,"bicep"], [/curls/g,"curl"], [/lunges/g,"lunge"], [/squats/g,"squat"], [/shrugs/g,"shrug"],
  [/deadlifts/g,"deadlift"], [/rows/g,"row"], [/\bdips\b/g,"dip"], [/\bdb\b/g,"dumbbell"], [/\bbb\b/g,"barbell"], [/\bkb\b/g,"kettlebell"], [/dumbbells/g,"dumbbell"], [/raises/g,"raise"], [/extensions/g,"extension"],
];
const FV_EQUIP = ["barbell","dumbbell","cable","machine","kettlebell","multipress","smith"];
const FV_STOP = new Set(["the","with","on","and","a","of","exercise","standing","sitting","seated","laying","lying","one","arm","single","two","close","wide","grip","narrow","medium","legs","apart","mid","high","to","low","v","bar","sz","rope","back"]);
const FV_MOD = new Set(["side","frontsquat","gobletsquat","rdl","bodyweight","inverted","incline","decline","bulgarian","split","hack","sumo","overhead","preacher","hipthrust","pushpress","supported","bent",
  /* 21/11: biến thể làm đổi hẳn động tác → clip phải có đúng từ này (Upright Row ≠ Row, Front Raise and Pullover ≠ Pullover, Box Squat ≠ Squat…) */
  "upright","sled","suspended","renegade","shotgun","long","landmine","zercher","pistol","sissy","jump","box","floor","guillotine","reverse","rear","front",
  "pin","deficit","snatch","clean","hang","inner","kneeling","t","jefferson","cuban","drag","spider","zottman","concentration","cross","body","around","svend","tate","judo","iron","beltsquat","plyo","depth","clap","explosive","archer","diamond"]);
/* Hiệu năng (QU-02): tách từ là chuỗi ~40 regex — nhớ kết quả theo tên (mỗi lần mở bài/giáo án gọi lại cho ~100 video) */
const _fvTokCache = new Map();
function fvTokens(name){
  const key = String(name||"");
  const hit = _fvTokCache.get(key); if(hit) return { core: hit.core.slice(), equip: hit.equip.slice() };
  const r = fvTokensRaw(key);
  if(_fvTokCache.size > 2000) _fvTokCache.clear();
  _fvTokCache.set(key, r);
  return { core: r.core.slice(), equip: r.equip.slice() };
}
function fvTokensRaw(name){
  let s = " " + String(name||"").toLowerCase().replace(/\(.*?\)/g, m=> " "+m.slice(1,-1)+" ").replace(/[-_,/]+/g," ") + " ";
  FV_SYN.forEach(([re, rep])=>{ s = s.replace(re, " "+rep+" "); });
  const words = s.split(/\s+/).filter(w=> w && !FV_STOP.has(w));
  return { core: words.filter(w=> !FV_EQUIP.includes(w)), equip: words.filter(w=> FV_EQUIP.includes(w)) };
}
/* 21/11/2026 — KHỚP CHẶT THEO THUỘC TÍNH (lỗi anh Thắng báo: "Kéo cáp cao một tay tư thế quỳ (Kneeling Single-Arm High Pulley Row)"
   hiện clip Your Move "Seated Cable Row" — ngồi, 2 tay, kéo ngang). Trước đây "one/single/arm/high/low/seated" là từ bỏ qua và chỉ cần
   "row" trùng là nhận. Giờ các thuộc tính sau phải KHỚP giữa tên bài và tên clip, không thì KHÔNG dùng clip (app hiện nút YouTube đúng tên bài):
   · một bên (one-arm / single-leg / một tay / một chân) ↔ hai bên · tư thế quỳ / ngồi / nằm / đứng (khi cả hai có ghi; "quỳ" luôn phải khớp)
   · ròng rọc cao / thấp · ghế dốc lên / dốc xuống · dây kháng lực · biến thể đặc thù (upright, T-bar, sled, renegade…) */
function fvAttrs(text){
  const s = " " + String(text || "").toLowerCase().replace(/[_\-,/()]+/g, " ").replace(/\s+/g, " ") + " ";
  const a = {};
  if(/\b(one|single) (arm|leg|hand)|\bone armed\b|\bunilateral\b|một tay|một chân| 1 tay | 1 chân |\bsingle\b/.test(s)) a.side = "uni";
  if(/\bkneeling\b| quỳ /.test(s)) a.post = "kneel";
  else if(/\b(seated|sitting)\b| ngồi /.test(s)) a.post = "seat";
  else if(/\b(lying|laying|prone|supine)\b/.test(s)) a.post = "lie";
  else if(/ nằm /.test(s)) a.post = "lie-vi";   // "Đẩy ngực nằm (Bench Press)": chỉ dùng để loại clip ngồi/đứng, không bắt clip phải ghi "lying"
  else if(/\bstanding\b| đứng /.test(s)) a.post = "stand";
  if(/high pulley|high cable|cáp cao|ròng rọc cao/.test(s)) a.pull = "high";
  else if(/low pulley|low cable|cáp thấp|ròng rọc thấp/.test(s)) a.pull = "low";
  if(/\bincline\b/.test(s)) a.ang = "inc"; else if(/\bdecline\b/.test(s)) a.ang = "dec";
  if(/\bbands?\b|dây kháng lực/.test(s)) a.band = 1;
  return a;
}
function fvAttrOk(target, candName){
  const t = fvAttrs(target), c = fvAttrs(candName);
  if((t.side === "uni") !== (c.side === "uni")) return false;
  if(t.post === "kneel" || c.post === "kneel" || t.post === "lie"){ if(t.post !== c.post) return false; }   // quỳ / bài nằm: clip phải đúng tư thế
  else if(t.post && c.post && t.post.slice(0, 3) !== c.post.slice(0, 3)) return false;
  if(t.pull !== c.pull && (t.pull || c.pull)) return false;
  if(t.ang !== c.ang && (t.ang || c.ang)) return false;
  if(!!t.band !== !!c.band) return false;
  return true;
}
/* alias tiếng Việt của clip: chỉ nhận khi là TRỌN tên bài (phần trước ngoặc) — không ăn theo chuỗi con ("Kéo tạ gập người" ≠ "Kéo tạ gập người một tay") */
function fvAliasHit(target, aliases){
  const low = String(target || "").toLowerCase().replace(/\s+/g, " ").trim();
  const base = low.replace(/\s*\(.*$/, "").trim();
  return aliases.some(a=> a && (a === low || a === base || (a.includes("(") && !a.endsWith(")") && low.startsWith(a))));
}
/* Phần tên tiếng Anh của bài ("Đẩy ngực nằm (Bench Press)" → "Bench Press"; tên toàn tiếng Anh → cả tên; tên chỉ tiếng Việt → "") */
function fvEnPart(target){
  const s = String(target || "").trim();
  const ascii = x=> /^[\x20-\x7E]+$/.test(x) && /[A-Za-z]/.test(x);
  const m = /\(([^()]*)\)/.exec(s);
  if(m && ascii(m[1].trim())) return m[1].trim();
  const base = s.replace(/\([^()]*\)/g, " ").replace(/\s+/g, " ").trim();
  return ascii(base) ? base : "";
}
/* Từ "vô hại" được phép có thêm trong tên bài mà clip không ghi (kiểu tay nắm, phiên bản…). Từ khác thừa ra trong tên TIẾNG ANH
   của bài = biến thể khác động tác (Car Deadlift, Ball Leg Curl, Bench Dips…) → không dùng clip. */
const FV_HARMLESS = new Set(["medium","close","wide","narrow","grip","palms","palm","in","neutral","alternate","alternating","attachment","handle","weighted",
  "version","chest","tricep","bicep","full","range","motion","regular","basic","traditional","flat","stance","heavy","light","free","dumbbell","barbell","cable","machine",
  "kettlebell","smith","multipress","lever","leverage","plate","loaded","hammer","pronated","supinated","hands","hand","position","positions","bilateral","both",
  "sitting","seated","standing","lying","laying","pulley","exercise","workout","movement","proper","form","on","parallel","olympic","straight"]);
function fvExtraOk(target, c){
  const en = fvEnPart(target); if(!en) return true;
  const te = fvTokens(en).core, cAll = c.core.concat(c.equip);
  return !te.some(w=> !FV_HARMLESS.has(w) && !cAll.some(x=> x === w || (w.length > 3 && x.includes(w)) || (x.length > 3 && w.includes(x))));
}
function fvScore(target, cand, opts){
  if(!(opts && opts.noAlias) && cand.alias && cand.alias.length && fvAliasHit(target, cand.alias)) return 60;   // alias = chủ app gán tay cho TRỌN tên bài (chỉ bài của app)
  if(!fvAttrOk(target, cand.name)) return 0;
  const t = fvTokens(target), c = fvTokens(cand.name);
  if(cand.equip && cand.equip !== "bodyweight" && !c.equip.includes(cand.equip)) c.equip.push(cand.equip);
  if(!c.core.length) return 0;
  const hits = c.core.filter(w=> t.core.includes(w)), hit = hits.length;
  if(hit < c.core.length) return 0;                 // mọi từ chính của video phải có trong tên bài
  const cAll = c.core.concat(c.equip);
  if(t.core.some(w=> FV_MOD.has(w) && !cAll.some(x=> x === w || (w.length > 3 && x.includes(w))))) return 0;   // bài có biến thể đặc thù (Front, Goblet, RDL…) → video phải đúng biến thể
  if(!fvExtraOk(target, c)) return 0;                                                  // 21/11: tên tiếng Anh của bài có từ chính mà clip không có → khác động tác
  if(cand.equip === "bodyweight" && t.equip.some(e=> FV_WEIGHTED.includes(e))) return 0;   // clip tay không ↔ bài dùng máy/tạ (Mở hông MÁY ≠ nằm nâng chân)
  const cEq = c.equip.concat(cand.equip ? [cand.equip] : []);
  if(t.equip.some(e=> e === "smith" || e === "multipress") && !cEq.some(e=> e === "smith" || e === "multipress")) return 0;   // máy Smith ≠ máy/tạ khác
  if(t.equip.includes("cable") && !t.equip.includes("machine") && !cEq.includes("cable")) return 0;                         // bài cáp → clip phải là cáp
  let s = 10 + hits.reduce((a,w)=> a + Math.min(w.length,12)/2, 0) - (t.core.length - hit)*0.5;   // từ ghép dài (gobletsquat) khớp → điểm cao hơn
  if(c.equip.length && t.equip.length){ if(!c.equip.some(e=> t.equip.includes(e))) return 0; s += 4; }   // khác dụng cụ → không dùng video
  return s;
}
/* Tên dùng để so khớp: ưu tiên phần tiếng Anh trong ngoặc "Đẩy ngực (Bench Press)" */
const FV_EQUIP_VI = [[/tạ đơn|\bdumbbells?\b/i,"dumbbell"],[/thanh đòn|đòn ez|tạ đòn|\bbarbell\b|e-z curl/i,"barbell"],[/cáp|\bcable\b/i,"cable"],[/máy smith|\bsmith\b/i,"smith"],[/\bmáy\b|^machine$/i,"machine"],[/tạ ấm|kettlebells?/i,"kettlebell"]];
/* Gọi bằng TÊN (chuỗi) → tra lại bài trong EXERCISES / bài tuỳ chỉnh để không mất dụng cụ (BUG-07) */
function fvResolveMeta(meta){
  if(meta && typeof meta === "object") return meta;
  const name = String(meta || "");
  if(!name) return null;
  try{
    if(typeof EXERCISES !== "undefined"){
      for(const id in EXERCISES){ const e = EXERCISES[id]; if(e && e.name === name) return e; }
    }
  }catch(e){}
  return null;
}
function fvMatchName(meta){
  const m = fvResolveMeta(meta);
  const name = String(m && m.name || meta || "");   // fvTokens tự tách phần trong ngoặc
  const eq = m && m.equipment ? FV_EQUIP_VI.filter(([re])=> re.test(m.equipment)).map(([,en])=>en) : [];
  // Thêm dụng cụ (theo tiếng Anh) nếu tên bài chưa nói rõ → loại video khác dụng cụ
  return eq.length && !/dumbbell|barbell|cable|machine|kettlebell|smith|\bdb\b|\bbb\b/i.test(name) ? name + " " + eq.join(" ") : name;
}
/* Bài chỉ dùng trọng lượng cơ thể (xà, thảm, ghế…) → không lấy video máy/tạ (vd Pull-up ≠ "Pull Ups on Machine") */
function fvBodyweightOnly(m){
  const eq = String(m && m.equipment || "");
  if(!eq) return false;
  return /trọng lượng cơ thể|xà|thảm|ghế|bàn|^không$|không dụng cụ|body only/i.test(eq) && !FV_EQUIP_VI.some(([re])=> re.test(eq));
}
/* Tư thế (đứng / ngồi / nằm) — tên video wger ghi "Sitting/Standing/Laying"; bài của app ghi trong hướng dẫn */
function fvPosture(text){
  const s = String(text || "").toLowerCase();
  if(/\b(sitting|seated)\b/.test(s)) return "seated";
  if(/\b(laying|lying)\b/.test(s)) return "lying";
  if(/\bstanding\b/.test(s)) return "standing";
  return "";
}
function fvTargetPosture(m, target){
  const p = fvPosture(target); if(p) return p;
  const g = String(m && m.guide || "").trim().toLowerCase();
  if(/^(đứng)/.test(g)) return "standing";
  if(/^(ngồi)/.test(g)) return "seated";
  if(/^(nằm)/.test(g)) return "lying";
  return "";
}
const FV_WEIGHTED = ["barbell","dumbbell","cable","machine","kettlebell","multipress","smith"];
async function findFreeExerciseVideos(meta){
  const m = fvResolveMeta(meta);
  const target = fvMatchName(m || meta);
  const bwOnly = fvBodyweightOnly(m);
  const posture = fvTargetPosture(m, target);
  const [wg, ex, e3] = await Promise.all([loadWgerIndex(), loadExtraIndex(), loadEx3dIndex()]);
  const pool = [...e3, ...YMOVE_FREE, ...wg, ...ex];
  const coreId = fvCoreId(m), exId = m && m.exDbId ? String(m.exDbId) : (FV_CORE_EXDB[coreId] || "");
  return pool.map(v=>{
    if(v.ex3d){   // video 3D: chỉ gắn khi đúng id bài, hoặc tên trùng KHÍT (không ăn theo biến thể — vd Reverse Curl ≠ Curl)
      if((exId && v.ids.includes(exId)) || (coreId && v.core.includes(coreId))) return { v, s: 1000 };
      return { v, s: fvSameName(target, v) ? 500 : 0 };
    }
    let s = fvScore(target, v, { noAlias: !coreId });
    if(s > 0 && bwOnly && s < 60){
      const ce = fvTokens(v.name).equip.concat(v.equip && v.equip !== "bodyweight" ? [v.equip] : []);
      if(ce.some(e=> FV_WEIGHTED.includes(e))) s = 0;
    }
    if(s > 0 && posture && s < 60){ const vp = fvPosture(v.name); if(vp) s += vp === posture ? 3 : -6; }
    return { v, s };
  }).filter(x=> x.s > 0).sort((a,b)=> b.s-a.s).map(x=> x.v);
}
