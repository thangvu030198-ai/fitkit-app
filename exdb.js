/* =========================================================================
   TapEasy — Thư viện 800+ bài tập (free-exercise-db, giấy phép Unlicense /
   Public Domain — dùng thương mại thoải mái).
   Nguồn: https://github.com/yuhonas/free-exercise-db

   - Bản build app (GitHub Actions) tải sẵn file vào vendor/exercises.json
     → dùng được không cần mạng (trừ ảnh minh hoạ).
   - Khi chạy web/thử nghiệm mà chưa có file đó → tải trực tiếp từ GitHub.
   ========================================================================= */
const EXDB_REMOTE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";
const EXDB_IMG_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/";

const EXDB_MUSCLE_VI = {
  abdominals:"Bụng", abductors:"Đùi ngoài", adductors:"Đùi trong", biceps:"Tay trước", calves:"Bắp chân",
  chest:"Ngực", forearms:"Cẳng tay", glutes:"Mông", hamstrings:"Đùi sau", lats:"Xô (lưng rộng)",
  "lower back":"Lưng dưới", "middle back":"Lưng giữa", neck:"Cổ", quadriceps:"Đùi trước",
  shoulders:"Vai", traps:"Cầu vai", triceps:"Tay sau",
};
const EXDB_EQUIP_VI = {
  barbell:"Tạ đòn", dumbbell:"Tạ đơn", "body only":"Không dụng cụ", machine:"Máy", cable:"Cáp",
  kettlebells:"Tạ ấm", bands:"Dây kháng lực", "medicine ball":"Bóng tạ", "exercise ball":"Bóng tập",
  "foam roll":"Con lăn", "e-z curl bar":"Đòn EZ", other:"Khác",
};
const EXDB_LEVEL_VI = { beginner:"Mới tập", intermediate:"Trung bình", expert:"Nâng cao" };
const EXDB_FILTERS = [
  { id:"all", label:"Tất cả" }, { id:"chest", label:"Ngực" }, { id:"back", label:"Lưng" },
  { id:"shoulders", label:"Vai" }, { id:"arms", label:"Tay" }, { id:"legs", label:"Chân" },
  { id:"abdominals", label:"Bụng" }, { id:"cardio", label:"Cardio" }, { id:"stretching", label:"Giãn cơ" },
];
const EXDB_GROUP = {
  back:["lats","middle back","lower back","traps"], arms:["biceps","triceps","forearms"],
  legs:["quadriceps","hamstrings","glutes","calves","adductors","abductors"],
};

let _exdbCache = null, _exdbLoading = null;
function exdbLoad(){
  if(_exdbCache) return Promise.resolve(_exdbCache);
  if(_exdbLoading) return _exdbLoading;
  _exdbLoading = (async ()=>{
    /* 20/11: bản web (tapeasy.app) không có vendor/ → bỏ qua để khỏi 404 + 1 vòng mạng thừa; bản app (Capacitor) vẫn đọc file đóng gói sẵn */
    const web = (()=>{ try{ return /(^|\.)tapeasy\.app$/.test(location.hostname); }catch(e){ return false; } })();
    for(const url of (web ? [EXDB_REMOTE] : ["vendor/exercises.json", EXDB_REMOTE])){
      try{
        const r = await fetch(url);
        if(!r.ok) continue;
        const data = await r.json();
        if(Array.isArray(data) && data.length){ _exdbCache = data; return data; }
      }catch(e){ /* thử nguồn tiếp theo */ }
    }
    _exdbLoading = null;
    throw new Error("Không tải được thư viện bài tập — kiểm tra kết nối mạng.");
  })();
  return _exdbLoading;
}
/* ---- Nạp lười bản Việt hoá exdb-vi*.js (hợp đồng fkLazy — docs/qa/HANDOFF-ROUND-BRIEF.md) ----
   Có window.fkLazy → chờ fkLazy.load('exdbvi') (ux: nạp tuần tự, nhớ đã nạp, resolve ngay khi dữ liệu có sẵn, lỗi mạng → reject).
   Chưa có fkLazy (thẻ <script> exdb-vi*.js còn trong index.html, bản cũ, môi trường test) → xong ngay.
   Nhớ promise đang chạy; bị reject thì xoá để lần sau "Thử lại" nạp lại. Kết quả: true = đã chờ fkLazy, false = không cần chờ. */
let _exdbViP = null;
function exdbViReady(){
  const W = typeof window !== "undefined" ? window : globalThis;
  const L = W.fkLazy;
  if(!L || typeof L.load !== "function") return Promise.resolve(false);
  if(!_exdbViP){
    _exdbViP = Promise.resolve().then(()=> L.load("exdbvi")).then(()=> true, e=>{ _exdbViP = null; throw e || new Error("Không tải được bản tiếng Việt"); });
  }
  return _exdbViP;
}
function exdbImg(ex, i=0){ return ex.images && ex.images[i] ? EXDB_IMG_BASE + ex.images[i] : ""; }
function exdbMuscleVi(ex){ return (ex.primaryMuscles||[]).map(m=>EXDB_MUSCLE_VI[m]||m).join(", ") || "Toàn thân"; }
function exdbMatches(ex, filter){
  if(filter==="all") return true;
  if(filter==="cardio" || filter==="stretching") return ex.category===filter;
  const muscles = ex.primaryMuscles||[];
  if(EXDB_GROUP[filter]) return muscles.some(m=>EXDB_GROUP[filter].includes(m));
  return muscles.includes(filter);
}
/* Chuyển 1 bài trong thư viện sang dạng dùng trong app */
function exdbToItem(ex){
  const isCardio = ex.category==="cardio", isStretch = ex.category==="stretching";
  return {
    exDbId: ex.id,
    name: ex.name,
    muscle: exdbMuscleVi(ex),
    equipment: EXDB_EQUIP_VI[ex.equipment] || ex.equipment || "—",
    guide: (ex.instructions||[]).join("\n"),
    img: exdbImg(ex, 0),
    sets: isCardio ? 1 : 3,
    reps: isCardio ? "10 phút" : isStretch ? "30 giây" : "10-12",
    restSec: isCardio || isStretch ? 30 : 75,
  };
}

/* Sheet chọn bài: onPick(item) nhận object từ exdbToItem.
   Nếu truyền opts.multi = true → chọn nhiều, onPick nhận mảng. */
function openExDbPicker(onPick, opts={}){
  /* fkLazy: nếu cả lớp Việt hoá (exdb-vi.js) cũng nạp lười và chưa có → nạp rồi gọi lại openExDbPicker toàn cục
     (khi đó đã được exdb-vi.js bọc: tên Việt + tìm không dấu). Lỗi nạp → dùng bảng gốc (tên tiếng Anh) bên dưới. */
  const W = typeof window !== "undefined" ? window : globalThis;
  if(!opts._viTried && !W.exdbVi && W.fkLazy && typeof W.fkLazy.load === "function"){
    const again = ()=>{   // đã đóng sheet / mở sheet khác trong lúc chờ → thôi
      const w = document.getElementById("exdb-vi-wait"), bd = document.getElementById("sheet-backdrop");
      if(w && (!bd || !bd.classList || bd.classList.contains("open"))) openExDbPicker(onPick, Object.assign({}, opts, { _viTried:true }));
    };
    openSheet(`<div class="sheet-header"><h3>Thư viện 800+ bài tập</h3><button class="icon-btn" onclick="closeSheet()" aria-label="Đóng"><span class="material-symbols-rounded">close</span></button></div>
      <p class="empty-hint" id="exdb-vi-wait" role="status">Đang tải thư viện bài tập…</p>`);
    exdbViReady().then(again, e=>{ console.warn("[exdb] exdbvi", e); again(); });
    return;
  }
  let filter = opts._filter || "all", q = opts._q || "", picked = opts._picked || [];
  openSheet(`
    <div class="sheet-header"><h3>Thư viện 800+ bài tập</h3><button class="icon-btn" onclick="closeSheet()"><span class="material-symbols-rounded">close</span></button></div>
    <div class="search-box" style="margin-bottom:10px;"><span class="material-symbols-rounded" style="color:var(--text-dim);">search</span><input type="text" id="exdb-q" value="${escapeHtml(q)}" placeholder="Tìm theo tên tiếng Anh — VD: squat, bench, curl"></div>
    <div class="chip-row" id="exdb-filters" style="flex-wrap:nowrap;overflow-x:auto;margin-bottom:10px;padding-bottom:4px;">
      ${EXDB_FILTERS.map(f=>`<button class="pill ${f.id===filter?'active':''}" data-exf="${f.id}" style="flex-shrink:0;">${f.label}</button>`).join("")}
    </div>
    <div id="exdb-list" style="max-height:48vh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;">
      <p class="empty-hint">Đang tải thư viện bài tập...</p>
    </div>
    ${opts.multi ? `<button class="btn btn-primary btn-block" id="exdb-done" style="margin-top:12px;">Thêm ${picked.length} bài đã chọn</button>` : ""}
    <p class="small-note" style="margin-top:8px;text-align:center;">Dữ liệu: free-exercise-db (Public Domain)</p>
  `);
  /* 20/11 (góp ý người dùng "không hiện hết bài"): trước cắt cứng 80 bài → giờ hiện theo lượt 60 bài, cuộn tới cuối tự nạp thêm
     + dòng "Đang hiện x / tổng"; tìm kiếm chờ 150 ms; chọn nhiều chỉ đổi ô vừa bấm (không vẽ lại cả danh sách → hết giật). */
  const STEP = 60; let shown = STEP, rowsAll = [];
  const rowHTML = ex=>{
      const sel = picked.some(p=>p.exDbId===ex.id);
      return `<div class="list-item" data-exdb="${escapeHtml(ex.id)}" style="cursor:pointer;${sel?'border-color:var(--primary);':''}">
        <img class="thumb" src="${escapeHtml(exdbImg(ex))}" loading="lazy" decoding="async" width="56" height="56" alt="" style="object-fit:cover;background:#fff;" onerror="this.style.visibility='hidden'">
        <div class="info"><div class="name">${escapeHtml(ex.name)}</div><div class="meta">${escapeHtml(exdbMuscleVi(ex))} · ${escapeHtml(EXDB_EQUIP_VI[ex.equipment]||ex.equipment||"—")} · ${escapeHtml(EXDB_LEVEL_VI[ex.level]||"")}</div></div>
        <span class="material-symbols-rounded" data-exdb-info="${escapeHtml(ex.id)}" role="button" aria-label="Xem hướng dẫn ${escapeHtml(ex.name)}" style="color:var(--text-dim);padding:6px;">info</span>
        <span class="material-symbols-rounded exdb-tick" style="color:${sel?'var(--primary)':'var(--text-dim)'};">${sel?'check_circle':'add_circle'}</span>
      </div>`;
  };
  const moreHTML = ()=> shown < rowsAll.length
    ? `<button type="button" class="btn btn-ghost btn-block btn-sm" id="exdb-more">Xem thêm · đang hiện ${shown}/${rowsAll.length} bài</button>`
    : (rowsAll.length > STEP ? `<p class="small-note" style="text-align:center;">Đã hiện đủ ${rowsAll.length} bài</p>` : "");
  const appendMore = ()=>{
    const box = $("#exdb-list"); if(!box) return;
    const from = shown; shown = Math.min(rowsAll.length, shown + STEP);
    const old = box.querySelector("#exdb-more, .small-note"); if(old) old.remove();
    box.insertAdjacentHTML("beforeend", rowsAll.slice(from, shown).map(rowHTML).join("") + moreHTML());
  };
  let wired = false;
  const renderList = (all)=>{
    const ql = q.trim().toLowerCase();
    rowsAll = all.filter(ex=> exdbMatches(ex, filter) && (!ql || ex.name.toLowerCase().includes(ql))); shown = STEP;
    const box = $("#exdb-list"); if(!box) return;
    box.scrollTop = 0;
    box.innerHTML = (rowsAll.slice(0, shown).map(rowHTML).join("") + moreHTML()) || `<p class="empty-hint">Không tìm thấy bài phù hợp.</p>`;
    if(wired) return; wired = true;
    /* uỷ quyền 1 lần cho cả danh sách (trước gắn 160 listener mỗi lần vẽ) */
    box.addEventListener("scroll", ()=>{ if(shown < rowsAll.length && box.scrollTop + box.clientHeight > box.scrollHeight - 300) appendMore(); }, { passive:true });
    box.addEventListener("click", e=>{
      const t = e.target;
      if(t.closest("#exdb-more")){ appendMore(); return; }
      const inf = t.closest("[data-exdb-info]");
      if(inf){ e.stopPropagation(); const ex = all.find(x=>x.id===inf.dataset.exdbInfo); openExDbDetail(ex, ()=> openExDbPicker(onPick, Object.assign({}, opts, { _picked: picked, _filter: filter, _q: q }))); return; }
      const el = t.closest("[data-exdb]"); if(!el) return;
      const ex = all.find(x=>x.id===el.dataset.exdb); if(!ex) return;
      const item = exdbToItem(ex);
      if(!opts.multi){ closeSheet(); onPick(item); return; }
      const i = picked.findIndex(p=>p.exDbId===ex.id);
      if(i>=0) picked.splice(i,1); else picked.push(item);
      const sel = i < 0, tick = el.querySelector(".exdb-tick");
      el.style.borderColor = sel ? "var(--primary)" : "";
      if(tick){ tick.textContent = sel ? "check_circle" : "add_circle"; tick.style.color = sel ? "var(--primary)" : "var(--text-dim)"; }
      $("#exdb-done").textContent = `Thêm ${picked.length} bài đã chọn`;
    });
  };
  exdbLoad().then(all=>{
    renderList(all);
    let tq = 0;
    $("#exdb-q").addEventListener("input", e=>{ q = e.target.value; clearTimeout(tq); tq = setTimeout(()=> renderList(all), 150); });
    $$("[data-exf]").forEach(b=> b.addEventListener("click", ()=>{
      filter = b.dataset.exf; $$("[data-exf]").forEach(x=>x.classList.toggle("active", x===b)); renderList(all);
    }));
    if(opts.multi) $("#exdb-done").addEventListener("click", ()=>{
      if(!picked.length){ toast("Chưa chọn bài nào", "error"); return; }
      closeSheet(); onPick(picked);
    });
  }).catch(err=>{
    const el = $("#exdb-list"); if(el) el.innerHTML = `<p class="empty-hint">${escapeHtml(err.message)}</p>`;
  });
}

