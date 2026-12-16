/* =========================================================================
   TapEasy · HYROX — P0 (hyrox/hyrox-p0.js) · 01/12/2026 · docs/HYROX-INTEGRATION.md §12
   CHỈ nạp khi bộ môn = hyrox (sport-picker.js · HX_FILES). Phần LOGIC thuần (không vẽ giao diện — giao diện ở hyrox-p0-ui.js):
   1. band()        — dự đoán thời gian về đích dạng DẢI (ngày tốt · giữa · ngày mệt) + từng phần để giải thích "Vì sao?"
   2. weekInfo()    — lịch tuần: loại buổi (CHẠY / TRẠM / SỨC MẠNH / MÔ PHỎNG / KIỂM TRA / PHỤC HỒI), thời lượng, số khối, đã tập
   3. reshuffle()   — tự xếp lại tuần khi lỡ buổi (BẰNG LUẬT, không AI) + áp dụng / hoàn tác
   4. đề xuất đổi giáo án từ Trợ lý AI: aiCatalog() (ngữ cảnh gửi đi) · parseReply() · validate() · applyProposal() · localPropose() (luật trên máy)
   5. thiết lập 60 giây: layoutFor() · templateFor() · finishSetup()
   Mọi thay đổi giáo án của tuần này nằm ở plan.hx.ovr = { mon, days:{ T5:"st-push" | "" }, note:{ T3:"moved:T4" | "dropped" } } (hyrox-plans.js · buildDays
   áp lại khi dựng tuần) → giữ chữ ký hxSig nên "Bắt đầu buổi tập" vẫn mở màn chơi 3D. Không timer, không listener.
   ========================================================================= */
