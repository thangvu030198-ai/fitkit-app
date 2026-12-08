/* =========================================================================
   TapEasy · HYROX — giáo án mẫu (hyrox/hyrox-plans.js) · 23/11/2026 · CHỈ nạp khi bộ môn = hyrox
   3 mẫu: "8 tuần — lần đầu về đích" · "12 tuần — cải thiện thành tích" · "Tuần mô phỏng race".
   Giáo án Hyrox là giáo án THẬT trong state.plans (plan.sport = "hyrox", plan.hx = { tpl, weeks, week, phase, division, gender }) →
   lịch tuần, màn tập, ghi hiệp, nhật ký của Gym dùng nguyên. Mỗi tuần app dựng lại các ngày theo giai đoạn
   (Nền → Xây → Chuyên biệt → Taper; X 07/12: thêm tuần Giảm tải — 8 tuần: tuần 5; 12 tuần: tuần 4 và 8); mức tạ trạm tự theo hạng (Open / Pro / Doubles · Nam / Nữ) — đổi hạng là đổi tạ.
   Khung tuần: tổng hợp từ mẫu của huấn luyện viên (báo cáo nghiên cứu) — chạy làm trục, "chạy sau trạm" là buổi cốt lõi.
   T2 (24/11): mỗi ngày tập trỏ tới một buổi của KHO BUỔI TẬP (hyrox-sessions.js) → "Bắt đầu buổi tập" mở màn chơi 3D.
   ========================================================================= */