function openExDbDetail(ex, onBack){
  let frame = 0;
  openSheet(`
    <div class="sheet-header"><h3 style="font-size:18px;">${escapeHtml(ex.name)}</h3><button class="icon-btn" id="exdb-back" aria-label="Quay lại"><span class="material-symbols-rounded">arrow_back</span></button></div>
    <img id="exdb-anim" src="${escapeHtml(exdbImg(ex,0))}" alt="${escapeHtml(ex.name)} — ảnh kỹ thuật" decoding="async" style="width:100%;max-height:34vh;object-fit:contain;background:#fff;border-radius:14px;">
    <div class="chip-row" style="margin:10px 0;">
      <span class="pill">${escapeHtml(exdbMuscleVi(ex))}</span>
      <span class="pill">${escapeHtml(EXDB_EQUIP_VI[ex.equipment]||ex.equipment||"—")}</span>
      <span class="pill">${escapeHtml(EXDB_LEVEL_VI[ex.level]||ex.level||"")}</span>
    </div>
    <div class="card-title" style="font-size:13px;">Hướng dẫn (tiếng Anh)</div>
    <ol style="padding-left:18px;display:flex;flex-direction:column;gap:6px;font-size:13px;color:var(--text-muted);">
      ${(ex.instructions||[]).map(s=>`<li>${escapeHtml(s)}</li>`).join("")}
    </ol>
  `);
  const timer = setInterval(()=>{
    const img = $("#exdb-anim"); if(!img){ clearInterval(timer); return; }
    frame = (frame+1) % Math.max(1,(ex.images||[]).length); img.src = exdbImg(ex, frame);
  }, 900);
  onSheetCloseHook = ()=> clearInterval(timer);
  $("#exdb-back").addEventListener("click", ()=>{ clearInterval(timer); onSheetCloseHook=null; onBack ? onBack() : closeSheet(); });
}

/* =========================================================================
   ẢNH BÌA ĐÚNG TỪNG BÀI (fkThumb) — 22/11/2026
   Lỗi cũ: 68 bài chuẩn (data.js + templates.js) dùng chung IMG.muscle_<nhóm> → mọi bài "Chân"
   (Leg Extension, Leg Press, Back Squat, Lunge, Calf Raise, Hack/Smith/Front/Goblet Squat, Bulgarian…)
   hiện cùng 1 ảnh người tập goblet squat (people-ai.js đổi ảnh Pexels nhóm cơ → ảnh AI nhóm cơ).
   Nay mỗi bài lấy ảnh theo thứ tự độ chuẩn:
     a) khung hình 3D của chính bài (media/ex3d/<slug>.jpg — poster sẵn của clip 3D, ghép theo id free-exercise-db / core);
     b) (clip hướng dẫn khớp chặt — chỉ dùng ở thẻ giáo án qua item.stock.thumb, sau a/c);
     c) ảnh của chính bài trong free-exercise-db (Public Domain / Unlicense — app đã credit);
     d) không có ảnh đúng → ô minh hoạ trung tính (icon dụng cụ + màu nhóm cơ + chữ viết tắt), KHÔNG dùng ảnh người tập bài khác.
   Bảng EX3D_SLUGS phải khớp media/ex3d/index.json (test 116 + scripts/thumb-audit.js kiểm tra).
   ========================================================================= */
const FK_THUMB_E3_BASE = "https://tapeasy.app/media/ex3d/";
const FK_THUMB_NEUTRAL_DIR = "assets/ex-thumbs/";
/* slug clip 3D → id free-exercise-db (phần tử đầu = bài chính của clip) */
const FK_EX3D_SLUGS = {
    "barbell-curl":["Barbell_Curl","Close-Grip_Standing_Barbell_Curl","Wide-Grip_Standing_Barbell_Curl"],
    "barbell-drag-curl":["Drag_Curl"],
    "barbell-front-chest-squat":["Front_Barbell_Squat","Front_Squat_Clean_Grip"],
    "barbell-lunge":["Barbell_Lunge","Barbell_Walking_Lunge"],
    "barbell-straight-leg-deadlift":["Stiff-Legged_Barbell_Deadlift","Romanian_Deadlift"],
    "barbell-underhand-bent-over-row":["Reverse_Grip_Bent-Over_Rows"],
    "cable-bar-lateral-pulldown-reverse-grip":["Underhand_Cable_Pulldowns"],
    "cable-bar-lateral-pulldown-wide-shoulder-grip":["Wide-Grip_Lat_Pulldown","Full_Range-Of-Motion_Lat_Pulldown"],
    "cable-close-grip-front-lat-pulldown":["Close-Grip_Front_Lat_Pulldown","V-Bar_Pulldown"],
    "cable-lateral-raise":["Cable_Seated_Lateral_Raise"],
    "cable-lying-fly-flat-bench-cable-fly":["Flat_Bench_Cable_Flyes"],
    "cable-one-arm-curl":["Standing_One-Arm_Cable_Curl"],
    "cable-one-arm-lateral-raise":["One-Arm_Side_Laterals","Standing_Low-Pulley_Deltoid_Raise"],
    "cable-standing-fly-crossover-fly":["Cable_Crossover"],
    "cable-standing-one-arm-triceps-extension":["Cable_One_Arm_Tricep_Extension"],
    "cable-straight-arm-pulldown":["Straight-Arm_Pulldown","Rope_Straight-Arm_Pulldown"],
    "cable-straight-back-seated-row-v-grip":["Seated_Cable_Rows"],
    "cable-triceps-pushdown":["Triceps_Pushdown","Triceps_Pushdown_-_V-Bar_Attachment"],
    "cambered-bar-lying-row":["Lying_Cambered_Barbell_Row"],
    "classic-barbell-squat":["Barbell_Squat","Barbell_Full_Squat"],
    "close-feet-leg-press":["Narrow_Stance_Leg_Press"],
    "decline-dumbbell-bench-press-45-degree":["Decline_Dumbbell_Bench_Press"],
    "dumbbell-arnold-press":["Arnold_Dumbbell_Press"],
    "dumbbell-bent-over-row":["One-Arm_Dumbbell_Row"],
    "dumbbell-biceps-curl":["Dumbbell_Bicep_Curl","Dumbbell_Alternate_Bicep_Curl"],
    "dumbbell-close-grip-press":["Close-Grip_Dumbbell_Press","Dumbbell_Bench_Press_with_Neutral_Grip"],
    "dumbbell-cross-body-hammer-curl":["Cross_Body_Hammer_Curl"],
    "dumbbell-deadlift":["Stiff-Legged_Dumbbell_Deadlift"],
    "dumbbell-fly":["Dumbbell_Flyes"],
    "dumbbell-front-raise":["Front_Dumbbell_Raise","Front_Two-Dumbbell_Raise"],
    "dumbbell-goblet-squat":["Goblet_Squat"],
    "dumbbell-incline-bench-press":["Incline_Dumbbell_Press"],
    "dumbbell-incline-row":["Dumbbell_Incline_Row"],
    "dumbbell-lateral-raise":["Side_Lateral_Raise","Seated_Side_Lateral_Raise"],
    "dumbbell-lunge":["Dumbbell_Lunges"],
    "dumbbell-lying-triceps-extension":["Lying_Dumbbell_Tricep_Extension"],
    "elliptical":["Elliptical_Trainer"],
    "ez-barbell-anti-gravity-press":["Anti-Gravity_Press"],
    "ez-barbell-biceps-curl":["EZ-Bar_Curl","Close-Grip_EZ_Bar_Curl"],
    "ez-barbell-lying-triceps-extension":["EZ-Bar_Skullcrusher","Lying_Triceps_Press"],
    "lever-high-row":["Leverage_High_Row"],
    "lever-leg-extension":["Leg_Extensions"],
    "lever-lying-chest-press":["Leverage_Chest_Press","Machine_Bench_Press"],
    "lever-lying-leg-curl":["Lying_Leg_Curls"],
    "lever-preacher-curl":["Machine_Preacher_Curls"],
    "lever-seated-dips":["Dip_Machine"],
    "lever-seated-hip-adduction":["Thigh_Adductor"],
    "lever-seated-reverse-fly":["Reverse_Machine_Flyes"],
    "lever-standing-rear-kick":["Glute_Kickback"],
    "military-press":["Seated_Barbell_Military_Press","Barbell_Shoulder_Press"],
    "sled-45-degree-calf-press":["Calf_Press_On_The_Leg_Press_Machine","Calf_Press"],
    "sled-45-degree-leg-wide-press":["Leg_Press"],
    "sled-hack-squat":["Hack_Squat"],
    "smith-chair-squat":["Smith_Machine_Squat"],
    "smith-leg-press":["Smith_Machine_Leg_Press"],
    "smith-seated-shoulder-press":["Smith_Machine_Overhead_Shoulder_Press"],
    "stationary-bike":["Bicycling_Stationary"],
    "treadmill-running":["Running_Treadmill","Jogging_Treadmill"],
    "walk-wave-machine":["Stairmaster"],
};
/* id clip 3D theo bài chuẩn (core) trong index.json */
const FK_EX3D_CORE = { latpulldown:"cable-bar-lateral-pulldown-wide-shoulder-grip", cablefly:"cable-standing-fly-crossover-fly", tricepsdown:"cable-triceps-pushdown",
  squat:"classic-barbell-squat", bicepcurl:"dumbbell-biceps-curl", inclinedb:"dumbbell-incline-bench-press", lateralraise:"dumbbell-lateral-raise",
  lunges:"dumbbell-lunge", legcurl:"lever-lying-leg-curl", legpress:"sled-45-degree-leg-wide-press", running:"treadmill-running" };
