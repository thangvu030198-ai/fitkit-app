/* =========================================================================
   TapEasy — LỊCH TUẦN CHUNG Gym + Hyrox (schedule.js) · W1 09/12/2026 · docs/HYROX-INTEGRATION.md §17
   MỘT lịch, HAI lối nhìn: mỗi ngày T2…CN có 2 khung SÁNG / CHIỀU (mỗi khung 0–1 buổi). Buổi là LIÊN KẾT (không sao chép):
     · Gym  → ngày của giáo án Gym đang dùng ("@gym" + thứ) — sửa giáo án Gym thì lịch thấy ngay;
     · Hyrox → ngày của giáo án Hyrox ("@hyrox" + thứ) hoặc một buổi trong kho Hyrox (sid).
   Dữ liệu (đồng bộ cùng users/{uid}/appState như mọi khoá khác; schema đầy đủ ở docs — bản Flutter dùng lại):
     state.schedule     = { v:1, follow:{ gym:"am"|"pm"|"", hyrox:"am"|"pm"|"" }, slots:{ T2:{ am:Entry|{off:1}, pm:… }, … }, nutri:{ adjust:true }, createdAt, updatedAt }
     state.scheduleDone = { "YYYY-MM-DD": { am:1|0, pm:1|0 } }   (tick tay; 1 = xong, 0 = bỏ đánh dấu tự động; giữ 120 ngày)
     Entry = { id, sport:"gym"|"hyrox", ref:"plan", plan:"@gym"|"@hyrox", dk:"T2"… } | { id, sport:"hyrox", ref:"session", sid, c:{ t, min, int, g } }
   follow = buổi của giáo án TỰ hiện đúng thứ ở khung đó (không cần xếp tay); slots = ghi đè từng ô ({off:1} = đã xoá / dời đi).
   Migration v0 → v1 (ensure): chưa có state.schedule → follow theo bộ môn người dùng đang dùng (Gym theo giờ nhắc tập: ≥ 12:00 → chiều, còn lại sáng;
   Hyrox ở khung còn lại). Không đổi khoá cũ nào; bản web cũ / Flutter bỏ qua khoá lạ (Flutter giữ nguyên cây JSON — AppState.raw).
   Năng lượng: dayEnergy / dayTargets — mục tiêu calo ngày = mục tiêu nền (đã gồm vận động trung bình) + (năng lượng buổi tập hôm nay − trung bình/ngày
   của lịch tuần); phần chênh vào tinh bột. Tổng tuần không đổi. Nạp luôn (Gym + Hyrox) — không timer, không listener nền.
   ========================================================================= */