(function(G){
"use strict";
const H = ()=> G.FKHyrox, P = ()=> G.FKHyroxPlans, S = ()=> G.FKHyroxSessions;
const DK = ["T2","T3","T4","T5","T6","T7","CN"];
const DL = { T2:"Thứ 2", T3:"Thứ 3", T4:"Thứ 4", T5:"Thứ 5", T6:"Thứ 6", T7:"Thứ 7", CN:"Chủ nhật" };
const isObj = v=> !!v && typeof v === "object" && !Array.isArray(v);
const r0 = v=> Math.round(Number(v) || 0);
const today = ()=> (typeof todayStr === "function" ? todayStr() : new Date().toISOString().slice(0, 10));
const addDays = (ds, n)=>{ const d = new Date(ds + "T00:00:00"); d.setDate(d.getDate() + n); return typeof todayStr === "function" ? todayStr(d) : d.toISOString().slice(0, 10); };
const monOf = ds=>{ const d = new Date(ds + "T00:00:00"); return addDays(ds, -((d.getDay() + 6) % 7)); };
const daysBetween = (a, b)=> Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);

/* =====================================================================
   1. DỰ ĐOÁN DẠNG DẢI — công thức ghi ở docs/HYROX-INTEGRATION.md §12.1
   Mức tham chiếu (giây) lấy từ báo cáo "Nghiên cứu chế độ HYROX TapEasy" (E:\khovideogym\clips\reports, 01/12/2026):
   - Nam: split trạm "Nam Open điển hình" (bảng RoxHype guides trích trong báo cáo) — trùng FKHyrox.STATIONS[].ref; Roxzone 7:42;
          chạy 8 km "Nam TB 2022" 42:26 (Rox Lyfe).
   - Nữ:  "Nữ TB 2022" (Rox Lyfe): SkiErg 4:51 · đẩy xe 3:48 · kéo xe 6:36 · BBJ 4:53 · chèo 5:12 · xách tạ 2:45 · lunge 5:25 · wall ball 6:20 · Roxzone 6:12 · chạy 44:09.
   - Pro / Doubles: báo cáo chưa có split đáng tin → nhân hệ số = trung vị hạng ÷ trung vị Open cùng giới (BoxLife 9/2026: Nam Open 1:27:56,
          Nữ Open 1:36:20, Nam Pro 1:20:54, Nữ Pro 1:26:53, Doubles Nam 1:16:13, Doubles Nữ 1:28:13, Doubles Mixed 1:23:05).
   KHÔNG có số thống kê nào khác của người khác; phần còn lại là số đo của chính người dùng + giả định của mô hình (ghi rõ trong "Vì sao?").
   ===================================================================== */
const REF = {
  male:   { run:2546, rox:462, st:{ skierg:276, sled_push:190, sled_pull:303, burpee_broad_jump:338, row:295, farmers_carry:133, sandbag_lunge:322, wall_ball:435 } },
  female: { run:2649, rox:372, st:{ skierg:291, sled_push:228, sled_pull:396, burpee_broad_jump:293, row:312, farmers_carry:165, sandbag_lunge:325, wall_ball:380 } }
};
const MED = { "open|male":5276, "open|female":5780, "pro|male":4854, "pro|female":5213, "doubles|male":4573, "doubles|female":5293, "doubles|mixed":4985 };
const REF_SRC = "Mức tham chiếu: báo cáo nghiên cứu HYROX TapEasy (split điển hình Nam Open · Nữ TB 2022 của Rox Lyfe; trung vị theo hạng của BoxLife 9/2026).";
/* giả định của mô hình (không phải thống kê): */
const K = {
  riegel: 1.06,                                   // công thức Riegel (1981): T2 = T1 × (D2/D1)^1,06 — quy đổi 1 km / 5 km sang 8 km chạy tươi
  fatigue: [1.03, 1.06, 1.12],                    // chạy sau trạm chậm hơn chạy tươi (ngày tốt · giữa · ngày mệt) — tham khảo HLV: 8 split chạy chênh nhau ≤ 10–15 %
  run:   { race:[0.97, 1, 1.04], test:[0.98, 1, 1.03], pb:[0.96, 1, 1.06], setup:[0.95, 1, 1.08], ref:[0.85, 1, 1.18] },
  st:    { race:[0.97, 1, 1.06], pb:[1.0, 1.05, 1.12], ref:[0.8, 1, 1.4] },     // PB đo lúc tươi → ×1,05 khi đã mệt trong race
  rox:   { race:[0.9, 1, 1.15], ref:[0.75, 1, 1.4] },
  doubles: 0.6                                    // Doubles: hai người chia khối lượng trạm (giả định ×0,6 với số đo làm một mình)
};
/** buổi trong kho đo được PB / pace cho từng phần (nút "Làm bài kiểm tra" trong "Vì sao?") */
const TEST_FOR = { run:"t-5k", skierg:"t-ski", row:"t-row", wall_ball:"t-wb", burpee_broad_jump:"t-bbj", farmers_carry:"t-farmers", sled_push:"sk-sled", sled_pull:"sk-sled", sandbag_lunge:"sim-q4" };
const RACE_DAYS = 180;

function divFactor(p){
  const g = p.gender === "mixed" ? "mixed" : p.gender, key = p.division + "|" + g;
  const base = p.gender === "mixed" ? (MED["open|male"] + MED["open|female"]) / 2 : MED["open|" + g];
  return MED[key] && base ? MED[key] / base : 1;
}
function refOf(p){
  const f = divFactor(p), M = REF.male, F = REF.female, mix = p.gender === "mixed";
  const pick = k=> mix ? (M.st[k] + F.st[k]) / 2 : (p.gender === "female" ? F : M).st[k];
  const st = {}; Object.keys(M.st).forEach(k=> st[k] = pick(k) * f);
  const run = (mix ? (M.run + F.run) / 2 : (p.gender === "female" ? F : M).run) * f, rox = (mix ? (M.rox + F.rox) / 2 : (p.gender === "female" ? F : M).rox) * f;
  return { st, run, rox, f };
}
/** lần mô phỏng race ĐỦ 16 chặng gần nhất (≤ 180 ngày) — số đo "thật" nhất */
function lastFullRace(){
  const L = (Array.isArray(state.sessions) ? state.sessions : []).filter(s=> s && s.sport === "hyrox" && s.kind === "hyrox-race" && !s.partial && s.race && Array.isArray(s.race.splits));
  for(let i = L.length - 1; i >= 0; i--){ const s = L[i], sp = s.race.splits;
    if(sp.filter(x=> x.type === "run" && x.sec > 0).length >= 8 && sp.filter(x=> x.type === "station" && x.sec > 0).length >= 8 && daysBetween(s.date, today()) <= RACE_DAYS) return s; }
  return null;
}
const riegel = (sec, fromKm, toKm)=> sec * Math.pow(toKm / fromKm, K.riegel);
const tri = (base, k)=> [base * k[0], base * k[1], base * k[2]];
/**
 * band(o?) → { good, mid, tough, conf:"low"|"mid"|"high", confText, measured:{ run, stations, race }, parts:[…], target, delta, srcNote }
 * o.prof = hồ sơ thay thế (màn thiết lập đang soạn) · o.h = state.hyrox thay thế (test)
 */
function band(o){
  o = o || {};
  const h = o.h || (H() ? H().store() : {}), p = Object.assign({}, H().getProfile(), o.prof || {});
  const ref = refOf(p), dbl = p.division === "doubles" ? K.doubles : 1, parts = [], ST = H().STATIONS;
  const race = o.noRace ? null : lastFullRace();
  const fm = s=> H().fmtSec(s);
  /* ---- chạy 8 km ---- */
  let run, runSrc, runNote, fat = null;
  if(race){
    const sec = race.race.splits.filter(x=> x.type === "run" && x.sec > 0).reduce((a, x)=> a + x.sec, 0);
    run = tri(sec, K.run.race); runSrc = "race"; runNote = `8 km chạy trong lần mô phỏng race ${dmy(race.date)} (đã gồm mệt sau trạm)`;
  } else if(h.fiveKSec > 0){
    const f8 = riegel(h.fiveKSec, 5, 8); run = tri(f8, K.run.test); runSrc = "test";
    runNote = `Bài kiểm tra 5 km ${fm(h.fiveKSec)}${h.fiveKDate ? " (" + dm(h.fiveKDate) + ")" : ""} → 8 km chạy tươi ≈ ${fm(f8)} (công thức Riegel)`;
  } else if(h.oneKSec > 0){
    const f8 = riegel(h.oneKSec, 1, 8); run = tri(f8, K.run.pb); runSrc = "test1k";
    runNote = `Bài kiểm tra 1 km ${fm(h.oneKSec)}${h.oneKDate ? " (" + dm(h.oneKDate) + ")" : ""} → 8 km chạy tươi ≈ ${fm(f8)} (công thức Riegel)`;
  } else if(p.runPaceSec > 0){
    const f8 = riegel(p.runPaceSec, 1, 8); run = tri(f8, K.run.pb); runSrc = "pb";
    runNote = `Pace 1 km gần nhất ${fm(p.runPaceSec)}/km → 8 km chạy tươi ≈ ${fm(f8)} (công thức Riegel)`;
  } else if(p.fiveKSec > 0){
    const f8 = riegel(p.fiveKSec, 5, 8); run = tri(f8, K.run.setup); runSrc = "setup";
    runNote = `5 km bạn tự nhập ${fm(p.fiveKSec)} → 8 km chạy tươi ≈ ${fm(f8)} (công thức Riegel). Làm bài kiểm tra 5 km để chắc hơn`;
  } else {
    run = tri(ref.run, K.run.ref); runSrc = "ref";
    runNote = `Chưa có số đo chạy — đang dùng mức điển hình hạng ${H().divisionLabel(p.division, p.gender)} (đã gồm mệt sau trạm)`;
  }
  parts.push({ key:"run", kind:"run", label:"8 km chạy", good:run[0], mid:run[1], tough:run[2], src:runSrc, est: runSrc === "ref" || runSrc === "setup", note:runNote, test: runSrc === "race" || runSrc === "test" ? "" : TEST_FOR.run });
  if(runSrc !== "race" && runSrc !== "ref"){
    fat = [run[0] * (K.fatigue[0] - 1), run[1] * (K.fatigue[1] - 1), run[2] * (K.fatigue[2] - 1)];
    parts.push({ key:"fatigue", kind:"fatigue", label:"Mệt do chạy sau trạm", good:fat[0], mid:fat[1], tough:fat[2], src:"model", est:false,
      note:`Chạy ngay sau trạm chậm hơn chạy tươi: +${Math.round((K.fatigue[1] - 1) * 100)} % (ngày tốt +${Math.round((K.fatigue[0] - 1) * 100)} %, ngày mệt +${Math.round((K.fatigue[2] - 1) * 100)} %) — giả định của mô hình` });
  }
  /* ---- 8 trạm ---- */
  let nMeas = 0;
  ST.forEach(s=>{
    let v, src, note;
    const rs = race && race.race.splits.find(x=> x.type === "station" && x.idx === s.n && x.sec > 0);
    const pb = p.stationPB[s.key];
    if(rs){ v = tri(rs.sec * dbl, K.st.race); src = "race"; note = `Thi thử ${dmy(race.date)}: ${fm(rs.sec)}`; nMeas++; }
    else if(pb > 0){ v = tri(pb * dbl, K.st.pb); src = "pb"; note = `PB ${fm(pb)}${h.stationPBDate && h.stationPBDate[s.key] ? " · " + dm(h.stationPBDate[s.key]) : ""} × 1,05 (làm khi đã mệt)${dbl < 1 ? " × 0,6 (Doubles chia đôi)" : ""}`; nMeas++; }
    else { v = tri(ref.st[s.key], K.st.ref); src = "ref"; note = `Chưa có số đo — mức điển hình ${H().divisionLabel(p.division, p.gender)}`; }
    parts.push({ key:s.key, kind:"station", n:s.n, label:s.nameVi, good:v[0], mid:v[1], tough:v[2], src, est: src === "ref", note, test: src === "ref" ? TEST_FOR[s.key] : "" });
  });
  /* ---- Roxzone ---- */
  const rz = race ? race.race.splits.filter(x=> x.type === "roxzone" && x.sec > 0).reduce((a, x)=> a + x.sec, 0) : 0;
  const rox = rz > 0 ? tri(rz, K.rox.race) : tri(ref.rox, K.rox.ref);
  parts.push({ key:"roxzone", kind:"roxzone", label:"Roxzone (chuyển trạm)", good:rox[0], mid:rox[1], tough:rox[2], src: rz > 0 ? "race" : "ref", est: !(rz > 0),
    note: rz > 0 ? `Đo trong lần mô phỏng race ${dmy(race.date)}` : `Chưa có số đo — mức điển hình ${H().divisionLabel(p.division, p.gender)}; đo được khi mô phỏng race`, test: rz > 0 ? "" : "@race" });
  parts.forEach(x=>{ x.good = r0(x.good); x.mid = r0(x.mid); x.tough = r0(x.tough); });
  const sum = k=> parts.reduce((a, x)=> a + x[k], 0);
  const good = sum("good"), mid = sum("mid"), tough = sum("tough");
  /* độ tin cậy theo LƯỢNG DỮ LIỆU của chính người dùng */
  const runPts = { race:3, test:2, test1k:1.5, pb:1.5, setup:1, ref:0 }[runSrc];
  const conf = race || (runPts >= 2 && nMeas >= 6) ? "high" : (runPts >= 1 && nMeas >= 3) || nMeas >= 5 ? "mid" : "low";
  const runTxt = { race:"thi thử", test:"bài kiểm tra 5 km", test1k:"bài kiểm tra 1 km", pb:"pace 1 km", setup:"5 km tự nhập", ref:"chưa có số đo chạy" }[runSrc];
  const confText = race ? `cao (thi thử đủ 16 chặng ${dm(race.date)})` : `${{ low:"thấp", mid:"vừa", high:"cao" }[conf]} (${runTxt} · ${nMeas}/8 trạm có số đo)`;
  const target = p.targetSec;
  return { good, mid, tough, width: tough - good, conf, confText, measured:{ run: runSrc, stations: nMeas, race: !!race }, parts, target, delta: target - mid,
    inRange: target >= good && target <= tough, division: p.division, gender: p.gender, srcNote: REF_SRC };
}
function dm(d){ return d && d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : ""; }
function dmy(d){ return d && d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : ""; }
/** gợi ý thu hẹp dải: tối đa 3 phần ước lượng có độ rộng lớn nhất (có buổi kiểm tra trong kho) */
function narrowTips(b){
  return b.parts.filter(x=> x.test && x.test !== "@race").sort((a, c)=> (c.tough - c.good) - (a.tough - a.good)).slice(0, 3);
}
/** nhật ký dự đoán (1 mốc / ngày, giữ 20) → "nhanh hơn 1:45 so với 2 tuần trước" */
function track(b){
  const h = H().store(); b = b || band();
  if(!Array.isArray(h.predLog)) h.predLog = [];
  const L = h.predLog, d = today(), last = L[L.length - 1];
  let changed = false;
  if(!last || last.d !== d){ L.push({ d, m: b.mid }); changed = true; } else if(last.m !== b.mid){ last.m = b.mid; changed = true; }
  if(L.length > 20) h.predLog = L.slice(-20);
  const old = h.predLog.slice().reverse().find(x=> daysBetween(x.d, d) >= 7);
  return { changed, prev: old || null, diff: old ? old.m - b.mid : 0, days: old ? daysBetween(old.d, d) : 0 };
}

/* =====================================================================
   2. LỊCH TUẦN — loại buổi, thời lượng, số khối, đã tập
   ===================================================================== */
const TYPES = {
  run:      { label:"CHẠY",      icon:"directions_run" },
  station:  { label:"TRẠM",      icon:"flag" },
  strength: { label:"SỨC MẠNH",  icon:"fitness_center" },
  sim:      { label:"MÔ PHỎNG",  icon:"sports_score" },
  test:     { label:"KIỂM TRA",  icon:"timer" },
  recovery: { label:"PHỤC HỒI",  icon:"self_improvement" },
  race:     { label:"NGÀY ĐUA",  icon:"sports_score" },
  custom:   { label:"TỰ SOẠN",   icon:"edit_note" }
};
const RECOVERY = ["rc-walk"], EASY = ["rc-walk", "th-z2", "th-shake"];
function typeOf(sid){
  if(!sid) return "recovery";
  const x = S() && S().byId(sid); if(!x) return "custom";
  if(x.group === "test") return "test";
  if(x.group === "sim" || /^nm-sim/.test(x.id)) return "sim";
  if(x.group === "strength" || x.id === "nm-strength") return "strength";
  if(x.group === "threshold") return RECOVERY.includes(x.id) ? "recovery" : "run";
  return "station";
}
/** ưu tiên giữ khi xếp lại: mô phỏng / kiểm tra 4 · chạy sau trạm / roxzone 3 · buổi chất lượng khác 2 · nhẹ / hồi phục 1 */
function prioOf(sid){
  const x = S() && S().byId(sid); if(!x) return 2;
  const t = typeOf(sid);
  if(t === "sim" || t === "test") return 4;
  if(x.group === "comp" || x.group === "roxzone") return 3;
  if(EASY.includes(x.id) || x.int === "Nhẹ") return 1;
  return 2;
}
const heavyOf = sid=>{ const x = S() && S().byId(sid); return !!x && (x.int === "Cao" || x.int === "Rất cao"); };
/** số khối làm việc (không tính nghỉ): vòng × khối · EMOM = số phút · AMRAP = số khối của 1 vòng */
function blocksOf(x){
  return (x.parts || []).reduce((a, p)=>{ const B = (p.blocks || []).filter(b=> b.type !== "rest").length;
    if(p.kind === "emom") return a + (p.minutes || B); if(p.kind === "amrap") return a + B;
    if(p.kind === "ladder") return a + B * ((p.rungs || [1]).length);
    return a + B * (p.kind === "ft" ? 1 : (p.rounds || 1)); }, 0);
}
/* v126 (FIX-MAC13): MỘT luật 70% với Thành tích / chuỗi ngày / lịch tuần chung (achievements.js) — app Flutter hx_p0.dart _doneMap */
function hxCounted(s){ try{ if(G.FKAch && typeof G.FKAch.isCountedSession === "function") return G.FKAch.isCountedSession(s); }catch(e){} return !s.partial; }
function gymCounted(d, l){ try{ if(G.FKAch && typeof G.FKAch.gymEntryCounted === "function"){ if(typeof G.FKAch.rule70From === "function" && d < G.FKAch.rule70From()) return true; return G.FKAch.gymEntryCounted(state, d, l); } }catch(e){} return true; }
/** buổi đã tập trong tuần (mon…mon+6): map dayKey → nguồn ("auto" | "manual") */
function doneMap(plan, mon, days){
  const out = {}, h = H().store(), end = addDays(mon, 6), used = {};
  const inWeek = d=> typeof d === "string" && d >= mon && d <= end;
  const keyOfDate = d=> DK[daysBetween(mon, d)];
  /* 1) buổi tập 3D: khớp theo id buổi (tập bù ngày khác vẫn tính đúng ngày của buổi đó).
     v123 (FIX-MAC10): buổi dở (partial — "Kết thúc sớm", gồm AMRAP lưu sớm) KHÔNG tính đã tập — cùng luật với lịch tuần chung
     (schedule.js autoDoneCount: !x.partial). Trước đây AMRAP 20 lưu sau 12 giây đánh xong buổi khác của giáo án trong ngày. */
  (Array.isArray(state.sessions) ? state.sessions : []).forEach(s=>{
    if(!s || s.sport !== "hyrox" || !inWeek(s.date) || !hxCounted(s)) return;   // v126: buổi dở tính khi đạt ≥ 70% (FKAch.isCountedSession)
    let k = null;
    if(s.kind === "hyrox-workout" && s.sessionId){ k = DK.find(z=> !out[z] && days[z] && days[z].sid === s.sessionId) || null; }
    if(!k && s.kind === "hyrox-race"){ k = DK.find(z=> !out[z] && days[z] && (days[z].type === "sim" || days[z].type === "race") && days[z].date <= s.date) || null; }
    if(!k){ const z = keyOfDate(s.date); if(z && !out[z]) k = z; }
    if(k){ out[k] = "auto"; used[s.date] = 1; }
  });
  /* 2) buổi chạy qua màn tập Gym (ngày tự soạn): nhật ký ngày có sport hyrox + dayKey */
  const WL = state.workoutLog || {};
  Object.keys(WL).forEach(d=>{ const l = WL[d]; if(!inWeek(d) || !l || l.sport !== "hyrox" || !l.finishedAt || !gymCounted(d, l)) return; const k = DK.includes(l.dayKey) ? l.dayKey : keyOfDate(d); if(k && !out[k]) out[k] = "auto"; });
  /* 3) tick tay (có xác nhận + hoàn tác): h.done[YYYY-MM-DD của ngày] = 1 (đã tập) | 0 (bỏ tick) */
  const M = isObj(h.done) ? h.done : {};
  DK.forEach(k=>{ const d = days[k] && days[k].date; if(d && M[d] === 1) out[k] = "manual"; else if(d && M[d] === 0) delete out[k]; });
  return out;
}
function weekInfo(plan){
  plan = plan || (typeof getActivePlan === "function" ? getActivePlan() : null);
  if(!plan || plan.sport !== "hyrox" || !plan.days) return null;
  const td = today(), mon = monOf(td), tIdx = daysBetween(mon, td), ov = ovrOf(plan), h = H().store();
  const days = {};
  DK.forEach((k, i)=>{
    const d = plan.days[k] || { items:[] }, date = addDays(mon, i);
    const sid = P().sessionOfDay(plan, k), x = sid ? S().byId(sid) : null;
    const isRace = /NGÀY ĐUA/.test(String(d.title || "")) || (H().getProfile().raceDate === date);
    const hasItems = !!(d.items && d.items.length);
    const type = isRace ? "race" : sid ? typeOf(sid) : hasItems ? "custom" : "recovery";
    days[k] = { k, i, date, label: DL[k], sid: sid || "", x, name: x ? x.name : isRace ? "Ngày đua" : hasItems ? String(d.title || "Buổi tự soạn") : "Nghỉ / hồi phục",
      type, typeLabel: TYPES[type].label, icon: TYPES[type].icon, rest: !hasItems && !isRace, minutes: x ? S().minutesOf(x) : r0(d.duration), blocks: x ? blocksOf(x) : (d.items || []).length,
      int: x ? x.int : String(d.intensity || ""), heavy: sid ? heavyOf(sid) : false, past: i < tIdx, today: i === tIdx, note: ov.note[k] || "",
      equipSwap: !!(x && (S().adapt && H().equipMap ? S().adapt(x, H().equipMap(), H().swapPicks ? H().swapPicks(x.id) : null).swaps.length > 0   // W1: cả dụng cụ nhỏ + bài đổi tay
        : S().needsOf && S().needsOf(x).some(n=> H().getProfile().equip[n] === false))) };
  });
  const dm_ = doneMap(plan, mon, days);
  DK.forEach(k=>{ days[k].done = !!dm_[k]; days[k].doneSrc = dm_[k] || ""; });
  const startD = typeof plan.startedAt === "string" ? plan.startedAt : "";
  const keep = isObj(h.keepMissed) && h.keepMissed.mon === mon && Array.isArray(h.keepMissed.days) ? h.keepMissed.days : [];
  DK.forEach(k=>{ const d = days[k]; d.missed = d.past && !d.rest && d.type !== "race" && !d.done && !(startD && d.date < startD) && !keep.includes(k); });
  /* v115 (QA Q4a): ngày TRƯỚC ngày bắt đầu giáo án không thuộc kế hoạch tuần này — cố định, kể cả khi đã tick/đã tập (trước: tick T2 làm ngày đó
     "vào" kế hoạch → "0/3 buổi" nhảy thành "1/4"). Ngày đó không có ô tick; buổi đã tập vẫn hiện "đã tập". */
  DK.forEach(k=>{ days[k].preStart = !!(startD && days[k].date < startD); });
  const list = DK.map(k=> days[k]), sess = list.filter(d=> !d.rest && d.type !== "race" && !d.preStart);
  const t = P().tplOf(plan.hx && plan.hx.tpl), wo = P().weekOf ? P().weekOf(plan) : { week: plan.hx ? plan.hx.week : 1, weeks: plan.hx ? plan.hx.weeks : 1, prep:0 };
  return { plan, mon, end: addDays(mon, 6), tIdx, days, list, planN: sess.length + list.filter(d=> d.rest && d.note === "dropped" && !d.preStart).length, doneN: sess.filter(d=> d.done).length,
    week: wo.week, weeks: wo.weeks, prep: wo.prep || 0, startMon: wo.startMon || "", weekLabel: P().weekLabel ? P().weekLabel(plan) : `Tuần ${wo.week}/${wo.weeks}`,
    phase: plan.hx ? plan.hx.phase : "", phaseLong: phaseLong(plan.hx && plan.hx.phase),
    /* X: tuần giảm tải cũng giữ tuần nhẹ (R5) */ taper: !!(plan.hx && (plan.hx.phase === "Taper" || plan.hx.phase === "Giảm tải")), perWeek: t ? (plan.hx.layout ? Object.keys(plan.hx.layout).length : t.perWeek) : sess.length,
    missed: list.filter(d=> d.missed) };
}
const phaseLong = ph=> ({ "Nền":"Nền", "Xây":"Xây dựng", "Chuyên biệt":"Chuyên biệt", "Taper":"Taper", "Giảm tải":"Giảm tải", "Mô phỏng":"Mô phỏng race" }[ph] || ph || "");
/** tick tay một ngày (val true/false) → trả hàm hoàn tác */
function setDone(plan, k, val){
  const W = weekInfo(plan); if(!W) return null;
  const d = W.days[k]; if(!d) return null;
  const h = H().store(); if(!isObj(h.done)) h.done = {};
  const had = Object.prototype.hasOwnProperty.call(h.done, d.date), prev = h.done[d.date];
  h.done[d.date] = val ? 1 : 0;
  /* dọn mốc cũ (> 60 ngày) */
  Object.keys(h.done).forEach(x=>{ if(daysBetween(x, today()) > 60) delete h.done[x]; });
  H().save();
  return ()=>{ if(had) h.done[d.date] = prev; else delete h.done[d.date]; H().save(); };
}

/* =====================================================================
   3. THAY ĐỔI TUẦN NÀY (ovr) + XẾP LẠI KHI LỠ BUỔI
   ===================================================================== */
function ovrOf(plan){
  const mon = monOf(today()); let o = plan.hx && plan.hx.ovr;
  if(!isObj(o) || o.mon !== mon) o = { mon, days:{}, note:{} };
  if(!isObj(o.days)) o.days = {}; if(!isObj(o.note)) o.note = {};
  return o;
}
function snapshot(plan){ return JSON.stringify({ days: plan.days, ovr: plan.hx && plan.hx.ovr || null }); }
function restore(plan, snap){ const o = JSON.parse(snap); plan.days = o.days; if(o.ovr) plan.hx.ovr = o.ovr; else delete plan.hx.ovr; H().save(); }
/** đặt buổi của một ngày tuần này (sid trong kho | "" = nghỉ) — giữ chữ ký → "Bắt đầu buổi tập" vẫn mở màn chơi 3D */
function setDay(plan, k, sid, note){
  if(!DK.includes(k) || (sid && !(S() && S().byId(sid)))) return false;
  const o = ovrOf(plan);
  o.days[k] = sid || ""; if(note) o.note[k] = note; else delete o.note[k];
  plan.hx.ovr = o;
  plan.days[k] = P().dayOf(sid || null);
  return true;
}
/**
 * Luật xếp lại tuần (docs §12.3) — chạy khi có buổi đã qua ngày mà chưa tập:
 *  R1 chỉ xếp vào các ngày từ HÔM NAY tới Chủ nhật (hôm nay đã tập → từ mai); không đụng ngày đua và ngày ngay trước ngày đua.
 *  R2 không vượt số buổi/tuần: tổng (đã tập + còn lại) ≤ số buổi của tuần theo giáo án.
 *  R3 ưu tiên giữ: mô phỏng / kiểm tra > chạy sau trạm / roxzone > buổi chất lượng khác > buổi nhẹ / hồi phục; buổi hồi phục bị lỡ thì bỏ, không dời.
 *  R4 không xếp 2 buổi nặng (cường độ Cao / Rất cao) liền nhau — kể cả với buổi nặng đã tập hôm qua.
 *  R5 tuần Taper: buổi nặng bị lỡ thì bỏ (giữ tuần nhẹ).
 *  R6 trong các cách xếp hợp lệ: ít dời buổi sẵn có nhất, giữ thứ tự cũ; không xếp được hết → bỏ buổi ưu tiên thấp nhất rồi thử lại.
 */
function reshuffle(plan){
  const W = weekInfo(plan); if(!W || !W.missed.length) return null;
  const td = W.days[DK[W.tIdx]], pr = H().getProfile();
  const fixed = {};   // ngày không được đụng
  W.list.forEach(d=>{ if(d.type === "race" || (pr.raceDate && d.date === addDays(pr.raceDate, -1))) fixed[d.k] = 1; });
  const startI = td.done ? W.tIdx + 1 : W.tIdx;
  const avail = W.list.filter(d=> d.i >= startI && !fixed[d.k] && !d.done).map(d=> d.k);
  const doneN = W.list.filter(d=> d.done && !d.rest).length;
  const cap = Math.max(0, W.planN - doneN);
  const pool = [], dropped = [];
  W.missed.forEach(d=>{
    if(!d.sid){ dropped.push({ k:d.k, sid:"", name:d.name, why:"buổi tự soạn — mở Tập luyện để tập bù" }); return; }
    if(prioOf(d.sid) <= 1){ dropped.push({ k:d.k, sid:d.sid, name:d.name, why:"buổi nhẹ / hồi phục — bỏ qua được" }); return; }
    if(W.taper && d.heavy){ dropped.push({ k:d.k, sid:d.sid, name:d.name, why:"tuần " + (W.phase === "Giảm tải" ? "giảm tải" : "Taper") + " — giữ tuần nhẹ" }); return; }
    pool.push({ sid:d.sid, from:d.k, oi:d.i, missed:true, prio:prioOf(d.sid), heavy:d.heavy });
  });
  avail.forEach(k=>{ const d = W.days[k]; if(d.sid) pool.push({ sid:d.sid, from:k, oi:d.i, missed:false, prio:prioOf(d.sid), heavy:d.heavy }); });
  const customKeep = avail.filter(k=> !W.days[k].sid && !W.days[k].rest);   // ngày tự soạn: giữ nguyên chỗ
  const slots = avail.filter(k=> !customKeep.includes(k));
  const limit = Math.min(cap - customKeep.length, slots.length);
  const order = pool.slice().sort((a, b)=> b.prio - a.prio || a.oi - b.oi);
  const prevHeavy = W.tIdx > 0 && startI === W.tIdx ? (()=>{ const y = W.list[W.tIdx - 1]; return y.done && y.heavy; })() : false;
  const isHeavyFixed = k=>{ const d = W.days[k]; return d && (d.type === "race" || ((d.done || customKeep.includes(k)) && d.heavy)); };
  let best = null;
  for(let n = Math.min(limit, order.length); n >= 0 && !best; n--){
    const chosen = order.slice(0, n);
    best = assign(chosen, slots, W, isHeavyFixed, prevHeavy, startI);
    if(best) best.n = n;
  }
  if(!best) return null;
  const next = {}; slots.forEach(k=> next[k] = ""); best.map.forEach((it, i)=>{ if(it) next[slots[i]] = it.sid; });
  const kept = new Set(best.map.filter(Boolean));
  order.forEach(it=>{ if(!kept.has(it)) dropped.push({ k:it.from, sid:it.sid, name:S().byId(it.sid).name, why: it.missed ? "không còn chỗ trong tuần mà không xếp 2 buổi nặng liền nhau" : "nhường chỗ cho buổi quan trọng hơn" }); });
  const changes = [];
  slots.forEach(k=>{ const cur = W.days[k].sid || "", nx = next[k]; if(cur !== nx) changes.push({ day:k, from:cur, to:nx }); });
  W.missed.forEach(d=>{ const it = best.map.find(x=> x && x.missed && x.from === d.k); changes.push({ day:d.k, from:d.sid, to:"", missed:true, movedTo: it ? slots[best.map.indexOf(it)] : "" }); });
  return { mon: W.mon, missed: W.missed.map(d=> d.k), changes, next, dropped, slots, kept: best.n, cap: W.planN, doneN };
}
/** tìm cách đặt chosen vào slots (thứ tự ngày) thoả R4, điểm thấp nhất = ít dời + giữ thứ tự */
function assign(chosen, slots, W, isHeavyFixed, prevHeavy, startI){
  const n = chosen.length, m = slots.length; if(n > m) return null;
  let best = null, bestScore = Infinity;
  const map = new Array(m).fill(null), usedC = new Array(n).fill(false);
  const heavyAt = (i)=>{ const k = slots[i]; return map[i] ? map[i].heavy : false; };
  const ok = ()=>{
    /* xét đủ 7 ngày từ startI − 1 tới CN */
    const H_ = {}; DK.forEach(k=> H_[k] = isHeavyFixed(k)); slots.forEach((k, i)=> H_[k] = heavyAt(i));
    if(startI > 0 && prevHeavy) H_[DK[startI - 1]] = true;
    for(let i = Math.max(1, startI); i < 7; i++) if(H_[DK[i]] && H_[DK[i - 1]] && (slots.includes(DK[i]) || slots.includes(DK[i - 1]))) return false;
    return true;
  };
  const score = ()=>{ let s = 0, last = -1, inv = 0;
    map.forEach((it, i)=>{ if(!it) return; const ni = DK.indexOf(slots[i]); if(!it.missed) s += Math.abs(ni - it.oi) * 2; else s += Math.max(0, ni - W.tIdx) * 0.5;
      const ord = it.missed ? it.oi - 10 : it.oi; if(ord < last) inv++; last = ord; });
    return s + inv * 3; };
  const rec = (i, placed)=>{
    if(placed === n){ if(ok()){ const sc = score(); if(sc < bestScore){ bestScore = sc; best = { map: map.slice(), score: sc }; } } return; }
    if(i >= m || m - i < n - placed) return;
    for(let c = 0; c < n; c++){ if(usedC[c]) continue; usedC[c] = true; map[i] = chosen[c]; rec(i + 1, placed + 1); map[i] = null; usedC[c] = false; }
    rec(i + 1, placed);
  };
  rec(0, 0);
  return best;
}
function applyReshuffle(plan, R){
  if(!R || R.mon !== monOf(today())) return null;
  const snap = snapshot(plan);
  R.changes.forEach(c=>{
    if(c.missed) setDay(plan, c.day, "", c.movedTo ? "moved:" + c.movedTo : "dropped");
    else setDay(plan, c.day, c.to, c.to && R.changes.some(z=> z.missed && z.movedTo === c.day) ? "from:" + (R.changes.find(z=> z.missed && z.movedTo === c.day) || {}).day : "");
  });
  H().save();
  return ()=> restore(plan, snap);
}
function keepMissed(plan){
  const W = weekInfo(plan); if(!W) return null;
  const h = H().store(), prev = h.keepMissed ? JSON.stringify(h.keepMissed) : null;
  const ks = isObj(h.keepMissed) && h.keepMissed.mon === W.mon && Array.isArray(h.keepMissed.days) ? h.keepMissed.days : [];
  h.keepMissed = { mon: W.mon, days: Array.from(new Set(ks.concat(W.missed.map(d=> d.k)))) };
  H().save();
  return ()=>{ if(prev) h.keepMissed = JSON.parse(prev); else delete h.keepMissed; H().save(); };
}

/* =====================================================================
   4. ĐỀ XUẤT ĐỔI GIÁO ÁN TỪ TRỢ LÝ AI — schema (docs §12.2):
   ```hx-change
   {"changes":[{"day":"T5","to":"st-push","reason":"…"}],"equip":{"skierg":false}}
   ```
   day ∈ T2…CN (từ hôm nay tới CN của tuần này) · to = id buổi CÓ trong kho (hyrox-sessions.js) hoặc "rest" · reason ≤ 160 ký tự
   · equip (tuỳ chọn) = dụng cụ KHÔNG có (khoá FKHyrox EQUIP_IDS) → bài thay thế tự đổi lúc chơi.
   App kiểm chứng: id lạ / ngày đã qua / không đổi gì → bỏ; không còn thay đổi hợp lệ → chỉ hiện chữ.
   ===================================================================== */
const EQUIP_IDS = ["skierg", "rower", "sled", "air_bike", "treadmill", "wallball", "sandbag"];
const RED = /đau nhói|nhói|sưng|chóng mặt|choáng|ngất|đau ngực|tức ngực|khó thở|tê (tay|chân)|chấn thương nặng|gãy|trật khớp/i;
function redFlag(text){ return RED.test(String(text || "")); }
function aiCatalog(){
  const plan = typeof getActivePlan === "function" ? getActivePlan() : null, W = plan ? weekInfo(plan) : null; if(!S()) return "";
  const lines = S().LIST.map(x=> `${x.id} | ${x.name} | ${S().groupOf(x.group).label} | ${x.int} | ~${S().minutesOf(x)} phút`);
  const wk = W ? W.list.map(d=> `${d.k} ${dm(d.date)}: ${d.rest ? "nghỉ" : (d.sid || "tự soạn") + " " + d.name}${d.done ? " (ĐÃ TẬP)" : d.past ? " (đã qua)" : d.today ? " (HÔM NAY)" : ""}`).join("; ") : "";
  return `KHO BUỔI TẬP HYROX (id | tên | nhóm | cường độ | thời lượng) — chỉ dùng các id này khi đề xuất đổi buổi:\n${lines.join("\n")}` + (wk ? `\nLỊCH HYROX TUẦN NÀY: ${wk}` : "");
}
/** ghi chú gửi kèm câu hỏi (chỉ khi ở Hyrox; KHÔNG lưu vào lịch sử chat) — ≤ ~480 ký tự để không vượt MSG_MAX của máy chủ */
const AI_NOTE = "\n\n[App TapEasy] Nếu nên đổi lịch Hyrox tuần này, thêm cuối câu trả lời MỘT khối:\n```hx-change\n{\"changes\":[{\"day\":\"T5\",\"to\":\"id\",\"reason\":\"≤120 ký tự\"}],\"equip\":{\"skierg\":false}}\n```\nto = id trong KHO BUỔI TẬP HYROX hoặc \"rest\"; chỉ ngày từ hôm nay; equip chỉ khi thiếu máy. Không cần đổi → không thêm khối. Đau nhói / sưng / chóng mặt → khuyên dừng tập, đi khám, không thêm khối.";
function aiNote(){ return AI_NOTE; }
/** tách khối đề xuất ra khỏi câu trả lời → { text, raw } (raw = object hoặc null; JSON hỏng → null, chữ vẫn giữ) */
function parseReply(text){
  let s = String(text == null ? "" : text), raw = null;
  const re = /```\s*(?:hx-change|json)?\s*(\{[\s\S]*?\})\s*```/gi;
  let m, hit = null;
  while((m = re.exec(s))){ if(/"changes"\s*:|"equip"\s*:/.test(m[1])) hit = m; }
  if(hit){ try{ raw = JSON.parse(hit[1]); }catch(e){ raw = null; } s = s.slice(0, hit.index) + s.slice(hit.index + hit[0].length); }
  else {
    const i = s.search(/\{\s*"changes"\s*:/);
    if(i >= 0){ const j = s.lastIndexOf("}"); if(j > i){ try{ raw = JSON.parse(s.slice(i, j + 1)); s = s.slice(0, i) + s.slice(j + 1); }catch(e){ raw = null; } } }
  }
  s = s.replace(/\[App TapEasy\][\s\S]*$/, "").replace(/\n{3,}/g, "\n\n").trim();
  return { text: s, raw: isObj(raw) ? raw : null };
}
/** kiểm chứng phía app → đề xuất sạch hoặc null. info.dropped = số mục bị loại (id ngoài kho, ngày đã qua…) */
function validate(raw, plan){
  plan = plan || (typeof getActivePlan === "function" ? getActivePlan() : null);
  if(!isObj(raw) || !plan || plan.sport !== "hyrox") return null;
  const W = weekInfo(plan); if(!W) return null;
  const txt = (v, n)=> String(v == null ? "" : v).replace(/[<>\u0000-\u001f`]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const seen = {}, out = []; let dropped = 0;
  (Array.isArray(raw.changes) ? raw.changes : []).slice(0, 10).forEach(c=>{
    if(!isObj(c)){ dropped++; return; }
    const k = DK.includes(c.day) ? c.day : null, toRaw = String(c.to == null ? "" : c.to).trim();
    const to = /^(rest|nghỉ|nghi|)$/i.test(toRaw) ? "" : toRaw;
    if(!k || seen[k] || W.days[k].i < W.tIdx || W.days[k].type === "race" || (to && !(S().byId(to)))){ dropped++; return; }
    const same = to ? (W.days[k].sid || "") === to : W.days[k].rest;   // không đổi gì
    if(same){ dropped++; return; }
    if(W.days[k].done){ dropped++; return; }
    seen[k] = 1; out.push({ day:k, from: W.days[k].sid || "", fromName: W.days[k].name, to, reason: txt(c.reason, 160) });
  });
  let equip = null;
  if(isObj(raw.equip)){ EQUIP_IDS.forEach(k=>{ if(typeof raw.equip[k] === "boolean"){ if(!equip) equip = {}; equip[k] = raw.equip[k]; } }); }
  if(equip){ const cur = H().getProfile().equip; if(!Object.keys(equip).some(k=> cur[k] !== equip[k])) equip = null; }
  out.sort((a, b)=> DK.indexOf(a.day) - DK.indexOf(b.day));
  if(!out.length && !equip) return null;
  return { v:1, mon: W.mon, changes: out.slice(0, 7), equip, note: txt(raw.note, 200), dropped };
}
function applyProposal(pr, plan){
  plan = plan || (typeof getActivePlan === "function" ? getActivePlan() : null);
  if(!pr || !plan || pr.mon !== monOf(today())) return null;
  const snap = snapshot(plan), h = H().store(), eqPrev = JSON.stringify((h.profile && h.profile.equip) || null), gePrev = JSON.stringify(h.gymEquip || null);
  pr.changes.forEach(c=> setDay(plan, c.day, c.to, "ai"));
  if(pr.equip) H().setProfile({ equip: pr.equip });
  H().save();
  return ()=>{ restore(plan, snap); const e = JSON.parse(eqPrev); if(e) h.profile.equip = e; else if(h.profile) delete h.profile.equip; const g = JSON.parse(gePrev); if(g) h.gymEquip = g; else delete h.gymEquip; H().save(); };
}
/** gợi ý buổi thay thế cho "Sửa": cùng nhóm / loại với buổi đề xuất, nhẹ hơn hoặc bằng trước */
function suggestFor(sid, from){
  const L = S().LIST, x = sid ? S().byId(sid) : null, f = from ? S().byId(from) : null, rank = { "Nhẹ":1, "Vừa":2, "Cao":3, "Rất cao":4 };
  const ref = x || f; if(!ref) return L.filter(z=> rank[z.int] <= 2).slice(0, 8);
  const t = typeOf(ref.id), lim = rank[ref.int] || 4;
  return L.filter(z=> z.id !== sid && z.id !== from && (z.group === ref.group || typeOf(z.id) === t) && rank[z.int] <= lim).concat(L.filter(z=> z.int === "Nhẹ" && z.id !== sid && z.id !== from))
    .filter((z, i, a)=> a.indexOf(z) === i).slice(0, 8);
}
/* ---- luật trên máy (khi chưa đăng nhập / AI tắt / lỗi): 4 ý định thường gặp ---- */
const EQ_WORDS = [[/ski ?erg|skierg|máy ski/i, "skierg"], [/máy chèo|rower|chèo thuyền|\brow\b/i, "rower"], [/xe trượt|sled/i, "sled"], [/air ?bike|xe đạp gió/i, "air_bike"],
  [/máy chạy/i, "treadmill"], [/wall ?ball|bóng tường|đích ném/i, "wallball"], [/bao cát|sandbag/i, "sandbag"]];
const NM_FOR = { "sim-half-a":"nm-sim-half", "sim-half-b":"nm-sim-half", "sim-full":"nm-sim-full", "sim-q1":"nm-sim-half", "sim-q4":"nm-sim-half", "t-ski":"nm-ski", "t-row":"nm-row", "sk-sled":"nm-sled", "cr-sled-run":"nm-sled", "en-emom-20":"nm-emom", "en-amrap-20":"nm-amrap" };
function fold(s){ return String(s || "").toLowerCase(); }
function localPropose(q, plan){
  plan = plan || (typeof getActivePlan === "function" ? getActivePlan() : null);
  const W = plan ? weekInfo(plan) : null; if(!W) return null;
  const t = fold(q), up = W.list.filter(d=> d.i >= W.tIdx && !d.done && d.sid && d.type !== "race");
  if(redFlag(t)) return { text:"Đau nhói, sưng, chóng mặt hay đau ngực là dấu hiệu cần **dừng tập** và đi khám. Mình không đổi buổi tập trong trường hợp này — khi bác sĩ cho phép tập lại, hỏi mình để xếp lại tuần nhé.", raw:null, intent:"red" };
  /* 1) đau gối / chân → bỏ chạy & bật nhảy 2 buổi tới */
  if(/(đau|nhức|mỏi).{0,12}(gối|chân|cổ chân|bắp chân|ống đồng|hông)|(gối|chân|cổ chân).{0,8}(đau|nhức)/.test(t)){
    const impact = x=> (x.parts || []).some(p=> (p.blocks || []).some(b=> (b.type === "run" && ((b.target && (b.target.m >= 400 || b.target.sec >= 300)))) || ["burpee_broad_jump", "sandbag_lunge", "wall_ball", "lunge", "burpee", "jumping_jack", "broad_jump"].includes(b.key)));
    const hit = up.filter(d=> d.x && impact(d.x)).slice(0, 2);
    if(!hit.length) return { text:"Các buổi còn lại trong tuần đã nhẹ cho khớp gối. Giữ biên độ không đau, chườm lạnh 10–15 phút sau tập; đau tăng thì dừng và đi khám.", raw:null, intent:"knee" };
    return { text:"Gối đang đau thì nên tạm bỏ chạy dài, bật nhảy và lunge vài ngày, giữ vận động nhẹ để máu lưu thông. Mình đề xuất đổi các buổi dưới đây — giáo án chỉ đổi khi bạn bấm **Đồng ý**. Đau nhói hoặc sưng → dừng tập và đi khám.",
      raw:{ changes: hit.map(d=> ({ day:d.k, to:"rc-walk", reason:"Gối đau: tạm bỏ chạy & bật nhảy, giữ đi bộ + giãn cơ nhẹ" })) }, intent:"knee" };
  }
  /* 2) bận: "chỉ tập 3 buổi" → giữ buổi ưu tiên cao nhất, còn lại nghỉ */
  const mb = /(chỉ|còn|được)\s*(tập|rảnh)?\s*(\d)\s*buổi/.exec(t) || (/bận/.test(t) ? [0, 0, 0, String(Math.max(1, W.doneN + Math.ceil(up.length / 2)))] : null);
  if(mb){
    const want = Math.max(0, Number(mb[3]) - W.doneN), keep = up.slice().sort((a, b)=> prioOf(b.sid) - prioOf(a.sid) || a.i - b.i).slice(0, want);
    const cut = up.filter(d=> !keep.includes(d));
    if(!cut.length) return { text:`Tuần này bạn còn ${up.length} buổi — vừa đủ ${mb[3]} buổi, không cần đổi.`, raw:null, intent:"busy" };
    return { text:`Tuần bận thì giữ những buổi đáng giá nhất (mô phỏng / kiểm tra, chạy sau trạm) và cho nghỉ các buổi còn lại. Tuần này bạn đã tập ${W.doneN} buổi.`,
      raw:{ changes: cut.map(d=> ({ day:d.k, to:"rest", reason:`Tuần bận (${mb[3]} buổi): giữ buổi quan trọng hơn` })) }, intent:"busy" };
  }
  /* 3) không có máy → đánh dấu dụng cụ + buổi "Không có máy" tương ứng */
  if(/không có|thiếu|hỏng|không dùng được|hết máy/.test(t)){
    const miss = EQ_WORDS.filter(w=> w[0].test(t)).map(w=> w[1]);
    if(miss.length){
      const eq = {}; miss.forEach(k=> eq[k] = false);
      const ch = up.filter(d=> NM_FOR[d.sid] && S().needsOf(d.x).some(n=> miss.includes(n))).map(d=> ({ day:d.k, to:NM_FOR[d.sid], reason:"Phòng tập thiếu máy: dùng buổi cùng mục tiêu chỉ với tạ đơn / bóng / dây chun" }));
      return { text:"Mình sẽ ghi nhớ phòng tập của bạn thiếu máy này — các buổi có trạm đó tự đổi sang bài thay thế khi chơi (giữ cấu trúc và thời lượng). Buổi nào có bản \"Không có máy\" riêng thì đổi hẳn:", raw:{ changes: ch, equip: eq }, intent:"equip" };
    }
  }
  /* 4) muốn tập nhẹ hôm nay */
  if(/nhẹ|mệt|ngủ ít|thiếu ngủ|uể oải|không khoẻ|không khỏe|đuối/.test(t)){
    const d = W.days[DK[W.tIdx]];
    if(!d.sid || d.done) return { text: d.done ? "Hôm nay bạn đã tập xong rồi — nghỉ ngơi, ăn đủ đạm và ngủ sớm nhé." : "Hôm nay là ngày nghỉ — đi bộ nhẹ 20–30 phút là đủ.", raw:null, intent:"light" };
    const ty = typeOf(d.sid), to = ty === "run" ? "th-shake" : ty === "recovery" ? "" : (ty === "station" || ty === "sim") ? "tp-light" : "rc-walk";
    if(!to || to === d.sid) return { text:"Buổi hôm nay đã là buổi nhẹ — cứ tập ở mức nói chuyện được là ổn.", raw:null, intent:"light" };
    return { text:"Cơ thể mệt thì một buổi nhẹ có ích hơn cố tập nặng. Mình đề xuất đổi buổi hôm nay:", raw:{ changes:[{ day:d.k, to, reason:"Hôm nay mệt: giữ vận động, giảm cường độ" }] }, intent:"light" };
  }
  return null;
}
function proposalText(pr){
  const nm = sid=> sid ? (S().byId(sid) || {}).name || sid : "Nghỉ";
  return "Đề xuất đổi giáo án Hyrox (TapEasy):\n" + pr.changes.map(c=> `- ${DL[c.day]}: ${nm(c.from)} → ${nm(c.to)}${c.reason ? " — " + c.reason : ""}`).join("\n") + (pr.equip ? "\n- Dụng cụ không có: " + Object.keys(pr.equip).filter(k=> pr.equip[k] === false).join(", ") : "") + "\nPT xem giúp em đề xuất này có ổn không ạ?";
}

/* =====================================================================
   5. THIẾT LẬP 60 GIÂY → giáo án
   ===================================================================== */
const SLOTS = { 2:["stA", "stB"], 3:["tempo", "stA", "stB"], 4:["easy", "stA", "tempo", "stB"], 5:["easy", "stA", "str", "tempo", "stB"], 6:["easy", "stA", "str", "tempo", "easy2", "stB"] };
const DEF_DAYS = { 2:["T3", "T7"], 3:["T2", "T4", "T7"], 4:["T2", "T3", "T5", "T7"], 5:["T2", "T3", "T4", "T6", "T7"], 6:["T2", "T3", "T4", "T5", "T6", "T7"] };
/** chọn n ngày trải đều nhất trong ngày rảnh (tối đa khoảng nghỉ nhỏ nhất, ưu tiên có cuối tuần) */
function pickDays(free, n){
  free = DK.filter(d=> free.includes(d));
  if(free.length <= n) return free;
  let best = null, bestS = -1;
  const rec = (start, cur)=>{
    if(cur.length === n){ const I = cur.map(d=> DK.indexOf(d)); let mg = 9; for(let i = 1; i < I.length; i++) mg = Math.min(mg, I[i] - I[i - 1]); mg = Math.min(mg, I[0] + 7 - I[I.length - 1]);
      const sc = mg * 10 + (cur.includes("T7") || cur.includes("CN") ? 1 : 0); if(sc > bestS){ bestS = sc; best = cur.slice(); } return; }
    for(let i = start; i < free.length; i++){ cur.push(free[i]); rec(i + 1, cur); cur.pop(); }
  };
  rec(0, []);
  return best || free.slice(0, n);
}
function layoutFor(n, free){
  n = Math.max(2, Math.min(6, Math.round(Number(n) || 4)));
  const days = Array.isArray(free) && free.length >= 2 ? pickDays(free, n) : DEF_DAYS[n];
  const sl = SLOTS[Math.max(2, Math.min(6, days.length))] || SLOTS[4], out = {};
  days.forEach((d, i)=> out[d] = sl[i]);
  return out;
}
/** 12 tuần khi còn ≥ 9 tuần (hoặc chưa có ngày đua), tập ≥ 4 buổi và đã chạy 5 km ≤ 27:30; còn lại 8 tuần — lần đầu về đích */
function templateFor(a){
  const left = weeksLeft(a.raceDate);
  return (left == null || left >= 9) && (a.daysPerWeek || 4) >= 4 && a.fiveKSec > 0 && a.fiveKSec <= 1650 ? "hx-12w" : "hx-8w";
}
function weeksLeft(rd){ if(!rd) return null; return Math.round((new Date(monOf(rd) + "T00:00:00") - new Date(monOf(today()) + "T00:00:00")) / (7 * 86400000)); }
/**
 * finishSetup(a) — a = { raceName, raceDate, division, gender, fiveKSec, runUnknown, daysPerWeek, freeDays, equip, targetSec }
 * Lưu hồ sơ → dựng lại giáo án Hyrox đang dùng (hoặc tạo mới) theo mẫu + bố cục ngày; chưa biết thời gian chạy → xếp bài kiểm tra 5 km vào buổi chạy gần nhất tuần này.
 */
function finishSetup(a){
  a = a || {};
  const patch = {};
  ["raceName", "raceDate", "division", "gender", "daysPerWeek", "freeDays", "equip"].forEach(k=>{ if(a[k] != null) patch[k] = a[k]; });
  if(a.fiveKSec > 0) patch.fiveKSec = a.fiveKSec; else if(a.runUnknown) patch.fiveKSec = 0;
  if(a.targetSec > 0) patch.targetSec = a.targetSec;
  H().setProfile(patch);
  const p = H().getProfile(), h = H().store();
  const tplId = templateFor({ raceDate: p.raceDate, daysPerWeek: p.daysPerWeek || 4, fiveKSec: p.fiveKSec || h.fiveKSec || 0 });
  const layout = layoutFor(p.daysPerWeek || 4, p.freeDays);
  const t = P().tplOf(tplId);
  let plan = state.plans[h.planId];
  if(plan && plan.sport === "hyrox" && plan.hx){
    plan.name = t.name; plan.fromTemplate = t.id; plan.startedAt = today();
    Object.assign(plan.hx, { v:2, tpl:t.id, weeks:t.weeks, layout }); delete plan.hx.ovr;
    state.activePlanId = plan.id; h.planId = plan.id;
    P().sync(true, true);      // v115 (QA Q4a): dựng NGAY (kể cả khi còn buổi Gym dở) — trước: tuần tạm = 0 ở lại → "TUẦN 0/8"
  } else { plan = P().use(tplId, layout); }
  state.activePlanId = plan.id; h.planId = plan.id;
  let test = "";
  if(!(p.fiveKSec > 0) && !(h.fiveKSec > 0) && !(p.runPaceSec > 0)){
    const W = weekInfo(plan), has = W && W.list.some(d=> d.sid === "t-5k");
    const cand = W && W.list.find(d=> d.i >= W.tIdx && d.sid && (d.type === "run" || d.type === "recovery"));
    if(!has && cand){ setDay(plan, cand.k, "t-5k", "setup"); test = cand.k; }
  }
  h.setup = { v:1, at: Date.now(), done:true };
  H().save();
  return { plan, tplId, layout, test };
}

G.FKHyroxP0 = { REF, MED, K, TEST_FOR, TYPES, DK, DL, band, narrowTips, track, refOf, divFactor, riegel, lastFullRace,
  typeOf, prioOf, heavyOf, blocksOf, weekInfo, setDone, phaseLong, ovrOf, setDay, snapshot, restore, reshuffle, applyReshuffle, keepMissed, assign,
  aiCatalog, aiNote, parseReply, validate, applyProposal, suggestFor, localPropose, redFlag, proposalText,
  layoutFor, pickDays, templateFor, weeksLeft, finishSetup, monOf, addDays, dm, dmy };
})(typeof window !== "undefined" ? window : globalThis);