/* Bài chuẩn → id free-exercise-db ĐÚNG động tác (null = không có bài khớp chặt → ô trung tính).
   noE3: clip 3D có liệt kê id nhưng khác tư thế/dụng cụ của bài chuẩn → không dùng khung 3D. */
const FK_THUMB_EXDB = {
  benchpress:"Barbell_Bench_Press_-_Medium_Grip", inclinedb:"Incline_Dumbbell_Press", pushup:"Pushups", cablefly:"Cable_Crossover",
  pullup:"Pullups", bentoverrow:"Bent_Over_Barbell_Row", latpulldown:"Wide-Grip_Lat_Pulldown", deadlift:"Barbell_Deadlift",
  overheadpress:"Standing_Military_Press", lateralraise:"Side_Lateral_Raise", facepull:"Face_Pull", squat:"Barbell_Squat",
  legpress:"Leg_Press", lunges:"Dumbbell_Lunges", legcurl:"Lying_Leg_Curls", calfraise:"Standing_Calf_Raises",
  bicepcurl:"Dumbbell_Bicep_Curl", hammercurl:"Hammer_Curls", tricepdip:"Dips_-_Triceps_Version", tricepsdown:"Triceps_Pushdown",
  plank:"Plank", hangingleg:"Hanging_Leg_Raise", russiantwist:"Russian_Twist", crunch:"Crunches", running:"Running_Treadmill",
  jumprope:"Rope_Jumping", rowing:"Rowing_Stationary", burpee:null,
  hipthrust:"Barbell_Hip_Thrust", glutebridge:"Butt_Lift_Bridge", rdl:"Romanian_Deadlift", gobletsquat:"Goblet_Squat",
  stepup:"Dumbbell_Step_Ups", legext:"Leg_Extensions", cablerow:"Seated_Cable_Rows", dbrow:"One-Arm_Dumbbell_Row",
  dbpress:"Dumbbell_Shoulder_Press", dbbench:"Dumbbell_Bench_Press", machinepress:"Machine_Bench_Press", kickback:"Glute_Kickback",
  abduction:"Thigh_Abductor", bwsquat:"Bodyweight_Squat", inclinepushup:"Incline_Push-Up", invertedrow:"Inverted_Row",
  deadbug:"Dead_Bug", sideplank:"Side_Bridge", mountainclimber:"Mountain_Climbers", walking:null, kbswing:null,
  woodchop:"Standing_Cable_Wood_Chop", skullcrusher:"EZ-Bar_Skullcrusher", frontsquat:"Front_Barbell_Squat",
  pullover:"Bent-Arm_Dumbbell_Pullover", stretch:null, bulgarian:null, hacksquat:"Hack_Squat", smithsquat:"Smith_Machine_Squat",
  csrow:"Dumbbell_Incline_Row", cablelateral:"Standing_Low-Pulley_Deltoid_Raise", ohtriext:"Cable_Rope_Overhead_Triceps_Extension",
  preacher:"Preacher_Curl", sledpush:"Sled_Push", wallball:null, farmercarry:"Farmers_Walk", inclinewalk:"Walking_Treadmill",
  zone2:null, intervalwalk:null, pecdeck:"Butterfly",
};
const FK_THUMB_NOE3 = { machinepress:1 };   // máy đẩy ngực NGỒI ≠ clip 3D "lever lying chest press" (nằm)

/* Biểu tượng dụng cụ (SVG nét, viewBox 24) + sắc độ nền theo nhóm cơ */
const FK_THUMB_ICONS = {
  barbell:"M2 12h20M5 8.5v7M7.5 6.5v11M19 8.5v7M16.5 6.5v11",
  dumbbell:"M8 12h8M4.5 9.5v5M7 7.5v9M19.5 9.5v5M17 7.5v9",
  kettlebell:"M9.3 9.2V7.6a2.7 2.7 0 0 1 5.4 0v1.6M12 9.3a5.6 5.6 0 1 1 0 11.2 5.6 5.6 0 0 1 0-11.2z",
  machine:"M5 21V3h14v18M3.5 21h17M9 7h6v3H9zM9 12h6v3H9zM12 3v4",
  cable:"M12 3.5v1.5M12 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 9v7.5M8.5 16.5h7M9.5 16.5v3.5M14.5 16.5v3.5",
  band:"M4 8c4-4 12-4 16 0M4 16c4 4 12 4 16 0M4 8v8M20 8v8",
  body:"M3 13h13.5M3 17.5h13.5M16.5 13a2.25 2.25 0 1 1 0 4.5M3 13v4.5",
  cardio:"M20.8 8.6a4.8 4.8 0 0 0-8.8-2.7 4.8 4.8 0 0 0-8.8 2.7c0 5 8.8 10.4 8.8 10.4s8.8-5.4 8.8-10.4zM3.5 12.5h4.5l2-3 3 6 2-3h5",
  stretch:"M4 18c4-10 12-10 16 0M8 14.5c2-3 6-3 8 0M12 4v4.5",
  other:"M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5l-5.3 2.9 1.2-6-4.5-4.1 6-.7z",
};
const FK_THUMB_KIND_HUE = { barbell:205, dumbbell:172, kettlebell:28, machine:228, cable:262, band:315, body:145, cardio:352, stretch:95, other:190 };
const FK_THUMB_GROUP_HUE = [
  [/ngực|chest/i,205], [/lưng|xô|lats|back|traps/i,228], [/vai|shoulder/i,262], [/tay trước|biceps/i,285], [/tay sau|triceps/i,300],
  [/cẳng tay|forearm/i,315], [/bụng|abdominal/i,28], [/đùi sau|hamstring/i,150], [/mông|glute|abductor|adductor/i,330],
  [/bắp chân|calves/i,120], [/chân|đùi|quadriceps/i,172], [/tim mạch|cardio/i,352], [/giãn cơ|stretch/i,95], [/toàn thân/i,45],
];

function fkThumbKind(equip, muscle, category){
  const e = String(equip || "").toLowerCase(), m = String(muscle || "").toLowerCase(), c = String(category || "").toLowerCase();
  if(/giãn cơ/.test(m) || c === "stretching") return "stretch";
  if(/^tim mạch/.test(m) || c === "cardio") return "cardio";
  if(/tạ ấm|kettlebell/.test(e)) return "kettlebell";
  if(/thanh đòn|tạ đòn|đòn ez|barbell|e-z/.test(e)) return "barbell";
  if(/tạ đơn|dumbbell/.test(e)) return "dumbbell";
  if(/cáp|cable/.test(e)) return "cable";
  if(/máy|machine|smith/.test(e)) return "machine";
  if(/dây kháng|band/.test(e)) return "band";
  if(/cơ thể|body|^không|xà|ghế|bàn|thảm/.test(e)) return "body";
  return "other";
}
function fkThumbHue(muscle, kind){
  const m = String(muscle || "");
  const g = FK_THUMB_GROUP_HUE.find(([re])=> re.test(m));
  return g ? g[1] : (FK_THUMB_KIND_HUE[kind] || 190);
}
/* Chữ viết tắt từ tên tiếng Anh: "Bulgarian Split Squat" → BSS; 1 từ → 3 chữ đầu */
function fkThumbAbbr(nameStr){
  const s = String(nameStr || "");
  const m = s.match(/\(([^()]*)\)\s*$/);
  const en = (m ? m[1] : s).replace(/[^A-Za-z0-9 ]+/g, " ").trim();
  const w = en.split(/\s+/).filter(x=> x && !/^(the|a|of|on|with|and|to)$/i.test(x));
  if(!w.length) return "";
  if(w.length === 1) return w[0].slice(0, 3).toUpperCase();
  return w.slice(0, 3).map(x=> /^\d/.test(x) ? x[0] : x[0].toUpperCase()).join("");
}
let _fkE3ById = null;
function fkThumbE3Maps(){
  if(_fkE3ById) return _fkE3ById;
  const any = {}, primary = {};
  Object.keys(FK_EX3D_SLUGS).forEach(slug=>{ (FK_EX3D_SLUGS[slug] || []).forEach((id, i)=>{ if(!any[id]) any[id] = slug; if(i === 0 && !primary[id]) primary[id] = slug; }); });
  return (_fkE3ById = { any, primary });
}
function fkThumbE3Url(slug){ return slug ? FK_THUMB_E3_BASE + slug + ".jpg" : ""; }
function fkThumbExdbUrl(id, i){ return id ? EXDB_IMG_BASE + id + "/" + (i || 0) + ".jpg" : ""; }
function fkThumbNeutral(meta){
  const kind = fkThumbKind(meta && meta.equipment, meta && meta.muscle, meta && meta.category);
  return { kind:"neutral", src: FK_THUMB_NEUTRAL_DIR + kind + ".svg", equip: kind, hue: fkThumbHue(meta && meta.muscle, kind), abbr: fkThumbAbbr(meta && meta.name) };
}
/** Bài chuẩn (khoá EXERCISES) → { kind:'ex3d'|'exdb'|'neutral', src, ref } */
function fkThumbForKey(key){
  const k = String(key || "");
  const E = (typeof EXERCISES !== "undefined" && EXERCISES) ? EXERCISES : {};
  const meta = E[k] || {};
  const id = FK_THUMB_EXDB[k] || "";
  const maps = fkThumbE3Maps();
  const slug = FK_THUMB_NOE3[k] ? "" : (FK_EX3D_CORE[k] || (id && maps.any[id]) || "");
  if(slug && FK_EX3D_SLUGS[slug]) return { kind:"ex3d", src: fkThumbE3Url(slug), ref: slug, exdb: id };
  if(id) return { kind:"exdb", src: fkThumbExdbUrl(id, 0), ref: id, exdb: id };
  const own = fkOwn3DKey(k); if(own) return { kind:"tapeasy3d", src: own.poster, small: own.small, ref: "t3d:" + own.act, clip: own.mp4 || "" };   // M (v111): chỉ bài ĐANG là ô trung tính
  return Object.assign(fkThumbNeutral(meta), { ref: k });
}
/* ---------------------------------------------------------------------------------------------------------------
   M (01/12/2026, v111) — ẢNH BÌA + CLIP MINH HOẠ 3D TAPEASY (tự dựng bằng engine 3D của app — tài sản tự làm, không bản quyền bên thứ ba).
   Gym: CHỈ các bài lõi trước đây là ô trung tính VÀ có hoạt động 3D ĐÚNG động tác (danh sách dưới) — ảnh mọi bài Gym khác KHÔNG đổi.
     kbswing → swing tạ ấm · wallball → ném bóng tường · walking / intervalwalk → đi bộ · zone2 → chạy nhẹ (Zone 2: chạy là một trong các cách tập)
     · burpee → CHỈ ẢNH (khung ngực chạm sàn — pha chung của burpee; clip 3D là burpee bật XA nên không gắn clip).
     Còn ô trung tính (không có 3D đúng động tác, không có ảnh free-exercise-db khớp chặt): stretch, bulgarian, Kettlebell_Halo×2, Kettlebell_Overhead_Triceps_Extension.
   File: assets/ex3d-tapeasy/<act>_<m|f>.webp (640×480) · _s.webp (192×144) · .mp4 (H.264 câm, 3–5 s lặp) — nạp lười, sw.js cache runtime MEDIA3D có giới hạn.
   Hyrox (hyrox/hyrox-exercises.js · FKHyroxEx.mediaFor): bài có custom.hxId → 3D TapEasy của chính bài (hyrox/media/ hoặc assets/ex3d-tapeasy/).
   --------------------------------------------------------------------------------------------------------------- */