(function(G){
"use strict";
if(G.FKSched) return;
const D = typeof document !== "undefined" ? document : null;
const V = 1;
const DK = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const SLOTS = ["am", "pm"];
const SLOT_VI = { am:"Sáng", pm:"Chiều" };
const SPORT_VI = { gym:"Gym", hyrox:"Hyrox" };
const DONE_KEEP_DAYS = 120;
const isObj = v=> !!v && typeof v === "object" && !Array.isArray(v);
const esc = s=> String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const ms = n=> `<span class="material-symbols-rounded" aria-hidden="true">${n}</span>`;
const vn = n=> Number(n || 0).toLocaleString("vi-VN", { maximumFractionDigits:0 });
const st = ()=> (typeof state !== "undefined" && state) ? state : null;
const pad2 = n=> String(n).padStart(2, "0");
const ymd = d=> `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const dateOf = s=>{ const a = String(s).split("-").map(Number); return new Date(a[0], (a[1] || 1) - 1, a[2] || 1); };
const dkOf = d=> ["CN", "T2", "T3", "T4", "T5", "T6", "T7"][d.getDay()];
const today = ()=> (typeof todayStr === "function" ? todayStr() : ymd(new Date()));
function mondayOf(ds){ const d = dateOf(ds || today()); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); }
function addDays(ds, n){ const d = dateOf(ds); d.setDate(d.getDate() + n); return ymd(d); }
const DL = { T2:"Thứ 2", T3:"Thứ 3", T4:"Thứ 4", T5:"Thứ 5", T6:"Thứ 6", T7:"Thứ 7", CN:"Chủ nhật" };
function sportNow(){ try{ return G.FKSport && G.FKSport.current() === "hyrox" ? "hyrox" : "gym"; }catch(e){ return "gym"; } }
let idSeq = 0;
const newId = ()=> "s" + Date.now().toString(36) + (++idSeq).toString(36) + Math.random().toString(36).slice(2, 5);

/* ---------------- giáo án của từng bộ môn ---------------- */
function planFor(sport, s){
  s = s || st(); if(!s || !isObj(s.plans)) return null;
  const P = s.plans, a = P[s.activePlanId], h = isObj(s.hyrox) ? s.hyrox : {};
  const isHx = p=> !!p && p.sport === "hyrox";
  if(sport === "hyrox"){
    if(isHx(a)) return a;
    if(h.planId && isHx(P[h.planId])) return P[h.planId];
    const id = Object.keys(P).find(k=> isHx(P[k])); return id ? P[id] : null;
  }
  if(a && !isHx(a)) return a;
  if(h.gymPlanId && P[h.gymPlanId] && !isHx(P[h.gymPlanId])) return P[h.gymPlanId];
  const id = Object.keys(P).find(k=> P[k] && !isHx(P[k])); return id ? P[id] : null;
}
function dayOf(sport, ref, dk, s){
  s = s || st(); const plan = ref === "@gym" || ref === "@hyrox" ? planFor(ref.slice(1), s) : (s && s.plans ? s.plans[ref] : null);
  return { plan, day: plan && isObj(plan.days) ? plan.days[dk] : null };
}
const hasItems = d=> !!(d && Array.isArray(d.items) && d.items.length);

/* ---------------- migration + chuẩn hoá ---------------- */
function recentSport(s, sport, days){
  const lim = addDays(today(), -(days || 42));
  try{
    if(sport === "hyrox"){
      if((Array.isArray(s.sessions) ? s.sessions : []).some(x=> x && x.sport === "hyrox" && String(x.date) >= lim)) return true;
      return Object.keys(s.workoutLog || {}).some(d=> d >= lim && s.workoutLog[d] && s.workoutLog[d].sport === "hyrox");
    }
    return Object.keys(s.workoutLog || {}).some(d=> d >= lim && s.workoutLog[d] && s.workoutLog[d].finishedAt && s.workoutLog[d].sport !== "hyrox");
  }catch(e){ return false; }
}
/** v0 → v1: lịch mặc định suy từ dữ liệu cũ (không đọc/ghi gì khác). sport = bộ môn đang chọn (fk_sport) */
function seed(s, sport){
  s = s || st() || {}; sport = sport || sportNow();
  const usesGym = sport !== "hyrox" || recentSport(s, "gym");
  const usesHx = !!planFor("hyrox", s) && (sport === "hyrox" || recentSport(s, "hyrox"));
  let gymSlot = "am";
  try{
    const W = s.reminders && isObj(s.reminders.workout) ? s.reminders.workout : {};
    const t = Object.keys(W).map(k=> W[k]).filter(r=> r && r.enabled && typeof r.time === "string").map(r=> r.time);
    if(t.length && t.filter(x=> x >= "12:00").length * 2 > t.length) gymSlot = "pm";
  }catch(e){}
  return { v:V, follow:{ gym: usesGym ? gymSlot : "", hyrox: usesHx ? (gymSlot === "am" ? "pm" : "am") : "" }, slots:{}, nutri:{ adjust:true }, createdAt: Date.now(), updatedAt: 0 };
}
function cleanEntry(e){
  if(!isObj(e)) return undefined;
  if(e.off) return { off:1 };
  const sport = e.sport === "hyrox" ? "hyrox" : e.sport === "gym" ? "gym" : null; if(!sport) return undefined;
  const id = String(e.id || newId()).replace(/[^\w-]/g, "").slice(0, 40) || newId();
  if(e.ref === "session"){
    if(sport !== "hyrox") return undefined;
    const sid = String(e.sid || "").replace(/[^\w-]/g, "").slice(0, 40); if(!sid) return undefined;
    const o = { id, sport, ref:"session", sid };
    if(isObj(e.c)) o.c = { t: String(e.c.t || "").replace(/[<>\u0000-\u001f]/g, "").slice(0, 80), min: Math.max(0, Math.min(600, Math.round(Number(e.c.min) || 0))), int: String(e.c.int || "").slice(0, 12), g: Array.isArray(e.c.g) ? e.c.g.filter(x=> /^(legs|push|pull|core)$/.test(x)).slice(0, 4) : [] };
    return o;
  }
  const plan = typeof e.plan === "string" && (e.plan === "@gym" || e.plan === "@hyrox" || /^[\w-]{1,80}$/.test(e.plan)) ? e.plan : "@" + sport;
  const dk = DK.includes(e.dk) ? e.dk : null; if(!dk) return undefined;
  return { id, sport, ref:"plan", plan, dk };
}
/** chuẩn hoá tại chỗ (idempotent); dữ liệu từ bản MỚI hơn (v > 1) giữ nguyên các khoá lạ */
function normalize(sc){
  if(!isObj(sc)) return null;
  if(!isObj(sc.follow)) sc.follow = { gym:"", hyrox:"" };
  ["gym", "hyrox"].forEach(k=>{ if(!SLOTS.includes(sc.follow[k])) sc.follow[k] = ""; });
  if(sc.follow.gym && sc.follow.gym === sc.follow.hyrox) sc.follow.hyrox = sc.follow.gym === "am" ? "pm" : "am";
  if(!isObj(sc.slots)) sc.slots = {};
  Object.keys(sc.slots).forEach(k=>{ if(!DK.includes(k) || !isObj(sc.slots[k])) delete sc.slots[k]; });
  DK.forEach(k=>{ const row = sc.slots[k]; if(!row) return;
    SLOTS.forEach(sl=>{ if(!(sl in row)) return; const c = cleanEntry(row[sl]); if(c === undefined) delete row[sl]; else row[sl] = c; });
    if(!Object.keys(row).length) delete sc.slots[k]; });
  if(sc.userSet != null && !isObj(sc.userSet)) delete sc.userSet;
  if(isObj(sc.userSet)) Object.keys(sc.userSet).forEach(k=>{ if(!(k in SPORT_VI)) delete sc.userSet[k]; else sc.userSet[k] = 1; });
  if(!isObj(sc.nutri)) sc.nutri = { adjust:true };
  sc.nutri.adjust = sc.nutri.adjust !== false;
  if(!(Number(sc.v) >= 1)) sc.v = V;
  return sc;
}
/** MIGRATION (chạy 1 lần khi thiếu): trả state.schedule đã chuẩn hoá. Không có state → null */
let normOnce = false;
function ensure(){
  const s = st(); if(!s) return null;
  if(!isObj(s.schedule) || !(Number(s.schedule.v) >= 1)){
    s.schedule = seed(s); normOnce = true;
    try{ if(typeof saveState === "function") saveState(); }catch(e){}
  } else if(!normOnce){ normalize(s.schedule); normOnce = true; }
  if(!isObj(s.scheduleDone)) s.scheduleDone = {};
  /* lần đầu bật Hyrox sau khi lịch đã có (người dùng Gym thử Hyrox): buổi Hyrox tự vào khung còn lại — trừ khi người dùng đã tự chọn */
  const sc = s.schedule;
  try{ if(!sc.follow.hyrox && !(isObj(sc.userSet) && sc.userSet.hyrox) && sportNow() === "hyrox" && planFor("hyrox", s)){ sc.follow.hyrox = sc.follow.gym === "am" ? "pm" : "am"; if(typeof saveState === "function") saveState(); } }catch(e){}
  return sc;
}
/** hàm thuần cho test / Flutter: (stateLike, sport) → schedule v1 (không ghi) */
function migrate(s, sport){ if(isObj(s) && isObj(s.schedule) && Number(s.schedule.v) >= 1) return normalize(JSON.parse(JSON.stringify(s.schedule))); return seed(s, sport); }
function touch(){ const sc = ensure(); if(sc) sc.updatedAt = Date.now(); try{ if(typeof saveState === "function") saveState(); }catch(e){} }

/* ---------------- đọc lịch ---------------- */
function cell(dk, slot, sc){
  sc = sc || ensure(); if(!sc) return null;
  const row = sc.slots[dk];
  if(row && slot in row){ const e = row[slot]; return e && !e.off ? e : null; }
  for(const sp of ["gym", "hyrox"]){
    if(sc.follow[sp] !== slot) continue;
    const r = dayOf(sp, "@" + sp, dk);
    if(hasItems(r.day)) return { id:"auto-" + sp + "-" + dk, sport:sp, ref:"plan", plan:"@" + sp, dk, auto:1 };
  }
  return null;
}
function dayEntries(dk, sc){ return SLOTS.map(sl=> ({ slot:sl, e: cell(dk, sl, sc) })).filter(x=> x.e); }

/* nhóm cơ (cảnh báo quá tải): theo mô tả nhóm cơ của bài (Gym + Hyrox dùng chung getExerciseMeta) */
const GRP_RE = { legs:/đùi|mông|chân|gân kheo|bắp chân|quad|glute|hamstring|\bleg|calf/i, push:/ngực|vai|tay sau|chest|shoulder|tricep/i, pull:/lưng|xô|tay trước|cầu vai|cẳng tay|back|\blat|bicep/i, core:/bụng|core|\babs?\b|lõi/i };
const GRP_VI = { legs:"chân", push:"đẩy (ngực / vai)", pull:"kéo (lưng)", core:"bụng" };
const KEY_GRP = { run:["legs"], sled_push:["legs"], sandbag_lunge:["legs"], wall_ball:["legs", "push"], burpee_broad_jump:["legs", "push"], lunge:["legs"], air_squat:["legs"], back_squat:["legs"],
  goblet_squat:["legs"], thruster:["legs", "push"], plate_push:["legs"], treadmill_push:["legs"], broad_jump:["legs"], deadlift:["legs", "pull"], kb_swing:["legs"], skierg:["pull"], row:["pull", "legs"],
  sled_pull:["pull"], rope_pull:["pull"], cable_pull:["pull"], db_row:["pull"], lat_pulldown:["pull"], band_ski_pull:["pull"], straight_arm_pulldown:["pull"], dead_hang:["pull"], farmers_carry:["pull", "core"],
  goblet_carry:["core"], push_up:["push"], burpee:["push", "legs"], plank:["core"], mountain_climber:["core"], slam_ball:["pull", "core"], bike:["legs"] };
function groupsOfItems(items){
  const n = { legs:0, push:0, pull:0, core:0 };
  (items || []).forEach(it=>{
    let txt = "";
    try{ const m = typeof getExerciseMeta === "function" ? getExerciseMeta(it) : null; txt = m ? `${m.muscle || ""} ${m.name || ""}` : ""; }catch(e){}
    if(!txt && it && it.custom) txt = `${it.custom.muscle || ""} ${it.custom.name || ""}`;
    if(/sled|xe trượt/i.test(txt)) n.legs++;
    Object.keys(GRP_RE).forEach(g=>{ if(GRP_RE[g].test(txt)) n[g]++; });
  });
  return n;
}
function groupsOfSession(x){
  const n = { legs:0, push:0, pull:0, core:0 };
  (x && x.parts || []).forEach(p=> (p.blocks || []).forEach(b=> (KEY_GRP[b.key] || []).forEach(g=> n[g]++)));
  return n;
}
const HEAVY_INT = /^(Cao|Rất cao)$/i;
const MET = { gym:{ "Thấp":3.5, "Nhẹ":3.5, "Vừa":5, "Trung bình":5, "Cao":6, "Rất cao":6.5 }, hyrox:{ "Thấp":6, "Nhẹ":6, "Vừa":7.5, "Trung bình":7.5, "Cao":9, "Rất cao":10 } };   // Compendium of Physical Activities 2011: tạ 3,5–6 · circuit / chạy 7,5–10
function weightKg(){ const s = st(); const w = Number(s && s.profile && s.profile.weight); return w >= 30 && w <= 250 ? w : 65; }
/** chi tiết một buổi (đọc TRỰC TIẾP từ giáo án / kho — không sao chép) */
function info(e){
  if(!e) return null;
  const o = { sport:e.sport, ref:e.ref, title:"", min:0, int:"Vừa", n:0, groups:{ legs:0, push:0, pull:0, core:0 }, sid:"", missing:false, dk:e.dk || "" };
  if(e.ref === "session"){
    const S = G.FKHyroxSessions, x = S && S.byId ? S.byId(e.sid) : null;
    if(x){ o.title = x.name; o.min = S.minutesOf ? S.minutesOf(x) : 45; o.int = x.int || "Vừa"; o.groups = groupsOfSession(x); o.n = (x.parts || []).reduce((a, p)=> a + (p.blocks || []).length, 0);
      e.c = { t:o.title, min:o.min, int:o.int, g:Object.keys(o.groups).filter(k=> o.groups[k] >= 2) }; }
    else if(e.c){ o.title = e.c.t || "Buổi Hyrox"; o.min = e.c.min || 45; o.int = e.c.int || "Vừa"; (e.c.g || []).forEach(g=> o.groups[g] = 3); }
    else { o.title = "Buổi Hyrox"; o.min = 45; }
    o.sid = e.sid;
  } else {
    const r = dayOf(e.sport, e.plan, e.dk);
    if(!r.day){ o.missing = true; o.title = "Buổi đã bị xoá khỏi giáo án"; }
    else {
      o.title = String(r.day.title || "Buổi tập"); o.min = Math.max(0, Number(r.day.duration) || 0) || 45; o.int = String(r.day.intensity || "Vừa"); o.n = (r.day.items || []).length;
      o.groups = groupsOfItems(r.day.items); o.sid = r.day.hxSession || "";
      o.planName = r.plan ? String(r.plan.name || "") : "";
      if(!hasItems(r.day)) o.rest = true;
      if(e.sport === "hyrox" && o.sid && G.FKHyroxSessions && G.FKHyroxSessions.byId){ const x = G.FKHyroxSessions.byId(o.sid); if(x){ o.groups = groupsOfSession(x); if(G.FKHyroxSessions.minutesOf) o.min = G.FKHyroxSessions.minutesOf(x); } }
    }
  }
  const heavyInt = HEAVY_INT.test(o.int);
  o.heavy = heavyInt;
  o.heavyGroups = Object.keys(o.groups).filter(g=> o.groups[g] >= (heavyInt ? 2 : 3));
  if(o.heavyGroups.length && !heavyInt && e.sport === "gym") o.heavy = true;   // ngày Gym ≥ 3 bài cùng nhóm = buổi nặng cho nhóm đó
  const met = (MET[o.sport] || MET.gym)[o.int] || (o.sport === "hyrox" ? 7.5 : 5);
  o.kcal = o.missing || o.rest ? 0 : Math.round((met - 1) * weightKg() * o.min / 60 / 10) * 10;   // năng lượng THÊM trên mức nghỉ (MET − 1) — BMR đã có trong mục tiêu nền
  return o;
}

/* ---------------- đã tập ---------------- */
/* v126 (FIX-MAC13, luật 70%): buổi Gym / Hyrox tập dở chỉ tính "đã tập" khi đạt ≥ 70% — MỘT luật FKAch.gymEntryCounted / isCountedSession
   (cùng Thành tích, chuỗi ngày; app Flutter schedule_logic.dart autoDoneCount). Trước: Gym chỉ cần finishedAt (1/6 bài vẫn ✓), Hyrox !partial. */
function gymOk(s, ds, l){
  try{ if(G.FKAch && typeof G.FKAch.gymEntryCounted === "function"){
    if(typeof G.FKAch.rule70From === "function" && ds < G.FKAch.rule70From()) return true;   // buổi trước ngày đổi luật: như cũ (chỉ cần finishedAt)
    return G.FKAch.gymEntryCounted(s, ds, l); } }catch(e){}
  return !!(l && l.finishedAt);
}
function hxOk(x){ try{ if(G.FKAch && typeof G.FKAch.isCountedSession === "function") return G.FKAch.isCountedSession(x); }catch(e){} return !x.partial; }
function autoDoneCount(ds){
  const s = st(), n = { gym:0, hyrox:0 }; if(!s) return n;
  const L = s.workoutLog && s.workoutLog[ds];
  const add = l=>{ if(l && l.finishedAt && gymOk(s, ds, l)) n[l.sport === "hyrox" ? "hyrox" : "gym"]++; };
  if(isObj(L)){ add(L); (Array.isArray(L.earlier) ? L.earlier : []).forEach(add); }
  (Array.isArray(s.sessions) ? s.sessions : []).forEach(x=>{ if(x && x.date === ds && x.sport === "hyrox" && hxOk(x)) n.hyrox++; });
  return n;
}
/** [{slot, e, info, done:"tick"|"auto"|""}] cho một NGÀY (YYYY-MM-DD) */
function entriesOn(ds){
  const s = st(), dk = dkOf(dateOf(ds)), list = dayEntries(dk), cnt = autoDoneCount(ds), used = { gym:0, hyrox:0 };
  const man = s && isObj(s.scheduleDone) && isObj(s.scheduleDone[ds]) ? s.scheduleDone[ds] : {};
  return list.map(x=>{
    const sp = x.e.sport; let done = "";
    if(man[x.slot] === 1) done = "tick";
    else if(man[x.slot] !== 0 && used[sp] < cnt[sp]){ used[sp]++; done = "auto"; }
    /* buổi theo giáo án trước NGÀY BẮT ĐẦU giáo án (plan.startedAt) — như lịch tuần Hyrox P0: không tính vào x/y, không "lỡ" */
    let before = false;
    if(x.e.ref === "plan"){ const r = dayOf(x.e.sport, x.e.plan, x.e.dk); const sd = r.plan && typeof r.plan.startedAt === "string" ? r.plan.startedAt : ""; before = !!sd && ds < sd && !done; }
    return { slot:x.slot, e:x.e, info:info(x.e), done, date:ds, dk, before };
  });
}
function setDone(ds, slot, on){
  const s = st(); if(!s || !/^\d{4}-\d{2}-\d{2}$/.test(ds) || !SLOTS.includes(slot)) return false;
  if(!isObj(s.scheduleDone)) s.scheduleDone = {};
  const m = isObj(s.scheduleDone[ds]) ? s.scheduleDone[ds] : (s.scheduleDone[ds] = {});
  m[slot] = on ? 1 : 0;
  const lim = addDays(today(), -DONE_KEEP_DAYS); Object.keys(s.scheduleDone).forEach(d=>{ if(d < lim) delete s.scheduleDone[d]; });
  touch(); return true;
}

/* ---------------- sửa lịch ---------------- */
function rowOf(sc, dk){ if(!isObj(sc.slots[dk])) sc.slots[dk] = {}; return sc.slots[dk]; }
function put(dk, slot, entry){
  const sc = ensure(); if(!sc || !DK.includes(dk) || !SLOTS.includes(slot)) return null;
  const c = cleanEntry(Object.assign({}, entry, { id: entry && entry.id && !/^auto-/.test(entry.id) ? entry.id : newId() })); if(!c || c.off) return null;
  rowOf(sc, dk)[slot] = c; touch(); return c;
}
function remove(dk, slot){ const sc = ensure(); if(!sc || !DK.includes(dk) || !SLOTS.includes(slot)) return false; rowOf(sc, dk)[slot] = { off:1 }; touch(); return true; }
/** chuyển buổi (dk,slot) → (dk2,slot2); ô đích có buổi → ĐỔI CHỖ */
function move(dk, slot, dk2, slot2){
  const sc = ensure(); if(!sc || ![dk, dk2].every(k=> DK.includes(k)) || ![slot, slot2].every(k=> SLOTS.includes(k))) return false;
  if(dk === dk2 && slot === slot2) return false;
  const a = cell(dk, slot, sc), b = cell(dk2, slot2, sc); if(!a) return false;
  const strip = e=> e ? cleanEntry(Object.assign({}, e, { id: /^auto-/.test(e.id) ? newId() : e.id })) : { off:1 };
  rowOf(sc, dk2)[slot2] = strip(a); rowOf(sc, dk)[slot] = strip(b);
  touch(); return true;
}
function setFollow(sport, slot){
  const sc = ensure(); if(!sc || !(sport in SPORT_VI)) return false;
  sc.follow[sport] = SLOTS.includes(slot) ? slot : "";
  if(!isObj(sc.userSet)) sc.userSet = {}; sc.userSet[sport] = 1;
  const other = sport === "gym" ? "hyrox" : "gym"; if(sc.follow[sport] && sc.follow[other] === sc.follow[sport]) sc.follow[other] = sc.follow[sport] === "am" ? "pm" : "am";
  touch(); return true;
}
function resetToPlans(){ const sc = ensure(); if(!sc) return false; sc.slots = {}; touch(); return true; }
function setAdjust(on){ const sc = ensure(); if(!sc) return false; sc.nutri.adjust = !!on; touch(); return true; }

/* ---------------- cảnh báo nhẹ + thống kê ---------------- */
function warnings(dk){
  const L = dayEntries(dk).map(x=> ({ slot:x.slot, e:x.e, i:info(x.e) }));
  const out = []; if(L.length < 2) return out;
  const [a, b] = L, share = a.i.heavyGroups.filter(g=> b.i.heavyGroups.includes(g));
  if(share.length) out.push({ kind:"muscle", text:`Cùng ngày 2 buổi nặng cho ${share.map(g=> GRP_VI[g]).join(", ")}: ${a.i.title} (${SLOT_VI[a.slot].toLowerCase()}) + ${b.i.title} (${SLOT_VI[b.slot].toLowerCase()}) — nên dời 1 buổi hoặc giảm tải buổi sau.` });
  else if(a.i.heavy && b.i.heavy && HEAVY_INT.test(a.i.int) && HEAVY_INT.test(b.i.int)) out.push({ kind:"intensity", text:"2 buổi cường độ cao cùng ngày — buổi sau nên nhẹ hơn, ăn và ngủ đủ." });
  const tot = a.i.min + b.i.min;
  if(tot > 150) out.push({ kind:"volume", text:`Tổng ~${tot} phút trong ngày — dễ quá tải, cân nhắc rút ngắn một buổi.` });
  return out;
}
function weekStats(mon){
  mon = mon || mondayOf(); const o = { planned:0, done:0, min:0, kcal:0, gym:{ p:0, d:0 }, hyrox:{ p:0, d:0 } };
  for(let i = 0; i < 7; i++){ entriesOn(addDays(mon, i)).forEach(x=>{ if(x.info.rest || x.before) return; o.planned++; o[x.e.sport].p++; o.min += x.info.min; o.kcal += x.info.kcal; if(x.done){ o.done++; o[x.e.sport].d++; } }); }
  return o;
}

/* ---------------- năng lượng & mục tiêu dinh dưỡng trong ngày (dùng chung Gym + Hyrox) ---------------- */
function dayEnergy(ds){
  ds = ds || today(); const sc = ensure();
  const items = entriesOn(ds).filter(x=> !x.info.rest).map(x=> ({ slot:x.slot, sport:x.e.sport, title:x.info.title, kcal:x.info.kcal, min:x.info.min, done:!!x.done }));
  const total = items.reduce((a, x)=> a + x.kcal, 0);
  let wk = 0; DK.forEach(k=> dayEntries(k, sc).forEach(x=>{ const i = info(x.e); if(!i.rest) wk += i.kcal; }));
  const avg = Math.round(wk / 7 / 10) * 10;
  const on = !!(sc && sc.nutri && sc.nutri.adjust !== false);
  const adj = on ? Math.max(-500, Math.min(500, Math.round((total - avg) / 10) * 10)) : 0;
  return { date:ds, items, total, avg, adj, on };
}
/** mục tiêu ngày: { kcal, protein, carbs, fat, base, adj, energy } — đạm & béo giữ nguyên, phần chênh vào tinh bột (4 kcal/g) */
function dayTargets(ds){
  const s = st(), p = (s && s.profile) || {}, E = dayEnergy(ds);
  const base = Number(p.goalKcal) > 0 && Number.isFinite(Number(p.goalKcal)) ? Math.round(Number(p.goalKcal)) : 2000;
  const carbsBase = Math.max(0, Math.round(Number(p.carbs) || 0));
  const floor = p.gender === "male" ? 1500 : 1200, kcal = Math.max(floor, base + E.adj), adj = kcal - base;
  return { kcal, protein: Math.round(Number(p.protein) || 0), carbs: Math.max(0, carbsBase + Math.round(adj / 4)), fat: Math.round(Number(p.fat) || 0), base, adj, carbsAdj: Math.round(adj / 4), energy:E };
}

/* ====================== GIAO DIỆN (theo hệ thiết kế app: .card, .list-item, .pill, .stat-box, .btn-*, sheet, toast; 100 % token) ====================== */
const CSS = `
.fk-sch .fk-sch-h{ display:flex; align-items:center; justify-content:space-between; gap:8px; }
.fk-sch .fk-sch-h a{ font-size:12px; font-weight:700; color:var(--primary-soft, var(--accent)); cursor:pointer; }
.fk-sch-row{ display:flex; align-items:center; gap:10px; padding:8px 0; border-top:1px solid var(--border); }
.fk-sch-row:first-of-type{ border-top:0; }
.fk-sch-slot{ flex:none; width:46px; font-size:11px; font-weight:800; letter-spacing:.06em; text-transform:uppercase; color:var(--text-muted); display:flex; flex-direction:column; align-items:flex-start; gap:2px; }
.fk-sch-slot .material-symbols-rounded{ font-size:16px; color:var(--text-muted); }
.fk-sch-body{ flex:1; min-width:0; }
.fk-sch-t{ font-size:14px; font-weight:700; color:var(--text); line-height:1.3; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; }
.fk-sch-go{ min-height:36px !important; padding:6px 12px !important; font-size:13px !important; border-radius:999px; white-space:nowrap; }
.fk-sch-go .material-symbols-rounded{ font-size:18px; }
.fk-sch-row.is-before .fk-sch-body{ opacity:.6; }
.fk-sch-m{ font-size:12px; color:var(--text-muted); margin-top:2px; }
.fk-sp{ display:inline-flex; align-items:center; font-size:10.5px; font-weight:800; letter-spacing:.04em; padding:2px 7px; border-radius:999px; margin-right:6px; vertical-align:1px; border:1px solid var(--border); color:var(--text); }
.fk-sp.is-gym{ background:rgba(var(--fk-ov-rgb, 255,255,255), .08); }
.fk-sp.is-hyrox{ background:var(--accent); color:var(--on-accent, var(--bg)); border-color:var(--accent); }
.fk-sch-empty{ color:var(--text-muted); font-size:13px; }
.fk-sch-done{ display:inline-flex; align-items:center; gap:3px; color:var(--success, var(--accent)); font-size:12px; font-weight:700; }
.fk-sch-done .material-symbols-rounded{ font-size:16px; }
.fk-sch-warn{ display:flex; gap:6px; align-items:flex-start; font-size:12px; line-height:1.4; color:var(--warn, var(--text)); margin-top:6px; }
.fk-sch-warn .material-symbols-rounded{ font-size:16px; flex:none; }
.fk-sch-foot{ font-size:12px; color:var(--text-muted); margin-top:8px; }
.fk-sch-foot b{ color:var(--text); }
.fk-sch-grid{ display:grid; grid-template-columns:34px repeat(7, 1fr); gap:4px; margin-top:8px; }
.fk-sch-grid .gh{ font-size:10.5px; font-weight:800; text-align:center; color:var(--text-muted); }
.fk-sch-grid .gh.is-today{ color:var(--accent); }
.fk-sch-grid .gl{ font-size:10px; font-weight:800; color:var(--text-muted); display:flex; align-items:center; text-transform:uppercase; }
.fk-sch-grid .gc{ min-height:30px; border-radius:8px; border:1px dashed var(--border); display:grid; place-items:center; font-size:10px; font-weight:800; color:var(--text-muted); position:relative; }
.fk-sch-grid .gc.is-gym{ border-style:solid; background:rgba(var(--fk-ov-rgb, 255,255,255), .08); color:var(--text); }
.fk-sch-grid .gc.is-hyrox{ border-style:solid; border-color:var(--accent); background:var(--accent); color:var(--on-accent, var(--bg)); }
.fk-sch-grid .gc.is-done::after{ content:"✓"; position:absolute; top:-5px; right:-3px; font-size:10px; width:14px; height:14px; border-radius:50%; display:grid; place-items:center; background:var(--success, var(--accent)); color:var(--on-accent, var(--bg)); }
.fk-sch-grid .gc.is-warn{ box-shadow:0 0 0 2px var(--warn, var(--accent)); }
.fk-sch-day{ margin-bottom:10px; padding:12px; }
.fk-sch-day.is-today{ border-color:var(--accent); }
.fk-sch-dh{ display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px; }
.fk-sch-dh b{ font-size:14px; color:var(--text); }
.fk-sch-dh small{ color:var(--text-muted); font-size:12px; }
.fk-sch-act{ display:flex; gap:4px; flex:none; align-items:center; }
.fk-sch-act .icon-btn{ width:34px; height:34px; }
.fk-sch-tick{ width:26px; height:26px; border-radius:50%; border:2px solid var(--border); display:grid; place-items:center; background:transparent; color:transparent; cursor:pointer; padding:0; }
.fk-sch-tick .material-symbols-rounded{ font-size:16px; }
.fk-sch-tick[aria-checked="true"]{ background:var(--success, var(--accent)); border-color:var(--success, var(--accent)); color:var(--on-accent, var(--bg)); }
.fk-sch-add{ font:inherit; font-size:13px; color:var(--primary-soft, var(--accent)); background:none; border:1px dashed var(--border); border-radius:10px; padding:6px 10px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; }
.fk-sch-add .material-symbols-rounded{ font-size:16px; }
.fk-sch-stats{ margin:6px 0 10px; }
.fk-sch-set{ display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 0; border-top:1px solid var(--border); font-size:13px; color:var(--text); }
.fk-sch-set .chip-row{ margin:0; flex-wrap:nowrap; }
.fk-sch-set .pill{ cursor:pointer; font:inherit; font-size:12px; }
.fk-sch-set .pill.active{ border-color:var(--accent); color:var(--text); background:rgba(var(--accent-rgb, 94,230,199), .14); }
.fk-sch-pick{ display:flex; flex-direction:column; gap:8px; max-height:58vh; overflow:auto; }
.fk-sch-pick .list-item{ width:100%; text-align:left; font:inherit; color:var(--text); cursor:pointer; }
.fk-sch-pick h4{ margin:10px 0 2px; font-size:12px; letter-spacing:.06em; text-transform:uppercase; color:var(--text-muted); }
.fk-sch-mv{ display:grid; grid-template-columns:44px repeat(7, 1fr); gap:5px; margin:10px 0; }
.fk-sch-mv button{ min-height:40px; border-radius:10px; border:1px solid var(--border); background:transparent; color:var(--text); font:inherit; font-size:11px; font-weight:700; cursor:pointer; padding:2px; }
.fk-sch-mv button.is-busy{ border-color:var(--accent); }
.fk-sch-mv button.is-src{ background:var(--accent); color:var(--on-accent, var(--bg)); }
.fk-sch-mv span{ font-size:10.5px; font-weight:800; color:var(--text-muted); display:flex; align-items:center; justify-content:center; }
.fk-nu-train{ margin:10px 0; padding:12px 14px; }
.fk-nu-train .fk-nu-line{ font-size:13px; color:var(--text); line-height:1.45; }
.fk-nu-train .fk-nu-line b{ color:var(--text); }
.fk-nu-train details{ margin-top:6px; font-size:12px; color:var(--text-muted); }
.fk-nu-train summary{ cursor:pointer; color:var(--primary-soft, var(--accent)); font-weight:700; }
.fk-nu-today .fk-nu-k{ display:flex; align-items:baseline; gap:6px; }
.fk-nu-today .fk-nu-k b{ font-size:24px; color:var(--text); }
.fk-nu-today .fk-nu-bars{ display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-top:10px; }
.fk-nu-today .fk-nu-bars small{ display:block; font-size:11px; color:var(--text-muted); }
.fk-nu-today .fk-nu-bars b{ font-size:13px; color:var(--text); }
.fk-nu-today .fk-bar{ height:5px; border-radius:3px; background:rgba(var(--fk-ov-rgb, 255,255,255), .12); margin-top:4px; overflow:hidden; }
.fk-nu-today .fk-bar i{ display:block; height:100%; background:var(--accent); border-radius:3px; }
`;
function css(){ if(!D || D.getElementById("fk-sched-css")) return; try{ const s = D.createElement("style"); s.id = "fk-sched-css"; s.textContent = CSS; (D.head || D.documentElement).appendChild(s); }catch(e){} }
const intIcon = i=> HEAVY_INT.test(i) ? "bolt" : "schedule";
function metaTxt(i){ if(i.missing) return "Mở giáo án để chọn lại"; if(i.rest) return "Ngày nghỉ trong giáo án"; return [`~${i.min} phút`, i.int, i.n ? `${i.n} ${i.sport === "hyrox" && i.ref === "session" ? "khối" : "bài"}` : ""].filter(Boolean).join(" · "); }
const spPill = sp=> `<span class="fk-sp is-${sp}">${SPORT_VI[sp]}</span>`;
function hideK(){ try{ return typeof nuHideKcal === "function" && !!nuHideKcal(); }catch(e){ return false; } }

/* Thẻ "Lịch hôm nay · Gym + Hyrox" (trang chủ của CẢ HAI môn) */
function todayCardHTML(){
  const ds = today(), L = entriesOn(ds), dk = dkOf(dateOf(ds)), W = warnings(dk), S = weekStats();
  const row = sl=>{ const x = L.find(z=> z.slot === sl);
    if(!x) return `<div class="fk-sch-row"><div class="fk-sch-slot">${ms(sl === "am" ? "wb_sunny" : "wb_twilight")}${SLOT_VI[sl]}</div><div class="fk-sch-body fk-sch-empty">Trống</div><div class="fk-sch-act"><button type="button" class="fk-sch-add" data-sch="add" data-dk="${dk}" data-sl="${sl}">${ms("add")}Thêm</button></div></div>`;
    const i = x.info;
    return `<div class="fk-sch-row"><div class="fk-sch-slot">${ms(sl === "am" ? "wb_sunny" : "wb_twilight")}${SLOT_VI[sl]}</div>
      <div class="fk-sch-body"><div class="fk-sch-t">${spPill(x.e.sport)}${esc(i.title)}</div><div class="fk-sch-m">${esc(metaTxt(i))}</div></div>
      <div class="fk-sch-act">${x.done ? `<span class="fk-sch-done">${ms("check_circle")}Xong</span>` : i.missing || i.rest ? "" : `<button type="button" class="btn btn-primary btn-sm fk-sch-go" data-sch="start" data-dk="${dk}" data-sl="${sl}" aria-label="Bắt đầu: ${esc(i.title)}">${ms("play_arrow")}Tập</button>`}</div></div>`; };
  return `<div class="fk-sch-h"><div class="card-title" style="margin:0;">${ms("calendar_month")}Lịch hôm nay · Gym + Hyrox</div><a data-sch="open" role="button" tabindex="0">Cả tuần</a></div>
    ${row("am")}${row("pm")}
    ${W.map(w=> `<div class="fk-sch-warn">${ms("warning")}<span>${esc(w.text)}</span></div>`).join("")}
    <div class="fk-sch-foot">Cả hai môn tuần này: <b>${S.done}/${S.planned}</b> buổi · Gym ${S.gym.d}/${S.gym.p} · Hyrox ${S.hyrox.d}/${S.hyrox.p}</div>`;
}
/* lưới tuần thu nhỏ 7 × 2 (màn Tập luyện của cả hai môn) */
function weekGridHTML(){
  const mon = mondayOf(), td = today(), S = weekStats(mon);
  const days = DK.map((k, i)=>{ const ds = addDays(mon, i); return { k, ds, L: entriesOn(ds), warn: warnings(k).some(w=> w.kind === "muscle") }; });
  const head = `<span></span>` + days.map(d=> `<span class="gh${d.ds === td ? " is-today" : ""}">${d.k}</span>`).join("");
  const line = sl=> `<span class="gl">${sl === "am" ? "S" : "C"}</span>` + days.map(d=>{ const x = d.L.find(z=> z.slot === sl);
    if(!x) return `<span class="gc" aria-label="${DL[d.k]} ${SLOT_VI[sl]}: trống"></span>`;
    return `<span class="gc is-${x.e.sport}${x.done ? " is-done" : ""}${d.warn ? " is-warn" : ""}" title="${esc(x.info.title)}" aria-label="${DL[d.k]} ${SLOT_VI[sl]}: ${SPORT_VI[x.e.sport]} — ${esc(x.info.title)}${x.done ? ", đã xong" : ""}">${x.e.sport === "gym" ? "G" : "H"}</span>`; }).join("");
  return `<div class="fk-sch-h"><div class="card-title" style="margin:0;">${ms("calendar_month")}Lịch tuần chung · Gym + Hyrox</div><a data-sch="open" role="button" tabindex="0">Sắp xếp</a></div>
    <div class="fk-sch-grid" role="img" aria-label="Lịch tuần: ${S.planned} buổi, đã xong ${S.done}">${head}${line("am")}${line("pm")}</div>
    <div class="fk-sch-foot"><b>${S.done}/${S.planned}</b> buổi · Gym ${S.gym.d}/${S.gym.p} · Hyrox ${S.hyrox.d}/${S.hyrox.p} · ~${vn(S.min)} phút${hideK() ? "" : ` · ~${vn(S.kcal)} kcal tập`}</div>`;
}
/* thẻ "Dinh dưỡng hôm nay" trên trang chủ Hyrox (trang chủ Gym đã có ô calo / nước) — mở ĐÚNG màn Dinh dưỡng của app */
function nutriCardHTML(){
  const s = st(); if(!s) return "";
  const T = dayTargets(today()), log = typeof getDayFoodLog === "function" ? getDayFoodLog() : {};
  let k = 0, p = 0, c = 0, f = 0; Object.keys(log || {}).forEach(m=> (Array.isArray(log[m]) ? log[m] : []).forEach(it=>{ k += Number(it && it.kcal) || 0; p += Number(it && it.protein) || 0; c += Number(it && it.carbs) || 0; f += Number(it && it.fat) || 0; }));
  const water = Number(s.waterLog && s.waterLog[today()]) || 0;
  const wg = typeof waterTargetL === "function" ? waterTargetL(s.profile) : null;
  const bar = (lab, v, t)=> `<div><small>${lab}</small><b>${Math.round(v)}${t ? `<small style="display:inline">/${t}g</small>` : ""}</b><div class="fk-bar"><i style="width:${t ? Math.min(100, v / t * 100) : 0}%"></i></div></div>`;
  const nMeals = Object.keys(log || {}).filter(m=> Array.isArray(log[m]) && log[m].length).length;
  return `<div class="fk-sch-h"><div class="card-title" style="margin:0;">${ms("restaurant")}Dinh dưỡng hôm nay</div><a data-sch="nutri" role="button" tabindex="0">Mở Dinh dưỡng</a></div>
    ${hideK() ? `<div class="fk-nu-k"><b>${nMeals}</b><span class="small-note">bữa đã ghi</span></div>`
      : `<div class="fk-nu-k"><b>${vn(k)}</b><span class="small-note">/ ${vn(T.kcal)} kcal${T.adj ? ` (gồm ${T.adj > 0 ? "+" : "−"}${vn(Math.abs(T.adj))} cho buổi tập)` : ""}</span></div>
      <div class="fk-nu-bars">${bar("Đạm", p, T.protein)}${bar("Tinh bột", c, T.carbs)}${bar("Béo", f, T.fat)}</div>`}
    <div class="fk-sch-foot">${ms("water_drop")} Nước ${String(Math.round(water * 10) / 10).replace(".", ",")}${wg ? ` / ${String(wg).replace(".", ",")}` : ""} L · cùng nhật ký với Gym</div>`;
}

/* ---- sheet "Lịch tuần · Gym + Hyrox" ---- */
let planner = { mon:"" };
function plannerHTML(){
  const mon = planner.mon || mondayOf(), td = today(), S = weekStats(mon), sc = ensure();
  const dayCard = (k, i)=>{
    const ds = addDays(mon, i), L = entriesOn(ds), W = warnings(k), past = ds < td;
    const slotRow = sl=>{ const x = L.find(z=> z.slot === sl);
      if(!x) return `<div class="fk-sch-row"><div class="fk-sch-slot">${ms(sl === "am" ? "wb_sunny" : "wb_twilight")}${SLOT_VI[sl]}</div><div class="fk-sch-body"><button type="button" class="fk-sch-add" data-sch="add" data-dk="${k}" data-sl="${sl}" aria-label="Thêm buổi ${DL[k]} ${SLOT_VI[sl].toLowerCase()}">${ms("add")}Thêm buổi</button></div></div>`;
      const it = x.info, canTick = ds <= td && !x.before;
      return `<div class="fk-sch-row${x.before ? " is-before" : ""}"><div class="fk-sch-slot">${ms(sl === "am" ? "wb_sunny" : "wb_twilight")}${SLOT_VI[sl]}</div>
        <div class="fk-sch-body"><div class="fk-sch-t">${spPill(x.e.sport)}${esc(it.title)}</div><div class="fk-sch-m">${esc(metaTxt(it))}${x.e.ref === "plan" && x.e.dk !== k ? ` · buổi ${esc(DL[x.e.dk])} của giáo án` : ""}${x.e.auto ? " · theo giáo án" : ""}${x.before ? " · trước ngày bắt đầu giáo án" : ""}</div></div>
        <div class="fk-sch-act">${canTick ? `<button type="button" class="fk-sch-tick" role="checkbox" aria-checked="${!!x.done}" data-sch="tick" data-ds="${ds}" data-sl="${sl}" aria-label="Đã tập: ${esc(it.title)}">${ms("check")}</button>` : ""}
          <button type="button" class="icon-btn" data-sch="menu" data-dk="${k}" data-sl="${sl}" data-ds="${ds}" aria-label="Tuỳ chọn: ${esc(it.title)}">${ms("more_vert")}</button></div></div>`; };
    return `<section class="card fk-sch-day${ds === td ? " is-today" : ""}"><div class="fk-sch-dh"><b>${DL[k]}</b><small>${ds.slice(8, 10)}/${ds.slice(5, 7)}${ds === td ? " · Hôm nay" : past ? "" : ""}</small></div>
      ${slotRow("am")}${slotRow("pm")}${W.map(w=> `<div class="fk-sch-warn">${ms("warning")}<span>${esc(w.text)}</span></div>`).join("")}</section>`;
  };
  const fol = sp=> `<div class="fk-sch-set"><span>Tự thêm buổi theo giáo án ${SPORT_VI[sp]}</span><div class="chip-row">${["am", "pm", ""].map(v=> `<button type="button" class="pill${sc.follow[sp] === v ? " active" : ""}" data-sch="follow" data-sp="${sp}" data-v="${v}" aria-pressed="${sc.follow[sp] === v}">${v ? SLOT_VI[v] : "Tắt"}</button>`).join("")}</div></div>`;
  return `<div class="sheet-header"><h3>Lịch tuần · Gym + Hyrox</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng">${ms("close")}</button></div>
    <p class="small-note" style="margin:-4px 0 8px;">Một lịch chung cho cả hai môn — mỗi ngày 2 khung sáng / chiều. Buổi là liên kết tới giáo án: sửa giáo án Gym hay Hyrox thì lịch tự đúng.</p>
    <div class="stat-grid fk-sch-stats"><div class="stat-box"><div class="num">${S.done}/${S.planned}</div><div class="cap">Buổi tuần này</div></div>
      <div class="stat-box"><div class="num">~${vn(S.min)}</div><div class="cap">Phút tập</div></div>
      <div class="stat-box"><div class="num">${hideK() ? `${S.gym.p}+${S.hyrox.p}` : "~" + vn(S.kcal)}</div><div class="cap">${hideK() ? "Gym + Hyrox" : "kcal tập (ước)"}</div></div></div>
    <p class="small-note" style="margin:-2px 0 10px;">Gym ${S.gym.d}/${S.gym.p} · Hyrox ${S.hyrox.d}/${S.hyrox.p} buổi đã xong. Chạm ✓ để đánh dấu tay; buổi lưu trong nhật ký tự tính.</p>
    ${DK.map(dayCard).join("")}
    <section class="card" style="padding:4px 14px 8px;">${fol("gym")}${fol("hyrox")}
      <div class="fk-sch-set"><span>Điều chỉnh calo theo buổi tập</span><div class="chip-row">${[true, false].map(v=> `<button type="button" class="pill${(sc.nutri.adjust !== false) === v ? " active" : ""}" data-sch="adjust" data-v="${v ? 1 : 0}" aria-pressed="${(sc.nutri.adjust !== false) === v}">${v ? "Bật" : "Tắt"}</button>`).join("")}</div></div>
      <div class="fk-sch-set"><span>Bỏ mọi thay đổi tay, xếp lại theo giáo án</span><button type="button" class="btn btn-outline btn-sm" data-sch="reset">${ms("restart_alt")}Đặt lại</button></div></section>`;
}
function bindSheet(){
  const sc = D && D.getElementById("sheet-content"); if(!sc || !sc.addEventListener) return;
  if(sc._fkSchBound) return; sc._fkSchBound = true;
  sc.addEventListener("click", e=>{ const b = e.target && e.target.closest ? e.target.closest("[data-sch]") : null; if(!b || !sc.contains(b)) return; onAct(b, e); });
}
function reopen(){ open(true); }
function open(keep){
  if(typeof openSheet !== "function") return false;
  css(); ensure(); if(!keep) planner.mon = mondayOf();
  const sc0 = D && D.getElementById("sheet-content"), top = keep && sc0 ? sc0.scrollTop : 0;
  openSheet(plannerHTML(), { fkSched:true });
  const sc = D && D.getElementById("sheet-content"); if(sc){ sc._fkSchBound = false; bindSheet(); if(keep) try{ sc.scrollTop = top; }catch(e){} }
  return true;
}
/* chọn buổi để thêm vào (dk, slot) */
function pickHTML(dk, sl){
  const opt = (sp, attrs, title, meta)=> `<button type="button" class="list-item" data-sch="put" data-dk="${dk}" data-sl="${sl}" data-sp="${sp}" ${attrs}><div class="info"><div class="name">${spPill(sp)}${esc(title)}</div><div class="meta">${esc(meta)}</div></div>${ms("add")}</button>`;
  const planDays = sp=>{ const p = planFor(sp); if(!p) return "";
    const L = DK.filter(k=> hasItems(p.days && p.days[k])).map(k=>{ const d = p.days[k], i = info({ sport:sp, ref:"plan", plan:"@" + sp, dk:k });
      return opt(sp, `data-ref="plan" data-pdk="${k}"`, `${DL[k]} · ${d.title || "Buổi tập"}`, metaTxt(i)); }).join("");
    return L ? `<h4>${SPORT_VI[sp]} · ${esc(p.name || "Giáo án")}</h4>${L}` : `<h4>${SPORT_VI[sp]}</h4><p class="small-note">Giáo án ${SPORT_VI[sp]} chưa có buổi nào.</p>`; };
  let kho = "";
  const S = G.FKHyroxSessions;
  if(S && Array.isArray(S.LIST)){
    const groups = Array.isArray(S.GROUPS) ? S.GROUPS : [];
    kho = `<h4>Kho buổi Hyrox</h4>` + groups.map(g=>{ const L = S.LIST.filter(x=> x.group === g.id); if(!L.length) return "";
      return `<h4 style="margin-top:6px;text-transform:none;letter-spacing:0;">${esc(g.label)}</h4>` + L.map(x=> opt("hyrox", `data-ref="session" data-sid="${esc(x.id)}"`, x.name, `~${S.minutesOf ? S.minutesOf(x) : 45} phút · ${x.int}`)).join(""); }).join("");
  } else if(!planFor("hyrox")) kho = `<h4>Hyrox</h4><p class="small-note">Chọn bộ môn Hyrox một lần (☰ → Chọn bộ môn khác) để có giáo án + kho 49 buổi Hyrox.</p>`;
  else kho = `<p class="small-note">Kho 49 buổi Hyrox hiện khi bạn mở bộ môn Hyrox.</p>`;
  return `<div class="sheet-header"><h3>Thêm buổi · ${DL[dk]} ${SLOT_VI[sl].toLowerCase()}</h3><button class="icon-btn" data-sch="back" aria-label="Quay lại lịch tuần">${ms("arrow_back")}</button></div>
    <p class="small-note" style="margin:-4px 0 8px;">Buổi được LIÊN KẾT tới giáo án / kho — sửa ở đó thì lịch tự cập nhật.</p>
    <div class="fk-sch-pick">${planDays("gym")}${planDays("hyrox")}${kho}</div>`;
}
function openPick(dk, sl){ css(); openSheet(pickHTML(dk, sl), { fkSched:true }); const sc = D.getElementById("sheet-content"); if(sc){ sc._fkSchBound = false; bindSheet(); } }
function menuHTML(dk, sl, ds){
  const x = cell(dk, sl), i = info(x); if(!x) return "";
  const td = today(), canStart = !i.missing && !i.rest;
  const mv = `<div class="fk-sch-mv" role="group" aria-label="Chuyển tới"><span></span>${DK.map(k=> `<span>${k}</span>`).join("")}` +
    SLOTS.map(s2=> `<span>${SLOT_VI[s2]}</span>` + DK.map(k=>{ const o = cell(k, s2), src = k === dk && s2 === sl;
      return `<button type="button" class="${src ? "is-src" : o ? "is-busy" : ""}" data-sch="moveto" data-dk="${dk}" data-sl="${sl}" data-dk2="${k}" data-sl2="${s2}" aria-label="Chuyển tới ${DL[k]} ${SLOT_VI[s2].toLowerCase()}${o && !src ? " (đổi chỗ với " + esc(info(o).title) + ")" : ""}"${src ? " disabled" : ""}>${o && !src ? (o.sport === "gym" ? "G" : "H") : src ? "•" : ""}</button>`; }).join("")).join("") + `</div>`;
  const isDone = entriesOn(ds).some(z=> z.slot === sl && z.done);
  return `<div class="sheet-header"><h3>${esc(i.title)}</h3><button class="icon-btn" data-sch="back" aria-label="Quay lại lịch tuần">${ms("arrow_back")}</button></div>
    <p class="small-note" style="margin:-4px 0 8px;">${spPill(x.sport)}${esc(DL[dk])} ${SLOT_VI[sl].toLowerCase()} · ${esc(metaTxt(i))}</p>
    ${canStart ? `<button type="button" class="btn btn-primary btn-block" data-sch="start" data-dk="${dk}" data-sl="${sl}">${ms("play_arrow")}${ds === td ? "Bắt đầu" : "Tập buổi này hôm nay"}</button>` : ""}
    <div class="card-title" style="font-size:13px;margin-top:14px;">${ms("swap_horiz")}Chuyển sang ngày / khung khác</div>
    <p class="small-note" style="margin:0;">Chạm ô đích — ô đã có buổi thì hai buổi đổi chỗ.</p>${mv}
    ${ds <= td ? `<button type="button" class="btn btn-outline btn-block" data-sch="tick" data-ds="${ds}" data-sl="${sl}" data-back="1">${ms(isDone ? "close" : "check")}${isDone ? "Bỏ đánh dấu đã tập" : "Đánh dấu đã tập"}</button>` : ""}
    <button type="button" class="btn btn-ghost btn-block" data-sch="del" data-dk="${dk}" data-sl="${sl}" style="margin-top:8px;color:var(--danger, var(--text));">${ms("delete")}Xoá khỏi lịch</button>`;
}
function openMenu(dk, sl, ds){ css(); openSheet(menuHTML(dk, sl, ds), { fkSched:true }); const sc = D.getElementById("sheet-content"); if(sc){ sc._fkSchBound = false; bindSheet(); } }
let undo = null;
function undoBar(msg, fn){
  undo = fn;
  try{ if(typeof nuUndoBar === "function"){ nuUndoBar(msg, ()=>{ const f = undo; undo = null; if(f){ f(); refresh(); if(isPlannerOpen()) reopen(); } }, 6000);
    try{ const bars = D.querySelectorAll(".nu-undo"), el = bars[bars.length - 1], ic = el && el.querySelector(".material-symbols-rounded"); if(ic && !/^Đã xoá/.test(msg)) ic.textContent = "event_available"; }catch(e){}
    return; } }catch(e){}
  try{ toast(msg, "check_circle"); }catch(e){}
}
function isPlannerOpen(){ try{ const b = D.getElementById("sheet-backdrop"), sc = D.getElementById("sheet-content"); return !!(b && b.classList.contains("open") && sc && sc.querySelector && sc.querySelector(".fk-sch-day")); }catch(e){ return false; } }
function snapshot(){ const s = st(); return JSON.stringify({ a: s.schedule || null, b: s.scheduleDone || null }); }
function restore(j){ const s = st(), o = JSON.parse(j); s.schedule = o.a; s.scheduleDone = o.b || {}; normOnce = false; touch(); }
function onAct(b){
  const a = b.dataset.sch, dk = b.dataset.dk, sl = b.dataset.sl;
  if(a === "open"){ open(); return; }
  if(a === "back"){ open(true); return; }
  if(a === "nutri"){ try{ closeSheet(); }catch(e){} try{ goto("nutrition"); }catch(e){} return; }
  if(a === "add"){ openPick(dk, sl); return; }
  if(a === "menu"){ openMenu(dk, sl, b.dataset.ds); return; }
  if(a === "start"){ start(dk, sl); return; }
  const snap = snapshot();
  if(a === "put"){
    const sp = b.dataset.sp, e = b.dataset.ref === "session" ? { sport:"hyrox", ref:"session", sid:b.dataset.sid } : { sport:sp, ref:"plan", plan:"@" + sp, dk:b.dataset.pdk };
    const c = put(dk, sl, e); if(c){ const i = info(c); refresh(); open(true); undoBar(`Đã thêm ${SPORT_VI[c.sport]} · ${i.title} vào ${DL[dk]} ${SLOT_VI[sl].toLowerCase()}`, ()=> restore(snap)); } return;
  }
  if(a === "del"){ const i = info(cell(dk, sl)); remove(dk, sl); refresh(); open(true); undoBar(`Đã xoá ${i ? i.title : "buổi"} khỏi lịch`, ()=> restore(snap)); return; }
  if(a === "moveto"){ if(move(dk, sl, b.dataset.dk2, b.dataset.sl2)){ refresh(); open(true); undoBar(`Đã chuyển sang ${DL[b.dataset.dk2]} ${SLOT_VI[b.dataset.sl2].toLowerCase()}`, ()=> restore(snap)); } return; }
  if(a === "tick"){ const ds = b.dataset.ds, cur = entriesOn(ds).some(z=> z.slot === sl && z.done); setDone(ds, sl, !cur); refresh(); open(true); return; }
  if(a === "follow"){ setFollow(b.dataset.sp, b.dataset.v); refresh(); open(true); return; }
  if(a === "adjust"){ setAdjust(b.dataset.v === "1"); refresh(); open(true); return; }
  if(a === "reset"){ resetToPlans(); refresh(); open(true); undoBar("Đã xếp lại theo giáo án", ()=> restore(snap)); return; }
}
/* Bắt đầu buổi từ lịch: Gym → màn tập Gym (startSession, qua mọi lớp bọc); Hyrox → màn chơi 3D. Khác bộ môn đang mở → chuyển bộ môn trước. */
function start(dk, sl){
  const x = cell(dk, sl); if(!x) return false;
  const i = info(x), cur = sportNow();
  try{ closeSheet(); }catch(e){}
  const go = ()=>{
    if(x.sport === "gym"){ if(typeof startSession === "function") startSession(x.dk || dk); return; }
    let sid = x.ref === "session" ? x.sid : "";
    if(!sid){ try{ const P = G.FKHyroxPlans, pl = planFor("hyrox"); sid = P && P.sessionOfDay && pl ? P.sessionOfDay(pl, x.dk) : i.sid; }catch(e){ sid = i.sid; } }
    if(sid && G.FKHyrox && G.FKHyrox.openWorkout){ G.FKHyrox.openWorkout(sid, { from:"sched", dayKey: x.dk || "" }); return; }
    try{ if(x.dk && typeof state !== "undefined") state.selectedDay = x.dk; goto("workout"); }catch(e){}
  };
  const want = x.sport === "hyrox" ? "hyrox" : "fitness";
  if((cur === "hyrox") === (x.sport === "hyrox")){ go(); return true; }
  if(!G.FKSport || !G.FKSport.set){ go(); return true; }
  try{ toast(`Chuyển sang ${x.sport === "hyrox" ? "Hyrox" : "Fitness"} để tập buổi này`, "swap_horiz"); }catch(e){}
  G.FKSport.set(want).then(ok=>{ if(ok !== false) setTimeout(go, 60); });
  return true;
}
function refresh(){ try{ const a = D && D.querySelector(".screen.active"); if(!a) return; if(a.id === "screen-home" && typeof renderHomeScreen === "function") renderHomeScreen(); else if(a.id === "screen-workout" && typeof renderWorkoutScreen === "function") renderWorkoutScreen(); else if(a.id === "screen-nutrition" && typeof renderNutritionScreen === "function") renderNutritionScreen(); }catch(e){} }

/* ---- gắn vào màn của app (bọc hàm vẽ — chỉ THÊM thẻ, không đổi luồng cũ) ---- */
function mkSection(cls, html, zone){
  const s = D.createElement("section"); s.className = cls; if(zone) s.setAttribute("data-home-zone", zone); s.innerHTML = html;
  s.addEventListener("click", e=>{ const b = e.target && e.target.closest ? e.target.closest("[data-sch]") : null; if(b && s.contains(b)) onAct(b, e); });
  s.addEventListener("keydown", e=>{ if(e.key !== "Enter" && e.key !== " ") return; const b = e.target && e.target.closest ? e.target.closest("a[data-sch]") : null; if(b){ e.preventDefault(); onAct(b, e); } });
  return s;
}
function showOnHome(){
  const sc = ensure(); if(!sc) return false;
  if(sportNow() === "hyrox") return true;
  /* Fitness: chỉ hiện khi lịch có Hyrox (người chỉ tập Gym — trang chủ không đổi) hoặc hôm nay có 2 buổi */
  if(sc.follow.hyrox) return true;
  if(DK.some(k=> SLOTS.some(sl=>{ const e = cell(k, sl, sc); return e && e.sport === "hyrox"; }))) return true;
  return dayEntries(dkOf(new Date()), sc).length > 1;
}
function decorateHome(){
  const el = D && D.getElementById("home-content"); if(!el || !(typeof state !== "undefined" && state && state.onboarded)) return;
  css();
  ["fk-sched-today", "fk-nu-today"].forEach(id=>{ const o = D.getElementById(id); if(o && o.remove) o.remove(); });
  if(showOnHome()){ const s = mkSection("card fk-shared fk-sch", todayCardHTML(), "primary"); s.id = "fk-sched-today"; el.appendChild(s); }
  if(sportNow() === "hyrox"){ const n = mkSection("card fk-shared fk-sch fk-nu-today", nutriCardHTML(), "primary"); n.id = "fk-nu-today"; el.appendChild(n); }
  /* ô "Calo hôm nay" của trang chủ Gym → mục tiêu ngày (gồm buổi tập) */
  try{
    const T = dayTargets(today()); if(!T.adj) return;
    const m = el.querySelector('.metric[aria-label^="Calo hôm nay"]'); if(!m) return;
    const sm = m.querySelector("small"); if(sm) sm.textContent = `/ ${T.kcal} kcal`;
    const lab = m.getAttribute("aria-label") || ""; m.setAttribute("aria-label", lab.replace(/trên \d+ kcal/, `trên ${T.kcal} kcal (gồm buổi tập)`));
  }catch(e){}
}
function decorateWorkout(){
  const tc = D && D.getElementById("today-card"); if(!tc || !tc.parentNode) return;
  css();
  const old = D.getElementById("fk-sched-week"); if(old && old.remove) old.remove();
  const s = mkSection("card fk-shared fk-sch", weekGridHTML(), ""); s.id = "fk-sched-week"; s.style.marginTop = "12px";
  tc.parentNode.insertBefore(s, tc.nextSibling);
}
/* màn Dinh dưỡng (MỘT màn cho cả hai môn): mục tiêu calo ngày = nền + điều chỉnh theo buổi Gym + Hyrox hôm nay; phần chênh vào tinh bột */
function decorateNutrition(){
  const el = D && D.getElementById("nu-content"); if(!el) return;
  css();
  const old = D.getElementById("fk-nu-train"); if(old && old.remove) old.remove();
  const T = dayTargets(today()), E = T.energy; if(!E.items.length && !T.adj) return;
  const hk = hideK();
  const list = E.items.map(x=> `${SPORT_VI[x.sport]} ${SLOT_VI[x.slot].toLowerCase()}${hk ? "" : ` ~${vn(x.kcal)} kcal`}`).join(" · ");
  const line = hk ? (T.adj > 150 ? `Hôm nay có buổi tập (${esc(list)}) — thêm khoảng 1 nắm tinh bột (cơm, khoai, chuối) quanh buổi tập.` : T.adj < -150 ? "Hôm nay nhẹ hơn mọi ngày — giữ khẩu phần như thường, ưu tiên rau và đạm." : `Hôm nay: ${esc(list)}.`)
    : E.items.length ? `Buổi tập hôm nay: <b>${esc(list)}</b>. Mục tiêu hôm nay <b>${vn(T.kcal)} kcal</b>${T.adj ? ` (nền ${vn(T.base)} ${T.adj > 0 ? "+" : "−"} ${vn(Math.abs(T.adj))}) — phần ${T.adj > 0 ? "thêm" : "bớt"} vào tinh bột (${T.carbsAdj > 0 ? "+" : "−"}${Math.abs(T.carbsAdj)} g).` : " — bằng mục tiêu nền."}`
      : `Hôm nay không có buổi tập trong lịch — mục tiêu <b>${vn(T.kcal)} kcal</b> (nền ${vn(T.base)} − ${vn(Math.abs(T.adj))}, bớt ở tinh bột).`;
  const s = D.createElement("section"); s.className = "card fk-nu-train"; s.id = "fk-nu-train";
  s.innerHTML = `<div class="card-title" style="margin:0 0 6px;">${ms("bolt")}Gym + Hyrox hôm nay</div><div class="fk-nu-line">${line}</div>
    ${hk ? "" : `<details><summary>Vì sao?</summary><p style="margin-top:6px;">Mục tiêu nền (${vn(T.base)} kcal) đã gồm mức vận động trung bình. Lịch tuần chung của bạn tiêu hao trung bình ~${vn(E.avg)} kcal/ngày (cả Gym + Hyrox, ước theo MET × cân nặng × thời lượng). Ngày tập nhiều hơn trung bình thì ăn thêm, ngày nghỉ ăn bớt — tổng cả tuần không đổi; tối đa ±500 kcal/ngày, đạm và chất béo giữ nguyên.</p><button type="button" class="btn btn-outline btn-sm" data-sch="open" style="margin-top:8px;">${ms("calendar_month")}Xem lịch tuần</button></details>`}`;
  s.addEventListener("click", e=>{ const b = e.target && e.target.closest ? e.target.closest("[data-sch]") : null; if(b) onAct(b, e); });
  const anchor = el.querySelector(".nu-gauge-card") || el.querySelector(".nu-plate") || el.querySelector(".nu-date");
  if(anchor && anchor.parentNode) anchor.parentNode.insertBefore(s, anchor.nextSibling); else el.insertBefore(s, el.firstChild);
  if(hk || !T.adj) return;
  /* cập nhật đồng hồ calo + thanh tinh bột theo mục tiêu ngày */
  try{
    const log = typeof getDayFoodLog === "function" ? getDayFoodLog() : {}; let k = 0, c = 0;
    Object.keys(log).forEach(m=> (Array.isArray(log[m]) ? log[m] : []).forEach(it=>{ k += Number(it && it.kcal) || 0; c += Number(it && it.carbs) || 0; }));
    const g = el.querySelector(".nu-goal"); if(g) g.textContent = `Mục tiêu ${T.kcal.toLocaleString("vi-VN")} kcal`;
    const left = Math.round(T.kcal - k), lf = el.querySelector(".nu-left");
    if(lf){ lf.classList.toggle("over", left < 0); lf.innerHTML = left >= 0 ? `Còn <b>${left.toLocaleString("vi-VN")}</b> kcal cho hôm nay` : `Đã vượt <b>${(-left).toLocaleString("vi-VN")}</b> kcal`; }
    const gs = el.querySelector(".nu-gauge > svg"); if(gs && typeof nuGaugeSVG === "function"){ const w = D.createElement("div"); w.innerHTML = nuGaugeSVG(k / T.kcal); if(w.firstElementChild) gs.parentNode.replaceChild(w.firstElementChild, gs); }
    el.querySelectorAll(".nu-macro").forEach(mm=>{ const sp = mm.querySelector(".nu-macro-top span"); if(!sp || !/^Tinh bột/.test(sp.textContent || "")) return;
      const bb = mm.querySelector(".nu-macro-top b"); if(bb) bb.innerHTML = `${Math.round(c)}<small>/${T.carbs}g</small>`;
      const bar = mm.querySelector(".nu-bar i"); if(bar) bar.style.width = (T.carbs ? Math.min(100, c / T.carbs * 100) : 0) + "%"; });
  }catch(e){}
}
function wrapFn(name, after){
  const orig = G[name]; if(typeof orig !== "function" || orig.__fkSched) return;
  const w = function(){ const r = orig.apply(this, arguments); try{ after(); }catch(e){ try{ console.warn("[sched] " + name, e); }catch(_){} } return r; };
  w.__fkSched = true; G[name] = w;
}
function install(){
  /* hàm vẽ là khai báo toàn cục (function …) → thuộc window, bọc được; app.js/pt.js gọi qua tên toàn cục nên lớp bọc luôn chạy */
  wrapFn("renderHomeScreen", decorateHome);
  wrapFn("renderWorkoutScreen", decorateWorkout);
  wrapFn("renderNutritionScreen", decorateNutrition);
}
try{ install(); }catch(e){}

G.FKSched = { V, DK, SLOTS, SLOT_VI, ensure, migrate, seed, normalize, cleanEntry, cell, dayEntries, info, entriesOn, setDone, put, remove, move, setFollow, resetToPlans, setAdjust,
  warnings, weekStats, dayEnergy, dayTargets, planFor, mondayOf, addDays, autoDoneCount, groupsOfItems,
  open, openPick, openMenu, start, todayCardHTML, weekGridHTML, nutriCardHTML, plannerHTML, decorateHome, decorateWorkout, decorateNutrition, _resetNorm(){ normOnce = false; }, _act: (a, data)=> onAct({ dataset: Object.assign({ sch:a }, data || {}) }) };
})(typeof window !== "undefined" ? window : globalThis);
