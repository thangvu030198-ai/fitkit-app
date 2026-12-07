/* =========================================================================
   TapEasy — NÚT "XEM VIDEO HƯỚNG DẪN TRÊN YOUTUBE" (guide-links.js) · 19/11/2026
   Nạp SAU app.js / library.js. (1) Nút tìm kiếm YouTube; (2) từ 19/11: 2 video hướng dẫn cụ thể / bài, phát bằng trình phát nhúng
   chính thức của YouTube (youtube-nocookie) — app không tải, không lưu video của người khác.
   Gắn vào: chi tiết bài trong buổi (openExerciseDetail), khối "Hướng dẫn kỹ thuật" ở màn tập (renderSessionStep),
   tab Hướng dẫn ở Thư viện bài tập (library.js gọi FKYT.button()).
   API: window.FKYT = { query(name), url(name), button(name), open(url) }
   ========================================================================= */
(function(G){
"use strict";
if(G.FKYT) return;
const D = G.document;
const esc = s=> (typeof escapeHtml === "function" ? escapeHtml(String(s == null ? "" : s)) : String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])));

/** "Đẩy ngực máy (Machine Chest Press)" → "Machine Chest Press proper form"; tên chỉ tiếng Việt → "<tên> kỹ thuật đúng" */
function query(name){
  const s = String(name || "").replace(/\s+/g, " ").trim().slice(0, 120);
  if(!s) return "";
  const m = /\(([^()]*[A-Za-z][^()]*)\)\s*$/.exec(s);
  if(m) return `${m[1].trim()} proper form`;
  if(/^[\x20-\x7E]+$/.test(s)) return `${s} proper form`;
  return `${s} kỹ thuật đúng`;
}
function url(name){ const q = query(name); return q ? "https://www.youtube.com/results?search_query=" + encodeURIComponent(q) : ""; }
function button(name, cls){
  const u = url(name); if(!u) return "";
  return `<button type="button" class="btn btn-outline btn-sm yt-btn ${cls || ""}" data-yt="${esc(u)}"><span class="material-symbols-rounded">play_circle</span>Xem video trên YouTube</button>`;
}

/* ---- VIDEO HƯỚNG DẪN CỤ THỂ (19/11): 2 video YouTube / bài (68 bài của app), đã kiểm bằng oEmbed: còn tồn tại + cho phép nhúng.
   Phát bằng trình phát nhúng chính thức youtube-nocookie (CSP frame-src đã cho phép) — chỉ tải khi người dùng chạm vào ảnh bìa.
   Bài không có trong bảng → vẫn có nút tìm kiếm YouTube như cũ. ---- */
