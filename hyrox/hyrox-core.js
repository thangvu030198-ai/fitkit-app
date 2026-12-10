/* =========================================================================
   TapEasy · HYROX — lõi (hyrox/hyrox-core.js) · 23/11/2026 · docs/HYROX-INTEGRATION.md
   CHỈ nạp khi bộ môn = hyrox (sport-picker.js · FKSport.loadHyrox). Không timer, không listener nền.
   window.FKHyrox: STATIONS · stationSpec() · getProfile() · setProfile() · saveRaceResult() · activate() / deactivate() · active()
   T2 (24/11): saveWorkoutResult() · shareWorkout() · loadWorkout() / openWorkout(sessionId) — buổi tập 3D (hyrox-workout*.js, nạp lười).
   Dữ liệu: state.hyrox (JSON) = { v, profile:{division,gender,targetSec,raceDate}, stationPB:{}, stationPBDate:{}, runPaceSec, runPaceDate,
            racePB, planId, gymPlanId, log:{ hxId:[{date,sets:[{m,sec,kg,n}]}] } } · buổi race: state.sessions[] (sport:"hyrox").
   Cách "đổi nội dung cả app": giáo án Hyrox là giáo án thật trong state.plans (plan.sport = "hyrox"); khi vào Hyrox thì đổi
   state.activePlanId sang giáo án Hyrox (nhớ giáo án Fitness ở state.hyrox.gymPlanId) → trang chủ, lịch tuần, màn tập, chi tiết bài,
   ghi hiệp của Gym chạy nguyên với nội dung Hyrox. Các hàm bọc dưới đây chỉ làm việc khi active(); ở Fitness chúng gọi thẳng hàm gốc.
   ========================================================================= */
