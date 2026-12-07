#!/usr/bin/env node
/* =========================================================================
   TapEasy — ĐO ẢNH BÌA + VIDEO MINH HOẠ của mọi bài Hyrox (pha M, 01/12/2026)
   node scripts/hyrox-media-audit.js --out <file.csv> [--gym <file_gym.csv>]
   Nạp app thật vào vm (tests/lib/harness.js), chuyển sang Hyrox (tests/lib/hyrox-helper.js), rồi với MỌI khoá:
     - 33 bài kho Hyrox (8 trạm · chạy · bổ trợ · không có máy) + 25 bài sức mạnh tham chiếu kho Gym (GYM_REFS)
     - mọi khoá bài trong kho buổi (hyrox-sessions.js EX + 8 trạm + khối chạy) — cả khoá chỉ xuất hiện trong khối buổi
   đo ở từng màn: kho bài (ô ảnh hàng), chi tiết bài (ảnh đầu + video), giáo án / Bài tập trong buổi (ảnh thẻ), giới thiệu buổi
   (ảnh khối), thẻ đề xuất AI / lịch tuần / kho buổi (thẻ BUỔI — không có ảnh bài theo thiết kế → "—").
   Cột ảnh: that (ảnh thật: 3D TapEasy / 3D thư viện / free-exercise-db) | trung_tinh (ô icon) | khong (không có khung ảnh).
   Cột video: 3d_tapeasy | clip | 3d | yt (YouTube đã kiểm) | tim_kiem (chỉ nút tìm YouTube) .
   --gym: thêm bảng 68 bài lõi Gym (ảnh + video) để so "ảnh Gym không đổi trừ danh sách bổ sung".
   ========================================================================= */
"use strict";
const fs = require("fs"), path = require("path");
const { createApp } = require("../tests/lib/harness");
const { toHyrox } = require("../tests/lib/hyrox-helper");
const arg = k=>{ const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : ""; };

