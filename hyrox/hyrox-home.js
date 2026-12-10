/* =========================================================================
   TapEasy · HYROX — trang chủ, kho bài tập, PB, cài đặt (hyrox/hyrox-home.js) · 23/11/2026 · CHỈ nạp khi bộ môn = hyrox
   - Trang chủ (docs/HYROX-INTEGRATION.md §4): vẽ SAU trang chủ của Gym (giữ lời chào, dải tuần, "Buổi hôm nay" theo giáo án Hyrox,
     thẻ InBody nguyên bản); thêm thẻ ngày đua + mục tiêu/dự đoán, nút "Mô phỏng race", pace 1 km + lưới PB 8 trạm, mục "Sắp ra mắt" (đồng hồ).
     Thẻ riêng của Gym (calo/nước/ngủ, khám phá, nhắc nhở…) ẩn bằng CSS khi html[data-hx-on].
   - Kho bài (FKHyroxLib): cùng khung, cùng thẻ hàng, cùng màn chi tiết của Gym (openLibDetail) — chỉ đổi dữ liệu.
   - Không timer, không listener toàn cục: trình nghe gắn trên chính phần tử vừa vẽ.
   ========================================================================= */
(function(G){
"use strict";
const D = document;
const H = ()=> G.FKHyrox, esc = s=> H()._esc(s);
const dm = d=> d && d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}` : "";
const dmy = d=> d && d.length >= 10 ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "";
const SOON = [
  ["watch", "Kết nối đồng hồ", "Apple Watch · Garmin · Wear OS"],
  ["heart", "Nhịp tim trực tiếp & vùng nhịp tim", "Hiện ngay trong buổi tập và màn mô phỏng race"],
  ["pace",  "Tự phát hiện xong 1 km", "Đồng hồ đo quãng, app tự chuyển chặng"],
  ["watch", "Bấm \"xong chặng\" từ cổ tay", "Không cần chạm điện thoại giữa race"],
  ["sync",  "Đồng bộ buổi tập từ đồng hồ", "Buổi chạy, split và nhịp tim về nhật ký"],
  ["heart", "HRV & mức hồi phục", "Gợi ý giảm tải khi cơ thể chưa sẵn sàng"]
];
function soonHTML(){
  return `<div class="card-title" style="justify-content:space-between;"><span style="display:flex;align-items:center;gap:8px;">${H().icon("watch")}Đồng hồ & nhịp tim</span><span class="soon-badge">Sắp ra mắt</span></div>
    <p class="small-note" style="margin:-2px 0 6px;">TapEasy chưa kết nối đồng hồ. Các mục dưới đây sẽ mở khi tích hợp xong — hiện app đo bằng điện thoại và thao tác tay.</p>
    <div class="hx-soon-list">${SOON.map(s=> `<div class="hx-soon-row" aria-disabled="true">${H().icon(s[0])}<div><b>${esc(s[1])}</b><small>${esc(s[2])}</small></div><span class="soon-badge">Sắp ra mắt</span></div>`).join("")}</div>`;
}
function topHTML(){
  const p = H().getProfile(), d = H().daysToRace(), pr = H().predict(), h = H().store();
  const count = !p.raceDate ? "" : d > 0 ? `<b class="hx-big">${d}</b><span>ngày nữa</span>` : d === 0 ? `<b class="hx-big">Hôm nay</b><span>ngày đua</span>` : `<b class="hx-big">Đã đua</b><span>${-d} ngày trước</span>`;
  const delta = pr.sec ? pr.sec - p.targetSec : 0;
  return `${G.FKHyroxP0UI ? G.FKHyroxP0UI.setupPromptHTML() : ""}<div class="hx-top-h"><span class="hero-eyebrow">HYROX · ${esc(H().divisionLabel(p.division, p.gender).toUpperCase())}</span>
      <button type="button" class="hx-edit" data-hx-act="settings" aria-label="Cài đặt Hyrox: hạng thi, ngày đua, mục tiêu"><span class="material-symbols-rounded" aria-hidden="true">edit</span>Sửa</button></div>
    ${p.raceDate ? `<div class="hx-count"><div class="hx-count-n">${count}</div><div class="hx-count-d"><span class="material-symbols-rounded" aria-hidden="true">event</span>Ngày đua ${esc(dmy(p.raceDate))}</div></div>`
      : `<div class="hx-count"><div class="hx-count-n"><b class="hx-big sm">Chưa đặt ngày đua</b></div>
          <div class="hx-count-d">Nhập ngày đua để app đếm ngược.</div>
          <div class="chip-row" style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" data-hx-act="settings"><span class="material-symbols-rounded" aria-hidden="true">event</span>Đặt ngày đua</button>
          <button type="button" class="btn btn-outline btn-sm" data-hx-act="hanoi">Gợi ý: Hà Nội 6–7/3/2027</button></div></div>`}
    ${G.FKHyroxP0UI ? G.FKHyroxP0UI.bandHTML() : `<div class="hx-goal">
      <div class="stat-box"><div class="num">${esc(H().fmtSec(p.targetSec, true))}</div><div class="cap">Mục tiêu</div></div>
      <div class="stat-box"><div class="num">${pr.sec ? "~" + esc(H().fmtSec(pr.sec, true)) : "–"}</div><div class="cap">${pr.sec ? `Dự đoán · ${delta <= 0 ? "nhanh hơn " : "chậm hơn "}${esc(H().fmtSec(Math.abs(delta) || 1))}` : pr.need === "pace" ? "Dự đoán · cần pace 1 km" : `Dự đoán · cần ${4 - pr.have} PB trạm nữa`}</div></div>
      <div class="stat-box"><div class="num">${h.racePB ? esc(H().fmtSec(h.racePB, true)) : "–"}</div><div class="cap">PB mô phỏng</div></div>
    </div>
    ${pr.sec ? `<p class="small-note" style="margin-top:8px;">Dự đoán là ước tính từ pace 1 km và PB trạm của bạn, chưa phải kết quả thật.</p>` : ""}`}`;
}
function midHTML(){
  const p = H().getProfile(), h = H().store();
  const U = G.FKHyroxP0UI;
  return `${U ? U.missHTML() + U.weekHTML() : ""}${equipRowHTML()}<button type="button" class="btn btn-primary btn-block hx-sim" data-hx-act="race"><span class="material-symbols-rounded" aria-hidden="true">sports_score</span><span><b>Mô phỏng race</b><small>8 km + 8 trạm · ghi split từng chặng</small></span><span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>
    <section class="card hx-pb">
      <div class="card-title" style="justify-content:space-between;"><span style="display:flex;align-items:center;gap:8px;"><span class="material-symbols-rounded">emoji_events</span>Pace & PB từng trạm</span><a data-hx-act="lib" role="button" tabindex="0">Kho bài</a></div>
      <div class="hx-pace" data-hx-act="run" role="button" tabindex="0" aria-label="Pace chạy 1 km gần nhất">${H().icon("pace")}<div><small>Pace 1 km gần nhất</small><b>${p.runPaceSec ? esc(H().fmtSec(p.runPaceSec)) + " /km" : "Chưa có"}</b></div>
        <em>${p.runPaceSec ? esc(dm(h.runPaceDate || "")) : "Ghi 1 buổi chạy 1 km"}</em></div>
      <div class="hx-grid">${H().STATIONS.map(s=>{ const pb = p.stationPB[s.key]; return `<button type="button" class="hx-cell${pb ? " has" : ""}" data-hx-st="${s.key}" aria-label="Trạm ${s.n} ${esc(s.nameVi)}: ${pb ? "PB " + esc(H().fmtSec(pb)) : "chưa có PB"}">
        <i>${String(s.n).padStart(2, "0")}</i>${H().icon(s.key)}<span>${esc(s.nameVi)}</span><b>${pb ? esc(H().fmtSec(pb)) : "–"}</b></button>`; }).join("")}</div>
      <p class="small-note" style="margin-top:8px;">PB = thời gian tốt nhất khi làm đủ cự ly trạm (từ buổi tập hoặc mô phỏng race).</p>
    </section>
    <section class="card hx-soon">${soonHTML()}</section>`;
}
function onHomeClick(e){
  const t = e.target && e.target.closest ? e.target : null; if(!t) return;
  /* P0 (01/12): lịch tuần + băng lỡ buổi (hyrox-p0-ui.js) */
  if(G.FKHyroxP0UI && t.closest("[data-hxw-play],[data-hxw-tick],[data-hxw-sel],[data-hxw-day],[data-hxw-all],[data-hx-miss]")){ G.FKHyroxP0UI.onWeekClick(e); return; }
  const st = t.closest("[data-hx-st]"); if(st){ lib.openStation(st.dataset.hxSt); return; }
  const a = t.closest("[data-hx-act]"); if(!a) return;
  const k = a.dataset.hxAct;
  if(k === "settings") openSettings();
  else if(k === "why"){ if(G.FKHyroxP0UI) G.FKHyroxP0UI.openWhy(); }
  else if(k === "setup"){ if(G.FKHyroxP0UI) G.FKHyroxP0UI.openSetup(); }
  else if(k === "hanoi"){ H().setProfile({ raceDate: H().HANOI }); H().rerender(); try{ toast("Đã đặt ngày đua 06/03/2027 — sửa lại bất cứ lúc nào.", "event"); }catch(_){} }
  else if(k === "race") H().openRace(a);
  else if(k === "equip") openEquip();
  else if(k === "nutri"){ try{ goto("nutrition"); }catch(_){} }
  else if(k === "sched"){ if(G.FKSched) G.FKSched.open(); }
  else if(k === "lib"){ lib.cat = "station"; goto("exlib"); }
  else if(k === "run"){ lib.cat = "run"; goto("exlib"); }
}
let nodes = [];
function clear(){ nodes.forEach(n=>{ try{ if(n.parentNode && n.parentNode.removeChild) n.parentNode.removeChild(n); else if(n.remove) n.remove(); }catch(e){} }); nodes = []; }
function render(){
  const el = D.getElementById("home-content"); if(!el || !H().active()) return;
  clear();
  const mk = (cls, html)=>{ const s = D.createElement("section"); s.className = cls; s.setAttribute("data-home-zone", "primary"); s.innerHTML = html; s.addEventListener("click", onHomeClick); el.appendChild(s); nodes.push(s); return s; };
  mk("card hx-home hx-top", topHTML());
  mk("hx-home hx-mid", midHTML());
  today(el);
  try{ if(typeof teHomeLayout === "function") teHomeLayout(); }catch(e){}
}

/* T2: thẻ "Buổi hôm nay" (của Gym) khi ngày hôm nay trỏ tới một buổi trong kho → nhóm buổi + dải chặng thu nhỏ, nút "Chơi buổi tập"
   (vẫn qua startSession → màn chơi 3D, giữ sàng lọc sức khoẻ). Gym vẽ lại trang chủ bằng innerHTML → không cần dọn. */
function today(el){
  try{
    const S = G.FKHyroxSessions, P = G.FKHyroxPlans, hero = el.querySelector ? el.querySelector(".home-hero") : null;
    if(!S || !P || !hero || !hero.querySelector || hero.querySelector(".hxs-strip")) return;
    const sid = P.sessionOfDay(typeof getActivePlan === "function" ? getActivePlan() : null, todayDayKey()); if(!sid) return;
    const x = S.byId(sid), g = S.groupOf(x.group);
    const eb = hero.querySelector(".hero-eyebrow"); if(eb) eb.textContent = `${eb.textContent} · ${g.label}`;
    const meta = hero.querySelector(".hero-meta");
    if(meta){ const d = D.createElement("div"); d.className = "hxs-home"; d.innerHTML = S.stripHTML(x, { merge:true }); meta.parentNode.insertBefore(d, meta.nextSibling); }
    const b = hero.querySelector("#home-start-session");
    if(b) b.innerHTML = `<span class="material-symbols-rounded">play_arrow</span>Chơi buổi tập`;
  }catch(e){ try{ console.warn("[hyrox] buổi hôm nay", e); }catch(_){} }
}

/* ---- W1 (09/12/2026): "Dụng cụ của tôi" — hồ sơ dụng cụ sẵn (phòng gym đủ máy / thường / box / ở nhà có tạ đơn / không dụng cụ) + từng món.
   Lưu FKHyrox.setProfile({ equipPreset | equip }) (theo phòng tập nếu dùng gyms.js). Buổi tập Hyrox TỰ đổi bài thiếu dụng cụ (FKHyroxSessions.adapt). ---- */
function equipLabel(){ const E = G.FKHyroxEx; if(!E || !E.presetOf) return ""; const id = E.presetOf(H().equipMap ? H().equipMap() : H().getProfile().equip); const p = (E.PRESETS || []).find(x=> x.id === id); return p ? p.label : "Tự chọn"; }
function equipRowHTML(){
  if(!G.FKHyroxEx || !G.FKHyroxEx.PRESETS) return "";
  const eq = H().equipMap ? H().equipMap() : H().getProfile().equip, miss = Object.keys(eq).filter(k=> eq[k] === false).length;
  return `<button type="button" class="list-item hx-equip-row" data-hx-act="equip"><span class="material-symbols-rounded" aria-hidden="true">fitness_center</span>
    <div class="info"><div class="name">Dụng cụ của tôi · ${esc(equipLabel())}</div><div class="meta">${miss ? `Thiếu ${miss} món — buổi tập tự đổi sang bài tương đương` : "Đủ dụng cụ — tập đúng bài gốc"}</div></div>
    <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>`;
}
function openEquip(){
  const E = G.FKHyroxEx, eq = H().equipMap ? H().equipMap() : H().getProfile().equip, cur = E.presetOf(eq);
  const chip = (id, label)=>{ const on = eq[id] !== false; return `<button type="button" class="pill hx-eqc${on ? " active" : ""}" data-eq="${esc(id)}" aria-pressed="${on}"><span class="material-symbols-rounded" aria-hidden="true">${on ? "check" : "close"}</span>${esc(label)}</button>`; };
  openSheet(`
    <div class="sheet-header"><h3>Dụng cụ của tôi</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <p class="small-note" style="margin:-4px 0 10px;">Buổi tập Hyrox tự đổi bài thiếu dụng cụ sang bài tương đương (giữ cấu trúc, thời lượng). Đổi riêng từng bài: nút <b>Đổi bài</b> ở màn giới thiệu buổi.${G.FKGyms && G.FKGyms.active && G.FKGyms.active() ? " Lưu theo phòng tập đang chọn." : ""}</p>
    <div class="hx-eq-presets">${E.PRESETS.map(p=> `<button type="button" class="list-item hx-eqp${cur === p.id ? " active" : ""}" data-preset="${p.id}" aria-pressed="${cur === p.id}"><div class="info"><div class="name">${esc(p.label)}</div><div class="meta">${esc(p.sub)}</div></div>${cur === p.id ? `<span class="material-symbols-rounded" aria-hidden="true">check_circle</span>` : ""}</button>`).join("")}
      ${cur === "custom" ? `<div class="list-item hx-eqp active"><div class="info"><div class="name">Tự chọn</div><div class="meta">Theo các món bạn đánh dấu bên dưới</div></div><span class="material-symbols-rounded" aria-hidden="true">check_circle</span></div>` : ""}</div>
    <div class="card-title" style="font-size:13px;margin-top:12px;"><span class="material-symbols-rounded">sports_score</span>Máy trạm</div>
    <div class="chip-row hx-eq-chips">${E.EQUIP.map(e=> chip(e.id, e.label)).join("")}</div>
    <div class="card-title" style="font-size:13px;margin-top:12px;"><span class="material-symbols-rounded">fitness_center</span>Dụng cụ nhỏ</div>
    <div class="chip-row hx-eq-chips">${E.KIT.map(e=> chip(e.id, e.label)).join("")}</div>
    <p class="small-note" style="margin-top:10px;">Quy đổi bài thay thế là ước lượng theo thời gian làm việc + RPE 7–8 (không phải chuẩn thi đấu). PB trạm chỉ tính khi làm đúng trạm, đủ cự ly.</p>`);
  const sc = D.getElementById("sheet-content");
  if(sc && sc.addEventListener) sc.addEventListener("click", function onEq(e){
    const t = e.target && e.target.closest ? e.target : null; if(!t) return;
    const pb = t.closest("[data-preset]"), cb = t.closest("[data-eq]");
    if(pb){ H().setProfile({ equipPreset: pb.dataset.preset }); }
    else if(cb){ const m = H().equipMap(), o = {}; o[cb.dataset.eq] = m[cb.dataset.eq] === false; H().setProfile({ equip: o }); }
    else return;
    sc.removeEventListener("click", onEq); H().rerender(); openEquip();
  });
}

/* ---- cài đặt Hyrox: hạng thi, ngày đua, thời gian mục tiêu + mục đồng hồ "Sắp ra mắt" ---- */
function openSettings(){
  const p = H().getProfile();
  openSheet(`
    <div class="sheet-header"><h3>Cài đặt Hyrox</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
    <div class="card-title" style="font-size:13px;"><span class="material-symbols-rounded">flag</span>Hạng thi</div>
    ${G.FKHyroxPlans.divisionChipsHTML()}
    <details class="hx-details" style="margin:10px 0 12px;"><summary>Mức tạ theo hạng đang chọn</summary>${G.FKHyroxPlans.loadTableHTML()}</details>
    <div class="card-title" style="font-size:13px;margin-top:6px;"><span class="material-symbols-rounded">event</span>Ngày đua</div>
    <div class="hx-form-row"><input type="date" id="hx-race-date" class="hx-input" value="${esc(p.raceDate)}" aria-label="Ngày đua"><button type="button" class="btn btn-outline btn-sm" id="hx-date-hanoi">Hà Nội 6/3/2027</button></div>
    <p class="small-note" style="margin-top:4px;">Gợi ý: AIA HYROX Hanoi dự kiến 6–7/3/2027 — hãy kiểm tra lại lịch chính thức.</p>
    <div class="card-title" style="font-size:13px;margin-top:12px;"><span class="material-symbols-rounded">timer</span>Thời gian mục tiêu</div>
    <div class="hx-form-row"><input type="text" inputmode="numeric" id="hx-target" class="hx-input" value="${esc(H().fmtSec(p.targetSec, true))}" placeholder="1:30:00" aria-label="Thời gian mục tiêu, giờ:phút:giây"></div>
    <p class="small-note" style="margin-top:4px;">Tham khảo: Nam Open trung bình ~1:28, Nữ Open ~1:36; lần đầu về đích thường 1:30–2:00.</p>
    <button type="button" class="list-item hx-equip-row" id="hx-equip-open" style="margin-top:12px;"><span class="material-symbols-rounded" aria-hidden="true">fitness_center</span><div class="info"><div class="name">Dụng cụ của tôi</div><div class="meta">${esc(equipLabel())}</div></div><span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>
    <button class="btn btn-primary btn-block" id="hx-save" style="margin-top:14px;">Lưu</button>
    ${G.FKHyroxP0UI ? `<button class="btn btn-outline btn-block" id="hx-resetup" style="margin-top:8px;"><span class="material-symbols-rounded" aria-hidden="true">restart_alt</span>Thiết lập lại (60 giây)</button>` : ""}
    <section class="card hx-soon" style="margin-top:16px;">${soonHTML()}</section>`);
  const g = i=> D.getElementById(i);
  G.FKHyroxPlans.bindDivision(()=>{ H().rerender(); openSettings(); });
  if(g("hx-resetup") && g("hx-resetup").addEventListener) g("hx-resetup").addEventListener("click", ()=>{ if(G.FKHyroxP0UI) G.FKHyroxP0UI.openSetup(); });
  if(g("hx-date-hanoi")) g("hx-date-hanoi").addEventListener("click", ()=>{ g("hx-race-date").value = H().HANOI; });
  if(g("hx-equip-open") && g("hx-equip-open").addEventListener) g("hx-equip-open").addEventListener("click", ()=> openEquip());
  if(g("hx-save")) g("hx-save").addEventListener("click", ()=>{
    const raw = String(g("hx-target").value || "").trim(), t = /^\d{1,2}:\d{2}$/.test(raw) ? H().parseTime(raw + ":00") : H().parseTime(raw);
    if(raw && !(t >= 2400 && t <= 21600)){ toast("Thời gian mục tiêu chưa đúng — nhập dạng giờ:phút:giây, ví dụ 1:30:00.", "error"); return; }
    H().setProfile({ raceDate: String(g("hx-race-date").value || ""), targetSec: t || undefined });
    closeSheet(); H().rerender(); toast("Đã lưu cài đặt Hyrox", "check_circle");
  });
}

/* ---- Tiến độ → Kỷ lục: thẻ PB Hyrox đứng đầu (kỷ lục tạ của bài Fitness dùng chung vẫn ở dưới) ---- */
function recordsHTML(){
  const p = H().getProfile(), h = H().store();
  const races = (Array.isArray(state.sessions) ? state.sessions : []).filter(s=> s && s.sport === "hyrox").slice(-8).reverse();
  return `<div class="card-title"><span class="material-symbols-rounded">sports_score</span>Kỷ lục Hyrox</div>
    <div class="tb-row"><span>Mô phỏng race (đủ 16 chặng)</span><b>${h.racePB ? esc(H().fmtSec(h.racePB, true)) : "–"}</b><small></small></div>
    <div class="tb-row"><span>Pace 1 km gần nhất</span><b>${p.runPaceSec ? esc(H().fmtSec(p.runPaceSec)) + "/km" : "–"}</b><small>${esc(dm(h.runPaceDate || ""))}</small></div>
    ${H().STATIONS.map(s=> `<div class="tb-row"><span>${String(s.n).padStart(2, "0")} · ${esc(s.nameVi)} <em class="hist-mode">${esc(s.value + " " + s.unit)}</em></span><b>${p.stationPB[s.key] ? esc(H().fmtSec(p.stationPB[s.key])) : "–"}</b><small>${esc(dm(h.stationPBDate[s.key] || ""))}</small></div>`).join("")}
    ${races.length ? `<div class="card-title" style="font-size:13px;margin-top:12px;"><span class="material-symbols-rounded">flag</span>Các lần mô phỏng race</div>
      ${races.map(r=> `<div class="tb-row"><span>${esc(dmy(r.date))} · ${esc(H().divisionLabel(r.race && r.race.division, r.race && r.race.gender))}</span><b>${esc(H().fmtSec(r.totalSec, true))}</b><small>${r.partial || (r.race && r.race.partial) ? "dở" : ""}</small></div>`).join("")}` : ""}`;
}
function records(){
  const box = D.getElementById("progress-content"); if(!box || !H().active()) return;
  const c = D.createElement("div"); c.className = "card hx-records"; c.innerHTML = recordsHTML(); nodes.push(c);
  if(box.firstChild && box.insertBefore) box.insertBefore(c, box.firstChild); else box.appendChild(c);
}


/* T5: mục "Không có máy? Thay bằng" của màn chi tiết bài trạm (thừa hưởng màn Gym) + "Thay cho trạm nào" ở bài thay thế */
function altKeyOf(ex){ return ex.st || (ex.id === "hx-tm-push" ? "treadmill_push" : null); }
function altListHTML(ex){
  const E = G.FKHyroxEx, L = E && E.alternativesFor ? E.alternativesFor(altKeyOf(ex)) : []; if(!L.length) return "";
  return `<div class="hx-alts" id="hx-alts"><h5><span class="material-symbols-rounded" aria-hidden="true">swap_horiz</span>Không có máy? Thay bằng</h5>
    ${L.map(a=> `<button type="button" class="list-item hx-alt" onclick="typeof openLibDetail==='function'&&openLibDetail('hx:${esc(a.ex.id)}')" aria-label="Xem bài ${esc(a.ex.name)}">
      <span class="material-symbols-rounded hx-alt-ic" aria-hidden="true">${a.ex.key === "run" ? "directions_run" : "fitness_center"}</span>
      <div class="info"><div class="name">${esc(a.ex.name)}</div><div class="meta">${esc(a.ex.equipment)}</div><div class="hx-alt-conv">${esc(a.conv)}</div></div>
      <span class="material-symbols-rounded" aria-hidden="true">chevron_right</span></button>`).join("")}
    <p class="small-note">Quy đổi là ước lượng theo thời gian làm việc và cảm nhận gắng sức (RPE 7–8) — không phải chuẩn thi đấu. Trong buổi tập, bật "Tôi không có máy" ở màn giới thiệu buổi để app tự đổi.</p></div>`;
}
function altForHTML(ex){
  const E = G.FKHyroxEx; if(!E || !E.ALTS) return "";
  const rows = Object.keys(E.ALTS).map(k=>{ const a = E.ALTS[k].list.find(z=> z.id === ex.id); if(!a) return ""; const st = E.LIST.find(x=> x.st === k) || (k === "treadmill_push" ? E.byId("hx-tm-push") : null);
    const nm = st ? st.name.replace(/\s*\(.*\)$/, "") : (k === "bike" ? "Air bike" : k); return `<li><b>${esc(nm)}:</b> ${esc(a.conv)}</li>`; }).join("");
  return rows ? `<div class="hx-how"><h5>Thay cho (quy đổi ước lượng)</h5><ul>${rows}</ul></div>` : "";
}
/* =========================== KHO BÀI TẬP HYROX =========================== */
const lib = { cat:"all", q:"", _items:null,
  all(){
    if(this._items) return this._items;
    const E = G.FKHyroxEx, out = E.LIST.map(ex=>{ const sp = ex.st ? H().stationSpec(ex.st) : null;
      return { key:"hx:" + ex.id, src:"hyrox", id: ex.id, hx: ex, name: ex.name, sub:`${ex.muscle} · ${ex.equipment}`, muscleVi: ex.muscle, equip:"other", level:"beginner", img:"",
        guide: ex.guide, sets: ex.sets, reps: ex.reps, restSec: ex.restSec, groups:[ex.cat], n: sp ? sp.n : 0 }; });
    let gym = []; try{ gym = (typeof libBuiltinItems === "function" ? libBuiltinItems() : []).filter(x=> E.GYM_REFS.includes(x.id)).sort((a, b)=> E.GYM_REFS.indexOf(a.id) - E.GYM_REFS.indexOf(b.id)); }catch(e){}
    gym.forEach(x=>{ x.groups = ["strength"]; });
    return (this._items = out.concat(gym));
  },
  items(g){ const a = this.all(); return g ? a.filter(x=> x.groups.includes(g)) : a; },
  fold(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase(); },
  list(){ const q = this.fold(this.q).trim(); return this.items(this.cat === "all" ? null : this.cat).filter(x=> !q || this.fold(x.name + " " + x.sub).includes(q)); },
  thumb(x){
    if(x.src !== "hyrox") return typeof libThumbHTML === "function" ? libThumbHTML(x) : "";
    /* M (01/12): ảnh bìa THẬT qua hàm ảnh chung (exdb.js fkThumbFor → 3D TapEasy của chính bài / ảnh đúng bài); không có → ô icon trạm như cũ */
    try{ if(typeof fkThumbFor === "function" && typeof fkThumbHTML === "function"){ const t = fkThumbFor(H().makeItem(x.id)); if(t && t.kind !== "neutral") return fkThumbHTML(t, { cls:"thumb hx-thumb-img", w:56, h:56, alt:"" }); } }catch(e){}
    return `<div class="thumb hx-thumb${x.hx.st ? " st" : ""}">${x.hx.st ? H().icon(x.hx.st) + `<i>${String(x.n).padStart(2, "0")}</i>` : x.hx.cat === "run" ? `<span class="material-symbols-rounded">directions_run</span>` : x.hx.cat === "alt" ? `<span class="material-symbols-rounded">swap_horiz</span>` : `<span class="material-symbols-rounded">bolt</span>`}</div>`;
  },
  row(x){
    const sp = x.hx && x.hx.st ? H().stationSpec(x.hx.st) : null;
    const tags = x.src !== "hyrox" ? `<span class="tg fk">Bài chuẩn Fitness</span>` : sp ? `<span class="tg hx">Trạm ${String(sp.n).padStart(2, "0")}</span><span class="tg">${esc(sp.value + " " + sp.unit)}</span>${sp.loadKg ? `<span class="tg">${esc(sp.loadText.split(" · ")[0].replace(" (cả xe)", ""))}</span>` : ""}`
      : `<span class="tg hx">${x.hx.cat === "run" ? "Chạy" : x.hx.cat === "alt" ? "Không có máy" : "Bổ trợ"}</span><span class="tg">${esc(x.sets + " × " + x.reps)}</span>`;
    return `<div class="list-item exlib-row" data-hx-ex="${esc(x.key)}" role="button" tabindex="0">${this.thumb(x)}
      <div class="info"><div class="name">${esc(x.name)}</div><div class="meta">${esc(x.sub)}</div><div class="exlib-tags">${tags}</div></div>
      <button type="button" class="nu-mini" data-hx-add="${esc(x.key)}" aria-label="Thêm ${esc(x.name)} vào giáo án"><span class="material-symbols-rounded">add</span></button></div>`;
  },
  bodyHTML(){
    const E = G.FKHyroxEx, L = this.list(), p = H().getProfile();
    if(!L.length) return `<p class="empty-hint">Không có bài phù hợp. Thử tên tiếng Anh (VD: "sled", "row", "squat").</p>`;
    const cats = this.cat === "all" && !this.q.trim() ? E.CATS : [null];
    const head = this.cat === "all" && !this.q.trim() ? `<div class="exlib-hero"><div class="hero-eyebrow">${this.all().length} bài · ${E.CATS.length} nhóm · hạng ${esc(H().divisionLabel(p.division, p.gender))}</div><h2 style="font-size:26px;margin-top:4px;">8 trạm, chạy<br>và bài bổ trợ</h2></div>` : `<div class="small-note exlib-count" style="margin:2px 2px 0;">${L.length} bài</div>`;
    return head + cats.map(c=>{ const rows = c ? L.filter(x=> x.groups.includes(c.id)) : L; if(!rows.length) return "";
      return `${c ? `<div class="section-title hx-sec"><h3><span class="material-symbols-rounded" aria-hidden="true">${c.icon}</span>${esc(c.label)}</h3><small>${esc(c.sub)}</small></div>` : ""}<div class="exlib-list">${rows.map(x=> this.row(x)).join("")}</div>`; }).join("")
      + `<p class="small-note" style="text-align:center;margin-top:6px;">Ảnh bìa và clip minh hoạ 3D do TapEasy dựng. Bài chưa có video YouTube đã xác minh sẽ hiện nút tìm theo tên tiếng Anh.</p>`;
  },
  chipsHTML(){ const E = G.FKHyroxEx; return [{ id:"all", label:"Tất cả" }].concat(E.CATS).map(c=> `<button type="button" class="pill ${this.cat === c.id ? "active" : ""}" data-hx-cat="${c.id}" aria-pressed="${this.cat === c.id}">${esc(c.label)}</button>`).join(""); },
  render(){
    const el = D.getElementById("exlib-content"); if(!el) return;
    const t = D.getElementById("exlib-title"); if(t) t.textContent = "Kho bài tập Hyrox";
    el.innerHTML = `<div class="search-box"><span class="material-symbols-rounded" style="color:var(--text-dim);">search</span>
        <input id="hx-lib-q" value="${esc(this.q)}" placeholder="Tìm: sled, chèo, wall ball, squat…" autocomplete="off" enterkeyhint="search" aria-label="Tìm bài tập Hyrox"></div>
      <div class="exlib-chips" id="hx-lib-chips" role="group" aria-label="Nhóm bài">${this.chipsHTML()}</div>
      <div id="hx-lib-body">${this.bodyHTML()}</div>`;
    if(!el.dataset.hxBound){ el.dataset.hxBound = "1";
      el.addEventListener("click", e=>{ if(!H().active()) return; const x = e.target && e.target.closest ? e.target : null; if(!x) return;
        const add = x.closest("[data-hx-add]"); if(add){ e.stopPropagation(); openAddToPlan(add.dataset.hxAdd); return; }
        const row = x.closest("[data-hx-ex]"); if(row){ openLibDetail(row.dataset.hxEx); return; }
        const c = x.closest("[data-hx-cat]"); if(c){ lib.cat = c.dataset.hxCat; lib.refresh(); } });
      el.addEventListener("input", e=>{ if(!H().active() || !e.target || e.target.id !== "hx-lib-q") return; lib.q = String(e.target.value || "").slice(0, 60); lib.refresh(true); });
    }
  },
  refresh(bodyOnly){ const b = D.getElementById("hx-lib-body"), c = D.getElementById("hx-lib-chips"); if(b) b.innerHTML = this.bodyHTML(); if(c && !bodyOnly) c.innerHTML = this.chipsHTML(); },
  openStation(key){ const ex = G.FKHyroxEx.LIST.find(x=> x.st === key); if(ex && typeof openLibDetail === "function") openLibDetail("hx:" + ex.id); },
  /* 3 tab của màn chi tiết Gym (Hướng dẫn · Phân tích · Lịch sử) với nội dung Hyrox: chuẩn thi đấu, mức tạ theo hạng, bài thay thế, PB, nhật ký m / thời gian / kg */
  tabsHTML(x){
    const ex = x.hx, sp = ex.st ? H().stationSpec(ex.st) : null, p = H().getProfile(), h = H().store();
    const L = (Array.isArray(h.log[ex.id]) ? h.log[ex.id] : []).filter(e=> e && Array.isArray(e.sets));
    const pb = sp ? p.stationPB[sp.key] : (ex.run === "1k" ? p.runPaceSec : 0);
    const times = L.map(e=> Math.min.apply(null, e.sets.map(s=> s.sec > 0 ? s.sec : Infinity))).filter(Number.isFinite);
    const sents = String(ex.guide || "").split(/(?<=[.!?])\s+/).filter(Boolean);
    /* M (01/12): bài không có clip 3D TapEasy nhưng có ẢNH đúng bài (ảnh 3D tĩnh / bài Gym cùng bài / free-exercise-db) → ảnh bìa đầu tab Hướng dẫn
       (bài có clip: khung video đầu màn đã có ảnh bìa + clip) */
    let cover = "";
    try{ const it = H().makeItem(ex.id), o = typeof fkOwn3D === "function" ? fkOwn3D(it) : null, t = typeof fkThumbFor === "function" ? fkThumbFor(it) : null;
      if(!(o && o.mp4) && t && t.kind !== "neutral" && t.src) cover = `<div class="ld-media hx-cover"><img class="ld-img ld-art" src="${esc(t.src)}" alt="${esc(x.name)} — ảnh minh hoạ" decoding="async" onerror="this.parentNode.remove()"><span>${t.kind === "tapeasy3d" ? "Minh hoạ 3D TapEasy" : "Ảnh minh hoạ"}</span></div>`; }catch(e){}
    const guide = `${cover}
      <div class="ld-mg">${String(ex.muscle).split("/").map((g, i)=> `<span class="ld-mg-chip${i ? "" : " main"}"><i></i>${esc(g.trim())}<small>${i ? "Phụ" : "Chính"}</small></span>`).join("")}</div>
      <div class="chip-row" style="margin:10px 0;"><span class="pill">${esc(ex.equipment)}</span>${sp ? `<span class="pill hot">Trạm ${String(sp.n).padStart(2, "0")} / 08</span><span class="pill">Hạng ${esc(H().divisionLabel(p.division, p.gender))}</span>` : ""}</div>
      <div class="stat-grid">${sp ? `<div class="stat-box"><div class="num">${esc(sp.value + " " + sp.unit)}</div><div class="cap">Cự ly thi đấu</div></div><div class="stat-box"><div class="num hx-num-sm">${esc(sp.loadText.split(" · ")[0])}</div><div class="cap">Mức tạ</div></div><div class="stat-box"><div class="num">${pb ? esc(H().fmtSec(pb)) : "–"}</div><div class="cap">PB của bạn</div></div>`
        : `<div class="stat-box"><div class="num">${esc(String(ex.sets))}</div><div class="cap">Hiệp</div></div><div class="stat-box"><div class="num hx-num-sm">${esc(String(ex.reps))}</div><div class="cap">Mục tiêu</div></div><div class="stat-box"><div class="num">${ex.restSec ? esc(String(ex.restSec)) + "s" : "–"}</div><div class="cap">Nghỉ</div></div>`}</div>
      <div class="ld-guide">
        ${sents.length > 1 ? `<div><h5>Tư thế chuẩn bị</h5><p>${esc(sents[0])}</p></div>` : ""}
        <div><h5>Khi thực hiện</h5><p>${esc(sents.length > 1 ? sents.slice(1).join(" ") : sents[0] || "")}</p></div>
        ${G.FKHyroxEx.proSectionsHTML(ex)}
        ${ex.cat === "alt" ? altForHTML(ex) : ""}
        ${ex.alternatives && ex.alternatives.length ? altListHTML(ex) : (ex.alt ? `<div><h5>Phòng tập thiếu dụng cụ</h5><p>${esc(ex.alt)}</p></div>` : "")}
      </div>
      ${typeof FKYT === "object" && FKYT && FKYT.button ? `<div style="margin-top:12px;">${(()=>{ try{ const k = FKYT.exKeyOf && FKYT.exKeyOf(H().makeItem(ex.id), x.name); return (k && FKYT.stripHTML && FKYT.stripHTML(k, x.name)) || FKYT.button(x.name); }catch(e){ return FKYT.button(x.name); } })()}</div>` : ""}`;
    const ana = L.length || pb ? `
      <div class="stat-grid"><div class="stat-box"><div class="num">${pb ? esc(H().fmtSec(pb)) : "–"}</div><div class="cap">${ex.run ? "Pace gần nhất" : "PB"}</div></div><div class="stat-box"><div class="num">${times.length ? esc(H().fmtSec(times[times.length - 1])) : "–"}</div><div class="cap">Lần gần nhất</div></div><div class="stat-box"><div class="num">${L.length}</div><div class="cap">Buổi đã ghi</div></div></div>
      ${times.length >= 2 && typeof sparkSVG === "function" ? `<div class="card-title" style="font-size:13px;margin-top:10px;">Thời gian qua các buổi (thấp hơn = nhanh hơn)</div>${sparkSVG(times)}` : ""}`
      : `<p class="empty-hint">Chưa có dữ liệu — tập bài này và ghi quãng / thời gian${ex.fields.includes("kg") ? " / kg" : ""} để app tính PB và xu hướng.</p>`;
    const hist = L.length ? L.slice(-15).reverse().map(e=> `<div class="ld-hist"><span>${esc(dm(e.date))}</span><b>${e.sets.map(s=> esc(H().setTxt(s))).join(" | ")}</b><small></small></div>`).join("") : `<p class="empty-hint">Chưa có buổi nào cho bài này.</p>`;
    return `<div class="ld-tabs" role="tablist">
        <button class="ld-tab active" data-ld-tab="guide" role="tab" aria-selected="true">Hướng dẫn</button>
        <button class="ld-tab" data-ld-tab="ana" role="tab" aria-selected="false">Phân tích</button>
        <button class="ld-tab" data-ld-tab="hist" role="tab" aria-selected="false">Lịch sử${L.length ? ` <em>${L.length}</em>` : ""}</button></div>
      <div class="ld-pane" data-ld-pane="guide">${guide}</div><div class="ld-pane" data-ld-pane="ana" hidden>${ana}</div><div class="ld-pane" data-ld-pane="hist" hidden>${hist}</div>`;
  },
  addToPlan(key){
    const x = this.all().find(i=> i.key === key), plan = getActivePlan(); if(!x || !plan) return;
    openSheet(`<div class="sheet-header"><h3>Thêm vào ngày nào?</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
      <p class="small-note" style="margin-bottom:10px;">"${esc(x.name)}" → giáo án <b>${esc(plan.name)}</b></p>
      <div class="atp-grid">${DAY_KEYS.map(k=>{ const d = plan.days[k]; return `<button class="atp-day ${k === todayDayKey() ? "today" : ""}" data-day="${k}"><b>${esc(DAY_LABELS[k])}</b><small>${esc(d.title)}</small><i>${d.items.length} bài</i></button>`; }).join("")}</div>`);
    (D.querySelectorAll ? Array.from(D.querySelectorAll("#sheet-content [data-day]")) : []).forEach(b=> b.addEventListener("click", ()=>{
      const k = b.dataset.day, day = plan.days[k], it = H().makeItem(x.id); if(!it) return;
      day.items.push(it); if(day.title === "Chưa đặt tên" || /nghỉ/i.test(day.title)) day.title = x.name.replace(/\s*\(.*\)$/, "");
      saveState(); closeSheet(); renderWorkoutScreen(); toast(`Đã thêm vào ${DAY_LABELS[k]} · ${day.items.length} bài`, "check_circle");
    }));
  }
};
G.FKHyroxLib = lib;
G.FKHyroxHome = { render, clear, records, openSettings, openEquip, equipRowHTML, topHTML, midHTML, soonHTML, recordsHTML, SOON, altListHTML, altForHTML, detailHTML: id=>{ const x = lib.all().find(i=> i.key === "hx:" + id); return x ? lib.tabsHTML(x) : ""; } };
})(typeof window !== "undefined" ? window : globalThis);
