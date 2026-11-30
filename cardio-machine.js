/* =========================================================================
   TapEasy — CARDIO TRÊN MÁY (cardio-machine.js) · 26/11/2026
   Bài đi bộ dốc / chạy máy / đi bộ máy (máy chạy bộ) không ghi "kg × lần" mà ghi cho TỪNG HIỆP:
       ĐỘ DỐC (%) · TỐC ĐỘ (km/h) · THỜI GIAN (phút)
   · Nhận diện bằng metadata bài (mã bài, mã thư viện, tên, dụng cụ, nhóm cơ) — FKCardio.kind(item) → "treadmill" | "".
     Thêm loại máy khác (xe đạp, elliptical…) = thêm 1 mục vào KINDS (trường riêng) + luật ở kindOf().
   · Hàng hiệp trong buổi: r.cm = { inc, spd, min }  (JSON → bản chụp buổi dở fk_active_session_v1 giữ nguyên).
   · Bản ghi đã lưu (state.setLog[key].sets[i]): thêm r.incline, r.speed, r.min (kg = 0, reps = 0 như bài tính giờ cũ → tương thích ngược,
     không vào khối lượng tạ / 1RM / tự tăng tạ).
   · Lịch sử riêng: state.cardioLog[key] = { name, kind, list:[{ date, sid, sets:[{incline,speed,min}], min, km }] } (≤ 60 buổi)
     → kỷ lục "thời gian dài nhất / quãng đường xa nhất".
   · Giáo án: item.cm = { inc, spd, min } = mục tiêu đặt tay (ưu tiên cao nhất khi điền sẵn); item.reps vẫn là "30 phút".
   Nạp SAU app.js, TRƯỚC session-plus.js / session-focus.js. app.js gọi qua window.FKCardio (không có module → như cũ).
   ========================================================================= */