(async ()=>{
  const app = await createApp({ state:{ onboarded:true, authDone:true } });
  const gymRows = arg("--gym") ? app.evj(`Object.keys(EXERCISES).map(k=>{ const it = { uid:k, exerciseId:k, custom:null }; const t = fkThumbFor(it);
      return { k, name: EXERCISES[k].name, kind: t.kind, src: t.src || "", video: (typeof fkHasGuideVideo === "function" ? fkHasGuideVideo(it) : "") || (FKYT.exKeyOf(it, EXERCISES[k].name) ? "yt" : "tim_kiem") }; })`) : null;
  const r = await toHyrox(app); if(!r.ok) throw new Error("không vào được Hyrox");
  await app.settle(30);
  const rows = app.evj(`(()=>{
    const E = FKHyroxEx, S = FKHyroxSessions, H = FKHyrox, out = [];
    const real = t=> t && t.kind !== "neutral" && t.src ? "that" : "trung_tinh";
    const vid = (item, name)=>{ const v = (typeof fkHasGuideVideo === "function" ? fkHasGuideVideo(item) : "");
      if(v === "tapeasy") return "3d_tapeasy"; if(v) return v;
      return FKYT.exKeyOf(item, name) && FKYT.idsFor(FKYT.exKeyOf(item, name)).length ? "yt" : "tim_kiem"; };
    const libRow = x=>{ const h = FKHyroxLib.thumb(x); return /<img/.test(h) ? "that" : "trung_tinh"; };
    const own = it=> (typeof fkOwn3D === "function" ? fkOwn3D(it) : null);
    /* 1) kho bài Hyrox (bài hx) */
    FKHyroxLib.all().forEach(x=>{
      if(x.src === "hyrox"){
        const it = H.makeItem(x.id); const t = fkThumbFor(it), o = own(it);
        const cov = /class="ld-media hx-cover"/.test(FKHyroxLib.tabsHTML(x));
        out.push({ nhom: x.hx.cat, khoa: x.id, ten: x.name, kho_bai: libRow(x), chi_tiet_anh: (o && o.mp4) || cov ? "that" : "khong", chi_tiet_video: vid(it, x.name),
          giao_an: real(t), nguon_anh: t.kind, anim: x.hx.anim || (x.hx.st || ""), ghi_chu: x.hx.no3d ? "NGOẠI LỆ: " + x.hx.no3d : x.hx.m3d ? "3D TapEasy: " + x.hx.m3d : "" });
      } else {
        const it = { uid:x.id, exerciseId:x.id, custom:null }; const t = fkThumbFor(it);
        out.push({ nhom:"strength(gym)", khoa: x.id, ten: x.name, kho_bai: libRow(x), chi_tiet_anh: (typeof fkThumbForLib === "function" && fkThumbForLib(x).kind !== "neutral") ? "that" : "trung_tinh",
          chi_tiet_video: vid(it, x.name), giao_an: real(t), nguon_anh: t.kind, anim:"", ghi_chu: ({ stretch:"NGOẠI LỆ: giãn cơ toàn thân nhiều động tác — không có 3D / ảnh khớp chặt", bulgarian:"NGOẠI LỆ: chưa có clip 3D Bulgarian split squat; free-exercise-db không có bài khớp chặt" })[x.id] || (t.kind === "tapeasy3d" ? "Gym bổ sung 3D TapEasy (v111)" : "") });
      }
    });
    /* 2) mọi khoá bài trong kho buổi (khối) — ảnh ở màn giới thiệu buổi */
    const keys = new Set(S.STATION_KEYS.concat(Object.keys(S.EX)));
    S.LIST.forEach(x=> (x.parts || []).forEach(p=> (p.blocks || []).forEach(b=>{ if(b.type !== "rest") keys.add(b.type === "run" ? "run" : b.key); })));
    keys.forEach(k=>{
      const e = S.exInfo(k) || {}; const hx = e.hx || (k === "run" ? "hx-run-1k" : null);
      const it = hx ? H.makeItem(hx) : e.gym ? { uid:e.gym, exerciseId:e.gym, custom:null } : null;
      const t = it ? fkThumbFor(it) : null;
      const intro = typeof S.blockThumb === "function" ? (S.blockThumb(k) ? "that" : "trung_tinh") : "khong";
      out.push({ nhom:"khoi_buoi", khoa: k, ten: (e.vi || k) + (e.en ? " (" + e.en + ")" : ""), kho_bai: "—", chi_tiet_anh: "—", chi_tiet_video: it ? vid(it, it.custom ? it.custom.name : "") : "— (khối chỉ có trong buổi, không có màn chi tiết)",
        giao_an: t ? real(t) : "— (không vào giáo án)", nguon_anh: t ? t.kind : "", anim: e.anim || "", gioi_thieu_buoi: intro });
    });
    return out;
  })()`);
  const cols = ["nhom", "khoa", "ten", "kho_bai", "chi_tiet_anh", "chi_tiet_video", "giao_an", "gioi_thieu_buoi", "nguon_anh", "anim", "the_ai_lich_tuan_kho_buoi", "ghi_chu"];
  const csv = s=> /[",\n]/.test(String(s)) ? '"' + String(s).replace(/"/g, '""') + '"' : String(s == null ? "" : s);
  const lines = [cols.join(",")].concat(rows.map(r=> cols.map(c=> csv(c === "the_ai_lich_tuan_kho_buoi" ? "— (thẻ buổi, không có ảnh bài)" : r[c] == null ? (c === "gioi_thieu_buoi" ? "—" : "") : r[c])).join(",")));
  const out = arg("--out") || "hyrox_media_audit.csv"; fs.writeFileSync(out, "﻿" + lines.join("\n"));
  const miss = rows.filter(r=> (r.kho_bai === "trung_tinh") || (r.giao_an !== "that" && r.nhom !== "khoi_buoi") || r.chi_tiet_video === "tim_kiem" || (r.nhom !== "khoi_buoi" && r.nhom !== "strength(gym)" && r.chi_tiet_anh !== "that"));
  const sum = { tong: rows.length, bai_kho: rows.filter(r=> r.nhom !== "khoi_buoi").length, khoi_buoi: rows.filter(r=> r.nhom === "khoi_buoi").length,
    thieu_anh_kho: rows.filter(r=> r.kho_bai === "trung_tinh").length, thieu_anh_giao_an: rows.filter(r=> r.nhom !== "khoi_buoi" && r.giao_an !== "that").length,
    thieu_anh_chi_tiet_hx: rows.filter(r=> r.nhom !== "khoi_buoi" && r.nhom !== "strength(gym)" && r.chi_tiet_anh !== "that").length,
    chi_tim_kiem: rows.filter(r=> r.chi_tiet_video === "tim_kiem").length, video_3d_tapeasy: rows.filter(r=> r.chi_tiet_video === "3d_tapeasy").length,
    khoi_buoi_thieu_anh: rows.filter(r=> r.nhom === "khoi_buoi" && r.gioi_thieu_buoi !== "that").length, bai_thieu_bat_ky: miss.length };
  console.log(JSON.stringify(sum));
  if(gymRows){
    const g = [["khoa", "ten", "nguon_anh", "anh", "video", "src"].join(",")].concat(gymRows.map(x=> [x.k, csv(x.name), x.kind, x.kind === "neutral" ? "trung_tinh" : "that", x.video, csv(x.src)].join(",")));
    fs.writeFileSync(arg("--gym"), "﻿" + g.join("\n"));
    console.log(JSON.stringify({ gym_bai: gymRows.length, gym_trung_tinh: gymRows.filter(x=> x.kind === "neutral").map(x=> x.k), gym_tim_kiem: gymRows.filter(x=> x.video === "tim_kiem").map(x=> x.k) }));
  }
  app.dispose && app.dispose(); process.exit(0);
})().catch(e=>{ console.error(e); process.exit(1); });
