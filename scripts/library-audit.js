#!/usr/bin/env node
/* =========================================================================
   TapEasy — ĐO ẢNH BÌA + VIDEO HƯỚNG DẪN CHO MỌI BÀI (30/11/2026, chạy offline, không gọi mạng)
     node scripts/library-audit.js [--root <thư mục mã>] [--data <thư mục dữ liệu>] [--out <file.csv>] [--json]
   --data: thư mục chứa exercises.json (free-exercise-db dist) + prod_media_yt_index.json (media/yt/index.json trên tapeasy.app)
           + prod_media_indexes.json ({ wger, extra, ex3d } trên tapeasy.app). Thiếu → dùng tests/fixtures + media/ex3d của repo.
   Mỗi bài (68 bài lõi + 876 bài free-exercise-db) đo ở 3 chỗ:
     · thu_vien   — ô ảnh trong Thư viện bài tập (fkThumbForLib)
     · giao_an    — bài đã thêm vào giáo án / buổi tập (bài lõi: { exerciseId }; bài thư viện: { custom:{ name, exDbId } })
     · chia_se    — CÙNG bài sau khi đi qua giáo án cộng đồng / kho mẫu / PT giao / bản lưu cũ: chỉ còn { custom:{ name } } (mất exDbId, mất ảnh)
   Ảnh: ex3d | exdb | custom | stock | neutral (ô minh hoạ trung tính).  Video: 3d | clip | yt_tay (ID chọn tay, oEmbed) |
   yt_tu_dong (media/yt — YouTube Data API: tồn tại + nhúng được + tiêu đề khớp) | tim_kiem (chỉ link tìm YouTube).
   ========================================================================= */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const arg = (k, d)=>{ const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg("--root", path.join(__dirname, "..")));
const DATA = arg("--data", "") ? path.resolve(arg("--data")) : "";
const OUT = arg("--out", "");
const rd = f=> fs.readFileSync(f, "utf8");
const has = f=> { try{ fs.accessSync(f); return true; }catch(e){ return false; } };

function dataFile(name){ return DATA && has(path.join(DATA, name)) ? path.join(DATA, name) : ""; }
function prodIdx(){
  const f = dataFile("prod_media_indexes.json");
  if(f) return JSON.parse(rd(f));
  return { wger: JSON.parse(rd(path.join(ROOT, "tests/fixtures/wger-index.json"))), extra: JSON.parse(rd(path.join(ROOT, "tests/fixtures/extra-index.json"))),
    ex3d: JSON.parse(rd(path.join(ROOT, "media/ex3d/index.json"))) };
}

function makeCtx(){
  const idx = prodIdx();
  const ytAuto = dataFile("prod_media_yt_index.json") ? JSON.parse(rd(dataFile("prod_media_yt_index.json"))) : { items: {} };
  const ytMan = JSON.parse(rd(path.join(ROOT, "yt-manual.json")));
  const store = {};
  const ctx = { console, setTimeout: (f, ms)=> (ms || 0) <= 0 ? 0 : 0, clearTimeout(){}, setInterval: ()=> 0, Promise, Map, Set, JSON, Math, Date, Object, Array, String, Number, RegExp, Error, WeakMap, encodeURIComponent };
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.navigator = { onLine: true };
  ctx.localStorage = { getItem: k=> store[k] == null ? null : store[k], setItem: (k, v)=>{ store[k] = String(v); }, removeItem: k=>{ delete store[k]; } };
  ctx.location = { protocol: "https:", hostname: "tapeasy.app" };
  const json = body=> ({ ok: true, status: 200, json: async()=> JSON.parse(JSON.stringify(body)) });
  ctx.fetch = async url=>{
    const u = String(url);
    if(/media\/wger\/index\.json$/.test(u)) return json(idx.wger);
    if(/media\/extra\/index\.json$/.test(u)) return json(idx.extra);
    if(/media\/ex3d\/index\.json$/.test(u)) return json(idx.ex3d);
    if(/media\/yt\/index\.json$/.test(u)) return json(ytAuto);
    if(/yt-manual\.json$/.test(u)) return json(ytMan);
    return { ok: false, status: 404, json: async()=> null };
  };
  vm.createContext(ctx);
  const load = (f, extra)=>{ const p = path.join(ROOT, f); if(!has(p)) return false; try{ vm.runInContext(rd(p) + (extra || ""), ctx, { filename: f }); return true; }catch(e){ if(f !== "templates.js") console.warn("[audit] " + f + ": " + e.message); return false; } };
  load("data.js", "\n;globalThis.EXERCISES = EXERCISES;");
  load("templates.js", "\n;globalThis.TEMPLATES = typeof TEMPLATES !== 'undefined' ? TEMPLATES : null;");
  load("exdb.js", "\n;globalThis.__exdb = { fkThumbForItem: typeof fkThumbForItem === 'function' ? fkThumbForItem : null, fkThumbForLib: typeof fkThumbForLib === 'function' ? fkThumbForLib : null, fkThumbForExdb: typeof fkThumbForExdb === 'function' ? fkThumbForExdb : null, fkThumbExactSrc: typeof fkThumbExactSrc === 'function' ? fkThumbExactSrc : null };");
  ["exdb-vi-1.js", "exdb-vi-2.js", "exdb-vi-3.js"].forEach(f=> load(f));
  load("freevideos.js", "\n;globalThis.__fv = { findFreeExerciseVideos, FV_CORE_EXDB };");
  load("plan-tools.js");
  load("guide-links.js");
  ctx.__ytAuto = ytAuto.items || {}; ctx.__ytMan = (ytMan.items || ytMan);
  return ctx;
}

