/* =========================================================================
   TapEasy · HYROX — P0 giao diện (hyrox/hyrox-p0-ui.js) · 01/12/2026 · docs/HYROX-INTEGRATION.md §12
   CHỈ nạp khi bộ môn = hyrox. Dựng bằng lớp của app Gym (.card, .stat-box, .btn-*, .pill, .sheet, .hero-eyebrow, toast) + token theme.
   - bandHTML() / openWhy()      : dải dự đoán trên trang chủ + sheet "Vì sao?"
   - weekHTML() / mountWorkout() : lịch tuần (trang chủ: dải 7 ngày + hôm nay/tiếp theo · Tập luyện: 7 thẻ ngày)
   - missHTML() / openReshuffle(): băng "Bạn lỡ buổi …" + xem trước xếp lại tuần
   - cardHTML() / onCard()       : thẻ "Đề xuất đổi giáo án" trong khung chat Trợ lý AI (ai-coach.js gọi)
   - openSetup() / autoSetup()   : thiết lập Hyrox trong 60 giây (6 bước)
   Không timer nền, không listener toàn cục: trình nghe gắn trên phần tử vừa vẽ / sheet đang mở.
   ========================================================================= */
(function(G){
"use strict";
const D = document;
const H = ()=> G.FKHyrox, X = ()=> G.FKHyroxP0, S = ()=> G.FKHyroxSessions, P = ()=> G.FKHyroxPlans;
const esc = s=> String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ms = n=> `<span class="material-symbols-rounded" aria-hidden="true">${n}</span>`;
const fm = (s, long)=> H().fmtSec(s, long);
const say = (m, k)=>{ try{ if(typeof toast === "function") toast(m, k || "check_circle"); }catch(e){} };
const plan = ()=> typeof getActivePlan === "function" ? getActivePlan() : null;
const q = (s, root)=> (root || D).querySelector ? (root || D).querySelector(s) : null;
const qa = (s, root)=> (root || D).querySelectorAll ? Array.from((root || D).querySelectorAll(s)) : [];
/** mm:ss → giây làm tròn phút (gợi ý mục tiêu) */
const roundMin = s=> Math.round(s / 60) * 60;

/* ---------------- thanh Hoàn tác (kiểu .nu-undo của app) ---------------- */
let undoEl = null, undoT = 0;
function undoBar(msg, onUndo, icon){
  try{
    if(undoEl){ clearTimeout(undoT); if(undoEl.remove) undoEl.remove(); undoEl = null; }
    const el = D.createElement("div"); el.className = "nu-undo hx-undo"; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    el.innerHTML = `${ms(icon || "check_circle")}<span class="nu-undo-t">${esc(msg)}</span><button type="button" class="nu-undo-b">Hoàn tác</button>`;
    (D.body || D.documentElement).appendChild(el);
    const close = ()=>{ if(undoEl !== el) return; clearTimeout(undoT); undoEl = null; if(el.classList) el.classList.remove("show"); setTimeout(()=>{ if(el.remove) el.remove(); }, 260); };
    const b = q(".nu-undo-b", el); if(b && b.addEventListener) b.addEventListener("click", ()=>{ close(); try{ onUndo(); }catch(e){} refresh(); say("Đã hoàn tác", "undo"); });
    undoEl = el; undoT = setTimeout(close, 8000);
    if(typeof requestAnimationFrame === "function") requestAnimationFrame(()=> el.classList && el.classList.add("show")); else if(el.classList) el.classList.add("show");
  }catch(e){ say(msg); }
}
function refresh(){
  try{ if(typeof renderAll === "function" && state.onboarded) renderAll(); else { if(typeof renderHomeScreen === "function") renderHomeScreen(); } }catch(e){}
  try{ const a = D.querySelector(".screen.active"); if(a && a.id === "screen-workout" && typeof renderWorkoutScreen === "function") renderWorkoutScreen(); }catch(e){}
}

/* =====================================================================
   1. DẢI DỰ ĐOÁN + "VÌ SAO?"
   ===================================================================== */
function barHTML(b, small){
  const lo = Math.min(b.good, b.target || b.good), hi = Math.max(b.tough, b.target || b.tough), pad = (hi - lo) * 0.08 + 60;
  const a = lo - pad, z = hi + pad, pc = v=> ((v - a) / (z - a) * 100).toFixed(1);
  const gp = Number(pc(b.target)), al = gp < 18 ? " al-l" : gp > 82 ? " al-r" : "";
  const goal = b.target > 0 ? `<i class="hxb-goal${al}" style="left:${gp}%"><em>Mục tiêu ${esc(fm(b.target, true))}</em></i>` : "";
  return `<div class="hxb-bar${small ? " sm" : ""}" aria-hidden="true"><i class="hxb-range" style="left:${pc(b.good)}%;width:${(pc(b.tough) - pc(b.good)).toFixed(1)}%"></i><i class="hxb-mark" style="left:${pc(b.mid)}%"></i>${goal}</div>`;
}
const CONF_CLS = { low:"is-low", mid:"is-mid", high:"is-high" };
function deltaTxt(b){
  const d = b.delta, a = Math.abs(d);
  if(a < 30) return { cls:"ok", t:"Đúng mục tiêu" };
  return d > 0 ? { cls:"ok", t:`Nhanh hơn mục tiêu ${fm(a)}` } : { cls:"slow", t:`Chậm hơn mục tiêu ${fm(a)}` };
}
/** thẻ dải dự đoán (thay ô "Dự đoán" cũ trên trang chủ) */
function bandHTML(){
  const b = X().band(), tr = X().track(b), p = H().getProfile(), dt = deltaTxt(b), h = H().store();
  if(tr.changed) H().save();
  const need = b.measured.run === "ref" ? `Chưa có số đo chạy — cần pace 1 km (hoặc bài kiểm tra 5 km) để dải hẹp lại` : b.measured.stations < 8 ? `Còn ${8 - b.measured.stations} trạm chưa có số đo — dải sẽ hẹp lại khi bạn làm bài kiểm tra` : "";
  return `<div class="hxb" data-hx-act="why" role="button" tabindex="0" aria-label="Dự đoán về đích ${esc(fm(b.mid, true))}, từ ${esc(fm(b.good, true))} ngày tốt đến ${esc(fm(b.tough, true))} ngày mệt. Bấm để xem vì sao">
      <div class="hxb-h"><span class="hxb-t">Dự đoán về đích</span><span class="hxb-conf ${CONF_CLS[b.conf]}">Độ tin cậy ${esc({ low:"thấp", mid:"vừa", high:"cao" }[b.conf])}</span></div>
      <div class="hxb-mid"><b>${esc(fm(b.mid, true))}</b><small>khả năng cao nhất</small></div>
      ${barHTML(b)}
      <div class="hxb-ends"><span><b>${esc(fm(b.good, true))}</b> ngày tốt</span><span><b>${esc(fm(b.tough, true))}</b> ngày mệt</span></div>
      <div class="hxb-foot"><span class="hxb-delta ${dt.cls}">${esc(dt.t)}${tr.diff && Math.abs(tr.diff) >= 30 ? ` · ${tr.diff > 0 ? "▼ nhanh hơn" : "▲ chậm hơn"} ${esc(fm(Math.abs(tr.diff)))} so với ${tr.days >= 14 ? Math.round(tr.days / 7) + " tuần" : tr.days + " ngày"} trước` : ""}</span>
        <span class="hxb-why">Vì sao?${ms("chevron_right")}</span></div>
    </div>
    <div class="hx-goal hx-goal2">
      <div class="stat-box"><div class="num">${esc(fm(p.targetSec, true))}</div><div class="cap">Mục tiêu</div></div>
      <div class="stat-box"><div class="num">${h.racePB ? esc(fm(h.racePB, true)) : "–"}</div><div class="cap">PB mô phỏng</div></div>
    </div>
    <p class="small-note hxb-note">Dự đoán là ước tính từ số đo của bạn và mức tham chiếu theo hạng, chưa phải kết quả thật.${need ? " " + esc(need) + "." : ""}</p>`;
}
const SRC_TAG = { race:"Thi thử", test:"Bài kiểm tra", test1k:"Bài kiểm tra", pb:"PB của bạn", setup:"Bạn tự nhập", ref:"Ước lượng", model:"Giả định" };
function openWhy(){
  const b = X().band(), dt = deltaTxt(b), tips = X().narrowTips(b);
  const row = x=>{
    const btn = x.test === "@race" ? `<button type="button" class="btn btn-outline btn-sm hxw-test" data-why-race="1">${ms("sports_score")}Mô phỏng race</button>`
      : x.test ? `<button type="button" class="btn btn-outline btn-sm hxw-test" data-why-test="${esc(x.test)}">${ms("timer")}${esc(x.kind === "run" ? "Kiểm tra 5 km" : (S().byId(x.test) || {}).test ? "Làm bài kiểm tra" : "Buổi đo PB")}</button>` : "";
    return `<div class="hxy-row${x.est ? " is-est" : ""}">
      <div class="hxy-l">${x.kind === "station" ? `<i class="hxy-n">${String(x.n).padStart(2, "0")}</i>` : ms(x.kind === "run" ? "directions_run" : x.kind === "fatigue" ? "trending_up" : "swap_horiz")}
        <div><b>${esc(x.label)} <span class="hxy-src s-${esc(x.src)}">${esc(SRC_TAG[x.src] || "")}</span></b><small>${esc(x.note)}</small>${btn}</div></div>
      <div class="hxy-v"><b>${x.kind === "fatigue" ? "+" : ""}${esc(fm(x.mid))}</b><small>${esc(fm(x.good))}–${esc(fm(x.tough))}</small></div></div>`;
  };
  openSheet(`<div class="sheet-header"><h3>Vì sao ${esc(fm(b.mid, true))}?</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <div class="hxy-top">${barHTML(b, true)}<div class="hxb-ends"><span><b>${esc(fm(b.good, true))}</b> ngày tốt</span><span><b>${esc(fm(b.mid, true))}</b> giữa</span><span><b>${esc(fm(b.tough, true))}</b> ngày mệt</span></div>
      <p class="small-note">Độ tin cậy <b>${esc(b.confText)}</b> · <span class="hxb-delta ${dt.cls}">${esc(dt.t)}</span></p></div>
    <div class="card-title hxy-sec">${ms("insights")}Từng phần cộng lại</div>
    <div class="hxy-list">${b.parts.map(row).join("")}</div>
    <div class="hxy-sum"><span>Tổng (giữa)</span><b>${esc(fm(b.mid, true))}</b></div>
    ${tips.length ? `<div class="card-title hxy-sec">${ms("lightbulb")}Muốn dải hẹp lại</div><ul class="hxy-tips">${tips.map(x=> `<li>${esc(x.kind === "run" ? "Chạy bài kiểm tra 5 km" : (S().byId(x.test) || {}).name || x.label)} — thu hẹp khoảng ${esc(fm(Math.round((x.tough - x.good) * 0.7)))}</li>`).join("")}</ul>` : ""}
    <details class="hx-details hxy-how"><summary>Cách app tính</summary>
      <p class="small-note">Tổng = 8 km chạy + mệt do chạy sau trạm + 8 trạm + Roxzone. Chạy: quy đổi bài kiểm tra 1 km / 5 km sang 8 km bằng công thức Riegel (T₂ = T₁ × (D₂/D₁)^1,06), rồi cộng 3–12 % vì chạy ngay sau trạm. Trạm có PB: PB × 1,05 (làm khi đã mệt). Trạm chưa có số đo, Roxzone: mức điển hình theo hạng (ước lượng, dải rộng). Ngày tốt / ngày mệt = cộng đầu dưới / đầu trên của từng phần. Có buổi mô phỏng race đủ 16 chặng (≤ 6 tháng) → dùng thẳng split của bạn.</p>
      <p class="small-note">${esc(b.srcNote)}</p></details>
    <p class="small-note" style="margin-top:10px;">Đây là ước lượng, không phải kết quả thật. Càng nhiều bài kiểm tra, dải càng hẹp.</p>`);
  qa("#sheet-content [data-why-test]").forEach(btn=> btn.addEventListener("click", ()=>{ const id = btn.dataset.whyTest; try{ closeSheet(); }catch(e){} H().openWorkout(id, { from:"why" }); }));
  qa("#sheet-content [data-why-race]").forEach(btn=> btn.addEventListener("click", ()=>{ try{ closeSheet(); }catch(e){} H().openRace(); }));
}

/* =====================================================================
   2. LỊCH TUẦN
   ===================================================================== */
function tagHTML(d){ return `<span class="hxw-tag t-${esc(d.type)}">${esc(d.typeLabel)}</span>`; }
function noteTxt(d){
  const n = d.note || "";
  if(/^moved:/.test(n)) return `Đã dời sang ${X().DL[n.slice(6)] || n.slice(6)}`;
  if(n === "dropped") return "Đã bỏ khi xếp lại tuần";
  if(/^from:/.test(n)) return `Dời từ ${X().DL[n.slice(5)] || n.slice(5)}`;
  if(n === "ai") return "Đã đổi theo Trợ lý AI";
  if(n === "setup") return "Kiểm tra đầu giáo án";
  return "";
}
function dayCardHTML(d){
  const meta = d.rest ? (noteTxt(d) || "Ngủ đủ, đi bộ nhẹ, giãn cơ") : d.type === "race" ? "Dùng \"Mô phỏng race\" trên trang chủ" : `~${d.minutes} phút · ${d.blocks} khối${d.int ? " · " + d.int : ""}`;
  const extra = [d.today ? `<span class="hxw-chip is-today">Hôm nay</span>` : "", !d.rest && noteTxt(d) ? `<span class="hxw-chip">${esc(noteTxt(d))}</span>` : "", d.equipSwap ? `<span class="hxw-chip">Bài thay thế</span>` : "", d.missed ? `<span class="hxw-chip is-miss">Chưa tập</span>` : "",
    d.preStart && !d.rest && d.type !== "race" ? `<span class="hxw-chip">Trước ngày bắt đầu</span>` : ""].join("");
  const canTick = !d.rest && d.type !== "race" && !d.preStart && (d.past || d.today);   // v115 (QA Q4a): ngày trước khi bắt đầu không thuộc x/y tuần này
  return `<div class="hxw-day t-${esc(d.type)}${d.today ? " is-today" : ""}${d.done ? " is-done" : ""}${d.rest ? " is-rest" : ""}${d.missed ? " is-miss" : ""}" data-hxw-day="${d.k}">
    <div class="hxw-dl"><b>${esc(d.k)}</b><small>${esc(X().dm(d.date))}</small></div>
    <div class="hxw-main"><div class="hxw-top">${tagHTML(d)}${extra}</div><b class="hxw-name">${esc(d.name)}</b><small class="hxw-meta">${esc(meta)}</small></div>
    <div class="hxw-act">${d.sid && !d.done ? `<button type="button" class="hxw-play" data-hxw-play="${d.k}" aria-label="Chơi buổi ${esc(d.name)}">${ms("play_arrow")}<span>Chơi</span></button>` : ""}
      ${canTick ? `<button type="button" class="hxw-tick${d.done ? " on" : ""}" data-hxw-tick="${d.k}" role="checkbox" aria-checked="${d.done}" aria-label="${esc(X().DL[d.k])}: ${d.done ? "đã tập — bấm để bỏ đánh dấu" : "đánh dấu đã tập"}">${ms("check")}</button>` : d.rest || d.type === "race" ? "" : `<span class="hxw-tick is-future" aria-hidden="true"></span>`}</div>
  </div>`;
}
function headHTML(W){
  const pc = W.planN ? Math.round(W.doneN / W.planN * 100) : 0;
  return `<div class="hxw-head"><div><span class="hero-eyebrow">${esc(W.weekLabel || ("Tuần " + W.week + "/" + W.weeks))}${W.phaseLong ? " · Giai đoạn " + esc(W.phaseLong) : ""}</span>
      <b class="hxw-range">${esc(X().dm(W.mon))} – ${esc(X().dm(W.end))}</b></div><div class="hxw-cnt"><b>${W.doneN}/${W.planN}</b><small>buổi đã tập</small></div></div>
    <div class="hxw-prog" role="progressbar" aria-valuemin="0" aria-valuemax="${W.planN}" aria-valuenow="${W.doneN}" aria-label="Tiến độ tuần"><i style="width:${pc}%"></i></div>`;
}
function stripHTML(W){
  return `<div class="hxw-strip">${W.list.map(d=> `<button type="button" class="hxw-cell t-${esc(d.type)}${d.today ? " is-today" : ""}${d.done ? " is-done" : ""}${d.missed ? " is-miss" : ""}" data-hxw-sel="${d.k}" aria-label="${esc(X().DL[d.k])}: ${esc(d.typeLabel)} · ${esc(d.name)}${d.done ? " · đã tập" : d.missed ? " · chưa tập" : ""}">
      <small>${esc(d.k)}</small><i class="hxw-dot">${d.done ? ms("check") : ms(d.icon)}</i><em>${esc(short(d.type))}</em></button>`).join("")}</div>
    <div class="hxw-legend"><span><i class="is-done"></i>Đã tập</span><span><i></i>Đã lên lịch</span><span><i class="is-miss"></i>Chưa tập</span></div>`;
}
const short = t=> ({ run:"Chạy", station:"Trạm", strength:"Sức", sim:"Thi thử", test:"K.tra", recovery:"Nghỉ", race:"Đua", custom:"Tự soạn" }[t] || "");
/** trang chủ: tiêu đề tuần + dải 7 ngày + thẻ Hôm nay / Tiếp theo */
function weekHTML(){
  const W = X().weekInfo(plan()); if(!W) return "";
  const nx = W.list.filter(d=> d.i >= W.tIdx && !d.rest && !d.done).slice(0, 2);
  return `<section class="card hxw hxw-home" data-hxw-zone="home">
    <div class="card-title" style="justify-content:space-between;"><span style="display:flex;align-items:center;gap:8px;">${ms("calendar_month")}Lịch tuần</span><a data-hxw-all="1" role="button" tabindex="0">Cả tuần</a></div>
    ${headHTML(W)}${stripHTML(W)}
    ${nx.length ? `<div class="hxw-list">${nx.map(dayCardHTML).join("")}</div>` : `<p class="small-note" style="margin-top:8px;">Tuần này không còn buổi nào — nghỉ ngơi cho tốt.</p>`}
  </section>`;
}
/** màn Tập luyện: 7 thẻ ngày */
function weekFullHTML(){
  const W = X().weekInfo(plan()); if(!W) return "";
  return `<div class="section-title hxs-sec"><h3>${ms("calendar_month")}Lịch tuần này</h3></div>
    <div class="card hxw">${headHTML(W)}<div class="hxw-list">${W.list.map(dayCardHTML).join("")}</div>
    <p class="small-note hxw-foot">Bấm ✓ để tự đánh dấu buổi đã tập ngoài app (có Hoàn tác). Buổi chơi trong app tự được đánh dấu.</p></div>`;
}
/** xử lý bấm trong lịch tuần (gắn trên phần tử vừa vẽ) */
function onWeekClick(e){
  const t = e.target && e.target.closest ? e.target : null; if(!t || !H().active()) return;
  const pl = plan(); if(!pl) return;
  const play = t.closest("[data-hxw-play]");
  if(play){ e.stopPropagation(); const k = play.dataset.hxwPlay, sid = P().sessionOfDay(pl, k); if(sid) H().openWorkout(sid, { planId: pl.id, dayKey: k, from:"week" }, play); return; }
  const tick = t.closest("[data-hxw-tick]");
  if(tick){ e.stopPropagation(); tickDay(tick.dataset.hxwTick); return; }
  if(t.closest("[data-hxw-all]")){ goto("workout"); return; }
  const miss = t.closest("[data-hx-miss]");
  if(miss){ e.stopPropagation(); if(miss.dataset.hxMiss === "open") openReshuffle(); else keepAsIs(); return; }
  const sel = t.closest("[data-hxw-sel],[data-hxw-day]");
  if(sel){ const k = sel.dataset.hxwSel || sel.dataset.hxwDay; state.selectedDay = k; try{ saveState(); }catch(_){}
    const a = D.querySelector(".screen.active"); if(a && a.id === "screen-workout") renderWorkoutScreen(); else goto("workout"); }
}
function tickDay(k){
  const pl = plan(), W = X().weekInfo(pl); if(!W) return;
  const d = W.days[k]; if(!d || d.rest) return;
  const undo = X().setDone(pl, k, !d.done); if(!undo) return;
  refresh();
  undoBar(d.done ? `Đã bỏ đánh dấu ${X().DL[k]}` : `Đã đánh dấu ${X().DL[k]} · ${d.name} là đã tập`, undo, "check_circle");
}
let wkEl = null;
function mountWorkout(){
  const anchor = D.getElementById("today-card"); if(!anchor || !H().active()) return;
  if(!wkEl || !wkEl.parentNode){
    wkEl = D.createElement("section"); wkEl.id = "hx-week"; wkEl.className = "hxw-wrap";
    wkEl.addEventListener("click", onWeekClick);
    if(anchor.parentNode && anchor.parentNode.insertBefore) anchor.parentNode.insertBefore(wkEl, anchor.nextSibling); else (D.body || D.documentElement).appendChild(wkEl);
  }
  wkEl.innerHTML = missHTML() + weekFullHTML();
}
function clear(){ try{ if(wkEl && wkEl.parentNode) wkEl.parentNode.removeChild(wkEl); }catch(e){} wkEl = null; }

/* =====================================================================
   3. LỠ BUỔI → XẾP LẠI TUẦN
   ===================================================================== */
function missHTML(){
  const W = X().weekInfo(plan()); if(!W || !W.missed.length) return "";
  const m = W.missed, names = m.map(d=> X().DL[d.k]).join(", ");
  return `<div class="hx-miss" role="status">${ms("event_busy")}<div class="hx-miss-t"><b>Bạn lỡ buổi ${esc(names)} — xếp lại tuần?</b><small>${esc(m.map(d=> d.name).join(" · "))}</small></div>
    <div class="hx-miss-a"><button type="button" class="btn btn-primary btn-sm" data-hx-miss="open">Xem cách xếp</button><button type="button" class="btn btn-outline btn-sm" data-hx-miss="keep">Để nguyên</button></div></div>`;
}
function keepAsIs(){ const undo = X().keepMissed(plan()); refresh(); if(undo) undoBar("Giữ nguyên lịch tuần này", undo, "event"); }
function nameOf(sid){ return sid ? (S().byId(sid) || {}).name || sid : "Nghỉ"; }
function openReshuffle(){
  const pl = plan(), R = X().reshuffle(pl);
  if(!R){ say("Không có buổi nào cần xếp lại", "info"); return; }
  const W = X().weekInfo(pl);
  const moves = R.changes.filter(c=> !c.missed), miss = R.changes.filter(c=> c.missed);
  const tag = sid=>{ const t = X().typeOf(sid); return sid ? `<span class="hxw-tag t-${t}">${esc(X().TYPES[t].label)}</span>` : `<span class="hxw-tag t-recovery">NGHỈ</span>`; };
  openSheet(`<div class="sheet-header"><h3>Xếp lại tuần</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <p class="small-note" style="margin-bottom:10px;">Bạn lỡ ${miss.map(c=> `<b>${esc(X().DL[c.day])}</b>`).join(", ")}. App xếp lại các ngày còn lại của tuần theo luật — chưa đổi gì cho tới khi bạn bấm Áp dụng.</p>
    <div class="hxr-list">${miss.map(c=> `<div class="hxr-row"><div class="hxr-d"><b>${esc(c.day)}</b><small>${esc(X().dm(W.days[c.day].date))}</small></div><div class="hxr-c"><s>${esc(nameOf(c.from))}</s><span>${c.movedTo ? `Dời sang <b>${esc(X().DL[c.movedTo])}</b>` : `Bỏ — ${esc((R.dropped.find(x=> x.k === c.day) || {}).why || "không còn chỗ")}`}</span></div></div>`).join("")}
      ${moves.map(c=> `<div class="hxr-row"><div class="hxr-d"><b>${esc(c.day)}</b><small>${esc(X().dm(W.days[c.day].date))}</small></div><div class="hxr-c">${c.from ? `<s>${esc(nameOf(c.from))}</s>` : `<s>Nghỉ</s>`}<span>${ms("chevron_right")}${tag(c.to)} <b>${esc(nameOf(c.to))}</b></span></div></div>`).join("")}
      ${R.dropped.filter(x=> !miss.some(c=> c.day === x.k)).map(x=> `<div class="hxr-row is-drop"><div class="hxr-d"><b>${esc(x.k)}</b></div><div class="hxr-c"><s>${esc(x.name)}</s><span>Bỏ — ${esc(x.why)}</span></div></div>`).join("")}</div>
    <p class="small-note hxr-sum">Sau khi xếp: ${R.doneN} buổi đã tập + ${R.kept} buổi còn lại ≤ ${R.cap} buổi/tuần.</p>
    <details class="hx-details"><summary>Luật xếp lại</summary><ul class="hxy-tips">
      <li>Chỉ xếp vào các ngày từ hôm nay tới Chủ nhật; không đụng ngày đua.</li><li>Không vượt số buổi/tuần của giáo án.</li>
      <li>Giữ trước: mô phỏng / kiểm tra → chạy sau trạm → buổi chất lượng khác; buổi hồi phục bị lỡ thì bỏ.</li>
      <li>Không xếp 2 buổi nặng (cường độ Cao / Rất cao) liền nhau.</li><li>Tuần Taper: buổi nặng bị lỡ thì bỏ để giữ tuần nhẹ.</li></ul></details>
    <div class="hxr-btns"><button type="button" class="btn btn-outline" id="hxr-keep">Để nguyên</button><button type="button" class="btn btn-primary" id="hxr-apply">${ms("check")}Áp dụng</button></div>`);
  const a = D.getElementById("hxr-apply"), k = D.getElementById("hxr-keep");
  if(a) a.addEventListener("click", ()=>{ const undo = X().applyReshuffle(pl, R); try{ closeSheet(); }catch(e){} refresh(); if(undo) undoBar("Đã xếp lại tuần", undo, "event"); });
  if(k) k.addEventListener("click", ()=>{ try{ closeSheet(); }catch(e){} keepAsIs(); });
}

/* =====================================================================
   4. THẺ "ĐỀ XUẤT ĐỔI GIÁO ÁN" trong khung chat Trợ lý AI
   m.hx = { p: đề xuất đã kiểm chứng, st: "new"|"applied"|"dismissed"|"sent"|"stale", src: "ai"|"local" }
   ===================================================================== */
const undoMap = {};   // m.at → hàm hoàn tác (chỉ trong phiên)
function mainBlocks(x){
  const out = []; (x.parts || []).forEach(p=> (p.blocks || []).forEach(b=>{ if(b.type === "rest") return; const n = S().blockName(b); if(!out.includes(n)) out.push(n); }));
  return out.slice(0, 3).join(", ");
}
function toHTML(sid, at){
  if(!sid) return `<div class="hxp-to"><span class="hxw-tag t-recovery">NGHỈ</span><b>Nghỉ / hồi phục</b><small>Ngủ đủ, đi bộ nhẹ, giãn cơ</small></div>`;
  const x = S().byId(sid), t = X().typeOf(sid);
  /* S (v113): nút "Video hướng dẫn" — sheet video các khối chính của buổi đề xuất (thành phần Gym FKYT qua FKHyroxSessions.videoHTML) */
  const vid = at && S().videoRefsOf ? `<button type="button" class="btn btn-ghost btn-sm hxp-vid" data-hxp="video" data-hxp-at="${at}" data-hxp-sid="${esc(sid)}">${ms("play_circle")}Video hướng dẫn</button>` : "";
  return `<div class="hxp-to"><span class="hxw-tag t-${t}">${esc(X().TYPES[t].label)}</span><b>${esc(x.name)}</b><small>~${S().minutesOf(x)} phút · ${X().blocksOf(x)} khối · ${esc(mainBlocks(x))}</small>${vid}</div>`;
}
function openVideos(sid){
  const x = sid && S().byId(sid); if(!x || !S().videoRefsOf) return;
  const rows = S().videoRefsOf(x, 4).map(r=> `<div class="hxp-vblk"><div class="card-title">${esc(r.ref.name)}</div>${S().videoHTML(r.ref) || ""}</div>`).join("");
  openSheet(`<div class="sheet-header"><div><div class="hero-eyebrow">VIDEO HƯỚNG DẪN</div><h3>${esc(x.name)}</h3></div><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <p class="small-note">Các khối chính của buổi — video YouTube hướng dẫn kỹ thuật.</p>${rows}
    <button type="button" class="btn btn-outline btn-block" data-hxp-back style="margin-top:12px;">Quay lại trò chuyện</button>`);
  const b = D.querySelector("#sheet-content [data-hxp-back]"); if(b) b.addEventListener("click", ()=>{ try{ closeSheet(); }catch(e){} try{ if(G.FKCoach && G.FKCoach.open) G.FKCoach.open(); }catch(e){} });
}
function hasPT(){ try{ return typeof ptData !== "undefined" && ptData && Array.isArray(ptData.asStudent) && ptData.asStudent.length > 0; }catch(e){ return false; } }
function cardHTML(m){
  const hx = m && m.hx; if(!hx || !hx.p) return "";
  const pr = hx.p, at = esc(String(hx.id || m.at || "")), st = hx.st || "new";
  const stale = pr.mon !== X().monOf(typeof todayStr === "function" ? todayStr() : "");
  const eq = pr.equip ? Object.keys(pr.equip).filter(k=> pr.equip[k] === false).map(k=> ((G.FKHyroxEx && G.FKHyroxEx.EQUIP || []).find(e=> e.id === k) || { label:k }).label) : [];
  const rows = pr.changes.map(c=> `<div class="hxp-row"><div class="hxp-day">${esc(X().DL[c.day])}</div>
      <div class="hxp-from"><s>${esc(c.from ? nameOf(c.from) : (c.fromName || "Nghỉ"))}</s></div><div class="hxp-arrow">${ms("chevron_right")}</div>${toHTML(c.to, at)}
      ${c.reason ? `<p class="hxp-why">${esc(c.reason)}</p>` : ""}</div>`).join("");
  const acts = stale || st === "stale" ? `<p class="hxp-st">Đề xuất của tuần trước — hỏi lại để có đề xuất cho tuần này.</p>`
    : st === "applied" ? `<div class="hxp-st is-ok">${ms("check_circle")}Đã áp dụng vào giáo án${undoMap[hx.id || m.at] ? `<button type="button" class="btn btn-outline btn-sm" data-hxp="undo" data-hxp-at="${at}">Hoàn tác</button>` : ""}</div>`
    : st === "dismissed" ? `<p class="hxp-st">Đã bỏ qua — giáo án giữ nguyên.</p>`
    : `<div class="hxp-acts"><button type="button" class="btn btn-primary btn-sm" data-hxp="ok" data-hxp-at="${at}">${ms("check")}Đồng ý</button>
        <button type="button" class="btn btn-outline btn-sm" data-hxp="edit" data-hxp-at="${at}">Sửa</button>
        <button type="button" class="btn btn-ghost btn-sm hxp-no" data-hxp="no" data-hxp-at="${at}">Bỏ qua</button></div>
      ${hasPT() ? `<button type="button" class="btn btn-outline btn-sm btn-block hxp-pt" data-hxp="pt" data-hxp-at="${at}">${ms("person")}Gửi cho PT duyệt</button>` : ""}${hx.sent ? `<p class="hxp-st">Đã gửi cho PT.</p>` : ""}`;
  return `<div class="hxp" data-hxp-card="${at}"><div class="hxp-h"><span class="hero-eyebrow">Đề xuất đổi giáo án</span><small>${hx.src === "local" ? "Luật trên máy" : "Trợ lý AI"}</small></div>
    ${rows}${eq.length ? `<div class="hxp-eq">${ms("swap_horiz")}<span>Ghi nhớ phòng tập <b>không có ${esc(eq.join(", "))}</b> — buổi có trạm này tự dùng bài thay thế.</span></div>` : ""}
    ${st === "new" && !stale ? `<p class="hxp-fine">Giáo án chỉ đổi khi bạn bấm Đồng ý.${pr.dropped ? ` App đã bỏ ${pr.dropped} mục không hợp lệ (buổi không có trong kho / ngày đã qua).` : ""}</p>` : ""}${acts}</div>`;
}
/** ai-coach.js gọi sau khi có câu trả lời (AI hoặc luật trên máy): tách khối JSON, kiểm chứng → { content, hx } */
function processReply(text, userText, src){
  if(!H() || !H().active() || !X()) return { content: text, hx: null };
  const r = X().parseReply(text);
  let content = r.text || text, pr = r.raw ? X().validate(r.raw) : null;
  if(pr && X().redFlag(userText)){ pr = null; content += "\n\nĐau nhói, sưng hoặc chóng mặt → **dừng tập và đi khám**. App không đổi buổi tập trong trường hợp này."; }
  return { content, hx: pr ? { id: pid(), p: pr, st:"new", src: src || "ai" } : null };
}
/** khi AI không trả lời được: luật trên máy cho 4 ý định thường gặp (đau gối · bận · thiếu máy · muốn tập nhẹ); null nếu không khớp */
function localReply(userText){
  if(!H() || !H().active() || !X()) return null;
  const L = X().localPropose(userText); if(!L) return null;
  const pr = L.raw ? X().validate(L.raw) : null;
  return { content: L.text + (L.raw && !pr ? "\n\nTuần này không còn buổi nào cần đổi." : ""), hx: pr ? { id: pid(), p: pr, st:"new", src:"local" } : null };
}
/** ai-coach.js gọi khi bấm nút trong thẻ: trả true → ai-coach vẽ lại khung chat */
let pidN = 0;
const pid = ()=> "hxp" + Date.now().toString(36) + (++pidN).toString(36) + Math.random().toString(36).slice(2, 5);
function onCard(btn, chat, save){
  const act = btn.dataset.hxp, at = String(btn.dataset.hxpAt || ""), m = (chat || []).find(x=> x && x.hx && String(x.hx.id || x.at) === at);
  if(!m || !m.hx) return false;
  const pr = m.hx.p, pl = plan(), key = m.hx.id || m.at;
  if(act === "ok"){
    const undo = X().applyProposal(pr, pl);
    if(!undo){ m.hx.st = "stale"; save(); return true; }
    undoMap[key] = undo; m.hx.st = "applied"; save(); refresh();
    undoBar(`Đã đổi ${pr.changes.length} buổi trong giáo án`, ()=>{ if(undoMap[key]){ undo(); delete undoMap[key]; } m.hx.st = "new"; save(); try{ if(G.FKCoach && G.FKCoach.open) G.FKCoach.open(); }catch(e){} }, "event");
    return true;
  }
  if(act === "undo"){ const u = undoMap[key]; if(u){ u(); delete undoMap[key]; } m.hx.st = "new"; save(); refresh(); say("Đã hoàn tác — giáo án như trước", "undo"); return true; }
  if(act === "no"){ m.hx.st = "dismissed"; save(); return true; }
  if(act === "edit"){ openPicker(m, 0, save); return false; }
  if(act === "video"){ openVideos(String(btn.dataset.hxpSid || "")); return false; }
  if(act === "pt"){ sendPT(m, save); return false; }
  return false;
}
function openPicker(m, ci, save){
  const pr = m.hx.p, c = pr.changes[ci]; if(!c) return;
  const sug = X().suggestFor(c.to, c.from), grp = { v: "sug" };
  const draw = ()=>{
    const list = grp.v === "sug" ? sug : S().LIST.filter(x=> x.group === grp.v);
    const body = D.getElementById("hxpk-list"); if(body) body.innerHTML = rowsHTML(list);
    qa("#sheet-content [data-hxpk-g]").forEach(b=>{ const on = b.dataset.hxpkG === grp.v; b.classList.toggle("active", on); b.setAttribute("aria-pressed", on); });
  };
  const rowsHTML = list=> `<button type="button" class="list-item hxpk-row" data-hxpk="rest"><span class="hxw-tag t-recovery">NGHỈ</span><div class="info"><div class="name">Nghỉ / hồi phục</div><div class="meta">Không tập ngày này</div></div></button>`
    + list.map(x=>{ const t = X().typeOf(x.id); return `<button type="button" class="list-item hxpk-row${x.id === c.to ? " is-on" : ""}" data-hxpk="${esc(x.id)}"><span class="hxw-tag t-${t}">${esc(X().TYPES[t].label)}</span><div class="info"><div class="name">${esc(x.name)}</div><div class="meta">~${S().minutesOf(x)} phút · ${esc(x.int)} · ${esc(mainBlocks(x))}</div></div></button>`; }).join("");
  openSheet(`<div class="sheet-header"><h3>Chọn buổi khác · ${esc(X().DL[c.day])}</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    ${pr.changes.length > 1 ? `<div class="exlib-chips" role="group" aria-label="Ngày">${pr.changes.map((z, i)=> `<button type="button" class="pill${i === ci ? " active" : ""}" data-hxpk-c="${i}">${esc(X().DL[z.day])}</button>`).join("")}</div>` : ""}
    <p class="small-note" style="margin:6px 0 8px;">Chỉ chọn được buổi có trong kho buổi tập Hyrox. Thay cho: <s>${esc(c.from ? nameOf(c.from) : "Nghỉ")}</s></p>
    <div class="exlib-chips" role="group" aria-label="Nhóm buổi"><button type="button" class="pill active" data-hxpk-g="sug" aria-pressed="true">Gợi ý</button>${S().GROUPS.map(g=> `<button type="button" class="pill" data-hxpk-g="${g.id}" aria-pressed="false">${esc(g.label)}</button>`).join("")}</div>
    <div id="hxpk-list" class="hxpk-list">${rowsHTML(sug)}</div>`);
  const sc = D.getElementById("sheet-content");
  if(sc && sc.addEventListener) sc.addEventListener("click", function h(e){
    const t = e.target && e.target.closest ? e.target : null; if(!t) return;
    const g = t.closest("[data-hxpk-g]"); if(g){ grp.v = g.dataset.hxpkG; draw(); return; }
    const cc = t.closest("[data-hxpk-c]"); if(cc){ sc.removeEventListener("click", h); openPicker(m, Number(cc.dataset.hxpkC), save); return; }
    const r = t.closest("[data-hxpk]"); if(!r) return;
    sc.removeEventListener("click", h);
    const to = r.dataset.hxpk === "rest" ? "" : r.dataset.hxpk;
    if(to && !S().byId(to)) return;
    if(c.to !== to){ if(!c.orig) c.orig = c.to || "rest"; c.to = to; c.reason = `Bạn tự chọn (đề xuất ban đầu: ${c.orig === "rest" ? "Nghỉ" : nameOf(c.orig)})`; }
    pr.changes = pr.changes.filter(z=> z.to !== (z.from || "") || (z.to === "" && z.from));
    save(); try{ closeSheet(); }catch(_){}
    try{ if(G.FKCoach && G.FKCoach.open) G.FKCoach.open(); }catch(_){}
  });
}
async function sendPT(m, save){
  try{
    const c = ptData.asStudent[0], S_ = cloud && cloud.social;
    if(!c || !S_ || !S_.sendMessage) throw new Error("Chưa kết nối PT");
    await S_.sendMessage(c.id, { text: X().proposalText(m.hx.p).slice(0, 1500) }, "student");
    m.hx.sent = true; save(); say("Đã gửi đề xuất cho PT của bạn", "send");
    try{ if(G.FKCoach && G.FKCoach.open) G.FKCoach.open(); }catch(_){}
  }catch(e){ say("Chưa gửi được cho PT — " + String(e && e.message || "thử lại sau"), "error"); }
}

/* =====================================================================
   5. THIẾT LẬP HYROX TRONG 60 GIÂY
   ===================================================================== */
const STEPS = ["race", "division", "run", "days", "equip", "target"];
let wz = null;
function draft(){
  const p = H().getProfile();
  return { raceName: p.raceName || (p.raceDate === H().HANOI ? "AIA HYROX Hà Nội" : ""), raceDate: p.raceDate, raceMode: p.raceDate ? (p.raceDate === H().HANOI ? "hanoi" : "other") : "",
    division: p.division, gender: p.gender, fiveKSec: p.fiveKSec || 0, runMode:"5k", runUnknown:false,
    daysPerWeek: p.daysPerWeek || 4, freeDays: p.freeDays.length ? p.freeDays.slice() : [], equip: Object.assign({}, p.equip), targetSec: 0 };
}
function openSetup(){ wz = { i:0, a: draft() }; drawSetup(); }
function stepHTML(){
  const a = wz.a, k = STEPS[wz.i];
  if(k === "race") return `<h2 class="hxsu-q">Bạn sẽ thi giải nào?</h2><p class="small-note">App căn giáo án ngược từ ngày đua: tuần đua là tuần giảm tải.</p>
    <div class="hxsu-opts">
      <button type="button" class="list-item hxsu-opt${a.raceMode === "hanoi" ? " is-on" : ""}" data-su="race:hanoi" aria-pressed="${a.raceMode === "hanoi"}">${ms("flag")}<div class="info"><div class="name">AIA HYROX Hà Nội</div><div class="meta">6–7/3/2027 · lịch dự kiến, hãy kiểm tra lại</div></div>${a.raceMode === "hanoi" ? ms("check_circle") : ""}</button>
      <button type="button" class="list-item hxsu-opt${a.raceMode === "other" ? " is-on" : ""}" data-su="race:other" aria-pressed="${a.raceMode === "other"}">${ms("event")}<div class="info"><div class="name">Giải khác</div><div class="meta">Tự nhập tên và ngày</div></div>${a.raceMode === "other" ? ms("check_circle") : ""}</button>
      ${a.raceMode === "other" ? `<div class="hxsu-in"><input type="text" id="hxsu-rname" class="hx-input" maxlength="60" placeholder="Tên giải (VD: HYROX Bangkok)" value="${esc(a.raceName)}" aria-label="Tên giải"><input type="date" id="hxsu-rdate" class="hx-input" value="${esc(a.raceDate)}" aria-label="Ngày đua"></div>` : ""}
      <button type="button" class="list-item hxsu-opt${a.raceMode === "none" ? " is-on" : ""}" data-su="race:none" aria-pressed="${a.raceMode === "none"}">${ms("schedule")}<div class="info"><div class="name">Chưa đăng ký giải</div><div class="meta">Tập theo giáo án, đặt ngày sau</div></div>${a.raceMode === "none" ? ms("check_circle") : ""}</button></div>`;
  if(k === "division") return `<h2 class="hxsu-q">Bạn thi hạng nào?</h2><p class="small-note">Mức tạ ở mọi buổi tập tự đổi theo hạng.</p>
    <div class="exlib-chips hxsu-chips" role="group" aria-label="Hạng">${H().DIVS.map(d=> `<button type="button" class="pill${a.division === d.id ? " active" : ""}" data-su="div:${d.id}" aria-pressed="${a.division === d.id}">${d.label}</button>`).join("")}</div>
    <div class="exlib-chips hxsu-chips" role="group" aria-label="Giới tính">${H().GENDERS.filter(g=> g.id !== "mixed" || a.division === "doubles").map(g=> `<button type="button" class="pill${a.gender === g.id ? " active" : ""}" data-su="gen:${g.id}" aria-pressed="${a.gender === g.id}">${g.label}</button>`).join("")}</div>
    <div class="hxsu-load">${H().STATIONS.filter(s=> H().stationSpec(s.key, a.division, a.gender === "mixed" ? "male" : a.gender).loadKg).map(s=>{ const sp = H().stationSpec(s.key, a.division, a.gender === "mixed" ? "male" : a.gender); return `<span><small>${esc(sp.nameVi)}</small><b>${esc(sp.loadText.split(" · ")[0])}</b></span>`; }).join("")}</div>`;
  if(k === "run"){
    const v = a.fiveKSec ? (a.runMode === "pace" ? fm(Math.round(a.fiveKSec / 5)) : fm(a.fiveKSec)) : "";
    return `<h2 class="hxsu-q">Bạn chạy 5 km hết bao lâu?</h2><p class="small-note">Chạy chiếm khoảng nửa thời gian thi — đây là số quan trọng nhất cho dự đoán.</p>
      <div class="exlib-chips hxsu-chips" role="group" aria-label="Cách nhập"><button type="button" class="pill${a.runMode === "5k" ? " active" : ""}" data-su="rm:5k">Thời gian 5 km</button><button type="button" class="pill${a.runMode === "pace" ? " active" : ""}" data-su="rm:pace">Pace 1 km</button></div>
      <div class="hxsu-in"><input type="text" inputmode="numeric" id="hxsu-run" class="hx-input hxsu-big" placeholder="${a.runMode === "pace" ? "5:40" : "28:30"}" value="${esc(a.runUnknown ? "" : v)}" aria-label="${a.runMode === "pace" ? "Pace 1 km, phút:giây" : "Thời gian 5 km, phút:giây"}"><span class="hxsu-unit">${a.runMode === "pace" ? "/km" : "phút:giây"}</span></div>
      <button type="button" class="list-item hxsu-opt${a.runUnknown ? " is-on" : ""}" data-su="run:unknown" aria-pressed="${a.runUnknown}">${ms("timer")}<div class="info"><div class="name">Chưa biết</div><div class="meta">App xếp bài kiểm tra 5 km vào buổi chạy đầu tiên</div></div>${a.runUnknown ? ms("check_circle") : ""}</button>`;
  }
  if(k === "days") return `<h2 class="hxsu-q">Mỗi tuần bạn tập mấy buổi?</h2><p class="small-note">Chọn cả những ngày bạn rảnh — app trải buổi cho đều, không để 2 buổi nặng sát nhau nếu được.</p>
    <div class="exlib-chips hxsu-chips" role="group" aria-label="Số buổi mỗi tuần">${[3, 4, 5, 6].map(n=> `<button type="button" class="pill${a.daysPerWeek === n ? " active" : ""}" data-su="n:${n}" aria-pressed="${a.daysPerWeek === n}">${n} buổi</button>`).join("")}</div>
    <div class="card-title hxsu-sub">Ngày rảnh</div>
    <div class="hxsu-days" role="group" aria-label="Ngày rảnh">${X().DK.map(d=> `<button type="button" class="hxsu-day${a.freeDays.includes(d) ? " on" : ""}" data-su="day:${d}" aria-pressed="${a.freeDays.includes(d)}">${esc(d)}</button>`).join("")}</div>
    <p class="small-note">${a.freeDays.length && a.freeDays.length < a.daysPerWeek ? `Bạn chọn ${a.freeDays.length} ngày rảnh — app xếp ${a.freeDays.length} buổi/tuần.` : a.freeDays.length ? `App xếp vào: ${esc(Object.keys(X().layoutFor(a.daysPerWeek, a.freeDays)).join(", "))}.` : `Không chọn → app tự xếp: ${esc(Object.keys(X().layoutFor(a.daysPerWeek, [])).join(", "))}.`}</p>`;
  if(k === "equip"){
    const gy = G.FKGyms && G.FKGyms.list ? G.FKGyms.list() : [], ag = G.FKGyms && G.FKGyms.active ? G.FKGyms.active() : null;
    return `<h2 class="hxsu-q">Phòng tập của bạn có gì?</h2><p class="small-note">Bỏ chọn máy không có — buổi tập tự đổi sang bài thay thế (giữ cấu trúc và thời lượng).</p>
      ${gy.length ? `<div class="card-title hxsu-sub">Phòng tập</div><div class="exlib-chips hxsu-chips" role="group" aria-label="Phòng tập">${gy.map(g=> `<button type="button" class="pill${ag && ag.id === g.id ? " active" : ""}" data-su="gym:${esc(g.id)}">${esc(g.name)}</button>`).join("")}</div>` : ""}
      <div class="hxsu-eq">${(G.FKHyroxEx ? G.FKHyroxEx.EQUIP : []).map(e=> `<button type="button" class="pill hxsu-eqb${a.equip[e.id] !== false ? " active" : ""}" data-su="eq:${e.id}" aria-pressed="${a.equip[e.id] !== false}">${ms(a.equip[e.id] !== false ? "check" : "close")}${esc(e.label)}</button>`).join("")}</div>
      <button type="button" class="btn btn-outline btn-sm" data-su="eq:none" style="margin-top:10px;">${ms("swap_horiz")}Không có máy nào</button>`;
  }
  if(k === "target"){
    const b = X().band({ prof: profOf(a) });
    const opts = [["Thử thách", roundMin(b.good)], ["Thực tế", roundMin(b.mid)], ["Thoải mái", roundMin(b.tough)]];
    const cur = a.targetSec || opts[1][1];
    return `<h2 class="hxsu-q">Mục tiêu thời gian của bạn?</h2><p class="small-note">Theo câu trả lời của bạn, dự đoán hiện tại: <b>${esc(fm(b.good, true))} – ${esc(fm(b.tough, true))}</b> (giữa ${esc(fm(b.mid, true))}, độ tin cậy ${esc({ low:"thấp", mid:"vừa", high:"cao" }[b.conf])}).</p>
      <div class="hxsu-opts">${opts.map(o=> `<button type="button" class="list-item hxsu-opt${cur === o[1] ? " is-on" : ""}" data-su="tg:${o[1]}" aria-pressed="${cur === o[1]}"><div class="info"><div class="name">${esc(fm(o[1], true))}</div><div class="meta">${esc(o[0])}</div></div>${cur === o[1] ? ms("check_circle") : ""}</button>`).join("")}</div>
      <div class="hxsu-in"><input type="text" inputmode="numeric" id="hxsu-tg" class="hx-input" placeholder="Tự nhập, VD 1:25:00" value="${opts.some(o=> o[1] === cur) ? "" : esc(fm(cur, true))}" aria-label="Thời gian mục tiêu giờ:phút:giây"></div>`;
  }
  return "";
}
function profOf(a){ const o = { division: a.division, gender: a.gender }; if(a.fiveKSec > 0 && !a.runUnknown) o.fiveKSec = a.fiveKSec; else o.fiveKSec = 0; return o; }
function drawSetup(){
  const n = STEPS.length, i = wz.i;
  openSheet(`<div class="hxsu" data-no-back>
    <div class="hxsu-top"><span class="hero-eyebrow">Thiết lập Hyrox · bước ${i + 1}/${n}</span><span class="hxsu-sp"></span>
      <button type="button" class="btn btn-ghost btn-sm" data-su="skip">Bỏ qua</button><button class="icon-btn" data-su="close" aria-label="Đóng thiết lập">${ms("close")}</button></div>
    <div class="hxsu-prog" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${i + 1}" aria-label="Tiến độ thiết lập">${STEPS.map((_, j)=> `<i class="${j <= i ? "on" : ""}"></i>`).join("")}</div>
    <div class="hxsu-body">${stepHTML()}</div>
    <div class="hxsu-foot">${i > 0 ? `<button type="button" class="btn btn-outline" data-su="back">${ms("arrow_back")}Quay lại</button>` : ""}<button type="button" class="btn btn-primary" data-su="next">${i === n - 1 ? "Tạo giáo án" : "Tiếp"}</button></div></div>`);
  const sc = D.getElementById("sheet-content");
  if(sc && sc.addEventListener && !sc.__hxsu){ sc.__hxsu = true; sc.addEventListener("click", onSetupClick); }
}
function readInputs(){
  const a = wz.a, k = STEPS[wz.i], v = id=>{ const el = D.getElementById(id); return el ? String(el.value || "").trim() : ""; };
  if(k === "race" && a.raceMode === "other"){ a.raceName = v("hxsu-rname"); a.raceDate = /^\d{4}-\d{2}-\d{2}$/.test(v("hxsu-rdate")) ? v("hxsu-rdate") : ""; }
  if(k === "run" && !a.runUnknown){ const t = H().parseTime(v("hxsu-run")); if(t > 0){ const s = a.runMode === "pace" ? t * 5 : t; if(s >= 780 && s <= 7200) a.fiveKSec = s; else return "Thời gian chưa hợp lý — nhập phút:giây, ví dụ " + (a.runMode === "pace" ? "5:40" : "28:30") + "."; } }
  if(k === "target"){ const raw = v("hxsu-tg"); if(raw){ const t = /^\d{1,2}:\d{2}$/.test(raw) ? H().parseTime(raw + ":00") : H().parseTime(raw); if(t >= 2400 && t <= 21600) a.targetSec = t; else return "Mục tiêu chưa đúng — nhập giờ:phút:giây, ví dụ 1:25:00."; }
    if(!a.targetSec){ const b = X().band({ prof: profOf(a) }); a.targetSec = roundMin(b.mid); } }
  return "";
}
function onSetupClick(e){
  if(!wz) return;
  const t = e.target && e.target.closest ? e.target.closest("[data-su]") : null; if(!t) return;
  const v = t.dataset.su, i = v.indexOf(":"), k = i < 0 ? v : v.slice(0, i), arg = i < 0 ? "" : v.slice(i + 1), a = wz.a;
  if(k === "close"){ const h = H().store(); if(!h.setup) h.setup = { v:1, at: Date.now(), dismissed:true }; H().save(); wz = null; try{ closeSheet(); }catch(_){} H().rerender(); return; }
  if(k === "skip"){ if(wz.i >= STEPS.length - 1) return finish(); wz.i++; return drawSetup(); }
  if(k === "back"){ readInputs(); wz.i = Math.max(0, wz.i - 1); return drawSetup(); }
  if(k === "next"){ const err = readInputs(); if(err){ say(err, "error"); return; } if(wz.i >= STEPS.length - 1) return finish(); wz.i++; return drawSetup(); }
  readInputs();
  if(k === "race"){ a.raceMode = arg; if(arg === "hanoi"){ a.raceDate = H().HANOI; a.raceName = "AIA HYROX Hà Nội"; } else if(arg === "none"){ a.raceDate = ""; a.raceName = ""; } else if(a.raceName === "AIA HYROX Hà Nội"){ a.raceName = ""; a.raceDate = ""; } }
  else if(k === "div"){ a.division = arg; if(arg !== "doubles" && a.gender === "mixed") a.gender = "male"; }
  else if(k === "gen") a.gender = arg;
  else if(k === "rm") a.runMode = arg;
  else if(k === "run") a.runUnknown = !a.runUnknown;
  else if(k === "n") a.daysPerWeek = Number(arg);
  else if(k === "day"){ const j = a.freeDays.indexOf(arg); if(j >= 0) a.freeDays.splice(j, 1); else a.freeDays.push(arg); }
  else if(k === "eq"){ if(arg === "none") Object.keys(a.equip).forEach(z=> a.equip[z] = false); else a.equip[arg] = a.equip[arg] === false; }
  else if(k === "gym"){ try{ if(state.gyms){ state.gyms.active = arg; } const h = H().store(); const ge = h.gymEquip && h.gymEquip[arg]; if(ge){ const E = {}; Object.keys(a.equip).forEach(z=> E[z] = ge[z] !== false); a.equip = E; } }catch(_){} }
  else if(k === "tg") a.targetSec = Number(arg);
  drawSetup();
}
function finish(){
  const a = wz.a;
  const r = X().finishSetup({ raceName: a.raceMode === "none" ? "" : a.raceName, raceDate: a.raceMode ? a.raceDate : undefined, division: a.division, gender: a.gender,
    fiveKSec: a.runUnknown ? 0 : a.fiveKSec, runUnknown: a.runUnknown, daysPerWeek: a.daysPerWeek, freeDays: a.freeDays, equip: a.equip, targetSec: a.targetSec });
  wz = null;
  try{ if(typeof fkTrack === "function") fkTrack("hyrox_setup_done", { tpl: r.tplId, days: Object.keys(r.layout).length }); }catch(e){}
  drawDone(r);
}
function drawDone(r){
  const pl = r.plan, W = X().weekInfo(pl), b = X().band(), p = H().getProfile(), left = X().weeksLeft(p.raceDate);
  openSheet(`<div class="hxsu" data-no-back>
    <div class="hxsu-top"><span class="hero-eyebrow">Thiết lập xong</span><span class="hxsu-sp"></span><button class="icon-btn" data-su2="close" aria-label="Đóng">${ms("close")}</button></div>
    <h2 class="hxsu-q">${esc(pl.name)}</h2>
    <p class="small-note">${p.raceDate ? `Căn tới ${esc(p.raceName || "ngày đua")} · ${esc(X().dmy(p.raceDate))}${left != null && left >= 0 ? ` · còn ${left} tuần` : ""}` : "Chưa đặt ngày đua — giáo án tính từ hôm nay"} · ${Object.keys(r.layout).length} buổi/tuần (${esc(Object.keys(r.layout).join(", "))})</p>
    ${W && W.prep ? `<p class="small-note hxsu-prep">${ms("info")}Giáo án dài ${W.weeks} tuần, còn ${left} tuần tới ngày đua → ${W.prep} tuần chuẩn bị trước (tập như tuần 1 · nền); tuần 1/${W.weeks} bắt đầu ${esc(X().dmy(W.startMon))}, tuần ${W.weeks} là tuần đua.</p>` : ""}
    <div class="hxsu-band"><div class="hxb-h"><span class="hxb-t">Dự đoán về đích</span><span class="hxb-conf ${CONF_CLS[b.conf]}">Độ tin cậy ${esc({ low:"thấp", mid:"vừa", high:"cao" }[b.conf])}</span></div>
      <div class="hxb-mid"><b>${esc(fm(b.good, true))} – ${esc(fm(b.tough, true))}</b><small>giữa ${esc(fm(b.mid, true))} · mục tiêu ${esc(fm(p.targetSec, true))}</small></div>${barHTML(b, true)}</div>
    ${r.test ? `<p class="small-note hxsu-test">${ms("timer")}${esc(X().DL[r.test])}: bài kiểm tra 5 km — để dải dự đoán hẹp lại.</p>` : ""}
    <div class="card-title hxsu-sub">${ms("calendar_month")}${W && W.prep ? "Tuần này · chuẩn bị" : "Tuần đầu tiên"} · ${esc(W ? W.phaseLong : "")}</div>
    <div class="hxw-list">${W ? W.list.map(dayCardHTML).join("") : ""}</div>
    <div class="hxsu-foot"><button type="button" class="btn btn-primary btn-block" data-su2="go">${ms("play_arrow")}${W && W.prep ? "Bắt đầu tuần chuẩn bị" : "Bắt đầu tuần 1"}</button></div></div>`);
  const sc = D.getElementById("sheet-content");
  if(sc && sc.addEventListener) sc.addEventListener("click", function h(e){
    const t = e.target && e.target.closest ? e.target.closest("[data-su2]") : null; if(!t) return;
    sc.removeEventListener("click", h);
    try{ closeSheet(); }catch(_){}
    if(t.dataset.su2 === "go"){ state.selectedDay = typeof todayDayKey === "function" ? todayDayKey() : state.selectedDay; try{ goto("workout"); }catch(_){} }
    H().rerender();
  });
  H().rerender();
}
/** lần đầu vào Hyrox (chưa thiết lập, chưa có dữ liệu Hyrox) → mở thiết lập sau khi trang chủ vẽ xong (1,2 s; không mở chồng lên sheet / màn chơi khác) */
let autoT = 0;
function needsSetup(){
  const h = H().store(), p = H().getProfile();
  return !h.setup && !p.raceDate && !Object.keys(p.stationPB).length && !(h.runPaceSec > 0) && !(Array.isArray(state.sessions) && state.sessions.some(s=> s && s.sport === "hyrox"));
}
/* v115 (QA Q1): lớp phủ toàn màn còn mở (màn "Kế hoạch đã sẵn sàng", onboarding, đăng nhập, bảng chọn bộ môn, sheet khác) → CHỜ rồi thử lại
   (trước: mở luôn → tờ thiết lập nằm dưới màn kế hoạch z 105 và bị inert = kẹt; hoặc bỏ hẳn nếu đang có sheet). Tối đa ~60 s. */
function setupBlocked(){
  try{
    if(typeof G.fkOverlayBusy === "function"){ if(G.fkOverlayBusy()) return true; }
    else { const bd = D.getElementById("sheet-backdrop"); if(bd && bd.classList.contains("open")) return true; }
    if((G.FKHyroxWorkout && G.FKHyroxWorkout.isOpen && G.FKHyroxWorkout.isOpen()) || (G.FKHyroxRace && G.FKHyroxRace.isOpen && G.FKHyroxRace.isOpen())) return true;
  }catch(e){}
  return false;
}
function autoSetup(){
  if(autoT || !needsSetup()) return;
  let tries = 0;
  const tick = ()=>{ autoT = 0;
    try{ if(!H().active() || !state.onboarded || !needsSetup()) return;
      if(setupBlocked()){ if(++tries < 75) autoT = setTimeout(tick, 800); return; }
      openSetup(); }catch(e){} };
  autoT = setTimeout(tick, 1200);
}
function setupPromptHTML(){
  const h = H().store(); if(h.setup && h.setup.done) return "";
  return `<div class="hxsu-prompt">${ms("bolt")}<div><b>Thiết lập Hyrox trong 60 giây</b><small>6 câu hỏi → giáo án theo ngày đua + dự đoán của bạn</small></div><button type="button" class="btn btn-primary btn-sm" data-hx-act="setup">Bắt đầu</button></div>`;
}

G.FKHyroxP0UI = { bandHTML, barHTML, openWhy, weekHTML, weekFullHTML, dayCardHTML, stripHTML, mountWorkout, clear, onWeekClick, tickDay, missHTML, openReshuffle, keepAsIs,
  cardHTML, processReply, localReply, onCard, openPicker, openVideos, openSetup, autoSetup, needsSetup, setupPromptHTML, undoBar, _setupBlocked: setupBlocked, _undoEl: ()=> undoEl, _wz: ()=> wz, _setupClick: onSetupClick, _undoMap: undoMap };
})(typeof window !== "undefined" ? window : globalThis);