(function(G){
"use strict";
const H = ()=> G.FKHyrox, esc = s=> H()._esc(s);
const DK = ["T2","T3","T4","T5","T6","T7","CN"];

/* T2 (24/11): mỗi ngày tập TRỎ TỚI một buổi trong kho (hyrox/hyrox-sessions.js · FKHyroxSessions) — ngày có `sid` → nút "Bắt đầu buổi tập"
   mở màn chơi 3D (hyrox-workout.js); danh sách bài của ngày (lịch tuần, màn Tập luyện, lịch sử Gym) sinh từ các khối của buổi (planEx).
   Mỗi ô là một vòng xoay: tuần thứ w dùng buổi [(w − 1) % số buổi] → các tuần cùng giai đoạn không lặp y hệt. */
const SS = ()=> G.FKHyroxSessions;
const ROT = {
  base:  { easy:["th-z2"], stA:["sk-intro-a", "sk-carry-lunge"], tempo:["th-tempo", "en-amrap-bw"], stB:["sk-intro-b", "sk-wallball"], str:["st-legs"] },
  build: { easy:["th-6x400", "th-4x1k"], stA:["sk-sled", "en-emom-20"], tempo:["th-tempo", "en-amrap-20"], stB:["cr-4x1k", "cr-wb-sandwich", "cr-bbj-run5"], str:["st-post", "st-push"] },
  spec:  { easy:["th-8x400", "th-4x1k"], stA:["rx-transitions", "cr-sled-run", "rx-pace-lock"], tempo:["th-4x1k", "rx-in-out"], stB:["sim-half-a"], stB2:["sim-half-b"], str:["st-circuit"] },
  taper: { easy:["th-shake"], stA:["tp-light"], tempo:["th-openers"], stB:["@race"], str:[] },
  /* X (07/12): tuần GIẢM TẢI (deload) — khối lượng giảm ~40–50 %: bớt 1 buổi chạy nhẹ + buổi sức mạnh, giữ chút cường độ (mở chân / bài kiểm tra), trạm chỉ ôn kỹ thuật */
  deload:{ easy:[], stA:["sk-intro-a"], tempo:["th-openers"], stB:["tp-light"], str:[] }
};
/* mốc kiểm tra & mô phỏng theo báo cáo nghiên cứu: 5 km ở tuần 1 / giữa giáo án, nửa race mỗi 2–3 tuần, race đủ cách ngày thi 3 tuần */
const MARKS = {
  "hx-8w":  { 1:{ tempo:"t-5k" }, 4:{ stB:"sim-half-a" }, 5:{ tempo:"t-5k" }, 7:{ tempo:"t-1k" } },
  "hx-12w": { 1:{ tempo:"t-5k" }, 4:{ tempo:"t-5k" }, 5:{ stB:"sim-half-a" }, 7:{ stB:"sim-half-b" }, 8:{ stA:"t-wb", tempo:"t-1k" }, 9:{ stB:"sim-full" }, 10:{ stA:"t-ski" } }   // X: kiểm tra rơi vào tuần giảm tải (4, 8); mô phỏng đủ cách ngày đua 3 tuần
};
const SIMW = { T2:"th-z2", T3:"tp-light", T5:"th-openers", T7:"sim-full", CN:"rc-walk" };
const REST = { title:"Nghỉ / hồi phục", intensity:"Nhẹ", duration:0, ex:[] };
const RACE = { title:"NGÀY ĐUA — dùng \"Mô phỏng race\"", intensity:"Rất cao", duration:90, ex:[{ hx:"hx-run-1k", sets:1, reps:"1000 m", restSec:0 }] };
/** ngày tập từ một buổi trong kho: { title, intensity, duration, ex, sid } */
function fromSession(id){
  if(id === "@race") return RACE;
  const S = SS(), x = S && S.byId(id); if(!x) return REST;
  return { title:x.name, intensity:x.int, duration:S.minutesOf(x), ex:S.planEx(x), sid:x.id };
}
const PHASE_VI = { base:"Nền", build:"Xây", spec:"Chuyên biệt", taper:"Taper", deload:"Giảm tải" };
const TPLS = [
  { id:"hx-8w", name:"8 tuần — lần đầu về đích", weeks:8, phases:["base","base","build","build","deload","spec","spec","taper"], perWeek:4, level:"Mới thi lần đầu",
    desc:"4 buổi/tuần: 2 buổi chạy + 2 buổi trạm. Làm quen đủ 8 trạm (tuần 1–2), tăng dần chạy sau trạm (tuần 3–4), tuần 5 GIẢM TẢI + kiểm tra 5 km, tuần 6–7 chuyên biệt (mô phỏng nửa race, roxzone), tuần 8 taper rồi đua.",
    layout:{ T2:"easy", T3:"stA", T5:"tempo", T7:"stB" } },
  { id:"hx-12w", name:"12 tuần — cải thiện thành tích", weeks:12, phases:["base","base","base","deload","build","build","build","deload","spec","spec","spec","taper"], perWeek:5, level:"Đã chạy thoải mái 8–10 km",
    desc:"5 buổi/tuần: chạy làm trục (biến tốc, tempo, chạy sau trạm) + 1 buổi sức mạnh. Chu kỳ 3 tuần tăng + 1 tuần GIẢM TẢI (tuần 4 và 8, kèm kiểm tra). Mô phỏng nửa race tuần 5 và 7, mô phỏng đủ tuần 9 (cách ngày đua 3 tuần), taper 1 tuần.",
    layout:{ T2:"easy", T3:"stA", T4:"str", T6:"tempo", T7:"stB" } },
  { id:"hx-sim-week", name:"Tuần mô phỏng race", weeks:1, phases:["sim"], perWeek:4, level:"Cách ngày thi 3–4 tuần",
    desc:"Một tuần xoay quanh buổi mô phỏng race đủ 8 km + 8 trạm vào Thứ 7 (chơi buổi tập 3D, hoặc \"Mô phỏng race\" trên trang chủ để đo cả roxzone). Cần 3–5 ngày hồi phục sau đó.",
    layout:{} }
];
const tplOf = id=> TPLS.find(t=> t.id === id) || null;
/* P0-5 (01/12): layout = bố cục ngày riêng của người dùng (thiết lập 60 giây: số buổi/tuần + ngày rảnh) — { T2:"easy", T4:"stA", … }; thiếu → bố cục của mẫu */
function weekDef(t, week, layout){
  const ph = t.phases[Math.min(t.phases.length, Math.max(1, week)) - 1], out = {}, mk = (MARKS[t.id] || {})[week] || {};
  const lay = layout && typeof layout === "object" && Object.keys(layout).length ? layout : t.layout;
  DK.forEach(k=>{
    if(ph === "sim"){ out[k] = SIMW[k] ? fromSession(SIMW[k]) : REST; return; }
    let slot = lay[k]; if(!slot){ out[k] = REST; return; }
    if(slot === "easy2"){ const r2 = ph === "taper" ? [] : ["rc-walk", "th-z2"]; out[k] = r2.length ? fromSession(r2[(week - 1) % r2.length]) : REST; return; }
    if(ph === "spec" && slot === "stB" && week % 2 === 1 && week !== t.weeks) slot = "stB2";     // xen kẽ nửa đầu / nửa sau
    const rot = (ROT[ph] || {})[slot] || [];
    const id = mk[slot === "stB2" ? "stB" : slot] || rot[(week - 1) % Math.max(1, rot.length)];
    out[k] = id ? fromSession(id) : REST;
  });
  return { phase: ph === "sim" ? "Mô phỏng" : PHASE_VI[ph], days: out };
}
function mkItem(e){
  if(e.hx) return H().makeItem(e.hx, e);
  if(typeof EXERCISES === "undefined" || !EXERCISES[e.gym]) return null;
  return { uid: e.gym + "_" + uid(), exerciseId: e.gym, custom:null, sets:e.sets, reps:e.reps, restSec:e.restSec, clipId:null };
}
/** chữ ký danh sách bài do giáo án sinh ra — người dùng tự sửa ngày (thêm/bớt bài) → chữ ký lệch → ngày đó chạy màn tập Gym như cũ */
function sigOf(items){ return (items || []).map(i=> i && i.uid).join("|"); }
/** buổi trong kho của một ngày (null nếu ngày nghỉ / ngày tự sửa / không phải giáo án mẫu Hyrox) */
function sessionOfDay(plan, dayKey){
  const d = plan && plan.sport === "hyrox" && plan.days ? plan.days[dayKey] : null;
  if(!d || !d.hxSession || !SS() || !SS().byId(d.hxSession)) return null;
  if(d.hxSig !== sigOf(d.items)) return null;
  return d.hxSession;
}
/** một ngày của giáo án từ một buổi trong kho (sid) hoặc nghỉ (null) — dùng chung cho giáo án mẫu và các thay đổi P0 (đổi buổi, xếp lại tuần) */
function dayFrom(def){
  const d = def || REST, items = d.ex.map(mkItem).filter(Boolean), day = { title:d.title, intensity:d.intensity, duration:d.duration, items };
  if(d.sid){ day.hxSession = d.sid; day.hxSig = sigOf(items); }
  return day;
}
function dayOf(sid){ return dayFrom(sid ? fromSession(sid) : REST); }
/* P0 (01/12): plan (tuỳ chọn) → dùng bố cục riêng plan.hx.layout + các thay đổi của TUẦN NÀY plan.hx.ovr = { mon:"YYYY-MM-DD", days:{ T5:"st-push" | "" (nghỉ) } }
   (đổi buổi từ Trợ lý AI, xếp lại tuần khi lỡ buổi). Sang tuần mới → ovr của tuần cũ bị bỏ, giáo án quay về khung mẫu. */
function buildDays(t, week, plan){
  const hx = plan && plan.hx || {}, w = weekDef(t, week, hx.layout), days = {};
  const ov = hx.ovr && hx.ovr.mon === monOf(todayStr()) && hx.ovr.days && typeof hx.ovr.days === "object" ? hx.ovr.days : null;
  DK.forEach(k=>{ days[k] = ov && Object.prototype.hasOwnProperty.call(ov, k) && (ov[k] === "" || (SS() && SS().byId(ov[k]))) ? dayOf(ov[k] || null) : dayFrom(w.days[k]); });
  return { days, phase: w.phase };
}
function monOf(ds){ const x = new Date(ds + "T00:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return todayStr(x); }
/* v115 (QA Q4a) — MỘT nguồn cho "tuần mấy" của giáo án Hyrox (tiêu đề giáo án, Lịch tuần, thiết lập, Trợ lý AI đều đọc từ đây; trước đây
   Lịch tuần đọc plan.hx.week đã lưu — thiết lập đặt tạm 0 rồi không dựng lại khi đang có buổi Gym dở → "TUẦN 0/8" cạnh "TUẦN 1/8").
   H3: có ngày đua (và giáo án nhiều tuần) → căn NGƯỢC theo ngày đua: tuần chứa ngày đua = tuần cuối (taper), tuần trước đó = tuần áp chót…
   Ngày đua còn xa hơn độ dài giáo án → TUẦN CHUẨN BỊ (prep = số tuần còn lại trước tuần 1, gồm tuần này; buổi tập = tuần 1 · nền) — ghi rõ ở mọi nơi,
   không còn "8 tuần" cạnh "còn 12 tuần" mà không giải thích. Ngày đua đã qua / chưa đặt → tính theo ngày bắt đầu như cũ. */
function weekOf(plan){
  const hx = plan && plan.hx || {}, weeks = hx.weeks || 1;
  const left = weeksToRace();
  if(weeks > 1 && left != null && left >= 0){
    const raw = weeks - left;
    return { week: Math.min(weeks, Math.max(1, raw)), weeks, left, align:"race", prep: raw < 1 ? 1 - raw : 0, startMon: raw < 1 ? addW(monOf(todayStr()), 1 - raw) : "" };
  }
  const a = new Date(((plan && plan.startedAt) || todayStr()) + "T00:00:00"), b = new Date(todayStr() + "T00:00:00");
  const mon = d=>{ const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const w = Math.floor(Math.round((mon(b) - mon(a)) / 86400000) / 7) + 1;
  return { week: Math.min(weeks, Math.max(1, w)), weeks, left, align:"", prep:0, startMon:"" };
}
function addW(mon, n){ const x = new Date(mon + "T00:00:00"); x.setDate(x.getDate() + 7 * n); return todayStr(x); }
/** nhãn tuần dùng chung: "Tuần 3/8" hoặc "Tuần chuẩn bị · còn 5 tuần tới tuần 1/8" */
function weekLabel(plan, upper){
  const o = weekOf(plan), s = o.prep ? `Tuần chuẩn bị · còn ${o.prep} tuần tới tuần 1/${o.weeks}` : `Tuần ${o.week}/${o.weeks}`;
  return upper ? s.toUpperCase() : s;
}
function weekNow(plan){
  const hx = plan.hx || {}, o = weekOf(plan);
  if(o.align){ hx.align = "race"; hx.left = o.left; if(o.prep) hx.prep = o.prep; else delete hx.prep; }
  else { delete hx.align; delete hx.left; delete hx.prep; }
  return o.week;
}
/** số tuần (thứ Hai → thứ Hai) từ tuần này tới tuần có ngày đua: 0 = tuần đua, âm = đã qua, null = chưa đặt ngày đua */
function weeksToRace(){
  const rd = H().getProfile().raceDate; if(!rd) return null;
  const mon = d=>{ const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  return Math.round((mon(new Date(rd + "T00:00:00")) - mon(new Date(todayStr() + "T00:00:00"))) / (7 * 86400000));
}
function tagline(plan){ const p = H().getProfile(), o = weekOf(plan); return `HYROX · ${H().divisionLabel(p.division, p.gender).toUpperCase()} · ${weekLabel(plan, true)} · ${String(plan.hx.phase || "").toUpperCase()}${o.align === "race" ? (o.left === 0 ? " · TUẦN ĐUA" : ` · CÒN ${o.left} TUẦN TỚI NGÀY ĐUA`) : ""}`; }
function create(tplId, layout){
  const t = tplOf(tplId) || TPLS[0], p = H().getProfile(), hx = { v:2, tpl:t.id, weeks:t.weeks, week:1, phase:"", division:p.division, gender:p.gender };
  if(layout && typeof layout === "object" && Object.keys(layout).length) hx.layout = layout;
  const b = buildDays(t, 1, { hx }); hx.phase = b.phase;
  const plan = { id:"plan_" + uid(), name:t.name, tagline:"", builtin:false, sport:"hyrox", fromTemplate:t.id, createdAt: Date.now(), startedAt: todayStr(), hx, days:b.days };
  plan.tagline = tagline(plan);
  state.plans[plan.id] = plan;
  return plan;
}
/* tuần mới / đổi hạng → dựng lại các ngày của giáo án Hyrox đang dùng (không đụng giáo án Fitness, không đụng giáo án Hyrox tự tạo) */
function sync(force, always){
  const plan = state.plans && state.plans[state.activePlanId];
  if(!plan || plan.sport !== "hyrox" || !plan.hx || !tplOf(plan.hx.tpl)) return false;
  const p = H().getProfile(), w = weekNow(plan);
  if(!force && plan.hx.week === w && plan.hx.division === p.division && plan.hx.gender === p.gender && plan.hx.v === 2){ /* v2 (T2): ngày trỏ tới kho buổi tập — giáo án cũ dựng lại 1 lần */ const tg = tagline(plan); if(plan.tagline !== tg) plan.tagline = tg; return false; }
  /* đang tập dở: giữ nguyên tới khi xong buổi. always (thiết lập 60 giây — người dùng vừa chọn giáo án mới) → dựng ngay: buổi đang dở giữ BẢN CHÉP
     danh sách bài của nó (startSession: items = day.items.slice()), không bị ảnh hưởng. */
  if(!always && typeof session !== "undefined" && session && !session.finished) return false;
  const b = buildDays(tplOf(plan.hx.tpl), w, plan);
  if(plan.hx.ovr && plan.hx.ovr.mon !== monOf(todayStr())) delete plan.hx.ovr;
  plan.days = b.days; plan.hx.v = 2; plan.hx.week = w; plan.hx.phase = b.phase; plan.hx.division = p.division; plan.hx.gender = p.gender; plan.tagline = tagline(plan);
  return true;
}
/* vào Hyrox: giáo án đang dùng phải là giáo án Hyrox (chưa có → tạo "8 tuần — lần đầu về đích") */
function ensure(){
  const h = H().store();
  let plan = state.plans[h.planId];
  if(!plan || plan.sport !== "hyrox") plan = Object.values(state.plans).find(x=> x && x.sport === "hyrox") || create("hx-8w");
  h.planId = plan.id; state.activePlanId = plan.id;
  if(typeof DAY_KEYS !== "undefined" && !DAY_KEYS.includes(state.selectedDay)) state.selectedDay = todayDayKey();
  sync();
  return plan;
}
function use(tplId, layout){
  const h = H().store(), plan = create(tplId, layout);
  h.planId = plan.id; state.activePlanId = plan.id; state.selectedDay = todayDayKey();
  H().save();
  try{ if(typeof fkTrack === "function") fkTrack("plan_created", { source:"hyrox_template", template_id: tplId }); }catch(e){}
  return plan;
}
function loadTableHTML(){
  const p = H().getProfile();
  return `<div class="hx-loads">${H().STATIONS.map(s=>{ const sp = H().stationSpec(s.key); return `<div class="hx-load"><i>${String(s.n).padStart(2, "0")}</i><span>${esc(sp.nameVi)}<small>${esc(sp.value + " " + sp.unit)}</small></span><b>${esc(sp.loadText)}</b></div>`; }).join("")}</div>
    <p class="small-note" style="margin-top:6px;">Mức tạ hạng <b>${esc(H().divisionLabel(p.division, p.gender))}</b> theo luật mùa 25/26. Doubles: hai người chạy cùng nhau, chia khối lượng ở trạm.</p>`;
}
function divisionChipsHTML(){
  const p = H().getProfile();
  return `<div class="exlib-chips" role="group" aria-label="Hạng thi">${H().DIVS.map(d=> `<button type="button" class="pill ${p.division === d.id ? "active" : ""}" data-hx-div="${d.id}" aria-pressed="${p.division === d.id}">${d.label}</button>`).join("")}</div>
    <div class="exlib-chips" role="group" aria-label="Giới tính" style="margin-top:6px;">${H().GENDERS.filter(g=> g.id !== "mixed" || p.division === "doubles").map(g=> `<button type="button" class="pill ${p.gender === g.id ? "active" : ""}" data-hx-gen="${g.id}" aria-pressed="${p.gender === g.id}">${g.label}</button>`).join("")}</div>`;
}
function bindDivision(again){
  const q = s=> (document.querySelectorAll ? Array.from(document.querySelectorAll(s)) : []);
  q("#sheet-content [data-hx-div]").forEach(b=> b.addEventListener("click", ()=>{ H().setProfile({ division: b.dataset.hxDiv }); again(); }));
  q("#sheet-content [data-hx-gen]").forEach(b=> b.addEventListener("click", ()=>{ H().setProfile({ gender: b.dataset.hxGen }); again(); }));
}
function openBrowser(){
  const cur = state.plans[state.activePlanId];
  openSheet(`
    <div class="sheet-header"><h3>Giáo án mẫu Hyrox</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <p class="small-note" style="margin-bottom:10px;">Chọn hạng thi — mức tạ các trạm tự đổi theo. Chạy là trục chính, "chạy sau trạm" là buổi cốt lõi.</p>
    ${divisionChipsHTML()}
    <details class="hx-details" style="margin:10px 0 12px;"><summary>Mức tạ theo hạng đang chọn</summary>${loadTableHTML()}</details>
    <div class="tpl-list">${TPLS.map(t=>{ const using = cur && cur.hx && cur.hx.tpl === t.id; return `
      <div class="tpl-card" data-hx-tpl="${t.id}" role="button" tabindex="0">
        <div class="tpl-top"><span class="tpl-g g-chung">Hyrox</span><span class="tpl-lv">${esc(t.level)}</span>${using ? `<span class="tpl-lv hx-using">Đang dùng</span>` : ""}</div>
        <b>${esc(t.name)}</b>
        <small>${t.perWeek} buổi/tuần · ${t.weeks} tuần</small>
        <em>${esc(t.desc)}</em>
        <div class="tpl-actions">
          <button class="tpl-add" type="button" data-hx-use="${t.id}"><span class="material-symbols-rounded">add</span>${using ? "Bắt đầu lại từ tuần 1" : "Dùng giáo án này"}</button>
          <button class="tpl-view" type="button" data-hx-view="${t.id}">Xem chi tiết</button>
        </div>
      </div>`; }).join("")}</div>`);
  const q = s=> (document.querySelectorAll ? Array.from(document.querySelectorAll(s)) : []);
  bindDivision(openBrowser);
  q("#sheet-content [data-hx-tpl]").forEach(b=> b.addEventListener("click", ()=> openDetail(b.dataset.hxTpl)));
  q("#sheet-content [data-hx-view]").forEach(b=> b.addEventListener("click", e=>{ e.stopPropagation(); openDetail(b.dataset.hxView); }));
  q("#sheet-content [data-hx-use]").forEach(b=> b.addEventListener("click", e=>{ e.stopPropagation(); apply(b.dataset.hxUse); }));
}
function apply(id){
  const plan = use(id);
  closeSheet(); goto("workout");
  toast(`Đang dùng: ${plan.name}`, "check_circle");
}
function openDetail(id){
  const t = tplOf(id); if(!t) return;
  const seen = [], rows = [];
  t.phases.forEach((ph, i)=>{ if(i > 0 && t.phases[i - 1] === ph) { rows[rows.length - 1].to = i + 1; return; } seen.push(ph); rows.push({ w: i + 1, to: i + 1, def: weekDef(t, i + 1) }); });   // X: gom theo đoạn LIỀN NHAU (giảm tải xuất hiện 2 lần)
  const exName = e=> e.hx ? (G.FKHyroxEx.byId(e.hx) || {}).name : (typeof EXERCISES !== "undefined" && EXERCISES[e.gym] ? EXERCISES[e.gym].name : e.gym);
  openSheet(`
    <div class="sheet-header"><button class="icon-btn" id="hx-tpl-back" aria-label="Quay lại danh sách giáo án"><span class="material-symbols-rounded">arrow_back</span></button><h3 style="flex:1;margin-left:8px;font-size:17px;">${esc(t.name)}</h3></div>
    <div class="tpl-top" style="margin-bottom:8px;"><span class="tpl-g g-chung">Hyrox</span><span class="tpl-lv">${t.perWeek} buổi/tuần</span><span class="tpl-lv">${t.weeks} tuần</span></div>
    <p class="small-note" style="line-height:1.55;">${esc(t.desc)}</p>
    ${divisionChipsHTML()}
    <details class="hx-details" style="margin:10px 0 4px;"><summary>Mức tạ theo hạng đang chọn</summary>${loadTableHTML()}</details>
    ${rows.map(r=> `<div class="card-title" style="margin-top:14px;font-size:13px;"><span class="material-symbols-rounded">flag</span>${r.w === r.to ? `Tuần ${r.w}` : `Tuần ${r.w}–${r.to}`} · ${esc(r.def.phase)}</div>
      <div class="tpl-week">${DK.map(k=>{ const d = r.def.days[k]; return `<div class="tpl-day ${d.ex.length ? "" : "rest"}">
        <div class="tpl-day-h"><b>${esc(DAY_LABELS[k])}</b><span>${esc(d.title)}</span>${d.duration ? `<i>~${d.duration} phút</i>` : ""}</div>
        ${d.ex.length ? `<ol>${d.ex.map(e=> `<li><span>${esc(String(exName(e)).replace(/\s*\(.*\)$/, ""))}</span><b>${e.sets} × ${esc(String(e.reps))}</b></li>`).join("")}</ol>` : ""}</div>`; }).join("")}</div>`).join("")}
    <button class="btn btn-primary btn-block" id="hx-tpl-use" style="margin-top:14px;"><span class="material-symbols-rounded">add</span>Dùng giáo án này</button>
    <p class="small-note" style="text-align:center;margin-top:6px;">App tự chuyển tuần và giai đoạn. Giáo án Fitness của bạn vẫn giữ nguyên ở bộ môn Fitness.</p>`);
  const g = i=> document.getElementById(i);
  if(g("hx-tpl-back")) g("hx-tpl-back").addEventListener("click", openBrowser);
  if(g("hx-tpl-use")) g("hx-tpl-use").addEventListener("click", ()=> apply(id));
  bindDivision(()=> openDetail(id));
}
/* màn Tập (lịch tuần) ở Hyrox: tiêu đề + nền hero riêng, không dùng ảnh phòng gym */
function decorateWorkout(){
  const plan = state.plans[state.activePlanId]; if(!plan || plan.sport !== "hyrox") return;
  const t = document.getElementById("workout-heroTitle"), hero = document.getElementById("workout-hero");
  const day = plan.days[state.selectedDay], rest = !(day && day.items && day.items.length);
  if(t) t.innerHTML = rest ? `NGÀY<br><span class="accent">PHỤC HỒI</span>` : `8 KM · 8 TRẠM<br><span class="accent">VỀ ĐÍCH</span>`;
  if(hero && hero.style){ hero.style.backgroundImage = "radial-gradient(120% 90% at 85% 0%, rgba(47,214,200,.38), transparent 60%), linear-gradient(160deg, #0B2A33, #05080B)"; hero.style.backgroundPosition = "center"; }
  /* T2: ngày trỏ tới buổi trong kho → thẻ "Buổi hôm nay" có nhóm + cấu trúc + dải chặng; nút "Bắt đầu buổi tập" mở màn chơi 3D */
  try{
    const S = SS(), sid = sessionOfDay(plan, state.selectedDay), tc = document.getElementById("today-card");
    const btn = tc && tc.querySelector ? tc.querySelector("#btn-start-session") : null;
    if(S && sid && btn && btn.parentNode && !tc.querySelector(".hxs-today")){
      const x = S.byId(sid), g = S.groupOf(x.group), box = document.createElement("div");
      box.className = "hxs-today";
      box.innerHTML = `<div class="hxs-today-h"><span class="hxs-grp"><span class="material-symbols-rounded" aria-hidden="true">${g.icon}</span>${esc(g.label)}</span>${S.structChips(x).map(c=> `<span class="pill">${esc(c)}</span>`).join("")}</div>
        ${S.stripHTML(x, { merge:true })}<p class="small-note hxs-today-goal">${esc(x.goal)}</p>`;
      btn.parentNode.insertBefore(box, btn);
      const cap = document.createElement("p"); cap.className = "small-note hxs-today-cap";
      cap.innerHTML = `${S.IC3D}Màn chơi 3D · đồng hồ tự chuyển · giọng đọc tiếng Việt`;
      if(btn.nextSibling) btn.parentNode.insertBefore(cap, btn.nextSibling); else btn.parentNode.appendChild(cap);
    }
    if(S) S.renderLib();
    if(G.FKHyroxP0UI) G.FKHyroxP0UI.mountWorkout();   // P0-4: lịch tuần 7 thẻ ngày + băng lỡ buổi (ngay dưới Buổi hôm nay, trên Kho buổi tập)
  }catch(e){ try{ console.warn("[hyrox] kho buổi tập", e); }catch(_){} }
}
G.FKHyroxPlans = { TPLS, ROT, MARKS, SIMW, PHASE_VI, DK, tplOf, fromSession, dayFrom, dayOf, monOf, sigOf, sessionOfDay, weekDef, buildDays, weekNow, weekOf, weekLabel, weeksToRace, create, sync, ensure, use, openBrowser, openDetail, decorateWorkout, loadTableHTML, divisionChipsHTML, bindDivision };
})(typeof window !== "undefined" ? window : globalThis);