const EX_YT = {
  pullup:["sIvJTfGxdFo", "9yVGh3XbJ34"], bentoverrow:["2NXnuTQXJA4", "l64i5zVjCu0"], deadlift:["ZaTM37cfiDs", "8np3vKDBJfc"], facepull:["eTCBSFlCJ_s", "wnPX6Fwe-Fg"],
  calfraise:["4HQ8Am9IuME", "k8ipHzKeAkQ"], hammercurl:["8EmVkgiUe3M", "3nqezx8BEv0"], plank:["hoeNgjheDHk", "v25dawSzRTM"], hangingleg:["0wSUjj5j1xo", "-LHetdLNhjI"],
  russiantwist:["wJrP-5ex8EA", "_d5cpAre7_w"], crunch:["TBZAdtsoGgw", "qZq9bNk1owk"], jumprope:["WA1xNoWA7yA", "FJmRQ5iTXKE"], rowing:["iBuUIBeN08k", "L4y5NSmsUhk"],
  hipthrust:["NDlzVV-UCHE", "23nVTEiO8iQ"], glutebridge:["omXcDmLBtzc", "KI6fjDqGZh4"], rdl:["5vopfuN6Wrk", "ZEnWV4kguKc"], gobletsquat:["nfX7IFK9UNI", "zsN2WvklwDk"],
  stepup:["9ZknEYboBOQ", "Zp7RG4jFScw"], legext:["Tae3aeJe5Ks", "2lvdnQg04PM"], cablerow:["8QuMq1GMMng", "iitCIXBgDCE"], dbrow:["fURsHPHgssI", "vbechsUCn24"],
  dbpress:["k6tzKisR3NY", "0FuzhFsGgSI"], dbbench:["QyuH_vFnQfI", "sTYWWaunX8o"], machinepress:["VHIlmOPMWWs", "Qu7-ceCvq7w"], kickback:["KMMnggkh5I0", "VSgMyiOu0uE"],
  abduction:["I4ApZY585nE", "5O_Y9l__iao"], bwsquat:["ZLJBfYF_oO0", "DlS-GAF8Edg"], inclinepushup:["0Se2aRFGWoQ", "0JUrOH--Kdk"], invertedrow:["VO-pt_XgFho", "sHeLHRd_nCs"],
  deadbug:["XcYtWYMz39w", "bxn9FBrt4-A"], sideplank:["rCxF2nG9vQ0", "44ND4bOB-T0"], mountainclimber:["DdDyAdYZOMw", "gW-q50V6Z_0"], kbswing:["DU4HHdW0uaA", "v3wnrSluDcw"],
  woodchop:["PCQCwP1Xy0g", "Gwcf4TOj1hc"], skullcrusher:["ZY7HEE_A-ns", "m3F6u1yYIjQ"], frontsquat:["7qUCbtm_f24", "6PLvU0rjw18"], pullover:["l0YnKjgikm0", "QZlxP3evaOY"],
  bulgarian:["or1frhkjBDc", "YFLHDXeekVc"], hacksquat:["fE5BWPy7uRc", "hglQExHCM9Q"], smithsquat:["jPrzu4kp47o", "fC5urG2CCr8"], csrow:["09wri23R4SU", "ro2vfHfD0DQ"],
  cablelateral:["ZZYpkGiPcgk", "f_OGBg2KxgY"], ohtriext:["NTk0Igxqcsk", "09gpiVqdpPM"], preacher:["WyAVZn6_PIY", "uqzHydRYHOg"], sledpush:["1PmO6kzBEc8", "eIuUCETBy9A"],
  wallball:["62dtjkUizn4", "D653dvXxg5k"], farmercarry:["VBobkldqqvk", "OalyeWGbRb0"], inclinewalk:["Ii71nAaRc_8", "NAsObfFJXvE"], zone2:["VcGMGIuVMFo", "taO8kKsx448"],
  pecdeck:["CRroep849bU", "ybi3NPUK47M"], burpee:["qLBImHhCXSw", "fZx6nxKMq4E"], walking:["2VVjeqedgQY", "_VPWUPSmGQc"], stretch:["t_YEUWe6Yn8", "COO2S7lPBzA"],
  intervalwalk:["oTnytejP9hw", "3hTYB-v_TJo"], benchpress:["gRVjAtPip0Y", "4Y2ZdHCOXok"], inclinedb:["8fXfwG4ftaQ", "ljyqdC4ydrM"], pushup:["-Oa88QNL1bc", "WDIpL0pjun0"],
  cablefly:["B-k90Me9o7g", "I-Ue34qLxc4"], latpulldown:["CAwf7n6Luuc", "trZQjegcRx0"], overheadpress:["afR3tPH6y_g", "4LBVP2Oe7fg"], lateralraise:["Y29xKcze8Ik", "3VcKaXpzqRo"],
  squat:["-bJIpOq-LWk", "_vNjV8teHW0"], legpress:["tRV9hBDT3us", "K5n2vg3oZa4"], lunges:["5smjqy11Ibc", "YYWhkctnP2o"], legcurl:["SbSNUXPRkc8", "NlZeAGZ_YJw"],
  bicepcurl:["MKWBV29S6c0", "6DeLZ6cbgWQ"], tricepdip:["l1itVZTVDDo", "6cRAes2lNNQ"], tricepsdown:["_w-HpW70nSQ", "IBGvZUzoQiQ"], running:["hMH1QYE8F7Q", "j2UmKxUANAE"]
};
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
/* Bài Thư viện 800+ (free-exercise-db) cùng động tác + cùng dụng cụ với bài của app → dùng chung video đã kiểm */
/* 21/11: bỏ alias khác tư thế / một-hai tay / dụng cụ (Seated Military ≠ Overhead Press đứng, Two-Dumbbell Row ≠ Single Arm Row, Split Squat ≠ Bulgarian…) → dùng video riêng của bài */
const EXDB_ALIAS = {
  Barbell_Full_Squat:"squat", Barbell_Squat:"squat", Olympic_Squat:"squat", Barbell_Deadlift:"deadlift", Romanian_Deadlift:"rdl",
  Butt_Lift_Bridge:"glutebridge", Barbell_Hip_Thrust:"hipthrust", Smith_Machine_Hip_Raise:"hipthrust",
  Barbell_Lunge:"lunges", Barbell_Walking_Lunge:"lunges", Bodyweight_Walking_Lunge:"lunges", Dumbbell_Lunges:"lunges", 
  Standing_Military_Press:"overheadpress", 
  Bent_Over_Barbell_Row:"bentoverrow", Bodyweight_Squat:"bwsquat", Cable_Crossover:"cablefly", 
  Cable_Rope_Overhead_Triceps_Extension:"ohtriext", Triceps_Overhead_Extension_with_Rope:"ohtriext", 
  Dumbbell_Bench_Press:"dbbench", Dumbbell_Incline_Row:"csrow", Dumbbell_Shoulder_Press:"dbpress", Seated_Dumbbell_Press:"dbpress", Face_Pull:"facepull",
  Front_Barbell_Squat:"frontsquat", Glute_Kickback:"kickback", Goblet_Squat:"gobletsquat", Hack_Squat:"hacksquat", Narrow_Stance_Hack_Squats:"hacksquat",
  Hammer_Curls:"hammercurl", Incline_Dumbbell_Press:"inclinedb", Leg_Press:"legpress", Narrow_Stance_Leg_Press:"legpress",
  Leverage_Chest_Press:"machinepress", Machine_Bench_Press:"machinepress", Lying_Leg_Curls:"legcurl", Machine_Preacher_Curls:"preacher", Preacher_Curl:"preacher",
  Seated_Cable_Rows:"cablerow", Side_Lateral_Raise:"lateralraise", Smith_Machine_Squat:"smithsquat",
  Standing_Calf_Raises:"calfraise", Standing_Barbell_Calf_Raise:"calfraise", Standing_Dumbbell_Calf_Raise:"calfraise",
  Smith_Machine_Calf_Raise:"calfraise", Thigh_Abductor:"abduction", Triceps_Pushdown:"tricepsdown", Ab_Crunch_Machine:"crunch", Crunches:"crunch",
  Dumbbell_Bicep_Curl:"bicepcurl", "Barbell_Bench_Press_-_Medium_Grip":"benchpress", Pullups:"pullup",
  Plank:"plank", Pushups:"pushup", Russian_Twist:"russiantwist", Hanging_Leg_Raise:"hangingleg", Dead_Bug:"deadbug", Mountain_Climbers:"mountainclimber",
  Farmers_Walk:"farmercarry", Kettlebell_Sumo_High_Pull:"", "Wide-Grip_Lat_Pulldown":"latpulldown", "Dips_-_Triceps_Version":"tricepdip",
  Inverted_Row:"invertedrow", "One-Arm_Dumbbell_Row":"dbrow", Skull_Crusher:"skullcrusher", "EZ-Bar_Skullcrusher":"skullcrusher",
  Bench_Dips:"tricepdip", Leg_Extensions:"legext", Dumbbell_Step_Ups:"stepup", Butterfly:"pecdeck", "Straight-Arm_Dumbbell_Pullover":"pullover",
};
/* 30/11 (v110): rà 1552 ID YouTube bằng oEmbed (tất cả còn tồn tại + nhúng được) và đọc tiêu đề: các video TỰ TÌM (media/yt) dưới đây
   SAI bài theo luật khớp chặt (một tay ↔ hai tay, ngồi ↔ đứng ↔ nằm, sai động tác / dụng cụ, video chung chung) → không dùng cho bài đó.
   Bài hết video sau khi gỡ → nút "Xem video trên YouTube" (tìm theo tên tiếng Anh). Báo cáo: E:\khovideogym\clips\_library_fix\ */