(function(G){
"use strict";
if(G.FKHyrox && G.FKHyrox.ready) return;
const D = document;
const STATIONS = [
  { n:1, key:"skierg",            name:"SkiErg",            nameVi:"SkiErg",            value:1000, unit:"m",   icon:"downhill_skiing", ref:276 },
  { n:2, key:"sled_push",         name:"Sled Push",         nameVi:"Đẩy xe trượt",      value:50,   unit:"m",   icon:"trolley",         ref:190 },
  { n:3, key:"sled_pull",         name:"Sled Pull",         nameVi:"Kéo xe trượt",      value:50,   unit:"m",   icon:"swipe_left",      ref:303 },
  { n:4, key:"burpee_broad_jump", name:"Burpee Broad Jump", nameVi:"Burpee bật xa",     value:80,   unit:"m",   icon:"sprint",          ref:338 },
  { n:5, key:"row",               name:"Rowing",            nameVi:"Chèo thuyền",       value:1000, unit:"m",   icon:"rowing",          ref:295 },
  { n:6, key:"farmers_carry",     name:"Farmers Carry",     nameVi:"Xách tạ đi bộ",     value:200,  unit:"m",   icon:"luggage",         ref:133 },
  { n:7, key:"sandbag_lunge",     name:"Sandbag Lunges",    nameVi:"Lunge vác bao cát", value:100,  unit:"m",   icon:"hiking",          ref:322 },
  { n:8, key:"wall_ball",         name:"Wall Balls",        nameVi:"Ném bóng tường",    value:100,  unit:"lần", icon:"sports_volleyball", ref:435 }
];
/* Bậc tải (rulebook 25/26): 1 = Nữ Open · 2 = Nữ Pro / Nam Open · 3 = Nam Pro. Xe trượt đã tính cả xe. */
const TIERS = {
  1:{ sled_push:102, sled_pull:78,  farmers_carry:16, sandbag_lunge:10, wall_ball:4 },
  2:{ sled_push:152, sled_pull:103, farmers_carry:24, sandbag_lunge:20, wall_ball:6 },
  3:{ sled_push:202, sled_pull:153, farmers_carry:32, sandbag_lunge:30, wall_ball:9 }
};
const DIVS = [{ id:"open", label:"Open" }, { id:"pro", label:"Pro" }, { id:"doubles", label:"Doubles" }];
const GENDERS = [{ id:"male", label:"Nam" }, { id:"female", label:"Nữ" }, { id:"mixed", label:"Mixed" }];
const HANOI = "2027-03-06";   // gợi ý: AIA HYROX Hanoi 6–7/3/2027 (người dùng tự xác nhận)
const DEF_TARGET = { "open|male":5400, "open|female":6000, "pro|male":4860, "pro|female":5220, "doubles|male":4620, "doubles|female":5340, "doubles|mixed":5040 };

const isObj = v=> !!v && typeof v === "object" && !Array.isArray(v);
const esc = s=> String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const num = (v, lo, hi, d)=>{ const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const today = ()=> (typeof todayStr === "function" ? todayStr() : new Date().toISOString().slice(0, 10));
const vn = n=> String(n).replace(".", ",");
function fmtSec(sec, long){
  sec = Math.round(Number(sec) || 0); if(!(sec > 0)) return "–";
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60, p = x=> String(x).padStart(2, "0");
  return h || long ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}
/* "4:35" · "1:02:03" · "275" (giây) · "4.5" (phút) → giây; sai → 0 */
function parseTime(v){
  const t = String(v == null ? "" : v).trim().replace(",", "."); if(!t) return 0;
  if(/^\d+(:\d{1,2}){1,2}$/.test(t)){ const a = t.split(":").map(Number); return a.length === 3 ? a[0] * 3600 + a[1] * 60 + a[2] : a[0] * 60 + a[1]; }
  const n = Number(t); if(!Number.isFinite(n) || n <= 0) return 0;
  return /\./.test(t) ? Math.round(n * 60) : Math.round(n);
}
function store(){
  if(!isObj(state.hyrox)) state.hyrox = { v:1 };
  const h = state.hyrox;
  if(!isObj(h.profile)) h.profile = {};
  if(!isObj(h.stationPB)) h.stationPB = {};
  if(!isObj(h.stationPBDate)) h.stationPBDate = {};
  if(!isObj(h.log)) h.log = {};
  return h;
}
function tierOf(division, gender){ const f = gender === "female"; return division === "pro" ? (f ? 2 : 3) : (f ? 1 : 2); }
function divisionLabel(division, gender){
  const d = (DIVS.find(x=> x.id === division) || DIVS[0]).label, g = (GENDERS.find(x=> x.id === gender) || GENDERS[0]).label;
  return `${d} ${g}`;
}
function stationSpec(key, division, gender){
  const s = STATIONS.find(x=> x.key === key); if(!s) return null;
  const p = getProfile(); division = division || p.division; gender = gender || p.gender;
  const kg = (TIERS[tierOf(division, gender)] || {})[key] || 0;
  let loadText = "";
  if(key === "skierg" || key === "row") loadText = "damper 6 (được chỉnh)";
  else if(key === "burpee_broad_jump") loadText = "trọng lượng cơ thể";
  else if(key === "farmers_carry") loadText = `2 × ${kg} kg`;
  else if(key === "wall_ball") loadText = `bóng ${kg} kg · đích ${gender === "female" ? "2,70" : "3,00"} m`;
  else if(key === "sandbag_lunge") loadText = `bao ${kg} kg`;
  else loadText = `${kg} kg (cả xe)`;
  if(gender === "mixed" && kg) loadText += " · nữ dùng bậc nữ";
  return { key, n:s.n, name:s.name, nameVi:s.nameVi, value:s.value, unit:s.unit, icon:s.icon, loadKg:kg, loadText };
}
const EQUIP_IDS = ["skierg", "rower", "sled", "air_bike", "treadmill", "wallball", "sandbag"];
const KIT_IDS = ["kettlebell", "dumbbell", "barbell", "plate", "band", "slamball", "cable", "pullbar", "rope"];   // W1: = FKHyroxEx.KIT (core nạp trước exercises)
const EQ_ALL = EQUIP_IDS.concat(KIT_IDS);
function getProfile(){
  const h = isObj(state.hyrox) ? state.hyrox : {}, p = isObj(h.profile) ? h.profile : {};
  const division = DIVS.some(x=> x.id === p.division) ? p.division : "open";
  let gender = GENDERS.some(x=> x.id === p.gender) ? p.gender : ((state.profile && state.profile.gender) === "female" ? "female" : "male");
  if(gender === "mixed" && division !== "doubles") gender = "male";
  const targetSec = Math.round(num(p.targetSec, 2400, 6 * 3600, DEF_TARGET[division + "|" + gender] || 5400));
  const raceDate = typeof p.raceDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.raceDate) ? p.raceDate : "";
  const stationPB = {}; STATIONS.forEach(s=>{ const v = Number(h.stationPB && h.stationPB[s.key]); if(v > 0) stationPB[s.key] = Math.round(v); });
  /* T5: "Dụng cụ có ở phòng tập" — equip[id] = false khi KHÔNG có (mặc định có đủ); id theo FKHyroxEx.EQUIP */
  /* P0-5: nhiều phòng tập (gyms.js) → dụng cụ theo phòng đang chọn (state.hyrox.gymEquip[id]); chưa có thì dùng equip chung */
  const ge = gymEquipSrc(h), eqSrc = ge || (isObj(p.equip) ? p.equip : {});
  const equip = {}; EQUIP_IDS.forEach(k=>{ equip[k] = eqSrc[k] !== false; });
  /* W1 (09/12): dụng cụ nhỏ (tạ ấm, tạ đơn…) — cùng đối tượng lưu với equip (false = không có) + hồ sơ dụng cụ đã chọn */
  const kit = {}; KIT_IDS.forEach(k=>{ kit[k] = eqSrc[k] !== false; });
  const equipPreset = typeof p.equipPreset === "string" && /^(full|gym|box|home_db|none|custom)$/.test(p.equipPreset) ? p.equipPreset : "";
  /* P0-5 (01/12): thiết lập 60 giây — giải đua, 5 km tự khai, số buổi/tuần, ngày rảnh */
  const days = ["T2","T3","T4","T5","T6","T7","CN"];
  const freeDays = Array.isArray(p.freeDays) ? days.filter(d=> p.freeDays.includes(d)) : [];
  return { division, gender, targetSec, raceDate, stationPB, equip, kit, equipPreset, runPaceSec: Math.round(num(h.runPaceSec, 0, 3600, 0)),
    raceName: typeof p.raceName === "string" ? p.raceName.slice(0, 60) : "", fiveKSec: Math.round(num(p.fiveKSec, 0, 7200, 0)),
    daysPerWeek: Math.round(num(p.daysPerWeek, 0, 6, 0)), freeDays };
}
function gymEquipSrc(h){
  try{ const g = G.FKGyms && G.FKGyms.active && G.FKGyms.active(); if(g && isObj(h.gymEquip) && isObj(h.gymEquip[g.id])) return h.gymEquip[g.id]; }catch(e){}
  return null;
}
function setProfile(patch){
  const h = store(), p = h.profile; patch = patch || {};
  if(DIVS.some(x=> x.id === patch.division)) p.division = patch.division;
  if(GENDERS.some(x=> x.id === patch.gender)) p.gender = patch.gender;
  if(patch.targetSec != null){ const t = Math.round(Number(patch.targetSec)); if(t >= 2400 && t <= 6 * 3600) p.targetSec = t; else if(!patch.targetSec) delete p.targetSec; }
  /* W1: hồ sơ dụng cụ sẵn ("Phòng gym thường", "Ở nhà có tạ đơn"…) = đặt cả 16 món; chỉnh tay từng món sau đó → "custom" */
  if(typeof patch.equipPreset === "string"){ const pm = G.FKHyroxEx && G.FKHyroxEx.presetMap ? G.FKHyroxEx.presetMap(patch.equipPreset) : null;
    if(pm){ patch = Object.assign({}, patch, { equip: Object.assign({}, pm, isObj(patch.equip) ? patch.equip : {}) }); p.equipPreset = patch.equipPreset; } }
  else if(isObj(patch.equip) || isObj(patch.kit)) p.equipPreset = "custom";
  if(isObj(patch.kit)) patch = Object.assign({}, patch, { equip: Object.assign({}, isObj(patch.equip) ? patch.equip : {}, patch.kit) });
  if(isObj(patch.equip)){ const e = isObj(p.equip) ? p.equip : {}; EQ_ALL.forEach(k=>{ if(typeof patch.equip[k] === "boolean"){ if(patch.equip[k]) delete e[k]; else e[k] = false; } }); if(Object.keys(e).length) p.equip = e; else delete p.equip;
    try{ const g = G.FKGyms && G.FKGyms.active && G.FKGyms.active(); if(g){ if(!isObj(h.gymEquip)) h.gymEquip = {}; const ge = isObj(h.gymEquip[g.id]) ? h.gymEquip[g.id] : {};
      EQ_ALL.forEach(k=>{ if(typeof patch.equip[k] === "boolean"){ if(patch.equip[k]) delete ge[k]; else ge[k] = false; } }); h.gymEquip[g.id] = ge; } }catch(e){} }
  if(patch.raceName != null) p.raceName = String(patch.raceName).replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 60);
  if(patch.fiveKSec != null){ const f = Math.round(Number(patch.fiveKSec)); if(f >= 780 && f <= 7200) p.fiveKSec = f; else delete p.fiveKSec; }
  if(patch.daysPerWeek != null){ const n = Math.round(Number(patch.daysPerWeek)); if(n >= 2 && n <= 6) p.daysPerWeek = n; else delete p.daysPerWeek; }
  if(Array.isArray(patch.freeDays)) p.freeDays = ["T2","T3","T4","T5","T6","T7","CN"].filter(d=> patch.freeDays.includes(d));
  if(patch.raceDate != null) p.raceDate = /^\d{4}-\d{2}-\d{2}$/.test(String(patch.raceDate)) ? String(patch.raceDate) : "";
  const cur = getProfile(); p.division = cur.division; p.gender = cur.gender;
  try{ if(G.FKHyroxPlans) G.FKHyroxPlans.sync(); }catch(e){}
  save(); changed();
  return getProfile();
}
/* W1: bản đồ dụng cụ đầy đủ (máy + dụng cụ nhỏ) cho FKHyroxSessions.adapt */
function equipMap(){ const p = getProfile(); return Object.assign({}, p.equip, p.kit); }
/* W1: "Đổi bài" thủ công — state.hyrox.swapPicks[sessionId]["phần:khối"] = id bài thay (CHAIN) | "orig" (giữ bài gốc dù thiếu dụng cụ) */
function swapPicks(sid){ const h = isObj(state.hyrox) ? state.hyrox : {}; const m = isObj(h.swapPicks) && isObj(h.swapPicks[sid]) ? h.swapPicks[sid] : {}; return Object.assign({}, m); }
function setSwapPick(sid, key, id){
  sid = String(sid || "").replace(/[^\w-]/g, "").slice(0, 40); key = String(key || ""); if(!sid || !/^\d{1,2}:\d{1,2}$/.test(key)) return false;
  const h = store(); if(!isObj(h.swapPicks)) h.swapPicks = {};
  const m = isObj(h.swapPicks[sid]) ? h.swapPicks[sid] : (h.swapPicks[sid] = {});
  if(id == null || id === "") delete m[key]; else m[key] = String(id).replace(/[^\w-]/g, "").slice(0, 32);
  if(!Object.keys(m).length) delete h.swapPicks[sid];
  const ids = Object.keys(h.swapPicks); if(ids.length > 60) ids.slice(0, ids.length - 60).forEach(k=> delete h.swapPicks[k]);
  save(); changed(); return true;
}
function save(){ try{ return typeof saveState === "function" ? saveState() : false; }catch(e){ return false; } }
function changed(){ try{ D.dispatchEvent(new G.CustomEvent("fk:hyrox-changed")); }catch(e){} }

/* ---- dự đoán thời gian về đích (ước tính): 8 × pace 1 km + Σ PB trạm × 1,1 + Roxzone theo mức tham chiếu. Cần pace + ≥ 4 PB trạm. ---- */
function predict(){
  const p = getProfile(), n = Object.keys(p.stationPB).length;
  if(!(p.runPaceSec > 0) || n < 4) return { sec:0, need: !(p.runPaceSec > 0) ? "pace" : "stations", have:n };
  /* P0-1 (01/12): cùng MỘT mô hình với dải dự đoán trên trang chủ (hyrox-p0.js · band().mid) để mọi màn hiện cùng một con số */
  try{ if(G.FKHyroxP0 && G.FKHyroxP0.band){ const b = G.FKHyroxP0.band(); if(b && b.mid > 0) return { sec: b.mid, have:n, need:"", band:b }; } }catch(e){}
  const k = p.gender === "female" && p.division === "open" ? 1.04 : p.division === "pro" ? 1.08 : 1;
  let st = 0; STATIONS.forEach(s=>{ st += (p.stationPB[s.key] || s.ref * k) * 1.1; });
  return { sec: Math.round(8 * p.runPaceSec * 1.04 + st + 420), have:n, need:"" };
}
function daysToRace(){
  const p = getProfile(); if(!p.raceDate) return null;
  const a = new Date(today() + "T00:00:00"), b = new Date(p.raceDate + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

/* ---- API cho module race (H2): lưu kết quả vào lịch sử chung với sport:"hyrox", cập nhật PB trạm / pace ---- */
function saveRaceResult(result){
  const h = store(); let r;
  try{ r = JSON.parse(JSON.stringify(result || {})); }catch(e){ r = {}; }
  if(!isObj(r)) r = {};
  const startedAt = num(r.startedAt, 0, 8.64e15, Date.now()), totalSec = Math.round(num(r.totalSec, 0, 86400, 0));
  const prof = getProfile();
  r.startedAt = startedAt; r.totalSec = totalSec;
  r.division = DIVS.some(x=> x.id === r.division) ? r.division : prof.division;
  r.gender = GENDERS.some(x=> x.id === r.gender) ? r.gender : prof.gender;
  r.method = String(r.method || "manual").replace(/[^\w-]/g, "").slice(0, 16) || "manual";
  r.targetSec = Math.round(num(r.targetSec, 0, 86400, prof.targetSec));
  const txt = (v, n)=> String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, "").slice(0, n);
  const srcSplits = (Array.isArray(r.splits) ? r.splits : []).filter(isObj).slice(0, 40);
  r.splits = srcSplits.map(s=> ({
    type: s.type === "run" || s.type === "station" || s.type === "roxzone" ? s.type : "station", idx: Math.round(num(s.idx, 0, 16, 0)),
    name: String(s.name == null ? "" : s.name).replace(/[<>\u0000-\u001f]/g, "").slice(0, 40), sec: Math.round(num(s.sec, 0, 86400, 0)),
    targetSec: Math.round(num(s.targetSec, 0, 86400, 0)), value: num(s.value, 0, 1e6, 0), unit: txt(s.unit, 8) })).map((o, i)=>{
      /* H3: trường mới của module race — key/nameVi (trạm), entered/enteredUnit (ô nhập nhanh), est (roxzone ước lượng), auto (tự chuyển chặng) */
      const s = srcSplits[i]; if(o.type === "station"){ const st = STATIONS[o.idx - 1]; if(st){ o.key = st.key; o.nameVi = st.nameVi; } }
      if(s.entered != null && Number.isFinite(Number(s.entered))){ o.entered = num(s.entered, 0, 1e5, 0); o.enteredUnit = txt(s.enteredUnit, 8); }
      if(s.est) o.est = true; if(s.auto) o.auto = txt(s.auto, 12);
      return o; });
  r.partial = !!r.partial; r.legsDone = Math.round(num(r.legsDone, 0, 16, r.splits.filter(s=> s.type !== "roxzone").length)); r.finishedAt = num(r.finishedAt, 0, 8.64e15, 0);
  const id = "hxr" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const d = new Date(startedAt), date = typeof todayStr === "function" ? todayStr(d) : d.toISOString().slice(0, 10);
  const newSt = [], prevTotal = Number(h.racePB) || 0;
  r.splits.forEach(s=>{
    if(s.type !== "station" || !(s.sec > 0)) return;
    const st = STATIONS[s.idx - 1]; if(!st) return;
    if(!(h.stationPB[st.key] > 0) || s.sec < h.stationPB[st.key]){ h.stationPB[st.key] = s.sec; h.stationPBDate[st.key] = date; newSt.push(st.key); }
  });
  const runs = r.splits.filter(s=> s.type === "run" && s.sec > 0);
  if(runs.length){ h.runPaceSec = Math.round(runs.reduce((a, s)=> a + s.sec, 0) / runs.length); h.runPaceDate = date; }
  const full = !r.partial && r.splits.filter(s=> s.type === "station" && s.sec > 0).length >= 8 && runs.length >= 8 && totalSec > 0;   // kết thúc sớm (partial) không bao giờ tính PB tổng
  const totalPB = full && (!(prevTotal > 0) || totalSec < prevTotal);
  if(totalPB) h.racePB = totalSec;
  if(!Array.isArray(state.sessions)) state.sessions = [];
  state.sessions.push({ id, sport:"hyrox", kind:"hyrox-race", date, startedAt, totalSec, title: r.partial ? "Mô phỏng race (kết thúc sớm)" : "Mô phỏng race", partial: r.partial, planId: r.planId || null, race:r });
  if(state.sessions.length > 200) state.sessions = state.sessions.slice(-200);
  if(Array.isArray(state.finishedDates) && !state.finishedDates.includes(date)){ state.finishedDates.push(date); state.finishedDates.sort(); }
  try{   // nhật ký buổi tập dùng chung (training-pro) — lọc theo sport
    const T = G.FKTP; if(T && T.store){ const L = T.store().log;
      const sm = { run:0, station:0, roxzone:0 }; r.splits.forEach(x=>{ if(sm[x.type] != null) sm[x.type] += Number(x.sec) || 0; });
      L.push({ id, sid:id, sport:"hyrox", kind:"hyrox-race", hx:{ run: Math.round(sm.run), station: Math.round(sm.station), rox: Math.round(sm.roxzone) }, date, dayKey:"", planId: h.planId || null, planName:"Hyrox", title:`Mô phỏng race · ${divisionLabel(r.division, r.gender)}${r.partial ? " (kết thúc sớm)" : ""}`, startedAt, endedAt: startedAt + totalSec * 1000,
        dur: totalSec, volume:0, sets: r.splits.filter(s=> s.type === "station").length, reps:0, completed: r.splits.filter(s=> s.type !== "roxzone" && s.sec > 0).length, total:16, exercises:[],
        prs: newSt.map(k=> ({ name: (STATIONS.find(s=> s.key === k) || {}).nameVi || k, text:"PB trạm mới" })), week:0, weeks:0, deload:false, note:"" }); } }catch(e){}
  api.lastRaceSummary = { id, newPB:{ stations:newSt, total: !!totalPB }, prevTotalSec: prevTotal };
  save(); changed(); rerender();
  return id;
}

/* ---- H3: chia sẻ kết quả mô phỏng race — dùng luồng chia sẻ buổi tập sẵn có (training-pro.js · thẻ tổng kết → Chia sẻ / Lưu ảnh),
   luôn kèm nhãn "Hyrox". Không có thẻ tổng kết (module chưa nạp) → chia sẻ chữ qua shareText / navigator.share. Trả về "card" | "text" | "". ---- */
function raceShareText(res){
  res = isObj(res) ? res : {}; const sum = { run:0, station:0, roxzone:0 };
  (Array.isArray(res.splits) ? res.splits : []).forEach(s=>{ if(s && sum[s.type] != null) sum[s.type] += Number(s.sec) || 0; });
  return `Hyrox · Mô phỏng race (${divisionLabel(res.division, res.gender)})${res.partial ? " — kết thúc sớm" : ""}: ${fmtSec(res.totalSec, true)} — chạy ${fmtSec(sum.run)}, 8 trạm ${fmtSec(sum.station)}, roxzone ${fmtSec(sum.roxzone)}. #Hyrox #TapEasy`;
}
function shareRace(id, result){
  let e = null, res = result;
  try{ const T = G.FKTP; e = T && T.store ? T.store().log.find(x=> x && (x.id === id || x.sid === id)) : null; }catch(_){}
  if(!isObj(res)){ const ss = (Array.isArray(state.sessions) ? state.sessions : []).find(x=> x && x.id === id); res = ss && ss.race; }
  if(e){ e.sport = "hyrox"; if(!/hyrox/i.test(String(e.planName || ""))) e.planName = e.planName ? "Hyrox · " + e.planName : "Hyrox"; }
  try{ if(e && G.FKTP && typeof G.FKTP.openShareCard === "function"){ G.FKTP.openShareCard(e); return "card"; } }catch(_){}
  const text = raceShareText(res);
  try{ if(typeof shareText === "function"){ shareText("Hyrox · Mô phỏng race", text); return "text"; } }catch(_){}
  try{ if(navigator.share){ navigator.share({ title:"Hyrox · Mô phỏng race", text }).catch(()=>{}); return "text"; } }catch(_){}
  return "";
}

/* ---- T2 (24/11): BUỔI TẬP 3D (hyrox-workout.js) — lưu kết quả vào lịch sử chung (sport:"hyrox", kind:"hyrox-workout"),
   PB trạm khi làm ĐỦ cự ly thi, pace 1 km từ đoạn chạy ≥ 1 km, kỷ lục riêng của từng buổi (nhanh nhất / nhiều vòng AMRAP nhất). ---- */
const WK_TYPES = ["run", "station", "exercise", "rest"];
function wkSessions(sid){ return (Array.isArray(state.sessions) ? state.sessions : []).filter(x=> x && x.kind === "hyrox-workout" && x.workout && x.workout.sessionId === sid && !x.partial); }
function saveWorkoutResult(result){
  const h = store(); let r;
  try{ r = JSON.parse(JSON.stringify(result || {})); }catch(e){ r = {}; }
  if(!isObj(r)) r = {};
  const txt = (v, n)=> String(v == null ? "" : v).replace(/[<>\u0000-\u001f]/g, "").slice(0, n);
  const prof = getProfile();
  const startedAt = num(r.startedAt, 0, 8.64e15, Date.now()), totalSec = Math.round(num(r.totalSec, 0, 86400, 0));
  const o = { sessionId: txt(r.sessionId, 40), name: txt(r.name, 80) || "Buổi tập Hyrox", group: txt(r.group, 16), startedAt, totalSec,
    division: DIVS.some(x=> x.id === r.division) ? r.division : prof.division, gender: GENDERS.some(x=> x.id === r.gender) ? r.gender : prof.gender,
    planId: r.planId ? txt(r.planId, 60) : null, partial: !!r.partial, finishedAt: num(r.finishedAt, 0, 8.64e15, 0),
    workSteps: Math.round(num(r.workSteps, 0, 2000, 0)), stepsDone: Math.round(num(r.stepsDone, 0, 2000, 0)), steps: Math.round(num(r.steps, 0, 2000, 0)) };
  o.splits = (Array.isArray(r.splits) ? r.splits : []).filter(isObj).slice(0, 400).map(x=>{
    const t = isObj(x.target) ? x.target : {}, tg = {};
    ["m", "reps", "sec", "cal"].forEach(k=>{ if(Number(t[k]) > 0) tg[k] = num(t[k], 0, 1e5, 0); });
    const y = { type: WK_TYPES.includes(x.type) ? x.type : "exercise", key: txt(x.key, 24), name: txt(x.name, 60), sec: Math.round(num(x.sec, 0, 86400, 0) * 10) / 10,
      target: tg, unit: txt(x.unit, 8), round: Math.round(num(x.round, 0, 999, 1)), rounds: Math.round(num(x.rounds, 0, 999, 1)), how: txt(x.how, 6) };
    if(x.value != null && Number.isFinite(Number(x.value))) y.value = num(x.value, 0, 1e5, 0);
    if(x.amrapRounds != null) y.amrapRounds = Math.round(num(x.amrapRounds, 0, 999, 0));
    if(x.work != null && Number.isFinite(Number(x.work))) y.work = num(x.work, 0, 3600, 0);
    if(x.cut) y.cut = true;
    return y; });
  o.amrap = isObj(r.amrap) ? { rounds: Math.round(num(r.amrap.rounds, 0, 999, 0)), blocks: Math.round(num(r.amrap.blocks, 0, 99, 0)) } : null;
  o.test = isObj(r.test) ? { kind: r.test.kind === "run" ? "run" : "station", key: txt(r.test.key, 24), m: num(r.test.m, 0, 1e5, 0) } : null;
  const id = "hxw" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const d = new Date(startedAt), date = typeof todayStr === "function" ? todayStr(d) : d.toISOString().slice(0, 10);
  const before = predict().sec;
  /* PB trạm: split đủ cự ly thi (không cắt ngang, ô nhập — nếu có — không ít hơn mục tiêu) */
  const newSt = [];
  o.splits.forEach(x=>{
    if(x.type !== "station" || x.cut || !(x.sec > 0)) return;
    const st = STATIONS.find(z=> z.key === x.key); if(!st) return;
    const want = st.unit === "lần" ? x.target.reps : x.target.m;
    if(!(want >= st.value) || (x.value != null && x.value < st.value)) return;
    if(!(h.stationPB[st.key] > 0) || x.sec < h.stationPB[st.key]){ h.stationPB[st.key] = Math.round(x.sec); h.stationPBDate[st.key] = date; if(!newSt.includes(st.key)) newSt.push(st.key); }
    try{ const L = Array.isArray(h.log[ST_LIB[st.key]]) ? h.log[ST_LIB[st.key]] : (h.log[ST_LIB[st.key]] = []); L.push({ date, sets:[st.unit === "lần" ? { n: st.value, sec: Math.round(x.sec) } : { m: st.value, sec: Math.round(x.sec) }] }); if(L.length > 40) h.log[ST_LIB[st.key]] = L.slice(-40); }catch(e){}
  });
  /* pace 1 km: đoạn chạy theo quãng ≥ 1 km, chạy hết */
  const runs = o.splits.filter(x=> x.type === "run" && !x.cut && x.target.m >= 1000 && x.sec > 0);
  let runNew = false;
  if(runs.length && !o.partial || (runs.length && o.test && o.test.kind === "run")){
    const pace = Math.round(runs.reduce((a, x)=> a + x.sec / (x.target.m / 1000), 0) / runs.length);
    if(pace >= 120 && pace <= 1800){ runNew = !(h.runPaceSec > 0) || pace < h.runPaceSec; h.runPaceSec = pace; h.runPaceDate = date; }
    /* P0-1: bài kiểm tra chạy 1 km / 5 km → lưu riêng (mô hình dự đoán dùng công thức Riegel theo cự ly đã chạy) */
    if(o.test && o.test.kind === "run" && !o.partial){ const tot = runs.reduce((a, x)=> a + x.sec, 0), m = runs.reduce((a, x)=> a + x.target.m, 0);
      if(m >= 4900 && tot > 600){ h.fiveKSec = Math.round(tot * 5000 / m); h.fiveKDate = date; } else if(m >= 1000 && m < 4900 && tot > 120){ h.oneKSec = Math.round(tot * 1000 / m); h.oneKDate = date; } }
  }
  /* kỷ lục của buổi: for time → nhanh nhất; có AMRAP → nhiều vòng nhất */
  const prev = wkSessions(o.sessionId), last = prev[prev.length - 1];
  const isAm = !!(o.amrap && o.amrap.rounds != null && o.splits.some(x=> x.amrapRounds != null));
  const bestSec = prev.reduce((a, x)=> !a || x.totalSec < a ? x.totalSec : a, 0), bestRounds = prev.reduce((a, x)=> Math.max(a, (x.workout.amrap && x.workout.amrap.rounds) || 0), 0);
  const newBest = !o.partial && prev.length > 0 && (isAm ? o.amrap.rounds > bestRounds : totalSec > 0 && totalSec < bestSec);
  if(!Array.isArray(state.sessions)) state.sessions = [];
  state.sessions.push({ id, sport:"hyrox", kind:"hyrox-workout", date, startedAt, totalSec, title: o.name + (o.partial ? " (kết thúc sớm)" : ""), partial: o.partial, planId: o.planId, sessionId: o.sessionId, workout:o });
  if(state.sessions.length > 200) state.sessions = state.sessions.slice(-200);
  if(Array.isArray(state.finishedDates) && !state.finishedDates.includes(date)){ state.finishedDates.push(date); state.finishedDates.sort(); }
  try{   // nhật ký buổi tập dùng chung (training-pro) — thẻ chia sẻ "Hyrox"
    const T = G.FKTP; if(T && T.store){ const L = T.store().log;
      const sm = { run:0, station:0 }; let km = 0;
      o.splits.forEach(x=>{ if(x.type === "run"){ sm.run += x.sec; km += x.target.m ? (x.cut ? 0 : x.target.m) : 0; } else if(x.type === "station" || x.type === "exercise") sm.station += x.sec; });
      const work = o.splits.filter(x=> x.type !== "rest");
      const prs = newSt.map(k=> ({ name: (STATIONS.find(s=> s.key === k) || {}).nameVi || k, text:"PB trạm mới" }));
      if(runNew && o.test && o.test.kind === "run") prs.push({ name:"Pace 1 km", text: fmtSec(h.runPaceSec) + "/km" });
      if(newBest) prs.push({ name: o.name, text: isAm ? `${o.amrap.rounds} vòng — kỷ lục buổi` : "Kỷ lục buổi mới" });
      L.push({ id, sid:id, sport:"hyrox", kind:"hyrox-workout", hx:{ run: Math.round(sm.run), station: Math.round(sm.station), km: Math.round(km / 100) / 10, rounds: isAm ? o.amrap.rounds : 0 },
        date, dayKey:"", planId: o.planId || h.planId || null, planName:"Hyrox", title: o.name + (o.partial ? " (kết thúc sớm)" : ""), startedAt, endedAt: startedAt + totalSec * 1000,
        dur: totalSec, volume:0, sets: work.length, reps:0, completed: work.filter(x=> !x.cut).length, total: o.workSteps || work.length, exercises:[], prs, week:0, weeks:0, deload:false, note:"" }); } }catch(e){}
  api.lastWorkoutSummary = { id, newPB:{ stations:newSt, run: runNew }, newBest, prevSec: last ? last.totalSec : 0, prevRounds: last && last.workout.amrap ? last.workout.amrap.rounds : 0,
    bestSec, bestRounds, count: prev.length, predictBefore: before, predictAfter: predict().sec };
  save(); changed(); rerender();
  return id;
}
const ST_LIB = { skierg:"hx-skierg", sled_push:"hx-sled-push", sled_pull:"hx-sled-pull", burpee_broad_jump:"hx-bbj", row:"hx-row", farmers_carry:"hx-farmers", sandbag_lunge:"hx-lunge", wall_ball:"hx-wallball" };
function workoutShareText(res){
  res = isObj(res) ? res : {};
  const am = res.amrap && res.amrap.rounds ? ` · ${res.amrap.rounds} vòng AMRAP` : "";
  return `Hyrox · ${res.name || "Buổi tập"}${res.partial ? " (kết thúc sớm)" : ""}: ${fmtSec(res.totalSec)}${am} — ${divisionLabel(res.division, res.gender)}. #Hyrox #TapEasy`;
}
function shareWorkout(id, result){
  let e = null;
  try{ const T = G.FKTP; e = T && T.store ? T.store().log.find(x=> x && (x.id === id || x.sid === id)) : null; }catch(_){}
  if(e){ e.sport = "hyrox"; if(!/hyrox/i.test(String(e.planName || ""))) e.planName = e.planName ? "Hyrox · " + e.planName : "Hyrox"; }
  try{ if(e && G.FKTP && typeof G.FKTP.openShareCard === "function"){ G.FKTP.openShareCard(e); return "card"; } }catch(_){}
  let res = result; if(!isObj(res)){ const ss = (Array.isArray(state.sessions) ? state.sessions : []).find(x=> x && x.id === id); res = ss && ss.workout; }
  const text = workoutShareText(res);
  try{ if(typeof shareText === "function"){ shareText("Hyrox · Buổi tập", text); return "text"; } }catch(_){}
  try{ if(navigator.share){ navigator.share({ title:"Hyrox · Buổi tập", text }).catch(()=>{}); return "text"; } }catch(_){}
  return "";
}

/* ---- bài Hyrox trong giáo án / buổi tập ---- */
const exOf = item=>{ const id = item && item.custom && item.custom.hxId; return id && G.FKHyroxEx ? G.FKHyroxEx.byId(id) : null; };
const timedItem = item=>{ const ex = exOf(item); return !!(ex && ex.fields.includes("t")); };
function makeItem(id, o){
  const ex = G.FKHyroxEx && G.FKHyroxEx.byId(id); if(!ex) return null; o = o || {};
  const sp = ex.st ? stationSpec(ex.st) : null;
  return { uid: (typeof uid === "function" ? uid() : "hx" + Math.random().toString(36).slice(2)), exerciseId:null,
    custom:{ name: ex.name, muscle: ex.muscle, equipment: sp && sp.loadKg ? `${ex.equipment} · ${sp.loadText}` : ex.equipment, guide: ex.guide, hxId: ex.id },
    sets: o.sets || ex.sets, reps: o.reps || ex.reps, restSec: o.restSec != null ? o.restSec : ex.restSec, clipId:null };
}
const FLD = { m:["m", "numeric", "Quãng (m)"], t:["phút:giây", "text", "Thời gian"], kg:["kg", "decimal", "Tạ (kg)"], n:["lần", "numeric", "Số lần"] };
function rowDefaults(item, ex){
  const m = /(\d+(?:[.,]\d+)?)\s*(m|lần|km)\b/i.exec(String(item.reps || "")), sp = ex.st ? stationSpec(ex.st) : null, o = {};
  if(m){ const v = Number(m[1].replace(",", ".")); if(/lần/i.test(m[2])) o.n = v; else o.m = /km/i.test(m[2]) ? v * 1000 : v; }
  if(sp && sp.loadKg) o.kg = sp.loadKg;
  return o;
}
/* app.js (renderSessionStep) gọi: hàng hiệp của bài Hyrox = ô m / thời gian / kg (hoặc số lần) thay cho kg × lần */
function setRowHTML(item, r, i){
  const ex = exOf(item); if(!ex || !ex.fields.includes("t")) return "";
  if(!isObj(r.hx)) r.hx = rowDefaults(item, ex);
  return `<span class="hx-set" style="flex:2">${ex.fields.map(f=>{ const d = FLD[f]; return `<input type="text" inputmode="${d[1]}" autocomplete="off" data-hx-f="${f}" data-hx-i="${i}" value="${esc(r.hx[f] == null ? "" : (f === "t" && typeof r.hx.t === "number" ? fmtSec(r.hx.t) : r.hx[f]))}" placeholder="${d[0]}" aria-label="${d[2]} hiệp ${i + 1}">`; }).join("")}</span>`;
}
function bindSetRows(item, rows){
  if(!exOf(item) || !D.querySelectorAll) return;
  D.querySelectorAll("#sheet-content [data-hx-f]").forEach(inp=>{ if(!inp || !inp.addEventListener) return; inp.addEventListener("input", ()=>{
    const r = rows[Number(inp.dataset.hxI)], f = inp.dataset.hxF; if(!r) return; if(!isObj(r.hx)) r.hx = {};
    r.hx[f] = String(inp.value || "").slice(0, 10);
    try{ if(typeof fkSessSoon === "function") fkSessSoon(); }catch(e){}
  }); });
}
function recordRows(item, meta, doneRows, date){
  const ex = exOf(item); if(!ex) return;
  const h = store(), ds = typeof date === "string" && date ? date : today();
  const sets = (Array.isArray(doneRows) ? doneRows : []).map(r=>{ const x = isObj(r && r.hx) ? r.hx : {}, o = {};
    const m = num(String(x.m).replace(",", "."), 0, 100000, 0), kg = num(String(x.kg).replace(",", "."), 0, 500, 0), n = Math.round(num(x.n, 0, 1000, 0)), sec = typeof x.t === "number" ? x.t : parseTime(x.t);
    if(m) o.m = m; if(sec) o.sec = Math.min(86400, sec); if(kg) o.kg = kg; if(n) o.n = n; return o; }).filter(o=> Object.keys(o).length);
  if(!sets.length) return;
  const L = Array.isArray(h.log[ex.id]) ? h.log[ex.id] : (h.log[ex.id] = []);
  const same = L.find(e=> e && e.date === ds); if(same) same.sets = same.sets.concat(sets).slice(-20); else L.push({ date: ds, sets });
  if(L.length > 40) h.log[ex.id] = L.slice(-40);
  if(ex.st){ const st = STATIONS.find(s=> s.key === ex.st);
    sets.forEach(s=>{ const full = st.unit === "lần" ? s.n >= st.value : s.m >= st.value; if(full && s.sec > 0 && (!(h.stationPB[st.key] > 0) || s.sec < h.stationPB[st.key])){ h.stationPB[st.key] = s.sec; h.stationPBDate[st.key] = ds; } }); }
  if(ex.run === "1k" || ex.run === "comp"){ const k = sets.filter(s=> s.m >= 1000 && s.sec > 0).map(s=> s.sec / (s.m / 1000)); if(k.length){ h.runPaceSec = Math.round(k[k.length - 1]); h.runPaceDate = ds; } }
  try{ const key = "c:" + ex.name; if(state.setHist && state.setHist[key]) state.setHist[key].sport = "hyrox"; }catch(e){}
  changed();
}
function setTxt(s){ return [s.m ? `${vn(s.m)} m` : "", s.n ? `${s.n} lần` : "", s.kg ? `${vn(s.kg)} kg` : "", s.sec ? fmtSec(s.sec) : ""].filter(Boolean).join(" · ") || "✓"; }

/* ---- Trợ lý AI: ngữ cảnh Hyrox ghép vào hồ sơ gửi đi (ai-coach.js · profileText) — không cần sửa Cloud Functions ---- */
function aiContext(){
  const p = getProfile(), d = daysToRace(), pr = predict(), h = store();
  const pb = STATIONS.filter(s=> p.stationPB[s.key]).map(s=> `${s.nameVi} ${fmtSec(p.stationPB[s.key])}`).join(", ");
  const tr = STATIONS.map(s=> stationSpec(s.key)).filter(x=> x.loadKg).map(x=> `${x.nameVi} ${x.loadText}`).join("; ");
  const pl = state.plans && state.plans[state.activePlanId];
  return [`BỘ MÔN ĐANG TẬP: HYROX (8 × 1 km chạy xen 8 trạm: ${STATIONS.map(s=> s.nameVi).join(" → ")}). Hạng thi: ${divisionLabel(p.division, p.gender)}; mức tạ: ${tr}.`,
    `NGÀY ĐUA: ${p.raceDate ? p.raceDate + (d != null ? ` (còn ${d} ngày)` : "") : "chưa đặt"}; mục tiêu ${fmtSec(p.targetSec, true)}${pr.sec ? `; dự đoán hiện tại ~${fmtSec(pr.sec, true)}` : ""}${h.racePB ? `; PB mô phỏng ${fmtSec(h.racePB, true)}` : ""}.`,
    `PACE 1 KM GẦN NHẤT: ${p.runPaceSec ? fmtSec(p.runPaceSec) + "/km" : "chưa có"}. PB TRẠM: ${pb || "chưa có"}.`,
    pl && pl.sport === "hyrox" && pl.hx ? `GIÁO ÁN HYROX: ${pl.name} — ${G.FKHyroxPlans && G.FKHyroxPlans.weekLabel ? G.FKHyroxPlans.weekLabel(pl).toLowerCase() : "tuần " + pl.hx.week + "/" + pl.hx.weeks} (${pl.hx.phase || ""}).` : "",
    "Khi tư vấn: lấy chạy làm trục, ưu tiên chạy sau trạm (compromised running); app chưa kết nối đồng hồ / nhịp tim."].filter(Boolean).join("\n");
}

/* ---- icon nét riêng của Hyrox (bộ icon của app không có hình trạm) — 24×24, stroke = currentColor ---- */
const IC = {
  skierg:"c:8,6,3|M8 9v12|M5 21h6|M11 6h4l3 7|M18 13v3", /* H3: vẽ lại 2 xe trượt theo nét bộ icon app (FK_LINE: ít nét, khối tròn góc) — đế trượt cong mũi + khối tạ trên 2 chân;
     ĐẨY = cọc đẩy phía sau + mũi tên tới; KÉO = dây kéo ở mũi + mũi tên về */
  sled_push:"M3 20h14.5a3 3 0 0 0 3-3|r:8,11.5,8,5.5,1.5|M5.5 20V7|M10 20v-3|M14 20v-3|M12 5h7.5|M17 2.5 19.5 5 17 7.5",
  sled_pull:"M21 20H6.5a3 3 0 0 1-3-3|r:8,11.5,8,5.5,1.5|M14 20v-3|M10 20v-3|M8 14.5C5.5 14 4 12.5 3 10|M12 5H4.5|M7 2.5 4.5 5 7 7.5", burpee_broad_jump:"M3 20h18|M5 16c3-10 11-10 14 0|M19 16l-4-.5|M19 16l.5-4",
  row:"c:7,7,2|M4 19h16|M7 9l4 6h6|M11 15l-3 4|M17 10v7", farmers_carry:"c:7,16,3.5|M5.3 12.6a1.8 2.6 0 0 1 3.4 0|c:17,16,3.5|M15.3 12.6a1.8 2.6 0 0 1 3.4 0|M12 4v5",
  sandbag_lunge:"c:12,4,2|r:7,7,10,3,1.5|M12 10v4|M12 14l-5 2v5|M12 14l5 3 2 4", wall_ball:"M4 3h16|c:12,9,3.5|M12 15v6|M8 20l4-4 4 4",
  watch:"r:7,6,10,12,3|M9 6l1-3h4l1 3|M9 18l1 3h4l1-3|M12 10v3l2 1", heart:"M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z|M4 12h4l2-3 3 6 2-3h5",
  pace:"c:12,13,8|M12 13l4-4|M9 2h6|M12 2v3", sync:"M4 12a8 8 0 0 1 14-5l2 2|M20 4v5h-5|M20 12a8 8 0 0 1-14 5l-2-2|M4 20v-5h5"
};
function icon(k, cls){
  const d = IC[k] || IC.pace;
  const body = d.split("|").map(s=> s.startsWith("c:") ? (a=> `<circle cx="${a[0]}" cy="${a[1]}" r="${a[2]}"/>`)(s.slice(2).split(","))
    : s.startsWith("r:") ? (a=> `<rect x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" rx="${a[4] || 0}"/>`)(s.slice(2).split(",")) : `<path d="${s}"/>`).join("");
  return `<svg class="hx-ic${cls ? " " + cls : ""}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* ---- bật / tắt bộ môn ---- */
let on = false, wrapped = false;
const active = ()=> on;
function libReset(){
  try{ _libGroupCache = {}; }catch(e){}
  try{ for(const k in _libCountCache) delete _libCountCache[k]; }catch(e){}
  try{ const el = D.getElementById("exlib-content"); if(el) el.innerHTML = ""; }catch(e){}
}
function rerender(){ try{ if(state.onboarded && D.querySelector(".screen.active") && typeof renderAll === "function") renderAll(); }catch(e){} }
function activate(){
  const h = store();
  on = true;
  D.documentElement.setAttribute("data-sport", "hyrox"); D.documentElement.setAttribute("data-hx-on", "1");
  wrap();
  try{
    const cur = state.plans && state.plans[state.activePlanId];
    if(cur && cur.sport !== "hyrox") h.gymPlanId = state.activePlanId;
    if(G.FKHyroxPlans) G.FKHyroxPlans.ensure();
    (G.FKTP && G.FKTP.store ? G.FKTP.store().log : []).forEach(e=>{ if(e && !e.sport && state.plans[e.planId] && state.plans[e.planId].sport === "hyrox") e.sport = "hyrox"; });
  }catch(e){ try{ console.warn("[hyrox] activate", e); }catch(_){} }
  libReset(); save(); rerender();
  try{ if(localStorage.getItem("fk_hyrox_race_v1")) loadRace().then(R=>{ if(on && R && R.resumeIfAny) R.resumeIfAny(); }).catch(()=>{}); }catch(e){}
  try{ if(localStorage.getItem("fk_hyrox_workout_v1") && !localStorage.getItem("fk_hyrox_race_v1")) loadWorkout().then(W=>{ if(on && W && W.resumeIfAny) W.resumeIfAny(); }).catch(()=>{}); }catch(e){}
  precacheSoon();
  try{ if(G.FKHyroxP0UI && G.FKHyroxP0UI.autoSetup) G.FKHyroxP0UI.autoSetup(); }catch(e){}
}
/* H3: sw.js không tải file Hyrox lúc cài (người chỉ tập Fitness) → khi Hyrox bật, nhờ service worker lưu sẵn (gồm màn race) để dùng offline.
   Chạy lúc rảnh, một lần mỗi phiên; không có service worker (bản native / trình duyệt cũ) → bỏ qua. */
let hxPre = false;
function precacheSoon(){
  if(hxPre) return; hxPre = true;
  try{
    const sw = navigator.serviceWorker && navigator.serviceWorker.controller; if(!sw) return;
    const go = ()=>{ try{ sw.postMessage({ type:"FK_HX_PRECACHE" }); }catch(e){} };
    if(G.requestIdleCallback) G.requestIdleCallback(go, { timeout: 8000 }); else setTimeout(go, 3000);
  }catch(e){}
}
function deactivate(){
  if(!on && !(state.plans && state.plans[state.activePlanId] && state.plans[state.activePlanId].sport === "hyrox")) return;
  on = false;
  D.documentElement.removeAttribute("data-hx-on");
  try{ if(G.FKHyroxHome) G.FKHyroxHome.clear(); }catch(e){}   // thẻ Hyrox không ở lại trang chủ Fitness
  try{ if(G.FKHyroxSessions) G.FKHyroxSessions.clearLib(); }catch(e){}   // mục "Kho buổi tập" không ở lại màn Tập luyện Fitness
  try{ if(G.FKHyroxP0UI) G.FKHyroxP0UI.clear(); }catch(e){}              // P0: lịch tuần Hyrox không ở lại màn Tập luyện Fitness
  try{
    const h = store(), cur = state.plans[state.activePlanId];
    if(cur && cur.sport === "hyrox"){ h.planId = cur.id; if(G.FKSport && G.FKSport.fixPlan) G.FKSport.fixPlan(); }
  }catch(e){}
  libReset(); save();
}

/* ---- nạp động module mô phỏng race (file của H2: hyrox-race-core.js → hyrox-race.js + css) ---- */
let raceP = null;
function loadRace(){
  if(G.FKHyroxRace && G.FKHyroxRace.open) return Promise.resolve(G.FKHyroxRace);
  if(raceP) return raceP;
  const inj = G.FKSport && G.FKSport._inject;
  if(!inj) return Promise.reject(new Error("no loader"));
  inj("hyrox/hyrox-race.css").catch(()=>{});
  raceP = inj("hyrox/hyrox-race-core.js").then(()=> inj("hyrox/hyrox-race.js")).then(()=>{ if(!(G.FKHyroxRace && G.FKHyroxRace.open)) throw new Error("FKHyroxRace thiếu"); return G.FKHyroxRace; })
    .catch(e=>{ raceP = null; throw e; });
  return raceP;
}
function openRace(btn){
  const p = getProfile(), h = store();
  if(btn){ btn.disabled = true; btn.classList.add("loading"); }
  const done = ()=>{ if(btn){ btn.disabled = false; btn.classList.remove("loading"); } };
  return loadRace().then(R=>{ done(); R.open({ division:p.division, gender:p.gender, targetSec:p.targetSec, planId: h.planId || null }); return true; },
    ()=>{ done(); try{ toast("Chưa mở được màn mô phỏng race — kiểm tra mạng rồi thử lại.", "error"); }catch(e){} return false; });
}

/* ---- T2: nạp động màn chơi buổi tập 3D (hyrox-workout-core.js → hyrox-workout.js + hyrox-race.css (lớp .hr-* dùng chung) + hyrox-workout.css)
   chỉ khi người dùng mở một buổi (kho buổi tập / "Bắt đầu buổi tập" / trang chủ) hoặc có buổi dở fk_hyrox_workout_v1. ---- */
let wkP = null;
function loadWorkout(){
  if(G.FKHyroxWorkout && G.FKHyroxWorkout.open) return Promise.resolve(G.FKHyroxWorkout);
  if(wkP) return wkP;
  const inj = G.FKSport && G.FKSport._inject;
  if(!inj) return Promise.reject(new Error("no loader"));
  inj("hyrox/hyrox-race.css").catch(()=>{}); inj("hyrox/hyrox-workout.css").catch(()=>{});
  wkP = inj("hyrox/hyrox-workout-core.js").then(()=> inj("hyrox/hyrox-workout.js")).then(()=>{ if(!(G.FKHyroxWorkout && G.FKHyroxWorkout.open)) throw new Error("FKHyroxWorkout thiếu"); return G.FKHyroxWorkout; })
    .catch(e=>{ wkP = null; throw e; });
  return wkP;
}
function openWorkout(sessionId, opts, btn){
  if(btn && btn.classList){ btn.classList.add("loading"); }
  const done = ()=>{ if(btn && btn.classList) btn.classList.remove("loading"); };
  const p = getProfile(), h = store();
  return loadWorkout().then(W=>{ done(); W.open(sessionId, Object.assign({ division:p.division, gender:p.gender, planId: h.planId || null }, opts || {})); return true; },
    ()=>{ done(); try{ toast("Chưa mở được buổi tập — kiểm tra mạng rồi thử lại.", "error"); }catch(e){} return false; });
}

/* ---- bọc hàm của Gym: chỉ đổi nội dung khi active(); ở Fitness gọi thẳng hàm gốc ---- */
function wrap(){
  if(wrapped) return; wrapped = true;
  const W = (name, fn)=>{ const orig = G[name]; if(typeof orig !== "function") return; const w = function(){ return on ? fn.call(this, orig, arguments) : orig.apply(this, arguments); }; w.__hx = true; G[name] = w; };
  W("renderHomeScreen", function(orig, a){ const r = orig.apply(this, a); try{ if(G.FKHyroxHome) G.FKHyroxHome.render(); }catch(e){ try{ console.warn("[hyrox] home", e); }catch(_){} } return r; });
  W("renderWorkoutScreen", function(orig, a){ try{ if(G.FKHyroxPlans) G.FKHyroxPlans.sync(); }catch(e){} const r = orig.apply(this, a); try{ if(G.FKHyroxPlans) G.FKHyroxPlans.decorateWorkout(); }catch(e){} return r; });
  W("renderPlanListHTML", function(orig, a){ let s = String(orig.apply(this, a));
    s = s.replace(/<button class="tpl-banner" onclick="openTemplateBrowser\(\)">[\s\S]*?<\/button>/, `<button class="tpl-banner" onclick="openTemplateBrowser()"><span class="material-symbols-rounded">flag</span><div><b>Giáo án mẫu Hyrox</b><small>8 tuần về đích · 12 tuần cải thiện · Tuần mô phỏng race — mức tạ theo hạng</small></div><span class="material-symbols-rounded">chevron_right</span></button>`)
         .replace(/<button class="tpl-banner" style="margin-top:8px;" onclick="openProgramBuilder\(\)">[\s\S]*?<\/button>/, "");
    return s; });
  W("openTemplateBrowser", function(orig, a){ return G.FKHyroxPlans ? G.FKHyroxPlans.openBrowser() : orig.apply(this, a); });
  W("libItems", function(orig, a){ return G.FKHyroxLib ? G.FKHyroxLib.items(a[0]) : orig.apply(this, a); });
  W("renderExLib", function(orig, a){ return G.FKHyroxLib ? G.FKHyroxLib.render() : orig.apply(this, a); });
  W("libDetailTabsHTML", function(orig, a){ return a[0] && a[0].src === "hyrox" && G.FKHyroxLib ? G.FKHyroxLib.tabsHTML(a[0]) : orig.apply(this, a); });
  W("openAddToPlan", function(orig, a){ return /^hx:/.test(String(a[0])) && G.FKHyroxLib ? G.FKHyroxLib.addToPlan(a[0]) : orig.apply(this, a); });
  /* T2: "Bắt đầu buổi tập" của ngày trỏ tới buổi trong kho → màn chơi 3D thay cho màn tập Gym. Chặn ở bước VẼ màn tập (sau mọi lớp bọc
     startSession: sàng lọc sức khoẻ, tập bù, XP…) — chỉ với buổi vừa tạo (< 5 s, chưa làm bài nào) của ngày do giáo án mẫu sinh ra (chữ ký khớp);
     ngày người dùng tự sửa / buổi Gym khôi phục → màn tập Gym như cũ. */
  W("renderSessionStep", function(orig, a){
    try{
      const ss = typeof session !== "undefined" ? session : null;
      if(ss && !ss.hxChecked && !ss.idx && !(ss.completed && ss.completed.length) && Date.now() - (ss.startedAt || 0) < 5000){
        ss.hxChecked = 1;
        const plan = typeof getActivePlan === "function" ? getActivePlan() : null, P = G.FKHyroxPlans;
        const sid = P && P.sessionOfDay ? P.sessionOfDay(plan, ss.dayKey) : null;
        if(sid && P.sigOf(ss.items) === plan.days[ss.dayKey].hxSig){
          session = null;
          try{ const raw = localStorage.getItem("fk_active_session_v1"); if(raw && raw.indexOf(ss.sid) >= 0) localStorage.removeItem("fk_active_session_v1"); }catch(e){}
          try{ closeSheet(); }catch(e){}
          openWorkout(sid, { planId: plan.id, dayKey: ss.dayKey, from:"plan" });
          return;
        }
      }
    }catch(e){ try{ console.warn("[hyrox] workout", e); }catch(_){} }
    return orig.apply(this, a);
  });
  W("renderProgressRecordsTab", function(orig, a){ const r = orig.apply(this, a); try{ if(G.FKHyroxHome) G.FKHyroxHome.records(); }catch(e){} return r; });
  W("recordExerciseResult", function(orig, a){ const r = orig.apply(this, a); try{ const k = String(a[0] || ""); if(/^c:/.test(k) && G.FKHyroxEx && G.FKHyroxEx.LIST.some(x=> "c:" + x.name === k) && state.setHist && state.setHist[k]) state.setHist[k].sport = "hyrox"; }catch(e){} return r; });
}

/* v115 (QA Q3) — chống "bấm xuyên" sau nút GIỮ ĐỂ XONG (màn chơi buổi tập + thi thử).
   Giữ đủ lâu → khối xong NGAY khi ngón tay còn đặt trên nút → màn kế (nghỉ: "BỎ QUA NGHỈ"; thi thử: "TỚI TRẠM"; tổng kết…) hiện dưới ngón tay
   → lúc thả tay, sự kiện thả/click rơi vào nút MỚI (đo QA: giữ > ~0,75 s là mất phần nghỉ, bước 6 → 8). Cách chặn:
   fired() khi giữ xong → nuốt lần thả + click KẾ TIẾP (bắt ở pha capture của document, mọi nút), sau khi thả khoá thêm TAP_LOCK_MS cho nút mới;
   blocked() = đang chờ thả hoặc còn trong thời gian khoá (nút giữ / chạm của màn chơi kiểm trước khi xử lý). Không có lần thả (mất con trỏ) → tự mở sau 8 s. */
const TAP_LOCK_MS = 400;
function holdGuard(o){
  o = o || {};
  const now = typeof o.now === "function" ? o.now : ()=> (G.performance && performance.now ? performance.now() : Date.now());
  const doc = o.doc || (typeof document !== "undefined" ? document : null), lockMs = o.lockMs > 0 ? o.lockMs : TAP_LOCK_MS;
  let swallow = false, lockUntil = 0, onUp = null, onClick = null, tSafe = 0, tOff = 0, swallowed = 0;
  const off = ()=>{ try{ if(doc && doc.removeEventListener){ if(onUp){ ["pointerup", "pointercancel", "keyup"].forEach(t=> doc.removeEventListener(t, onUp, true)); } if(onClick) doc.removeEventListener("click", onClick, true); } }catch(e){}
    onUp = onClick = null; clearTimeout(tSafe); clearTimeout(tOff); };
  function released(){ if(!swallow) return; swallow = false; lockUntil = now() + lockMs; clearTimeout(tSafe); clearTimeout(tOff); tOff = setTimeout(off, lockMs + 60); }
  return {
    fired(){
      off(); swallow = true; lockUntil = Infinity;
      if(doc && doc.addEventListener){
        onUp = ()=> released();
        onClick = e=>{ if(swallow || now() < lockUntil){ swallowed++; try{ e.preventDefault(); e.stopPropagation(); if(e.stopImmediatePropagation) e.stopImmediatePropagation(); }catch(x){} } };
        ["pointerup", "pointercancel", "keyup"].forEach(t=> doc.addEventListener(t, onUp, true));
        doc.addEventListener("click", onClick, true);
      }
      tSafe = setTimeout(released, 8000);
    },
    released,
    blocked(){ return swallow || now() < lockUntil; },
    dispose(){ off(); swallow = false; lockUntil = 0; },
    stats(){ return { swallow, lockUntil, swallowed }; },
  };
}
const api = G.FKHyrox = { ready:true, holdGuard, TAP_LOCK_MS, EQUIP_IDS, KIT_IDS, equipMap, swapPicks, setSwapPick, STATIONS, TIERS, DIVS, GENDERS, HANOI, stationSpec, tierOf, divisionLabel, getProfile, setProfile, saveRaceResult, shareRace, raceShareText, saveWorkoutResult, shareWorkout, workoutShareText, loadWorkout, openWorkout, lastWorkoutSummary:null, predict, daysToRace,
  fmtSec, parseTime, setTxt, icon, makeItem, exOf, timedItem, setRowHTML, bindSetRows, recordRows, aiContext, activate, deactivate, active, store, save, loadRace, openRace, rerender, lastRaceSummary:null, _esc: esc };
})(typeof window !== "undefined" ? window : globalThis);