const FK_T3D_BASE = "assets/ex3d-tapeasy/";
const FK_T3D_CORE = { kbswing:"kb_swing", wallball:"wall_ball", walking:"walk", intervalwalk:"walk", zone2:"run", burpee:"burpee" };
const FK_T3D_NOCLIP = { burpee:1 };
const FK_T3D_POSTER = { intervalwalk:"walk_alt" };   // cùng clip đi bộ, ảnh bìa góc khác (luật thư viện: 2 bài chuẩn không dùng chung 1 ảnh)
function fkOwnGender(){
  try{ const W = typeof window !== "undefined" ? window : globalThis;
    if(W.FKHyrox && typeof W.FKHyrox.active === "function" && W.FKHyrox.active() && W.FKHyrox.getProfile) return W.FKHyrox.getProfile().gender === "female" ? "f" : "m";
    return (typeof state !== "undefined" && state && state.profile && state.profile.gender === "female") ? "f" : "m"; }catch(e){ return "m"; }
}
function fkOwn3DKey(k){
  k = String(k || ""); const act = FK_T3D_CORE[k]; if(!act) return null;
  const g = "_" + fkOwnGender(), b = FK_T3D_BASE + act + g, p = FK_T3D_BASE + (FK_T3D_POSTER[k] || act) + g;
  return { kind:"tapeasy3d", act, poster: p + ".webp", small: p + "_s.webp", mp4: FK_T3D_NOCLIP[act] ? null : b + ".mp4", label:"Minh hoạ 3D TapEasy" };
}
/** media 3D TapEasy của một bài (mục giáo án / buổi tập, mục thư viện, meta chi tiết, khoá bài lõi) → { poster, small, mp4|null, label } | null */
function fkOwn3D(x){
  try{
    if(!x) return null;
    const W = typeof window !== "undefined" ? window : globalThis;
    if(typeof x === "string") return fkOwn3DKey(x);
    const hx = (x.custom && x.custom.hxId) || x.hxId || (x.src === "hyrox" ? x.id : "");
    if(hx){ const m = W.FKHyroxEx && W.FKHyroxEx.mediaFor ? W.FKHyroxEx.mediaFor(hx) : null; if(m && m.kind === "tapeasy3d") return m; if(m && m.kind === "gym") return fkOwn3DKey(m.gym); return null; }
    const k = x.exerciseId || x.exKey || (x.src === "fitkit" ? x.id : "") || (x.custom && typeof fkCoreKeyByName === "function" ? fkCoreKeyByName(x.custom.name, true) : "") || "";
    if(k && FK_T3D_CORE[k] && fkThumbForKeyBase(k).kind === "neutral") return fkOwn3DKey(k);
  }catch(e){}
  return null;
}
/* ảnh "gốc" của bài lõi (trước bổ sung M) — để chắc chắn 3D TapEasy chỉ thay ô trung tính */
function fkThumbForKeyBase(k){ const id = FK_THUMB_EXDB[k] || ""; const maps = fkThumbE3Maps(); const slug = FK_THUMB_NOE3[k] ? "" : (FK_EX3D_CORE[k] || (id && maps.any[id]) || "");
  return (slug && FK_EX3D_SLUGS[slug]) || id ? { kind:"real" } : { kind:"neutral" }; }
/* id free-exercise-db đã có bài chuẩn "nhận" (để bài exdb cùng id không lặp lại đúng ảnh đó) */
let _fkClaim = null;
function fkThumbClaims(){
  if(_fkClaim) return _fkClaim;
  const exdb = {}, e3 = {};
  Object.keys(FK_THUMB_EXDB).forEach(k=>{ const t = fkThumbForKey(k); if(t.kind === "exdb") exdb[t.ref] = k; if(t.kind === "ex3d") e3[t.ref] = k; });
  return (_fkClaim = { exdb, e3 });
}
/* ---------------------------------------------------------------------------------------------------------------
   30/11 (v110) — GIẢI ID BÀI TỪ TÊN ĐÃ LƯU. Bài đi qua giáo án cộng đồng / kho mẫu / PT giao / bản lưu cũ chỉ còn { custom:{ name } }
   (cloud-social.js routineFromPlan, pt-connect.js toPlanItem bỏ exDbId + ảnh) → trước đây ra ô trung tính + không có video.
   Tên lưu luôn có dạng "Tên Việt (English gốc)" (exdb-vi.js viStoredName / plan-tools viName) → khớp CHÍNH XÁC (không mờ):
     1) tên tiếng Anh (trong ngoặc cuối, kể cả ngoặc lồng "(Hyperextensions (Back Extensions))") = tên bài free-exercise-db
        (tên gốc = id bỏ "_" — đã kiểm cả 876 bài), 2) cả tên = tên Việt của bài (EXDB_VI khi đã nạp, FKEquip.FAMILIES),
     3) cả tên / phần tiếng Anh = bài lõi của app (EXERCISES). Không khớp trọn → không đoán (giữ ô trung tính).
   FK_EXDB_IDS: 876 id free-exercise-db ("!" = bài gốc KHÔNG có ảnh → ô trung tính, không tạo URL ảnh 404). */