const YT_DENY = {
  "Adductor":["GmRSV_n2E_0"], "Alternate_Leg_Diagonal_Bound":["uTcApM3dC6I"], "Alternating_Deltoid_Raise":["mRfJZsn5DYY", "eaM8JxEn6Ig"], 
  "Alternating_Kettlebell_Press":["OHo4GZHem7U"], "Bench_Sprint":["zyO45IPmGeY"], "Bent-Knee_Hip_Raise":["V-5_KVKyPmk"], 
  "Bent_Over_One-Arm_Long_Bar_Row":["dpYI8K6e-jE"], "Bent_Press":["_FkbD0FhgVE"], "Bicycling":["Iwyvozckjak", "VaL7XWK3MVE"], 
  "Board_Press":["PTzUJkPrrDw"], "Body-Up":["lbEl3yg4YWA", "l6-aIZTbAR0"], "Box_Jump_Multiple_Response":["X3UYUjHNSvc"], "Box_Skip":["2K8UnggcF0M"], 
  "Brachialis-SMR":["yBssV1Vrmjc", "gyHsdmSo5qY"], "Butt-Ups":["AziObn0EXPA"], "Cable_One_Arm_Tricep_Extension":["7lYeoKRXO-0"], 
  "Car_Drivers":["wli4lWq8jVA"], "Chain_Press":["_FkbD0FhgVE", "5aZ0IhJS8O8"], "Clean_Deadlift":["HrXR9MxcU8g", "ZaTM37cfiDs"], 
  "Clock_Push-Up":["SG-w3jv88ec", "mECzqUIDWfU"], "Crossover_Reverse_Lunge":["mzPFverp8tM"], "Dancers_Stretch":["FI51zRzgIe4"], 
  "Dumbbell_Lying_Supination":["U2IxKQ-K_1Y"], "Dumbbell_Raise":["JMt_uxE8bBc"], "Dumbbell_Seated_One-Leg_Calf_Raise":["BxfKOyI8sUg", "ar8nav0jGoE"], 
  "Elbows_Back":["NM_FDASE4Pc"], "Extended_Range_One-Arm_Kettlebell_Floor_Press":["B340QckIfJM"], "Fast_Skipping":["GQlebWZpErk", "VLC6YO9w5iU"], 
  "Foot-SMR":["MPKVX6BYy2w"], "Frog_Hops":["fCc9UB0LuHk", "e9ZTJFHJDSk"], "Glute_Kickback":["A9aN_L4vexk"], 
  "IT_Band_and_Glute_Stretch":["1l8GPdtVX0M", "yntoiRjuZ0k"], "Isometric_Wipers":["X59_4RrU_aA"], "Keg_Load":["PTFvXBvIr9I"], 
  "Kettlebell_Thruster":["2qRbPR72N4Y"], "Kipping_Muscle_Up":["lbEl3yg4YWA"], "Landmine_Linear_Jammer":["XkvwvOje1DM", "4ijzH47Z7iA"], 
  "Lateral_Cone_Hops":["IjDguatdRKw"], "Leg_Lift":["JB2oyawG9KI", "PpZxg66ftYc"], "London_Bridges":["Q_Bpj91Yiis"], "Lying_Crossover":["PkLYH3uRtSs"], 
  "Lying_Glute":["LORVjN2bg5o", "wPM8icPu6H8"], "Neck_Press":["zoN5EH50Dro"], "On-Your-Back_Quad_Stretch":["ywgDXzYD6v8"], 
  "One-Arm_Kettlebell_Clean_and_Jerk":["DGql83eyHRE"], "One-Arm_Kettlebell_Para_Press":["B340QckIfJM"], "One-Arm_Kettlebell_Push_Press":["B340QckIfJM"], 
  "One-Arm_Kettlebell_Split_Snatch":["-xF3wm_-_9o"], "One-Arm_Overhead_Kettlebell_Squats":["AS8HBiHOUcM"], 
  "One_Arm_Pronated_Dumbbell_Triceps_Extension":["ekEo-BSg0_U"], "One_Leg_Barbell_Squat":["Jl1cxp0Iwv0"], "Overhead_Lat":["z-lxcsIN4T4", "diBoTD4-uG8"], 
  "Peroneals-SMR":["_M29fhv3LoI"], "Physioball_Hip_Bridge":["PhTDzR0TpZs"], "Platform_Hamstring_Slides":["4aKoYTkfKi4"], "Power_Jerk":["J2YH8S6-Pss"], 
  "Power_Stairs":["bJMM4nLGE4E", "C_PD737206s"], "Press_Sit-Up":["018EClOtVTM", "UMaZGY6CbC4"], "Push-Up_Wide":["pKZ-lkKKMws", "wD1M-f69Yy8"], 
  "Quick_Leap":["-3MsjiDqsKo"], "Rhomboids-SMR":["qFb25umy-2o"], "Rickshaw_Deadlift":["ggDbjddtEuY", "wxCVafxaEcQ"], "Runners_Stretch":["O1QHR3MxJa0"], 
  "Sandbag_Load":["nTbRZwp7OF4"], "Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension":["jpsP3D4N4UY"], "Seated_Calf_Stretch":["7SO6QzfBRaE"], 
  "Seated_Glute":["gB-xwUdFtgk"], "Seated_Hamstring_and_Calf_Stretch":["7SO6QzfBRaE"], "Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl":["cRLJ86m00cU"], 
  "Shoulder_Raise":["mRfJZsn5DYY", "eaM8JxEn6Ig"], "Single-Cone_Sprint_Drill":["WDi9ug9TN3Q"], "Single-Leg_Stride_Jump":["LzqXh1l0eFk"], 
  "Single_Dumbbell_Raise":["JMt_uxE8bBc"], "Single_Leg_Butt_Kick":["oMW59TKZvaI", "ShhQ7uV9gT8"], "Sit_Squats":["uBSoEWZu07k"], 
  "Speed_Squats":["MLoZuAkIyZI", "eFEVKmp3M4g"], "Spinal_Stretch":["IEgfCEjiyIw", "xzdvuM4iy4A"], "Standing_Leg_Curl":["vl5nUdE9mWM"], 
  "Thigh_Abductor":["-rDiQXjeXO0", "g9FtnmsIYgI"], "Upward_Stretch":["ktgtEWGhFd8"]
};
const ytOk = (exId, id)=> !(YT_DENY[exId] && YT_DENY[exId].indexOf(id) >= 0);
/* Video tìm tự động cho Thư viện 800+ (workflow media-yt-guides.yml → media/yt/index.json), nạp nền khi mở app */
let YT_EXDB = {};
try{ const c = G.localStorage && localStorage.getItem("fk_yt_exdb"); if(c){ const j = JSON.parse(c); if(j && typeof j === "object") YT_EXDB = j; } }catch(e){}
function loadExdbIndex(){
  try{
    if(typeof fetch !== "function") return;
    const base = (G.location && /^https?:/.test(G.location.protocol) && !/tapeasy\.app$/.test(G.location.hostname)) ? "https://tapeasy.app/" : "";
    // 2 nguồn: media/yt/index.json (tìm tự động mỗi đêm) + yt-manual.json (chọn tay, ưu tiên hơn)
    const get = u=> fetch(base + u, { cache: "no-cache" }).then(r=> r.ok ? r.json() : null).catch(()=> null);
    Promise.all([get("media/yt/index.json"), get("yt-manual.json")]).then(([a, m])=>{
      const out = {}, add = obj=>{ if(!obj || typeof obj !== "object") return; Object.keys(obj).forEach(k=>{ const v = obj[k]; if(/^[A-Za-z0-9_().,'-]{2,90}$/.test(k) && Array.isArray(v)){ const ids = v.filter(x=> YT_ID.test(x)).slice(0, 3); if(ids.length) out[k] = ids; } }); };
      add(a && a.items); add(m && (m.items || m));
      if(!Object.keys(out).length) return;
      YT_EXDB = out; try{ localStorage.setItem("fk_yt_exdb", JSON.stringify(out)); }catch(e){}
    });
  }catch(e){}
}
loadExdbIndex();
function idsFor(exId){
  exId = String(exId || "");
  /* M (v111): bài Hyrox "hx:<id>" — ID đã kiểm oEmbed trong hyrox/hyrox-exercises.js (YT) + góc 2 dùng chung bài Gym (YT_GYM) nếu thiếu */
  if(exId.indexOf("hx:") === 0){
    const E = G.FKHyroxEx, id = exId.slice(3); if(!E || !E.ytIds) return [];
    const own = E.ytIds(id).filter(x=> YT_ID.test(x)), x = E.byId && E.byId(id), g = x && x.ytGym && EX_YT[x.ytGym] ? EX_YT[x.ytGym] : [];
    return own.concat(g.filter(v=> own.indexOf(v) < 0)).slice(0, 2);
  }
  if(exId.indexOf("x:") === 0){ const k = exId.slice(2), a = YT_EXDB[k]; return Array.isArray(a) ? a.filter(x=> YT_ID.test(x) && ytOk(k, x)) : []; }
  const a = EX_YT[exId]; return Array.isArray(a) ? a.filter(x=> YT_ID.test(x)) : [];
}
/** khoá bài của item (bài app / bài thư viện qua bảng FV_CORE_EXDB / theo tên tiếng Anh trong ngoặc) */
function exKeyOf(item, name){
  try{
    /* M (v111): bài Hyrox (custom.hxId) → khoá riêng của kho Hyrox (KHÔNG đoán theo tên: "Ném bóng tường (Wall Balls)" ≠ tên bài Gym) */
    if(item && item.custom && item.custom.hxId){ const E = G.FKHyroxEx; const k = E && E.ytKey ? E.ytKey(String(item.custom.hxId)) : ""; return k && idsFor(k).length ? k : ""; }
    if(item && item.exerciseId && EX_YT[item.exerciseId]) return item.exerciseId;
    /* 30/11 (v110): bài chỉ còn tên (giáo án chia sẻ / PT / kho mẫu / bản cũ) → giải id thư viện từ tên (exdb.js fkItemExdbId / fkExdbIdByName) */
    const xid = (item && item.custom && (typeof fkItemExdbId === "function" ? fkItemExdbId(item) : item.custom.exDbId))
      || (!item && name && typeof fkExdbIdByName === "function" ? fkExdbIdByName(name) : "");
    if(xid && EXDB_ALIAS[xid] && EX_YT[EXDB_ALIAS[xid]]) return EXDB_ALIAS[xid];             // cùng động tác + dụng cụ với bài của app (video đã kiểm tay — ưu tiên)
    if(xid && Array.isArray(YT_EXDB[xid]) && YT_EXDB[xid].some(v=> YT_ID.test(v) && ytOk(xid, v))) return "x:" + xid;   // video tìm tự động cho đúng bài thư viện (trừ video đã gỡ)
    if(xid && typeof FV_CORE_EXDB !== "undefined"){ const k = Object.keys(FV_CORE_EXDB).find(k=> FV_CORE_EXDB[k] === xid); if(k && EX_YT[k]) return k; }
    const n = String(name || (item && item.custom && item.custom.name) || "").toLowerCase().trim();
    if(n && typeof EXERCISES !== "undefined"){
      const en = (/\(([^()]+)\)\s*$/.exec(n) || [])[1] || "";
      /* 30/11: đã biết bài thư viện (xid) mà chưa có video riêng → KHÔNG mượn video bài lõi chỉ vì trùng tên tiếng Anh ngắn
         (vd "Kéo xô xuống tay hẹp (Lat Pulldown)" tay hẹp ≠ bài lõi kéo xô tay rộng) — chỉ nhận khi trùng TRỌN tên */
      const k = Object.keys(EXERCISES).find(k=>{ const nm = String(EXERCISES[k].name || "").toLowerCase(); const e2 = (/\(([^()]+)\)\s*$/.exec(nm) || [])[1] || ""; return nm === n || (!xid && en && e2 && en === e2); });
      if(k && EX_YT[k]) return k;
    }
  }catch(e){}
  return "";
}
/* Y2 (02/12): bài Hyrox dùng video GẦN NHẤT → ghi chú ngắn (hyrox-exercises.js YT_NOTE) */
function hxNote(exId){ try{ const E = G.FKHyroxEx; if(String(exId).indexOf("hx:") !== 0 || !E || !E.ytNote) return ""; const n = E.ytNote(String(exId).slice(3)); return n ? `<p class="ytg-note">${esc(n)}</p>` : ""; }catch(e){ return ""; } }
function stripHTML(exId, name){
  const ids = idsFor(exId); if(!ids.length) return "";
  return `<div class="ytg" data-ytg="${esc(exId)}"><div class="ytg-h"><span class="material-symbols-rounded">play_circle</span>Video hướng dẫn kỹ thuật<small>${ids.length} góc quay · YouTube</small></div>
    <div class="ytg-row">${ids.map((id, i)=> `<button type="button" class="ytg-card" data-ytid="${id}" aria-label="Phát video hướng dẫn ${i + 1}: ${esc(name || "")}">
      <img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy"><span class="ytg-play"><span class="material-symbols-rounded">play_arrow</span></span><span class="ytg-n">Góc ${i + 1}</span></button>`).join("")}</div>
    ${hxNote(exId)}<button type="button" class="ytg-more" data-yt="${esc(url(name))}"><span class="material-symbols-rounded">search</span>Tìm thêm trên YouTube</button></div>`;
}
function playIn(card){
  const id = card && card.getAttribute("data-ytid"); if(!YT_ID.test(id || "")) return;
  const f = D.createElement("iframe");
  f.className = "ytg-frame"; f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
  f.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture; fullscreen"); f.setAttribute("allowfullscreen", ""); f.setAttribute("title", "Video hướng dẫn");
  f.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  const wrap = D.createElement("div"); wrap.className = "ytg-player"; wrap.appendChild(f);
  const open = D.createElement("button"); open.type = "button"; open.className = "ytg-open"; open.setAttribute("data-yt", "https://www.youtube.com/watch?v=" + id);
  open.innerHTML = `<span class="material-symbols-rounded">play_circle</span>Mở trên YouTube`;
  const box = card.closest(".ytg"); const old = box.querySelector(".ytg-player"); if(old) old.remove();
  box.querySelector(".ytg-row").after(wrap); wrap.after(open); const o2 = box.querySelectorAll(".ytg-open"); if(o2.length > 1) o2[0].remove();
  box.querySelectorAll(".ytg-card").forEach(c=> c.classList.toggle("on", c === card));
}
function open(u){
  if(!/^https:\/\/www\.youtube\.com\/(results\?search_query=|watch\?v=[A-Za-z0-9_-]{11}$)/.test(String(u || ""))) return false;
  try{
    const C = G.Capacitor, B = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Browser;
    if(B){ B.open({ url: u }); return true; }
  }catch(e){}
  try{ G.open(u, "_blank", "noopener"); }catch(e){}
  return true;
}
if(D && D.addEventListener) D.addEventListener("click", e=>{
  const c = e.target && e.target.closest ? e.target.closest("[data-ytid]") : null; if(c){ e.preventDefault(); playIn(c); return; }
  const b = e.target && e.target.closest ? e.target.closest("[data-yt]") : null; if(!b) return;
  e.preventDefault(); open(b.getAttribute("data-yt"));
});

/* ---- gắn vào các màn có sẵn ---- */
function sheetName(){ const sc = D && D.getElementById("sheet-content"); const h = sc && sc.querySelector("h3"); return h ? h.textContent : ""; }
function curItem(){ try{ return typeof session !== "undefined" && session && session.items ? session.items[session.idx] : null; }catch(e){ return null; } }
function addStrip(sc, item, name, where){
  if(!sc || sc.querySelector(".ytg")) return true;
  const k = exKeyOf(item, name), html = k ? stripHTML(k, name) : ""; if(!html) return false;
  if(where) where.insertAdjacentHTML("beforebegin", html); else sc.insertAdjacentHTML("beforeend", html);
  return true;
}
function addToSession(){
  const sc = D && D.getElementById("sheet-content"); if(!sc) return;
  // 19/11: màn tập KHÔNG chèn dải video riêng nữa — video YouTube nằm trong khối media trên cùng (ex-guide.js), ở đây chỉ còn nút tìm thêm trong mục Hướng dẫn
  if(sc.querySelector(".yt-btn")) return;
  const g = Array.from(sc.querySelectorAll("details.set-guide")).find(d=>{ const sm = d.querySelector("summary"); return sm && /Hướng dẫn kỹ thuật/.test(sm.textContent); });
  if(!g) return;
  const name = sheetName(); const html = button(name, "in-guide"); if(!html) return;
  g.insertAdjacentHTML("beforeend", html);
}
function itemByUid(uid){
  try{ const days = (G.state && state.plan && state.plan.days) || []; for(const d of days){ const it = (d.items || []).find(x=> x.uid === uid); if(it) return it; } }catch(e){}
  try{ if(typeof session !== "undefined" && session && session.items) return session.items.find(x=> x.uid === uid) || null; }catch(e){}
  return null;
}
function addToDetail(uid){
  const sc = D && D.getElementById("sheet-content"); if(!sc) return;
  const t = Array.from(sc.querySelectorAll(".card-title")).find(x=> /Hướng dẫn kỹ thuật/.test(x.textContent)); if(!t) return;
  addStrip(sc, itemByUid(uid), sheetName(), t);
  if(sc.querySelector(".yt-btn")) return;
  const p = t.nextElementSibling; const html = button(sheetName(), "in-detail"); if(!html) return;
  (p || t).insertAdjacentHTML("afterend", html);
}
function install(){
  if(typeof renderSessionStep === "function" && !renderSessionStep.__yt){ const f = renderSessionStep; renderSessionStep = function(){ const o = f.apply(this, arguments); try{ addToSession(); }catch(e){} return o; }; renderSessionStep.__yt = true; }
  if(typeof openExerciseDetail === "function" && !openExerciseDetail.__yt){ const f = openExerciseDetail; openExerciseDetail = function(uid){ const o = f.apply(this, arguments); try{ addToDetail(uid); }catch(e){} return o; }; openExerciseDetail.__yt = true; }
}
G.FKYT = { query, url, button, open, install, idsFor, exKeyOf, stripHTML, playIn, EX_YT, EXDB_ALIAS, YT_DENY, loadExdbIndex, get exdbCount(){ return Object.keys(YT_EXDB).length; } };
install();
if(D) D.addEventListener("DOMContentLoaded", install, { once: true });
})(typeof window !== "undefined" ? window : globalThis);