(function(G){
"use strict";
if(G.FKCardio) return;
const D = typeof document !== "undefined" ? document : null;
const esc = s=> (typeof escapeHtml === "function" ? escapeHtml(String(s == null ? "" : s)) : String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c])));
const isObj = o=> !!o && typeof o === "object" && !Array.isArray(o);
const MPH = 1.609344;
/* k = khoá trong hàng hiệp (r.cm) · key = khoá trong bản ghi đã lưu */
const KINDS = {
  treadmill: {
    label: "Máy chạy bộ",
    fields: [
      { k:"inc", key:"incline", label:"Độ dốc",   unit:"%",    head:"Dốc %", cap:"DỐC %", max:40,  dec:1, mode:"decimal" },
      { k:"spd", key:"speed",   label:"Tốc độ",   unit:"km/h", head:"Km/h",  cap:"KM/H",  max:30,  dec:1, mode:"decimal" },
      { k:"min", key:"min",     label:"Thời gian", unit:"phút", head:"Phút",  cap:"PHÚT",  max:600, dec:1, mode:"decimal" },
    ],
  },
};
const fold = s=> String(s == null ? "" : s).toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/[̀-ͯ]/g, "");
const metaOf = item=>{ try{ if(typeof getExerciseMeta === "function") return getExerciseMeta(item) || {}; }catch(e){} return (item && item.custom) || {}; };
/** Số từ chuỗi người gõ ("4,8" / "4.8" / " 12 ") → số hữu hạn ≥ 0, hoặc null nếu trống / hỏng */
function num(v){
  if(v === "" || v == null) return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", ".").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
const round = (n, d)=>{ const p = Math.pow(10, d == null ? 1 : d); return Math.round(n * p) / p; };
/** 4.8 → "4,8" · 12 → "12" */
const vn = (n, d)=> String(round(Number(n) || 0, d == null ? 1 : d)).replace(".", ",");
function clampF(f, v){ const n = num(v); if(n == null) return ""; return round(Math.min(f.max, Math.max(0, n)), f.dec); }

/* ---------------- nhận diện ---------------- */
function kindOf(item, meta){
  if(!isObj(item)) return "";
  if(item.custom && item.custom.hxId) return "";                              // bài Hyrox có luồng riêng (hyrox-core.js)
  const id = String(item.exerciseId || ""), db = String((item.custom && item.custom.exDbId) || "");
  if(id === "inclinewalk") return "treadmill";
  if(/treadmill/i.test(db)) return "treadmill";
  meta = meta || metaOf(item);
  const name = fold(meta.name), eq = fold(meta.equipment), mus = fold(meta.muscle);
  if(!name) return "";
  if(/treadmill|di bo doc|incline walk|may chay bo|(chay|di bo)( bo)?( nhe| nhanh)? tren may/.test(name)) return "treadmill";
  if(/may chay bo|treadmill/.test(eq) && (/tim mach|cardio/.test(mus) || /di bo|chay|walk|run|jog/.test(name))) return "treadmill";
  return "";
}
const is = (item, meta)=> !!kindOf(item, meta);
const fieldsOf = kind=> (KINDS[kind] || KINDS.treadmill).fields;

/* ---------------- mục tiêu của bài ---------------- */
/** Mẫu "x-y-z" trong tên (12-3-30 = dốc 12 % · 3 dặm/giờ · 30 phút) */
function pattern(name){
  const m = /(?:^|[^\d.,])(\d{1,2})\s*-\s*(\d(?:[.,]\d)?)\s*-\s*(\d{2,3})(?![\d.,])/.exec(String(name || ""));
  if(!m) return null;
  const inc = Number(m[1]), mph = Number(m[2].replace(",", ".")), min = Number(m[3]);
  if(!(inc <= 30) || !(mph > 0 && mph <= 9) || !(min > 0 && min <= 180)) return null;
  return { inc, mph, spd: round(mph * MPH, 1), min, txt: `${m[1]}-${m[2]}-${m[3]}` };
}
/** Mục tiêu { inc, spd, min } (số hoặc "" khi không biết) + nguồn: giáo án đặt tay > ghi trong "số lần" > mẫu x-y-z trong tên */
function target(item, meta){
  meta = meta || metaOf(item);
  const o = { inc:"", spd:"", min:"" };
  const p = pattern(meta.name);
  if(p){ o.inc = p.inc; o.spd = p.spd; o.min = p.min; }
  const reps = String((item && item.reps) || "");
  const mm = /(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(?:phút|min\b|')/i.exec(reps);
  if(mm){ const v = num(mm[2] || mm[1]); if(v != null && v > 0) o.min = Math.min(600, v); }
  const mi = /dốc\s*(\d+(?:[.,]\d+)?)/i.exec(reps) || /(\d+(?:[.,]\d+)?)\s*(?:[-–]\s*\d+(?:[.,]\d+)?\s*)?%/.exec(reps);
  if(mi){ const v = num(mi[1]); if(v != null) o.inc = Math.min(40, v); }
  const ms = /(\d+(?:[.,]\d+)?)\s*km\s*\/\s*h/i.exec(reps);
  if(ms){ const v = num(ms[1]); if(v != null && v > 0) o.spd = Math.min(30, v); }
  const set = {};
  if(item && isObj(item.cm)) ["inc", "spd", "min"].forEach(k=>{ const v = num(item.cm[k]); if(v != null){ o[k] = v; set[k] = true; } });
  o._set = set; o._pat = p;
  return o;
}
/** Giá trị điền sẵn cho hiệp i: mục tiêu đặt tay trong giáo án → lần trước (đúng hiệp, không có thì hiệp cuối) → suy từ tên / số lần */
function rowDefaults(item, i, last, meta){
  const t = target(item, meta), ls = last && Array.isArray(last.sets) ? last.sets.filter(x=> x && (x.incline != null || x.speed != null || x.min != null)) : [];
  const l = ls.length ? (ls[i] || ls[ls.length - 1]) : null;
  const out = {};
  fieldsOf(kindOf(item, meta) || "treadmill").forEach(f=>{
    let v = t._set[f.k] ? t[f.k] : (l && num(l[f.key]) != null ? num(l[f.key]) : t[f.k]);
    out[f.k] = v === "" || v == null ? "" : vn(clampF(f, v), f.dec);
  });
  return out;
}

/* ---------------- số liệu ---------------- */
/** Hàng trong buổi (r.cm) hoặc bản ghi đã lưu → { incline, speed, min } (chỉ trường có số) */
function rowRecord(r){
  const o = {}; if(!isObj(r)) return o;
  const c = isObj(r.cm) ? r.cm : null;
  const g = (k, key)=>{ const v = num(c ? c[k] : r[key]); return v != null ? v : null; };
  const inc = g("inc", "incline"), spd = g("spd", "speed"), min = g("min", "min");
  if(inc != null && (inc > 0 || spd != null || min != null)) o.incline = round(Math.min(40, inc), 1);
  if(spd != null && spd > 0) o.speed = round(Math.min(30, spd), 1);
  if(min != null && min > 0) o.min = round(Math.min(600, min), 1);
  return o;
}
const hasData = s=> isObj(s) && (num(s.speed) > 0 || num(s.min) > 0 || num(s.incline) > 0);
/** Quãng đường ước tính (km) = tốc độ × thời gian */
function dist(s){ const v = num(s && s.speed), m = num(s && s.min); return v > 0 && m > 0 ? v * m / 60 : 0; }
/** "12 % · 4,8 km/h · 30 phút" */
function setTxt(s){
  if(!isObj(s)) return "";
  const a = [];
  if(num(s.incline) != null && (s.incline > 0 || num(s.speed) > 0)) a.push(`${vn(s.incline)} %`);
  if(num(s.speed) > 0) a.push(`${vn(s.speed)} km/h`);
  if(num(s.min) > 0) a.push(`${vn(s.min)} phút`);
  return a.join(" · ");
}
/** nhiều hiệp: giống hệt nhau → "2 hiệp · 12 % · 4,8 km/h · 30 phút"; khác nhau → nối bằng " | " */
function setsTxt(sets){
  const t = (sets || []).map(setTxt).filter(Boolean); if(!t.length) return "";
  return t.length > 1 && t.every(x=> x === t[0]) ? `${t.length} hiệp · ${t[0]}` : t.join(" | ");
}
function sumOf(sets){
  let min = 0, km = 0; (sets || []).forEach(s=>{ if(!isObj(s)) return; min += num(s.min) || 0; km += dist(s); });
  return { min: round(min, 1), km: round(km, 2) };
}
/** "30 phút · ≈ 2,4 km" */
function sumTxt(sets){ const t = sumOf(sets); return [t.min ? `${vn(t.min)} phút` : "", t.km ? `≈ ${vn(t.km, 2)} km` : ""].filter(Boolean).join(" · "); }
/** các hiệp đã lưu của 1 bản ghi setLog có số liệu cardio */
const cmSets = rec=> rec && Array.isArray(rec.sets) ? rec.sets.filter(hasData) : [];
/** "Lần trước (24/11): 12 % · 4,8 km/h · 30 phút" — bản ghi cũ (chỉ ✓) → "" để app hiện như trước */
function lastTxt(rec){
  const L = cmSets(rec); if(!L.length) return "";
  const d = typeof rec.date === "string" && rec.date.length >= 10 ? ` (${rec.date.slice(8, 10)}/${rec.date.slice(5, 7)})` : "";
  return `Lần trước${d}: ${setsTxt(L)}`;
}

/* ---------------- màn tập: hàng hiệp ---------------- */
function headHTML(item){
  return fieldsOf(kindOf(item) || "treadmill").map(f=> `<span>${esc(f.head)}</span>`).join("");
}
/* x (tuỳ chọn) = số thứ tự bài trong nhóm superset / circuit → thêm data-cm-x để 2 bài cardio cùng màn không lẫn ô của nhau */
function setRowHTML(item, r, i, last, x){
  const kind = kindOf(item); if(!kind) return "";
  if(!isObj(r.cm)) r.cm = rowDefaults(item, i, last);
  const xa = x == null ? "" : ` data-cm-x="${Number(x) || 0}"`;
  return fieldsOf(kind).map(f=> `<input type="text" inputmode="${f.mode}" autocomplete="off" maxlength="6" data-cm-f="${f.k}" data-cm-i="${i}"${xa} value="${esc(r.cm[f.k] == null ? "" : r.cm[f.k])}" placeholder="${esc(f.unit)}" aria-label="${esc(f.label)} (${esc(f.unit)}) hiệp ${i + 1}">`).join("");
}
/** dòng dưới bảng hiệp: quãng đường ước tính + chú thích đơn vị của mẫu 12-3-30 */
function estTxt(rows){
  const t = sumOf((rows || []).map(rowRecord));
  return t.km ? `Quãng đường ước tính: ≈ ${vn(t.km, 2)} km${t.min ? ` trong ${vn(t.min)} phút` : ""} (tốc độ × thời gian)` : "Nhập tốc độ và thời gian để app ước tính quãng đường.";
}
function noteHTML(item, rows, x){
  const kind = kindOf(item); if(!kind) return "";
  const p = pattern(metaOf(item).name);
  return `<p class="small-note cm-est" id="cm-est${x == null ? "" : "-" + (Number(x) || 0)}" style="margin-top:6px;">${esc(estTxt(rows))}</p>`
    + (p ? `<p class="small-note cm-unit" style="margin-top:2px;">${esc(p.txt)} = dốc ${vn(p.inc)} % · ${vn(p.mph)} dặm/giờ (≈ ${vn(p.spd)} km/h) · ${vn(p.min)} phút. App ghi tốc độ theo km/h.</p>` : "");
}
function bindSetRows(item, rows, x){
  const kind = kindOf(item); if(!kind || !D || !D.querySelectorAll) return;
  const F = {}; fieldsOf(kind).forEach(f=>{ F[f.k] = f; });
  const xs = x == null ? "" : `[data-cm-x="${Number(x) || 0}"]`, estId = "cm-est" + (x == null ? "" : "-" + (Number(x) || 0));
  const paintEst = ()=>{ try{ const el = D.querySelector("#sheet-content #" + estId); if(el) el.textContent = estTxt(rows); }catch(e){} };
  const inpOf = (k, j)=>{ try{ return D.querySelector(`#sheet-content [data-cm-f="${k}"][data-cm-i="${j}"]${xs}`); }catch(e){ return null; } };
  D.querySelectorAll("#sheet-content [data-cm-f]" + xs).forEach(inp=>{
    if(!inp || !inp.addEventListener) return;
    const i = Number(inp.dataset.cmI), k = inp.dataset.cmF, f = F[k]; if(!f) return;
    inp.addEventListener("input", ()=>{ const r = rows[i]; if(!r) return; if(!isObj(r.cm)) r.cm = {}; r.cm[k] = String(inp.value || "").slice(0, 6); r._cmE = r._cmE || {}; r._cmE[k] = 1; paintEst();
      try{ if(typeof fkSessSoon === "function") fkSessSoon(); }catch(e){} });
    inp.addEventListener("change", ()=>{
      const r = rows[i]; if(!r) return; if(!isObj(r.cm)) r.cm = {};
      const old = inp._cmOld != null ? inp._cmOld : null;
      const v = clampF(f, inp.value), txt = v === "" ? "" : vn(v, f.dec);
      r.cm[k] = txt; inp.value = txt; r._cmE = r._cmE || {}; r._cmE[k] = 1;
      /* gõ ở 1 hiệp → tự điền xuống các hiệp sau chưa xong, chưa sửa tay (như ô kg của bài tạ) */
      if(txt !== "") for(let j = i + 1; j < rows.length; j++){ const x = rows[j]; if(!x || x.done || (x._cmE && x._cmE[k])) continue; if(!isObj(x.cm)) x.cm = {};
        if(x.cm[k] === "" || x.cm[k] == null || (old != null && String(x.cm[k]) === String(old))){ x.cm[k] = txt; const n = inpOf(k, j); if(n && n.value !== undefined) n.value = txt; } }
      inp._cmOld = txt; paintEst();
    });
    inp._cmOld = String(inp.value == null ? "" : inp.value);
  });
}

/* ---------------- lưu lịch sử + kỷ lục ---------------- */
function store(){ const S = typeof state !== "undefined" ? state : null; if(!S) return null; if(!isObj(S.cardioLog)) S.cardioLog = {}; return S.cardioLog; }
/** Ghi buổi vào state.cardioLog; trả mảng kỷ lục mới [{ name, text }] (cần ≥ 1 buổi trước đó ở ngày khác) */
function record(key, name, sets, date, sid, kind){
  const L = store(); sets = (Array.isArray(sets) ? sets : []).map(rowRecord).filter(hasData);
  if(!L || !key || !sets.length) return [];
  const ds = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : (typeof todayStr === "function" ? todayStr() : new Date().toISOString().slice(0, 10));
  const h = isObj(L[key]) ? L[key] : (L[key] = { name, kind: kind || "treadmill", list: [] });
  if(!Array.isArray(h.list)) h.list = [];
  h.name = name; if(kind) h.kind = kind;
  const before = h.list.filter(e=> e && e.date !== ds);
  const bestMin = Math.max(0, ...before.map(e=> Math.max(0, ...(e.sets || []).map(s=> num(s.min) || 0))));
  const bestKm = Math.max(0, ...before.map(e=> num(e.km) || 0));
  const same = h.list.find(e=> e && e.date === ds), id = sid || "_";
  let all;
  if(same){ const parts = isObj(same.parts) ? same.parts : { [same.sid || "_"]: same.sets || [] }; parts[id] = sets; same.parts = parts; all = Object.keys(parts).flatMap(k=> parts[k]); same.sets = all; if(Object.keys(parts).length < 2){ delete same.parts; same.sid = id; } }
  else { all = sets; h.list.push({ date: ds, sid: id, sets }); }
  const e = h.list.find(x=> x && x.date === ds), t = sumOf(all); e.min = t.min; e.km = t.km;
  h.list.sort((a, b)=> a.date < b.date ? -1 : 1);
  if(h.list.length > 60) h.list = h.list.slice(-60);
  const prs = [];
  if(before.length){
    const topMin = Math.max(0, ...sets.map(s=> num(s.min) || 0));
    if(t.km > bestKm + 0.049 && bestKm > 0) prs.push({ name, text: `kỷ lục quãng đường ≈ ${vn(t.km, 2)} km` });
    else if(topMin > bestMin + 0.4 && bestMin > 0) prs.push({ name, text: `kỷ lục thời gian ${vn(topMin)} phút` });
  }
  return prs;
}
function history(key){ const L = store(), h = L && L[key]; return h && Array.isArray(h.list) ? h.list : []; }
/* ---- sửa nhật ký (session-review.js): thay các hiệp của 1 buổi đã lưu, tính lại phút / km của ngày đó ---- */
function amend(key, date, sid, sets, name, kind){
  const L = store(); sets = (Array.isArray(sets) ? sets : []).map(rowRecord).filter(hasData);
  if(!L || !key || !sets.length || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return null;
  const h = isObj(L[key]) ? L[key] : (L[key] = { name: name || key, kind: kind || "treadmill", list: [] });
  if(!Array.isArray(h.list)) h.list = [];
  const id = sid || "_";
  let e = h.list.find(x=> x && x.date === date);
  if(!e){ e = { date, sid: id, sets }; h.list.push(e); h.list.sort((a, b)=> a.date < b.date ? -1 : 1); }
  else if(isObj(e.parts)){ const ks = Object.keys(e.parts), k = e.parts[id] ? id : (ks.length === 1 ? ks[0] : id); e.parts[k] = sets; e.sets = Object.keys(e.parts).flatMap(x=> e.parts[x] || []); }
  else e.sets = sets;
  const t = sumOf(e.sets); e.min = t.min; e.km = t.km;
  return e;
}
/** Kỷ lục hiện tại suy từ lịch sử: quãng đường xa nhất 1 ngày + hiệp dài nhất */
function best(key){
  const o = { km: 0, kmDate: "", min: 0, minDate: "" };
  history(key).forEach(e=>{ if(!e) return; const km = num(e.km) || 0, m = Math.max(0, ...(e.sets || []).map(s=> num(s && s.min) || 0));
    if(km > o.km){ o.km = km; o.kmDate = e.date; } if(m > o.min){ o.min = m; o.minDate = e.date; } });
  return o;
}
/** Buổi ngày `date` có phá kỷ lục của CÁC NGÀY TRƯỚC đó không (cùng luật với record()) → [{ name, text }] */
function prsAt(key, name, date){
  const list = history(key), e = list.find(x=> x && x.date === date), before = list.filter(x=> x && x.date < date);
  if(!e || !before.length) return [];
  const bestMin = Math.max(0, ...before.map(x=> Math.max(0, ...(x.sets || []).map(s=> num(s && s.min) || 0)))), bestKm = Math.max(0, ...before.map(x=> num(x.km) || 0));
  const topMin = Math.max(0, ...(e.sets || []).map(s=> num(s && s.min) || 0)), km = num(e.km) || 0;
  if(km > bestKm + 0.049 && bestKm > 0) return [{ name, text: `kỷ lục quãng đường ≈ ${vn(km, 2)} km` }];
  if(topMin > bestMin + 0.4 && bestMin > 0) return [{ name, text: `kỷ lục thời gian ${vn(topMin)} phút` }];
  return [];
}

/* ---------------- giáo án: đặt mục tiêu ---------------- */
function planMetaTxt(item, meta){
  if(!kindOf(item, meta)) return "";
  const t = target(item, meta), s = setTxt({ incline: t.inc === "" ? null : t.inc, speed: t.spd === "" ? null : t.spd, min: t.min === "" ? null : t.min });
  return s || "";
}
/** Khối 3 ô mục tiêu trong tờ sửa bài của giáo án (thay cho ô "Số lần") */
function planFieldsHTML(item, meta){
  const kind = kindOf(item, meta); if(!kind) return "";
  const t = target(item, meta), p = t._pat;
  return `<div class="field-row fkc-plan" style="margin-top:10px;" data-cm-plan="${kind}">${fieldsOf(kind).map(f=> `
      <div class="field"><label for="pie-cm-${f.k}">${esc(f.label)} (${esc(f.unit)})</label><input type="text" inputmode="${f.mode}" autocomplete="off" maxlength="6" id="pie-cm-${f.k}" value="${esc(t[f.k] === "" ? "" : vn(t[f.k], f.dec))}" placeholder="${esc(f.unit)}"></div>`).join("")}</div>
    <small class="small-note" style="display:block;margin-top:6px;">Mục tiêu cho mỗi hiệp — vào buổi tập vẫn sửa được từng hiệp.${p ? ` ${esc(p.txt)} = dốc ${vn(p.inc)} % · ${vn(p.mph)} dặm/giờ (≈ ${vn(p.spd)} km/h) · ${vn(p.min)} phút.` : ""}</small>`;
}
/** Đọc 3 ô (#pie-cm-*) → item.cm + item.reps ("30 phút"). get(id) trả chuỗi giá trị của ô. Trả true nếu đã áp. */
function planApply(item, get, meta){
  const kind = kindOf(item, meta); if(!kind) return false;
  const cm = {}; let any = false;
  fieldsOf(kind).forEach(f=>{ const v = clampF(f, get("pie-cm-" + f.k)); if(v !== ""){ cm[f.k] = v; any = true; } });
  if(any) item.cm = cm; else delete item.cm;
  if(cm.min > 0) item.reps = `${vn(cm.min)} phút`;
  return true;
}

/* ---------------- buổi PT giao (pt-connect.js / coach.js) ----------------
   Bài trong buổi PT giao nằm trên cloud: { name, exId?, exDbId?, muscle, sets, reps, restSec, cm? } — cm = { inc, spd, min } (số) là trường THÊM,
   bản app cũ bỏ qua (vẫn đọc reps "30 phút"). Mọi giá trị đến từ người khác → luôn ép số + kẹp khoảng trước khi dùng. */
/** số "chặt" cho dữ liệu của NGƯỜI KHÁC: chỉ nhận số hữu hạn ≥ 0 hoặc chuỗi thuần số ("12", "4,8") — chuỗi lẫn ký tự khác → null (num() thì dễ dãi cho người gõ) */
function strictNum(v){
  if(typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : null;
  if(typeof v === "string" && /^\s*\d{1,4}([.,]\d{1,3})?\s*$/.test(v)) return parseFloat(v.replace(",", "."));
  return null;
}
function cleanCm(cm){
  if(!isObj(cm)) return null;
  const o = {}; let any = false;
  KINDS.treadmill.fields.forEach(f=>{ const n = strictNum(cm[f.k]), v = n == null ? "" : clampF(f, n); if(v !== ""){ o[f.k] = v; any = true; } });
  return any ? o : null;
}
/** bài của buổi PT giao → "bài giáo án" giả để dùng chung kind() / target() */
function sessItem(e){
  e = isObj(e) ? e : {};
  const id = typeof e.exId === "string" && typeof EXERCISES !== "undefined" && Object.prototype.hasOwnProperty.call(EXERCISES, e.exId) ? e.exId : null;
  const it = { exerciseId: id, custom: id ? null : { name: String(e.name || ""), muscle: String(e.muscle || ""), equipment: "", exDbId: typeof e.exDbId === "string" ? e.exDbId : "" }, reps: String(e.reps == null ? "" : e.reps) };
  const cm = cleanCm(e.cm); if(cm) it.cm = cm;
  return it;
}
const sessMeta = e=> ({ name: String((e && e.name) || ""), muscle: String((e && e.muscle) || ""), equipment: "" });
function sessKind(e){ try{ const it = sessItem(e); return kindOf(it, it.exerciseId ? undefined : sessMeta(e)) || kindOf(Object.assign({}, it, { exerciseId: null, custom: it.custom || {} }), sessMeta(e)); }catch(_){ return ""; } }
/** "12 % · 4,8 km/h · 30 phút" — mục tiêu của bài trong buổi PT giao ("" nếu không phải bài máy) */
function sessTargetTxt(e){ if(!sessKind(e)) return ""; const it = sessItem(e), t = target(it, sessMeta(e)); return setTxt({ incline: t.inc === "" ? null : t.inc, speed: t.spd === "" ? null : t.spd, min: t.min === "" ? null : t.min }); }
/** 3 ô mục tiêu trong trình soạn buổi của PT (thay ô "Lần"); attr(k) → thuộc tính data của ô */
function sessFieldsHTML(e, attr){
  const kind = sessKind(e); if(!kind) return "";
  const t = target(sessItem(e), sessMeta(e));
  return `<div class="field-row fkc-plan" style="margin-top:6px;" data-cm-plan="${kind}">${fieldsOf(kind).map(f=> `
      <div class="field"><label>${esc(f.head)}</label><input type="text" inputmode="${f.mode}" autocomplete="off" maxlength="6" aria-label="${esc(f.label)} (${esc(f.unit)})" ${attr(f.k)} value="${esc(t[f.k] === "" ? "" : vn(t[f.k], f.dec))}" placeholder="${esc(f.unit)}"></div>`).join("")}</div>`;
}
/** áp 3 giá trị PT gõ vào bài của buổi: e.cm (số) + e.reps = "30 phút" (bản app cũ vẫn hiểu) */
function sessApply(e, vals){
  if(!isObj(e) || !sessKind(e)) return false;
  const cm = cleanCm(vals);
  if(cm) e.cm = cm; else delete e.cm;
  if(cm && cm.min > 0) e.reps = `${vn(cm.min)} phút`;
  return true;
}
/** Kết quả đã ghi của 1 bài (hiệp có incline / speed / min) → "12 % · 4,8 km/h · 30 phút ≈ 2,4 km"; không có số liệu cardio → "" */
function resultTxt(sets){
  const cs = (Array.isArray(sets) ? sets : []).map(x=> isObj(x) ? rowRecord({ incline: strictNum(x.incline), speed: strictNum(x.speed), min: strictNum(x.min) }) : {}).filter(hasData); if(!cs.length) return "";
  const t = sumOf(cs);
  return setsTxt(cs) + (t.km ? ` ≈ ${vn(t.km, 2)} km` : "");
}

G.FKCardio = { __v:2, amend, best, prsAt, cleanCm, sessItem, sessKind, sessTargetTxt, sessFieldsHTML, sessApply, resultTxt, KINDS, kind: kindOf, is, fields: fieldsOf, pattern, target, rowDefaults, rowRecord, hasData, dist, setTxt, setsTxt, sumOf, sumTxt, cmSets, lastTxt,
  headHTML, setRowHTML, noteHTML, estTxt, bindSetRows, record, history, planMetaTxt, planFieldsHTML, planApply, num, vn, clampF };
})(typeof window !== "undefined" ? window : globalThis);