const tick = ()=> new Promise(r=> setImmediate(r));
function viStored(VI, id, en){
  const v = VI[id]; if(!v || !v.n) return en;
  const fold = s=> String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const m = v.n.match(/^(.*?)\s*\(([^()]*)\)\s*$/); const base = m ? m[1].trim() : v.n, paren = m ? m[2] : "";
  if(fold(base) === fold(en)) return paren && /[^\x00-\x7F]/.test(paren) ? v.n : en;
  if(m && /[^\x00-\x7F]/.test(paren)) return `${base} – ${paren} (${en})`;
  return `${base} (${en})`;
}

async function run(){
  const ctx = makeCtx();
  for(let i = 0; i < 5; i++) await tick();
  const X = ctx.__exdb, F = ctx.__fv, E = ctx.EXERCISES, VI = ctx.EXDB_VI || {}, YT = ctx.FKYT;
  const exFile = dataFile("exercises.json");
  const DB = exFile ? JSON.parse(rd(exFile)) : Object.keys(VI).map(id=> ({ id, name: id.replace(/_/g, " "), equipment: "", primaryMuscles: [], category: "", images: [id + "/0.jpg", id + "/1.jpg"] }));
  const byId = {}; DB.forEach(e=> byId[e.id] = e);
  /* các bài "phổ biến": bài lõi + bài dùng trong giáo án mẫu + lựa chọn dụng cụ (plan-tools) + bài exdb cùng động tác với bài lõi */
  const tplUse = new Set(); try{ (ctx.TEMPLATES || []).forEach(t=> Object.values(t.days || {}).forEach(d=> (d && d.ex || []).forEach(e=> tplUse.add(e[0])))); }catch(e){}
  const pop = new Set();
  try{ (ctx.FKEquip && ctx.FKEquip.FAMILIES || []).forEach(f=>{ f.opts.forEach(o=> pop.add(o.x)); (f.extra || []).forEach(x=> pop.add(x)); }); }catch(e){}
  Object.values(F.FV_CORE_EXDB || {}).forEach(x=> pop.add(x));
  try{ Object.keys((YT && YT.EXDB_ALIAS) || {}).forEach(x=> pop.add(x)); }catch(e){}
  const MG = (()=>{ const m = rd(path.join(ROOT, "library.js")).match(/const MUSCLE_GROUPS_UI = (\[[\s\S]*?\n\]);/); return vm.runInContext("(" + m[1] + ")", ctx); })();
  const groupOfExdb = ex=> { const g = MG.find(g=> (g.cat && g.cat.includes(ex.category))) || MG.find(g=> !g.cat && (g.ex || []).includes((ex.primaryMuscles || [])[0])); return g ? g.label : "Khác"; };
  const groupOfCore = e=> { const p = String(e.muscle || "").split("/").map(s=> s.trim()); const g = MG.find(g=> (g.vi || []).some(v=> p.includes(v))); return g ? g.label : "Khác"; };

  const thumbItem = item=>{
    if(ctx.fkThumbFor) { const t = ctx.fkThumbFor(item); return t; }                    // sau sửa: 1 hàm chung
    const t = X.fkThumbForItem(item);                                                    // trước: fkPlanThumbSrc = exact → stock.thumb → trung tính
    if(t.kind !== "neutral") return t;
    if(item.stock && item.stock.thumb) return { kind: "stock", src: item.stock.thumb };
    return t;
  };
  const exdbIdOf = item=> typeof ctx.fkItemExdbId === "function" ? ctx.fkItemExdbId(item) : (item.custom && item.custom.exDbId) || "";
  /* video như màn tập (ex-guide.js): 3D (findFreeExerciseVideos, id) + YouTube (FKYT.exKeyOf) ; chi tiết: clip tự do đầu tiên */
  const videoOf = async (item, meta)=>{
    const out = { v3d: "", clip: "", yt: "", ytIds: 0 };
    let r = [];
    try{ r = await F.findFreeExerciseVideos(meta); }catch(e){}
    const v3 = r.find(v=> v.ex3d && ((meta.exDbId && v.ids.includes(meta.exDbId)) || true));
    if(r[0] && r[0].ex3d) out.v3d = r[0].name; else if(r[0]) out.clip = r[0].provider + ": " + r[0].name;
    if(!out.v3d && v3 && r[0] !== v3) out.v3d = "";
    try{
      const k = YT.exKeyOf(item, meta.name);
      if(k){
        const ids = YT.idsFor(k); out.ytIds = ids.length;
        if(ids.length){
          if(k.indexOf("x:") === 0){ const id = k.slice(2); out.yt = ctx.__ytMan[id] && ctx.__ytMan[id].length ? "yt_tay" : "yt_tu_dong"; }
          else out.yt = "yt_tay";
        }
      }
    }catch(e){}
    return out;
  };
  const vkind = v=> v.v3d ? "3d" : v.clip ? "clip" : v.yt ? v.yt : "tim_kiem";
  const rows = [];
  for(const k of Object.keys(E)){
    const e = E[k];
    const lib = X.fkThumbForLib({ src: "fitkit", id: k, name: e.name });
    const item = { uid: "u_" + k, exerciseId: k, custom: null };
    const t = thumbItem(item);
    const vid = await videoOf(item, Object.assign({}, e));
    rows.push({ scope: tplUse.has(k) ? "giáo án mẫu" : "bài lõi", pop: 1, id: k, name: e.name, nhom: groupOfCore(e), dung_cu: e.equipment || "",
      thu_vien: lib.kind, giao_an: t.kind, chia_se: t.kind, anh_src: t.src || "", exdb_giai: "",
      video: vkind(vid), video_chia_se: vkind(vid), v3d: vid.v3d, clip: vid.clip, yt: vid.yt });
  }
  for(const ex of DB){
    const id = ex.id, en = ex.name, vi = viStored(VI, id, en);
    const lib = X.fkThumbForLib({ src: "exdb", ex, exDbId: id, name: en });
    const equipVi = { barbell: "Tạ đòn", dumbbell: "Tạ đơn", "body only": "Không dụng cụ", machine: "Máy", cable: "Cáp", kettlebells: "Tạ ấm", bands: "Dây kháng lực", "e-z curl bar": "Đòn EZ" }[ex.equipment] || ex.equipment || "—";
    const imgUrl = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/" + (ex.images && ex.images[0] || id + "/0.jpg");
    const inPlan = { uid: "p_" + id, exerciseId: null, custom: { name: vi, muscle: "", equipment: equipVi, img: imgUrl, exDbId: id } };
    const shared = { uid: "s_" + id, exerciseId: null, custom: { name: vi, muscle: "", equipment: equipVi, guide: "" } };   // routine/kho mẫu: mất exDbId + ảnh
    const t1 = thumbItem(inPlan), t2 = thumbItem(shared);
    const v1 = await videoOf(inPlan, { name: vi, equipment: equipVi, exDbId: id });
    const sid = exdbIdOf(shared);
    const v2 = await videoOf(shared, { name: vi, equipment: equipVi, exDbId: sid || null });
    rows.push({ scope: "thư viện 800+", pop: pop.has(id) ? 1 : 0, id, name: vi, nhom: groupOfExdb(ex), dung_cu: ex.equipment || "",
      thu_vien: lib.kind, giao_an: t1.kind, chia_se: t2.kind, anh_src: t2.src || "", exdb_giai: sid || "",
      video: vkind(v1), video_chia_se: vkind(v2), v3d: v1.v3d, clip: v1.clip, yt: v1.yt });
  }
  return rows;
}