const FK_EXDB_IDS = "3_4_Sit-Up|90_90_Hamstring|Ab_Crunch_Machine|Ab_Roller|Adductor|Adductor_Groin|Advanced_Kettlebell_Windmill|Air_Bike|All_Fours_Quad_Stretch|Alternate_Hammer_Curl|Alternate_Heel_Touchers|Alternate_Incline_Dumbbell_Curl|Alternate_Leg_Diagonal_Bound|Alternating_Cable_Shoulder_Press|Alternating_Deltoid_Raise|Alternating_Floor_Press|Alternating_Hang_Clean|Alternating_Kettlebell_Press|Alternating_Kettlebell_Row|Alternating_Renegade_Row|Ankle_Circles|Ankle_On_The_Knee|Anterior_Tibialis-SMR|Anti-Gravity_Press|Arm_Circles|Arnold_Dumbbell_Press|Around_The_Worlds|Atlas_Stone_Trainer|Atlas_Stones|Axle_Deadlift|Back_Flyes_-_With_Bands|Backward_Drag|Backward_Medicine_Ball_Throw|Balance_Board|Ball_Leg_Curl|Band_Assisted_Pull-Up|Band_Good_Morning|Band_Good_Morning_Pull_Through|Band_Hip_Adductions|Band_Pull_Apart|Band_Skull_Crusher|Barbell_Ab_Rollout|Barbell_Ab_Rollout_-_On_Knees|Barbell_Bench_Press_-_Medium_Grip|Barbell_Curl|Barbell_Curls_Lying_Against_An_Incline|Barbell_Deadlift|Barbell_Full_Squat|Barbell_Glute_Bridge|Barbell_Guillotine_Bench_Press|Barbell_Hack_Squat|Barbell_Hip_Thrust|Barbell_Incline_Bench_Press_-_Medium_Grip|Barbell_Incline_Shoulder_Raise|Barbell_Lunge|Barbell_Rear_Delt_Row|Barbell_Rollout_from_Bench|Barbell_Seated_Calf_Raise|Barbell_Shoulder_Press|Barbell_Shrug|Barbell_Shrug_Behind_The_Back|Barbell_Side_Bend|Barbell_Side_Split_Squat|Barbell_Squat|Barbell_Squat_To_A_Bench|Barbell_Step_Ups|Barbell_Walking_Lunge|Battling_Ropes|Bear_Crawl_Sled_Drags|Behind_Head_Chest_Stretch|Bench_Dips|Bench_Jump|Bench_Press_-_Powerlifting|Bench_Press_-_With_Bands|Bench_Press_with_Chains|Bench_Sprint|Bent_Over_Barbell_Row|Bent_Over_Dumbbell_Rear_Delt_Raise_With_Head_On_Bench|Bent_Over_Low-Pulley_Side_Lateral|Bent_Over_One-Arm_Long_Bar_Row|Bent_Over_Two-Arm_Long_Bar_Row|Bent_Over_Two-Dumbbell_Row|Bent_Over_Two-Dumbbell_Row_With_Palms_In|Bent_Press|Bent-Arm_Barbell_Pullover|Bent-Arm_Dumbbell_Pullover|Bent-Knee_Hip_Raise|Bicycling|Bicycling_Stationary|Board_Press|Body_Tricep_Press|Body-Up|Bodyweight_Flyes|Bodyweight_Mid_Row|Bodyweight_Squat|Bodyweight_Walking_Lunge|Bosu_Ball_Cable_Crunch_With_Side_Bends|Bottoms_Up|Bottoms-Up_Clean_From_The_Hang_Position|Box_Jump_Multiple_Response|Box_Skip|Box_Squat|Box_Squat_with_Bands|Box_Squat_with_Chains|Brachialis-SMR|Bradford_Rocky_Presses|Butt_Lift_Bridge|Butt-Ups|Butterfly|Cable_Chest_Press|Cable_Crossover|Cable_Crunch|Cable_Deadlifts|Cable_Hammer_Curls_-_Rope_Attachment|Cable_Hip_Adduction|Cable_Incline_Pushdown|Cable_Incline_Triceps_Extension|Cable_Internal_Rotation|Cable_Iron_Cross|Cable_Judo_Flip|Cable_Lying_Triceps_Extension|Cable_One_Arm_Tricep_Extension|Cable_Preacher_Curl|Cable_Rear_Delt_Fly|Cable_Reverse_Crunch|Cable_Rope_Overhead_Triceps_Extension|Cable_Rope_Rear-Delt_Rows|Cable_Russian_Twists|Cable_Seated_Crunch|Cable_Seated_Lateral_Raise|Cable_Shoulder_Press|Cable_Shrugs|Cable_Wrist_Curl|Calf_Press|Calf_Press_On_The_Leg_Press_Machine|Calf_Raise_On_A_Dumbbell|Calf_Raises_-_With_Bands|Calf_Stretch_Elbows_Against_Wall|Calf_Stretch_Hands_Against_Wall|Calf-Machine_Shoulder_Shrug|Calves-SMR|Car_Deadlift|Car_Drivers|Carioca_Quick_Step|Cat_Stretch|Catch_and_Overhead_Throw|Chain_Handle_Extension|Chain_Press|Chair_Leg_Extended_Stretch|Chair_Lower_Back_Stretch|Chair_Squat|Chair_Upper_Body_Stretch|Chest_And_Front_Of_Shoulder_Stretch|Chest_Push_from_3_point_stance|Chest_Push_multiple_response|Chest_Push_single_response|Chest_Push_with_Run_Release|Chest_Stretch_on_Stability_Ball|Childs_Pose|Chin_To_Chest_Stretch|Chin-Up|Circus_Bell|Clean|Clean_and_Jerk|Clean_and_Press|Clean_Deadlift|Clean_from_Blocks|Clean_Pull|Clean_Shrug|Clock_Push-Up|Close-Grip_Barbell_Bench_Press|Close-Grip_Dumbbell_Press|Close-Grip_EZ_Bar_Curl|Close-Grip_EZ-Bar_Curl_with_Band|Close-Grip_EZ-Bar_Press|Close-Grip_Front_Lat_Pulldown|Close-Grip_Push-Up_off_of_a_Dumbbell|Close-Grip_Standing_Barbell_Curl|Cocoons|Conans_Wheel|Concentration_Curls|Cross_Body_Hammer_Curl|Cross_Over_-_With_Bands|Cross-Body_Crunch|Crossover_Reverse_Lunge|Crucifix|Crunch_-_Hands_Overhead|Crunch_-_Legs_On_Exercise_Ball|Crunches|Cuban_Press|Dancers_Stretch|Dead_Bug|Deadlift_with_Bands|Deadlift_with_Chains|Decline_Barbell_Bench_Press|Decline_Close-Grip_Bench_To_Skull_Crusher|Decline_Crunch|Decline_Dumbbell_Bench_Press|Decline_Dumbbell_Flyes|Decline_Dumbbell_Triceps_Extension|Decline_EZ_Bar_Triceps_Extension|Decline_Oblique_Crunch|Decline_Push-Up|Decline_Reverse_Crunch|Decline_Smith_Press|Deficit_Deadlift|Depth_Jump_Leap|Dip_Machine|Dips_-_Chest_Version|Dips_-_Triceps_Version|Donkey_Calf_Raises|Double_Kettlebell_Alternating_Hang_Clean|Double_Kettlebell_Jerk|Double_Kettlebell_Push_Press|Double_Kettlebell_Snatch|Double_Kettlebell_Windmill|Double_Leg_Butt_Kick|Downward_Facing_Balance|Drag_Curl|Drop_Push|Dumbbell_Alternate_Bicep_Curl|Dumbbell_Bench_Press|Dumbbell_Bench_Press_with_Neutral_Grip|Dumbbell_Bicep_Curl|Dumbbell_Clean|Dumbbell_Floor_Press|Dumbbell_Flyes|Dumbbell_Incline_Row|Dumbbell_Incline_Shoulder_Raise|Dumbbell_Lunges|Dumbbell_Lying_One-Arm_Rear_Lateral_Raise|Dumbbell_Lying_Pronation|Dumbbell_Lying_Rear_Lateral_Raise|Dumbbell_Lying_Supination|Dumbbell_One-Arm_Shoulder_Press|Dumbbell_One-Arm_Triceps_Extension|Dumbbell_One-Arm_Upright_Row|Dumbbell_Prone_Incline_Curl|Dumbbell_Raise|Dumbbell_Rear_Lunge|Dumbbell_Scaption|Dumbbell_Seated_Box_Jump|Dumbbell_Seated_One-Leg_Calf_Raise|Dumbbell_Shoulder_Press|Dumbbell_Shrug|Dumbbell_Side_Bend|Dumbbell_Squat|Dumbbell_Squat_To_A_Bench|Dumbbell_Step_Ups|Dumbbell_Tricep_Extension_-Pronated_Grip|Dynamic_Back_Stretch|Dynamic_Chest_Stretch|Elbow_Circles|Elbow_to_Knee|Elbows_Back|Elevated_Back_Lunge|Elevated_Cable_Rows|Elliptical_Trainer|Exercise_Ball_Crunch|Exercise_Ball_Pull-In|Extended_Range_One-Arm_Kettlebell_Floor_Press|External_Rotation|External_Rotation_with_Band|External_Rotation_with_Cable|EZ-Bar_Curl|EZ-Bar_Skullcrusher|Face_Pull|Farmers_Walk|Fast_Skipping|Finger_Curls|Flat_Bench_Cable_Flyes|Flat_Bench_Leg_Pull-In|Flat_Bench_Lying_Leg_Raise|Flexor_Incline_Dumbbell_Curls|Floor_Glute-Ham_Raise|Floor_Press|Floor_Press_with_Chains|Flutter_Kicks|Foot-SMR|Forward_Drag_with_Press|Frankenstein_Squat|Freehand_Jump_Squat|Frog_Hops|Frog_Sit-Ups|Front_Barbell_Squat|Front_Barbell_Squat_To_A_Bench|Front_Box_Jump|Front_Cable_Raise|Front_Cone_Hops_or_hurdle_hops|Front_Dumbbell_Raise|Front_Incline_Dumbbell_Raise|Front_Leg_Raises|Front_Plate_Raise|Front_Raise_And_Pullover|Front_Squat_Clean_Grip|Front_Squats_With_Two_Kettlebells|Front_Two-Dumbbell_Raise|Full_Range-Of-Motion_Lat_Pulldown|Gironda_Sternum_Chins|Glute_Ham_Raise|Glute_Kickback|Goblet_Squat|Good_Morning|Good_Morning_off_Pins|Gorilla_Chin_Crunch|Groin_and_Back_Stretch|Groiners|Hack_Squat|Hammer_Curls|Hammer_Grip_Incline_DB_Bench_Press|Hamstring_Stretch|Hamstring-SMR|Handstand_Push-Ups|Hang_Clean|Hang_Clean_-_Below_the_Knees|Hang_Snatch|Hang_Snatch_-_Below_Knees|Hanging_Bar_Good_Morning|Hanging_Leg_Raise|Hanging_Pike|Heaving_Snatch_Balance|Heavy_Bag_Thrust|High_Cable_Curls|Hip_Circles_prone|Hip_Extension_with_Bands|Hip_Flexion_with_Band|Hip_Lift_with_Band|Hug_A_Ball|Hug_Knees_To_Chest|Hurdle_Hops|Hyperextensions_Back_Extensions|Hyperextensions_With_No_Hyperextension_Bench|Iliotibial_Tract-SMR|Inchworm|Incline_Barbell_Triceps_Extension|Incline_Bench_Pull|Incline_Cable_Chest_Press|Incline_Cable_Flye|Incline_Dumbbell_Bench_With_Palms_Facing_In|Incline_Dumbbell_Curl|Incline_Dumbbell_Flyes|Incline_Dumbbell_Flyes_-_With_A_Twist|Incline_Dumbbell_Press|Incline_Hammer_Curls|Incline_Inner_Biceps_Curl|Incline_Push-Up|Incline_Push-Up_Close-Grip|Incline_Push-Up_Depth_Jump|Incline_Push-Up_Medium|Incline_Push-Up_Reverse_Grip|Incline_Push-Up_Wide|Intermediate_Groin_Stretch|Intermediate_Hip_Flexor_and_Quad_Stretch|Internal_Rotation_with_Band|Inverted_Row|Inverted_Row_with_Straps|Iron_Cross|Iron_Crosses_stretch|Isometric_Chest_Squeezes|Isometric_Neck_Exercise_-_Front_And_Back|Isometric_Neck_Exercise_-_Sides|Isometric_Wipers|IT_Band_and_Glute_Stretch|Jackknife_Sit-Up|Janda_Sit-Up|Jefferson_Squats|Jerk_Balance|Jerk_Dip_Squat|JM_Press|Jogging_Treadmill|Keg_Load|Kettlebell_Arnold_Press|Kettlebell_Dead_Clean|Kettlebell_Figure_8|!Kettlebell_Halo|!Kettlebell_Halo_With_Overhead_Extension|Kettlebell_Hang_Clean|Kettlebell_One-Legged_Deadlift|!Kettlebell_Overhead_Triceps_Extension|Kettlebell_Pass_Between_The_Legs|Kettlebell_Pirate_Ships|Kettlebell_Pistol_Squat|Kettlebell_Seated_Press|Kettlebell_Seesaw_Press|Kettlebell_Sumo_High_Pull|Kettlebell_Thruster|Kettlebell_Turkish_Get-Up_Lunge_style|Kettlebell_Turkish_Get-Up_Squat_style|Kettlebell_Windmill|Kipping_Muscle_Up|Knee_Across_The_Body|Knee_Circles|Knee_Hip_Raise_On_Parallel_Bars|Knee_Tuck_Jump|Kneeling_Arm_Drill|Kneeling_Cable_Crunch_With_Alternating_Oblique_Twists|Kneeling_Cable_Triceps_Extension|Kneeling_Forearm_Stretch|Kneeling_High_Pulley_Row|Kneeling_Hip_Flexor|Kneeling_Jump_Squat|Kneeling_Single-Arm_High_Pulley_Row|Kneeling_Squat|Landmine_180s|Landmine_Linear_Jammer|Lateral_Bound|Lateral_Box_Jump|Lateral_Cone_Hops|Lateral_Raise_-_With_Bands|Latissimus_Dorsi-SMR|Leg_Extensions|Leg_Lift|Leg_Press|Leg_Pull-In|Leg-Over_Floor_Press|Leg-Up_Hamstring_Stretch|Leverage_Chest_Press|Leverage_Deadlift|Leverage_Decline_Chest_Press|Leverage_High_Row|Leverage_Incline_Chest_Press|Leverage_Iso_Row|Leverage_Shoulder_Press|Leverage_Shrug|Linear_3-Part_Start_Technique|Linear_Acceleration_Wall_Drill|Linear_Depth_Jump|Log_Lift|London_Bridges|Looking_At_Ceiling|Low_Cable_Crossover|Low_Cable_Triceps_Extension|Low_Pulley_Row_To_Neck|Lower_Back_Curl|Lower_Back-SMR|Lunge_Pass_Through|Lunge_Sprint|Lying_Bent_Leg_Groin|Lying_Cable_Curl|Lying_Cambered_Barbell_Row|Lying_Close-Grip_Bar_Curl_On_High_Pulley|Lying_Close-Grip_Barbell_Triceps_Extension_Behind_The_Head|Lying_Close-Grip_Barbell_Triceps_Press_To_Chin|Lying_Crossover|Lying_Dumbbell_Tricep_Extension|Lying_Face_Down_Plate_Neck_Resistance|Lying_Face_Up_Plate_Neck_Resistance|Lying_Glute|Lying_Hamstring|Lying_High_Bench_Barbell_Curl|Lying_Leg_Curls|Lying_Machine_Squat|Lying_One-Arm_Lateral_Raise|Lying_Prone_Quadriceps|Lying_Rear_Delt_Raise|Lying_Supine_Dumbbell_Curl|Lying_T-Bar_Row|Lying_Triceps_Press|Machine_Bench_Press|Machine_Bicep_Curl|Machine_Preacher_Curls|Machine_Shoulder_Military_Press|Machine_Triceps_Extension|Medicine_Ball_Chest_Pass|Medicine_Ball_Full_Twist|Medicine_Ball_Scoop_Throw|Middle_Back_Shrug|Middle_Back_Stretch|Mixed_Grip_Chin|Monster_Walk|Mountain_Climbers|Moving_Claw_Series|Muscle_Snatch|Muscle_Up|Narrow_Stance_Hack_Squats|Narrow_Stance_Leg_Press|Narrow_Stance_Squats|Natural_Glute_Ham_Raise|Neck_Press|Neck-SMR|Oblique_Crunches|Oblique_Crunches_-_On_The_Floor|Olympic_Squat|On_Your_Side_Quad_Stretch|On-Your-Back_Quad_Stretch|One_Arm_Against_Wall|One_Arm_Chin-Up|One_Arm_Dumbbell_Bench_Press|One_Arm_Dumbbell_Preacher_Curl|One_Arm_Floor_Press|One_Arm_Lat_Pulldown|One_Arm_Pronated_Dumbbell_Triceps_Extension|One_Arm_Supinated_Dumbbell_Triceps_Extension|One_Half_Locust|One_Handed_Hang|One_Knee_To_Chest|One_Leg_Barbell_Squat|One-Arm_Dumbbell_Row|One-Arm_Flat_Bench_Dumbbell_Flye|One-Arm_High-Pulley_Cable_Side_Bends|One-Arm_Incline_Lateral_Raise|One-Arm_Kettlebell_Clean|One-Arm_Kettlebell_Clean_and_Jerk|One-Arm_Kettlebell_Floor_Press|One-Arm_Kettlebell_Jerk|One-Arm_Kettlebell_Military_Press_To_The_Side|One-Arm_Kettlebell_Para_Press|One-Arm_Kettlebell_Push_Press|One-Arm_Kettlebell_Row|One-Arm_Kettlebell_Snatch|One-Arm_Kettlebell_Split_Jerk|One-Arm_Kettlebell_Split_Snatch|One-Arm_Kettlebell_Swings|One-Arm_Long_Bar_Row|One-Arm_Medicine_Ball_Slam|One-Arm_Open_Palm_Kettlebell_Clean|One-Arm_Overhead_Kettlebell_Squats|One-Arm_Side_Deadlift|One-Arm_Side_Laterals|One-Legged_Cable_Kickback|Open_Palm_Kettlebell_Clean|Otis-Up|Overhead_Cable_Curl|Overhead_Lat|Overhead_Slam|Overhead_Squat|Overhead_Stretch|Overhead_Triceps|Pallof_Press|Pallof_Press_With_Rotation|Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench|Palms-Down_Wrist_Curl_Over_A_Bench|Palms-Up_Barbell_Wrist_Curl_Over_A_Bench|Palms-Up_Dumbbell_Wrist_Curl_Over_A_Bench|Parallel_Bar_Dip|Pelvic_Tilt_Into_Bridge|Peroneals_Stretch|Peroneals-SMR|Physioball_Hip_Bridge|Pin_Presses|Piriformis-SMR|Plank|Plate_Pinch|Plate_Twist|Platform_Hamstring_Slides|Plie_Dumbbell_Squat|Plyo_Kettlebell_Pushups|Plyo_Push-up|Posterior_Tibialis_Stretch|Power_Clean|Power_Clean_from_Blocks|Power_Jerk|Power_Partials|Power_Snatch|Power_Snatch_from_Blocks|Power_Stairs|Preacher_Curl|Preacher_Hammer_Dumbbell_Curl|Press_Sit-Up|Prone_Manual_Hamstring|Prowler_Sprint|Pull_Through|Pullups|Push_Press|Push_Press_-_Behind_the_Neck|Push_Up_to_Side_Plank|Push-Up_Wide|Push-Ups_-_Close_Triceps_Position|Push-Ups_With_Feet_Elevated|Push-Ups_With_Feet_On_An_Exercise_Ball|Pushups|Pushups_Close_and_Wide_Hand_Positions|Pyramid|Quad_Stretch|Quadriceps-SMR|Quick_Leap|Rack_Delivery|Rack_Pull_with_Bands|Rack_Pulls|Rear_Leg_Raises|Recumbent_Bike|Return_Push_from_Stance|Reverse_Band_Bench_Press|Reverse_Band_Box_Squat|Reverse_Band_Deadlift|Reverse_Band_Power_Squat|Reverse_Band_Sumo_Deadlift|Reverse_Barbell_Curl|Reverse_Barbell_Preacher_Curls|Reverse_Cable_Curl|Reverse_Crunch|Reverse_Flyes|Reverse_Flyes_With_External_Rotation|Reverse_Grip_Bent-Over_Rows|Reverse_Grip_Triceps_Pushdown|Reverse_Hyperextension|Reverse_Machine_Flyes|Reverse_Plate_Curls|Reverse_Triceps_Bench_Press|Rhomboids-SMR|Rickshaw_Carry|Rickshaw_Deadlift|Ring_Dips|Rocket_Jump|Rocking_Standing_Calf_Raise|Rocky_Pull-Ups_Pulldowns|Romanian_Deadlift|Romanian_Deadlift_from_Deficit|Rope_Climb|Rope_Crunch|Rope_Jumping|Rope_Straight-Arm_Pulldown|Round_The_World_Shoulder_Stretch|Rowing_Stationary|Runners_Stretch|Running_Treadmill|Russian_Twist|Sandbag_Load|Scapular_Pull-Up|Scissor_Kick|Scissors_Jump|Seated_Band_Hamstring_Curl|Seated_Barbell_Military_Press|Seated_Barbell_Twist|Seated_Bent-Over_One-Arm_Dumbbell_Triceps_Extension|Seated_Bent-Over_Rear_Delt_Raise|Seated_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension|Seated_Biceps|Seated_Cable_Rows|Seated_Cable_Shoulder_Press|Seated_Calf_Raise|Seated_Calf_Stretch|Seated_Close-Grip_Concentration_Barbell_Curl|Seated_Dumbbell_Curl|Seated_Dumbbell_Inner_Biceps_Curl|Seated_Dumbbell_Palms-Down_Wrist_Curl|Seated_Dumbbell_Palms-Up_Wrist_Curl|Seated_Dumbbell_Press|Seated_Flat_Bench_Leg_Pull-In|Seated_Floor_Hamstring_Stretch|Seated_Front_Deltoid|Seated_Glute|Seated_Good_Mornings|Seated_Hamstring|Seated_Hamstring_and_Calf_Stretch|Seated_Head_Harness_Neck_Resistance|Seated_Leg_Curl|Seated_Leg_Tucks|Seated_One-arm_Cable_Pulley_Rows|Seated_One-Arm_Dumbbell_Palms-Down_Wrist_Curl|Seated_One-Arm_Dumbbell_Palms-Up_Wrist_Curl|Seated_Overhead_Stretch|Seated_Palm-Up_Barbell_Wrist_Curl|Seated_Palms-Down_Barbell_Wrist_Curl|Seated_Side_Lateral_Raise|Seated_Triceps_Press|Seated_Two-Arm_Palms-Up_Low-Pulley_Wrist_Curl|See-Saw_Press_Alternating_Side_Press|Shotgun_Row|Shoulder_Circles|Shoulder_Press_-_With_Bands|Shoulder_Raise|Shoulder_Stretch|Side_Bridge|Side_Hop-Sprint|Side_Jackknife|Side_Lateral_Raise|Side_Laterals_to_Front_Raise|Side_Leg_Raises|Side_Lying_Groin_Stretch|Side_Neck_Stretch|Side_Standing_Long_Jump|Side_to_Side_Box_Shuffle|Side_To_Side_Chins|Side_Wrist_Pull|Side-Lying_Floor_Stretch|Single_Dumbbell_Raise|Single_Leg_Butt_Kick|Single_Leg_Glute_Bridge|Single_Leg_Push-off|Single-Arm_Cable_Crossover|Single-Arm_Linear_Jammer|Single-Arm_Push-Up|Single-Cone_Sprint_Drill|Single-Leg_High_Box_Squat|Single-Leg_Hop_Progression|Single-Leg_Lateral_Hop|Single-Leg_Leg_Extension|Single-Leg_Stride_Jump|Sit_Squats|Sit-Up|Skating|Sled_Drag_-_Harness|Sled_Overhead_Backward_Walk|Sled_Overhead_Triceps_Extension|Sled_Push|Sled_Reverse_Flye|Sled_Row|Sledgehammer_Swings|Smith_Incline_Shoulder_Raise|Smith_Machine_Behind_the_Back_Shrug|Smith_Machine_Bench_Press|Smith_Machine_Bent_Over_Row|Smith_Machine_Calf_Raise|Smith_Machine_Close-Grip_Bench_Press|Smith_Machine_Decline_Press|Smith_Machine_Hang_Power_Clean|Smith_Machine_Hip_Raise|Smith_Machine_Incline_Bench_Press|Smith_Machine_Leg_Press|Smith_Machine_One-Arm_Upright_Row|Smith_Machine_Overhead_Shoulder_Press|Smith_Machine_Pistol_Squat|Smith_Machine_Reverse_Calf_Raises|Smith_Machine_Squat|Smith_Machine_Stiff-Legged_Deadlift|Smith_Machine_Upright_Row|Smith_Single-Leg_Split_Squat|Snatch|Snatch_Balance|Snatch_Deadlift|Snatch_from_Blocks|Snatch_Pull|Snatch_Shrug|Speed_Band_Overhead_Triceps|Speed_Box_Squat|Speed_Squats|Spell_Caster|Spider_Crawl|Spider_Curl|Spinal_Stretch|Split_Clean|Split_Jerk|Split_Jump|Split_Snatch|Split_Squat_with_Dumbbells|Split_Squats|Squat_Jerk|Squat_with_Bands|Squat_with_Chains|Squat_with_Plate_Movers|Squats_-_With_Bands|Stairmaster|Standing_Alternating_Dumbbell_Press|Standing_Barbell_Calf_Raise|Standing_Barbell_Press_Behind_Neck|Standing_Bent-Over_One-Arm_Dumbbell_Triceps_Extension|Standing_Bent-Over_Two-Arm_Dumbbell_Triceps_Extension|Standing_Biceps_Cable_Curl|Standing_Biceps_Stretch|Standing_Bradford_Press|Standing_Cable_Chest_Press|Standing_Cable_Lift|Standing_Cable_Wood_Chop|Standing_Calf_Raises|Standing_Concentration_Curl|Standing_Dumbbell_Calf_Raise|Standing_Dumbbell_Press|Standing_Dumbbell_Reverse_Curl|Standing_Dumbbell_Straight-Arm_Front_Delt_Raise_Above_Head|Standing_Dumbbell_Triceps_Extension|Standing_Dumbbell_Upright_Row|Standing_Elevated_Quad_Stretch|Standing_Front_Barbell_Raise_Over_Head|Standing_Gastrocnemius_Calf_Stretch|Standing_Hamstring_and_Calf_Stretch|Standing_Hip_Circles|Standing_Hip_Flexors|Standing_Inner-Biceps_Curl|Standing_Lateral_Stretch|Standing_Leg_Curl|Standing_Long_Jump|Standing_Low-Pulley_Deltoid_Raise|Standing_Low-Pulley_One-Arm_Triceps_Extension|Standing_Military_Press|Standing_Olympic_Plate_Hand_Squeeze|Standing_One-Arm_Cable_Curl|Standing_One-Arm_Dumbbell_Curl_Over_Incline_Bench|Standing_One-Arm_Dumbbell_Triceps_Extension|Standing_Overhead_Barbell_Triceps_Extension|Standing_Palm-In_One-Arm_Dumbbell_Press|Standing_Palms-In_Dumbbell_Press|Standing_Palms-Up_Barbell_Behind_The_Back_Wrist_Curl|Standing_Pelvic_Tilt|Standing_Rope_Crunch|Standing_Soleus_And_Achilles_Stretch|Standing_Toe_Touches|Standing_Towel_Triceps_Extension|Standing_Two-Arm_Overhead_Throw|Star_Jump|Step_Mill|Step-up_with_Knee_Raise|Stiff_Leg_Barbell_Good_Morning|Stiff-Legged_Barbell_Deadlift|Stiff-Legged_Dumbbell_Deadlift|Stomach_Vacuum|Straight_Bar_Bench_Mid_Rows|Straight_Raises_on_Incline_Bench|Straight-Arm_Dumbbell_Pullover|Straight-Arm_Pulldown|Stride_Jump_Crossover|Sumo_Deadlift|Sumo_Deadlift_with_Bands|Sumo_Deadlift_with_Chains|Superman|Supine_Chest_Throw|Supine_One-Arm_Overhead_Throw|Supine_Two-Arm_Overhead_Throw|Suspended_Fallout|Suspended_Push-Up|Suspended_Reverse_Crunch|Suspended_Row|Suspended_Split_Squat|Svend_Press|T-Bar_Row_with_Handle|Tate_Press|The_Straddle|Thigh_Abductor|Thigh_Adductor|Tire_Flip|Toe_Touchers|Torso_Rotation|Trail_Running_Walking|Trap_Bar_Deadlift|Tricep_Dumbbell_Kickback|Tricep_Side_Stretch|Triceps_Overhead_Extension_with_Rope|Triceps_Pushdown|Triceps_Pushdown_-_Rope_Attachment|Triceps_Pushdown_-_V-Bar_Attachment|Triceps_Stretch|Tuck_Crunch|Two-Arm_Dumbbell_Preacher_Curl|Two-Arm_Kettlebell_Clean|Two-Arm_Kettlebell_Jerk|Two-Arm_Kettlebell_Military_Press|Two-Arm_Kettlebell_Row|Underhand_Cable_Pulldowns|Upper_Back_Stretch|Upper_Back-Leg_Grab|Upright_Barbell_Row|Upright_Cable_Row|Upright_Row_-_With_Bands|Upward_Stretch|V-Bar_Pulldown|V-Bar_Pullup|Vertical_Swing|Walking_Treadmill|Weighted_Ball_Hyperextension|Weighted_Ball_Side_Bend|Weighted_Bench_Dip|Weighted_Crunches|Weighted_Jump_Squat|Weighted_Pull_Ups|Weighted_Sissy_Squat|Weighted_Sit-Ups_-_With_Bands|Weighted_Squat|Wide_Stance_Barbell_Squat|Wide_Stance_Stiff_Legs|Wide-Grip_Barbell_Bench_Press|Wide-Grip_Decline_Barbell_Bench_Press|Wide-Grip_Decline_Barbell_Pullover|Wide-Grip_Lat_Pulldown|Wide-Grip_Pulldown_Behind_The_Neck|Wide-Grip_Rear_Pull-Up|Wide-Grip_Standing_Barbell_Curl|Wind_Sprints|Windmills|Worlds_Greatest_Stretch|Wrist_Circles|Wrist_Roller|Wrist_Rotations_with_Straight_Bar|Yoke_Walk|Zercher_Squats|Zottman_Curl|Zottman_Preacher_Curl";
function fkNameFold(s){ return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase().replace(/[^a-z0-9]+/g, ""); }
let _fkNameIdx = null;
function fkExdbNameIndex(){
  const W = typeof window !== "undefined" ? window : globalThis;
  const vi = W.EXDB_VI && typeof W.EXDB_VI === "object" ? W.EXDB_VI : null;
  const viN = vi ? Object.keys(vi).length : 0;
  const eq = W.FKEquip && Array.isArray(W.FKEquip.FAMILIES) ? W.FKEquip.FAMILIES.length : 0;
  if(_fkNameIdx && _fkNameIdx.viN === viN && _fkNameIdx.eq === eq) return _fkNameIdx;
  const en = {}, noImg = {}, all = {}, viMap = {}, bad = {};
  FK_EXDB_IDS.split("|").forEach(x=>{ const id = x.replace(/^!/, ""); if(x[0] === "!") noImg[id] = 1; all[id] = 1; en[fkNameFold(id.replace(/_/g, " "))] = id; });
  const addVi = (name, id)=>{ const k = fkNameFold(name); if(!k || !all[id]) return; if(viMap[k] && viMap[k] !== id) bad[k] = 1; else viMap[k] = id; };
  if(vi) Object.keys(vi).forEach(id=>{ const n = vi[id] && vi[id].n; if(n){ addVi(n, id); const m = String(n).match(/^(.*?)\s*\([^()]*\)\s*$/); if(m && m[1]) addVi(m[1], id); } });
  try{ if(eq) W.FKEquip.FAMILIES.forEach(f=> (f.opts || []).forEach(o=>{ if(o && o.x && o.n && !o.core) addVi(o.n, o.x); })); }catch(e){}
  Object.keys(bad).forEach(k=> delete viMap[k]);
  return (_fkNameIdx = { en, noImg, all, vi: viMap, viN, eq, memo: {} });
}
/* các nhóm trong ngoặc (cân ngoặc) — "A (B (C))" → ["B (C)", "C"] */
function fkParenParts(s){
  const out = [], st = [];
  for(let i = 0; i < s.length; i++){ if(s[i] === "(") st.push(i); else if(s[i] === ")" && st.length){ const a = st.pop(); out.push(s.slice(a + 1, i)); } }
  return out.sort((a, b)=> b.length - a.length);
}
/** "Kéo cáp ngồi (Seated Cable Rows)" → "Seated_Cable_Rows" · không khớp trọn → "" */
function fkExdbIdByName(name){
  const s = String(name || "").replace(/\s+/g, " ").trim().slice(0, 160); if(!s) return "";
  const I = fkExdbNameIndex();
  if(s in I.memo) return I.memo[s];
  let id = I.en[fkNameFold(s)] || I.vi[fkNameFold(s)] || "";
  if(!id){ for(const p of fkParenParts(s)){ if(/[A-Za-z]/.test(p) && !/[^\x00-\x7F]/.test(p) && I.en[fkNameFold(p)]){ id = I.en[fkNameFold(p)]; break; } } }
  if(!id){ const base = s.replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, "").trim(); if(base && base !== s) id = I.vi[fkNameFold(base)] || I.en[fkNameFold(base)] || ""; }
  I.memo[s] = id;
  /* tên Việt chưa giải được vì bản Việt hoá (exdb-vi-*.js) còn nạp lười → nạp nền 1 lần; lần vẽ sau sẽ giải được (bảng tự dựng lại khi EXDB_VI đổi) */
  if(!id && !I.viN && /[^\x00-\x7F]/.test(s)){
    try{ const W = typeof window !== "undefined" ? window : globalThis; if(W.fkLazy && typeof W.fkLazy.load === "function" && !fkExdbIdByName._kick){ fkExdbIdByName._kick = 1; Promise.resolve(W.fkLazy.load("exdbvi")).catch(()=>{ fkExdbIdByName._kick = 0; }); } }catch(e){}
  }
  return id;
}
function fkExdbKnown(id){ return !!fkExdbNameIndex().all[String(id || "")]; }
/** Bài lõi (khoá EXERCISES) có tên trùng TRỌN, hoặc phần tiếng Anh trong ngoặc trùng TRỌN — "" nếu không có */
function fkCoreKeyByName(name, exactOnly){
  const s = String(name || "").trim(); if(!s || typeof EXERCISES === "undefined" || !EXERCISES) return "";
  const f = fkNameFold(s), enOf = n=> { const m = /\(([^()]*[A-Za-z][^()]*)\)\s*$/.exec(String(n || "")); return m ? fkNameFold(m[1]) : ""; };
  const en = enOf(s);
  let hit = "";
  for(const k in EXERCISES){
    const e = EXERCISES[k]; if(!e || !e.name) continue;
    if(fkNameFold(e.name) === f) return k;
    if(!exactOnly && !hit && en && enOf(e.name) === en) hit = k;
  }
  return hit;
}
/** id free-exercise-db của 1 mục giáo án / buổi tập (exDbId đã lưu, hoặc giải từ tên) */
function fkItemExdbId(item){
  if(!item || !item.custom) return "";
  const c = item.custom;
  if(c.exDbId && /^[\w().,'-]{2,90}$/.test(String(c.exDbId))) return String(c.exDbId);
  return fkExdbIdByName(c.name);
}
/** Bài free-exercise-db (object có id/images, hoặc chỉ id) → ảnh đúng bài */
function fkThumbForExdb(ex){
  const id = String(ex && typeof ex === "object" ? ex.id || "" : ex || "");
  if(!id) return fkThumbNeutral(ex && typeof ex === "object" ? { name: ex.name, equipment: ex.equipment, muscle: (ex.primaryMuscles || []).join(" "), category: ex.category } : {});
  const cl = fkThumbClaims();
  const slug = fkThumbE3Maps().primary[id];
  const nm = id.replace(/_/g, " ");
  if(fkExdbNameIndex().noImg[id] && !(slug && !cl.e3[slug])) return fkThumbNeutral(ex && typeof ex === "object" ? { name: ex.name || nm, equipment: ex.equipment, muscle: (ex.primaryMuscles || []).join(" "), category: ex.category } : { name: nm, equipment: /kettlebell/i.test(nm) ? "kettlebell" : "" });   // 30/11: bài gốc không có ảnh → không tạo URL 404
  if(slug && !cl.e3[slug]) return { kind:"ex3d", src: fkThumbE3Url(slug), ref: slug, exdb: id };
  const imgs = ex && typeof ex === "object" && Array.isArray(ex.images) ? ex.images : null;
  /* bài chuẩn đã dùng ảnh 0 của chính id này → bài exdb trùng id hiện ảnh 1 (tư thế kết thúc) cho khỏi trùng hệt */
  const i = cl.exdb[id] && (!imgs || imgs.length > 1) ? 1 : 0;
  const src = imgs ? (imgs[i] ? EXDB_IMG_BASE + imgs[i] : (imgs[0] ? EXDB_IMG_BASE + imgs[0] : "")) : fkThumbExdbUrl(id, i);
  if(src) return { kind:"exdb", src, ref: id + "#" + i, exdb: id };
  return fkThumbNeutral({ name: ex.name, equipment: ex.equipment, muscle: (ex.primaryMuscles || []).join(" "), category: ex.category });
}
/** Mục giáo án / buổi tập ({ exerciseId } hoặc { custom }) — 30/11: giải bài từ tên khi thiếu exDbId (giáo án chia sẻ / PT / kho mẫu / bản cũ),
    rồi ảnh tự gắn (PT/người dùng), rồi ảnh bìa clip hướng dẫn đã gắn đúng bài (item.stock.thumb), cuối cùng ô trung tính. */
function fkThumbForItem(item){
  if(!item) return fkThumbNeutral({});
  if(!item.custom && item.exerciseId){
    const t = fkThumbForKey(item.exerciseId);
    if(t.kind === "neutral" && item.stock && item.stock.thumb && /^https:\/\//.test(String(item.stock.thumb))) return { kind:"stock", src: String(item.stock.thumb), ref: "stock" };
    return t;
  }
  const c = item.custom || {};
  /* M (01/12): bài Hyrox (custom.hxId) → ảnh bìa 3D TapEasy của chính bài / ảnh bài Gym cùng bài / ảnh free-exercise-db đúng bài (hyrox-exercises.js mediaFor).
     Không có → ô trung tính như trước. KHÔNG giải theo tên (tên Hyrox "SkiErg (SkiErg)" … không phải bài thư viện). */
  if(c.hxId){
    const W = typeof window !== "undefined" ? window : globalThis;
    const m = W.FKHyroxEx && W.FKHyroxEx.mediaFor ? W.FKHyroxEx.mediaFor(String(c.hxId)) : null;
    if(m && m.kind === "tapeasy3d") return { kind:"tapeasy3d", src: m.poster, small: m.small, ref: "t3d:" + m.act, clip: m.mp4 || "" };
    if(m && m.kind === "gym") return fkThumbForKey(m.gym);
    if(m && m.kind === "exdb") return fkThumbForExdb(m.exdb);
    return fkThumbNeutral({ name: c.name, equipment: c.equipment, muscle: c.muscle });
  }
  if(c.exDbId && /^[\w().,'-]{2,90}$/.test(String(c.exDbId))) return fkThumbForExdb(String(c.exDbId));   // id lạ (có "/"…) → bỏ qua, giải từ tên
  /* thứ tự: trùng TRỌN tên bài lõi → bài thư viện (tên Việt trọn / tên tiếng Anh). KHÔNG mượn ảnh bài lõi chỉ vì trùng phần tiếng Anh ngắn
     (vd "Kéo xô xuống tay hẹp (Lat Pulldown)" = Close-Grip Front Lat Pulldown của thư viện, KHÔNG phải bài lõi kéo xô tay rộng) */
  const core = fkCoreKeyByName(c.name, true);
  if(core){ const t = fkThumbForKey(core); if(t.kind !== "neutral") return t; }
  const xid = fkExdbIdByName(c.name);
  if(xid){ const t = fkThumbForExdb(xid); if(t.kind !== "neutral") return t; }
  const u = String(c.img || "");
  if(u && !/images\.pexels\.com|\/media\/people-ai\/|^assets\/ex-thumbs\//.test(u)) return { kind:"custom", src: u, ref: "custom" };   // ảnh PT/người dùng tự gắn
  if(item.stock && item.stock.thumb && /^https:\/\//.test(String(item.stock.thumb))) return { kind:"stock", src: String(item.stock.thumb), ref: "stock" };
  return fkThumbNeutral({ name: c.name, equipment: c.equipment, muscle: c.muscle });
}
/** Mục thư viện (library.js: src fitkit | exdb) */
function fkThumbForLib(x){
  if(!x) return fkThumbNeutral({});
  if(x.src === "fitkit" && x.id && typeof EXERCISES !== "undefined" && EXERCISES[x.id]) return fkThumbForKey(x.id);
  if(x.src === "exdb") return fkThumbForExdb(x.ex || x.exDbId || "");
  return x.img ? { kind:"custom", src: x.img, ref: "custom" } : fkThumbNeutral(x);
}
/** MỘT HÀM ẢNH BÌA CHO MỌI MÀN (30/11, v110): giáo án, buổi tập, chi tiết bài, màn tập, superset, kho mẫu, PT, thư viện.
    x = mục giáo án/buổi tập | mục thư viện ({ src:"fitkit"|"exdb" }) | khoá bài lõi (chuỗi). Thứ tự: ảnh minh hoạ đã duyệt (fkExArt, đang tắt)
    → khung 3D của chính bài → ảnh free-exercise-db đúng bài → ảnh tự gắn → ảnh bìa clip đã gắn → ô trung tính. Không bao giờ ảnh nhóm cơ chung. */
function fkThumbFor(x){
  if(typeof x === "string") return fkThumbForKey(x);
  if(x && (x.src === "fitkit" || x.src === "exdb") && !("custom" in x) && !("exerciseId" in x)) return fkThumbForLib(x);
  try{
    const W = typeof window !== "undefined" ? window : globalThis;
    const art = x && W.fkExArt && typeof W.fkExArt.thumb === "function" ? W.fkExArt.thumb(x) : "";
    if(art) return { kind:"art", src: art, ref: "art" };
  }catch(e){}
  return fkThumbForItem(x);
}
/** Ảnh "chính xác" (mọi nguồn trừ ô trung tính) — "" nếu chỉ có ô trung tính */
function fkThumbExactSrc(item){ const t = fkThumbFor(item); return t.kind === "neutral" ? "" : t.src; }
/** Bài có VIDEO THẬT (không tính link tìm kiếm)? → "own" | "clip" | "3d" | "yt" | "" — dùng cho nút ▶ trên ảnh bìa */
function fkHasGuideVideo(item){
  if(!item) return "";
  try{
    if(item.clipId) return "own";
    if(item.stock && item.stock.url) return "clip";
    const W = typeof window !== "undefined" ? window : globalThis;
    { const o = fkOwn3D(item); if(o && o.mp4) return "tapeasy"; }   // M: clip minh hoạ 3D TapEasy của chính bài
    const xid = item.custom ? fkItemExdbId(item) : (FK_THUMB_EXDB[item.exerciseId] || "");
    if(!item.custom && item.exerciseId && FK_EX3D_CORE[item.exerciseId]) return "3d";
    if(xid && fkThumbE3Maps().any[xid]) return "3d";
    if(W.FKYT && typeof W.FKYT.exKeyOf === "function"){ const meta = item.custom ? item.custom : (typeof EXERCISES !== "undefined" && EXERCISES[item.exerciseId]) || {}; const k = W.FKYT.exKeyOf(item, meta.name); if(k && W.FKYT.idsFor(k).length) return "yt"; }
  }catch(e){}
  return "";
}
function fkThumbEsc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, ch=> ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[ch]); }
function fkThumbInjectCss(){
  try{
    if(typeof document === "undefined" || !document.head || document.getElementById("fk-thumb-css")) return;
    const st = document.createElement("style"); st.id = "fk-thumb-css";
    st.textContent = ".fk-thn{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;overflow:hidden;color:#fff;"
      + "background:linear-gradient(135deg,hsl(var(--h,190) 42% 32%),hsl(var(--h,190) 48% 16%));"
      + "background:linear-gradient(135deg,color-mix(in srgb,var(--primary,#02A69E) 30%,hsl(var(--h,190) 42% 30%)),hsl(var(--h,190) 48% 15%))}"
      + ".fk-thn svg{width:46%;height:46%;max-width:72px;max-height:72px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}"
      + ".fk-thn b{font:700 10px/1 Inter,system-ui,sans-serif;letter-spacing:.06em;opacity:.92}"
      + ".thumb-wrap>.fk-thn{width:100%;height:100%}.fk-thn.lg{border-radius:16px;margin-bottom:12px}.fk-thn.lg b{font-size:14px}";
    document.head.appendChild(st);
  }catch(e){}
}
/** HTML ô ảnh: ảnh thật → <img>; trung tính → ô SVG (icon dụng cụ + chữ viết tắt).
    o: { cls, w, h, style, alt, lazy } — chuỗi do app tạo, mọi giá trị đều được thoát. */
function fkThumbHTML(t, o){
  o = o || {}; t = t || fkThumbNeutral({});
  const cls = fkThumbEsc(o.cls || "");
  const alt = fkThumbEsc(o.alt || "");
  if(t.kind !== "neutral" && t.src){
    const size = o.w ? ` width="${Number(o.w) || 56}" height="${Number(o.h || o.w) || 56}"` : "";
    const src = t.small && o.w && Number(o.w) <= 96 ? t.small : t.src;   // M: ô nhỏ (thẻ danh sách) → bản 192×144
    return `<img${cls ? ` class="${cls}"` : ""} src="${fkThumbEsc(src)}" data-thumb-src="${fkThumbEsc(t.kind)}"${size} alt="${alt}"${o.lazy === false ? "" : ` loading="lazy" decoding="async"`}${o.style ? ` style="${fkThumbEsc(o.style)}"` : ""} onerror="this.style.visibility='hidden'">`;
  }
  fkThumbInjectCss();
  const path = FK_THUMB_ICONS[t.equip] || FK_THUMB_ICONS.other;
  return `<div class="${cls ? cls + " " : ""}fk-thn" data-thumb-src="neutral" data-equip="${fkThumbEsc(t.equip || "other")}" role="img" aria-label="${alt || "Minh hoạ dụng cụ"}" style="--h:${Number(t.hue) || 190};${o.style ? fkThumbEsc(o.style) : ""}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>${t.abbr ? `<b>${fkThumbEsc(t.abbr)}</b>` : ""}</div>`;
}
/* Gắn ảnh đúng bài vào EXERCISES[*].img (mọi màn đang đọc meta.img: chi tiết bài, màn tập, PT, Trợ lý AI…).
   Giữ ảnh cũ ở _groupImg. Chạy lại khi trang nạp xong (phòng module thêm bài muộn). */
function fkThumbApplyAll(){
  try{
    if(typeof EXERCISES === "undefined" || !EXERCISES) return 0;
    let n = 0;
    Object.keys(EXERCISES).forEach(k=>{
      const e = EXERCISES[k]; if(!e || typeof e !== "object") return;
      if(/\/media\/exercise-ai\//.test(String(e.img || ""))) return;   // exercise-art.js (đang tắt) đã gắn ảnh minh hoạ đã duyệt → giữ
      const t = fkThumbForKey(k);
      if(!("_groupImg" in e)) e._groupImg = e.img;
      if(e.img !== t.src){ e.img = t.src; n++; }
      e.thumbKind = t.kind;
    });
    return n;
  }catch(e){ return 0; }
}
fkThumbApplyAll();
try{ if(typeof document !== "undefined" && document.addEventListener) document.addEventListener("DOMContentLoaded", fkThumbApplyAll); }catch(e){}
try{
  const W = typeof window !== "undefined" ? window : globalThis;
  W.fkThumb = { for: fkThumbFor, forKey: fkThumbForKey, forExdb: fkThumbForExdb, forItem: fkThumbForItem, forLib: fkThumbForLib, exact: fkThumbExactSrc,
    exdbIdByName: fkExdbIdByName, itemExdbId: fkItemExdbId, coreByName: fkCoreKeyByName, hasVideo: fkHasGuideVideo, exdbKnown: fkExdbKnown,
    html: fkThumbHTML, neutral: fkThumbNeutral, kindOf: fkThumbKind, abbr: fkThumbAbbr, apply: fkThumbApplyAll,
    ICONS: FK_THUMB_ICONS, KIND_HUE: FK_THUMB_KIND_HUE, EX3D: FK_EX3D_SLUGS, EX3D_CORE: FK_EX3D_CORE, MAP: FK_THUMB_EXDB, NOE3: FK_THUMB_NOE3,
    E3_BASE: FK_THUMB_E3_BASE, NEUTRAL_DIR: FK_THUMB_NEUTRAL_DIR };
}catch(e){}