const REAL = k=> k && k !== "neutral";
const VREAL = k=> k && k !== "tim_kiem";
function summary(rows){
  const n = rows.length, c = f=> rows.filter(f).length;
  const s = {
    tong: n,
    anh_thu_vien_that: c(r=> REAL(r.thu_vien)), anh_giao_an_that: c(r=> REAL(r.giao_an)), anh_chia_se_that: c(r=> REAL(r.chia_se)),
    video_that: c(r=> VREAL(r.video)), video_chia_se_that: c(r=> VREAL(r.video_chia_se)),
    video_3d: c(r=> r.video === "3d"), video_clip: c(r=> r.video === "clip"), video_yt_tay: c(r=> r.video === "yt_tay"), video_yt_tu_dong: c(r=> r.video === "yt_tu_dong"), chi_tim_kiem: c(r=> r.video === "tim_kiem"),
    chi_tim_kiem_chia_se: c(r=> r.video_chia_se === "tim_kiem"),
    pho_bien: c(r=> r.pop), pho_bien_video_that: c(r=> r.pop && VREAL(r.video)), pho_bien_chi_tim_kiem: c(r=> r.pop && !VREAL(r.video)),
  };
  const by = key=>{ const o = {}; rows.forEach(r=>{ const k = r[key] || "—"; const x = o[k] || (o[k] = { tong: 0, anh_chia_se_that: 0, anh_thu_vien_that: 0, video_that: 0, video_chia_se_that: 0 }); x.tong++; if(REAL(r.chia_se)) x.anh_chia_se_that++; if(REAL(r.thu_vien)) x.anh_thu_vien_that++; if(VREAL(r.video)) x.video_that++; if(VREAL(r.video_chia_se)) x.video_chia_se_that++; }); return o; };
  s.theo_nhom = by("nhom"); s.theo_dung_cu = by("dung_cu");
  return s;
}
function toCsv(rows){
  const q = s=> `"${String(s == null ? "" : s).replace(/"/g, '""')}"`;
  const cols = ["scope", "pop", "id", "name", "nhom", "dung_cu", "thu_vien", "giao_an", "chia_se", "exdb_giai", "anh_src", "video", "video_chia_se", "v3d", "clip", "yt"];
  const head = ["pham_vi", "pho_bien", "id", "ten_bai", "nhom_co", "dung_cu", "anh_thu_vien", "anh_giao_an", "anh_khi_chia_se_PT_kho_mau", "exdb_id_giai_tu_ten", "anh_src_khi_chia_se", "video", "video_khi_chia_se", "clip_3d", "clip_tu_do", "youtube"];
  return "﻿" + [head.join(",")].concat(rows.map(r=> cols.map(k=> q(r[k])).join(","))).join("\n");
}
if(require.main === module){
  run().then(rows=>{
    const s = summary(rows);
    if(OUT){ fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true }); fs.writeFileSync(OUT, toCsv(rows)); fs.writeFileSync(OUT.replace(/\.csv$/, ".summary.json"), JSON.stringify(s, null, 1)); }
    if(process.argv.includes("--json")) process.stdout.write(JSON.stringify(s));
    else { const t = Object.assign({}, s); delete t.theo_nhom; delete t.theo_dung_cu; console.log(JSON.stringify(t, null, 1)); }
  }).catch(e=>{ console.error(e); process.exit(1); });
}
module.exports = { run, summary };
