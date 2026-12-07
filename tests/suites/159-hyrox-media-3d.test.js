/* 01/12/2026 (pha M) — Chủ app (ảnh bản xem thử, Hyrox → chi tiết "SkiErg (SkiErg)"): "Bài SkiErg đang không có ảnh bìa, không có video minh hoạ
   — tìm bổ sung và sửa lại, xem có bài nào bị thế không." Trước: 33/33 bài kho Hyrox là ô icon trung tính + chỉ có nút tìm YouTube.
   Nay: ảnh bìa + clip minh hoạ 3D TapEasy (dựng bằng chính engine hyrox/run3d) cho 27 bài, ảnh đúng bài cho 2 bài khác, YouTube đã kiểm oEmbed cho
   8 trạm + thruster; mọi khoá còn lại nằm trong danh sách ngoại lệ CÓ LÝ DO (hyrox-exercises.js NO3D). */
"use strict";
const { assert } = require("../lib/framework");
const fs = require("fs"), path = require("path");
const { toHyrox, ROOT, read } = require("../lib/hyrox-helper");
/* ngoại lệ bài Gym tham chiếu (GYM_REFS) không có ảnh thật — giữ ô trung tính, có lý do */
const GYM_EXC = { stretch:"Giãn cơ toàn thân: nhiều động tác, không có 3D / ảnh khớp chặt", bulgarian:"Bulgarian split squat: chưa có clip 3D, free-exercise-db không có bài khớp chặt" };
function webpSize(buf){   // RIFF....WEBPVP8 / VP8L / VP8X → [w, h]
  if(buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WEBP") return null;
  const t = buf.toString("ascii", 12, 16);
  if(t === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  if(t === "VP8L"){ const b = buf.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  if(t === "VP8X") return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
  return null;
}
function mp4Info(buf){   // thời lượng (mvhd), có rãnh âm thanh?, mã h264 (avc1)
  const i = buf.indexOf("mvhd"); if(i < 0) return null;
  const v = buf[i + 4], ts = v === 1 ? buf.readUInt32BE(i + 24) : buf.readUInt32BE(i + 16), du = v === 1 ? Number(buf.readBigUInt64BE(i + 28)) : buf.readUInt32BE(i + 20);
  return { sec: du / ts, audio: buf.indexOf("soun") >= 0, avc: buf.indexOf("avc1") >= 0, faststart: buf.indexOf("moov") < buf.indexOf("mdat") };
}
module.exports = {
  name: "Hyrox: ảnh bìa + clip minh hoạ 3D TapEasy cho mọi bài (SkiErg…), YouTube đã kiểm, ngoại lệ có lý do (pha M)",
  area: "hyrox/hyrox-exercises.js, hyrox/hyrox-home.js, hyrox/hyrox-sessions.js, hyrox/hyrox-workout.js, exdb.js, video.js, guide-links.js, ex-guide.js, hyrox/media/, assets/ex3d-tapeasy/",
  async define(t){
    const app = await t.app({ state:{ onboarded:true, authDone:true } });
    const r = await toHyrox(app); assert.ok(r.ok, "không vào được Hyrox");

    t.test("HM-01: MỌI khoá kho Hyrox (33 bài + 25 bài Gym tham chiếu) có ảnh THẬT ở kho bài + giáo án, hoặc nằm trong ngoại lệ có lý do", ()=>{
      const rows = app.evj(`FKHyroxLib.all().map(x=> x.src === "hyrox" ? ({ id:x.id, hx:1, kind: fkThumbFor(FKHyrox.makeItem(x.id)).kind, row: /<img/.test(FKHyroxLib.thumb(x)), why: x.hx.no3d || "" })
        : ({ id:x.id, hx:0, kind: fkThumbFor({ uid:x.id, exerciseId:x.id, custom:null }).kind, row: /<img/.test(FKHyroxLib.thumb(x)) }))`);
      assert.equal(rows.filter(x=> x.hx).length, 33); assert.equal(rows.filter(x=> !x.hx).length, 25);
      const bad = rows.filter(x=> x.kind === "neutral" && !(x.hx ? x.why : GYM_EXC[x.id]));
      assert.deepEqual(bad.map(x=> x.id), [], "bài thiếu ảnh mà không có lý do");
      rows.filter(x=> x.kind !== "neutral").forEach(x=> assert.ok(x.row, "kho bài không vẽ ảnh: " + x.id));
      const exc = rows.filter(x=> x.kind === "neutral").map(x=> x.id).sort();
      assert.deepEqual(exc, ["bulgarian", "stretch"]);   // N (05/12): thruster tạ đơn, ôm tạ đi bộ, đẩy máy chạy, kéo cáp đã có clip 3D riêng → KHÔNG còn bài kho Hyrox nào là ô trung tính
      const n4 = app.evj(`["hx-thruster","hx-goblet-carry","hx-tm-push","hx-cable-pull"].map(id=> [id, fkThumbFor(FKHyrox.makeItem(id)), FKHyroxEx.mediaFor(id, "f")])`);
      const want4 = { "hx-thruster":"db_thruster", "hx-goblet-carry":"goblet_carry", "hx-tm-push":"treadmill_push", "hx-cable-pull":"cable_hand_over_hand" };
      n4.forEach(([id, th, mf])=>{ assert.equal(th.kind, "tapeasy3d", id); assert.equal(th.src, "hyrox/media/" + want4[id] + "_m.webp", id); assert.equal(mf.mp4, "hyrox/media/" + want4[id] + "_f.mp4", id + " bản nữ"); });
      /* 8 trạm + 6 bài chạy: ảnh 3D TapEasy của chính bài */
      const st = app.evj(`FKHyroxEx.LIST.filter(x=> x.cat === "station" || x.cat === "run").map(x=> [x.id, fkThumbFor(FKHyrox.makeItem(x.id))])`);
      st.forEach(([id, th])=>{ assert.equal(th.kind, "tapeasy3d", id); assert.match(th.src, /^(hyrox\/media|assets\/ex3d-tapeasy)\/[a-z_]+_m\.webp$/, id); assert.match(th.small, /_m_s\.webp$/); });
      assert.equal(app.evj(`fkThumbFor(FKHyrox.makeItem("hx-skierg")).src`), "hyrox/media/skierg_m.webp");
    });

    t.test("HM-02: file thật trên đĩa — 24 hoạt động × nam/nữ (M3: gỡ 7 hoạt động không bài nào dùng; N: + 4 bài mới): ảnh 640×480 ≤ 40 KB + bản nhỏ 192×144; clip H.264 câm 3–5,2 s ≤ 400 KB, faststart", ()=>{
      const acts = app.evj(`FKHyroxEx.M3D_ACTS`), noclip = app.evj(`FKHyroxEx.M3D_NOCLIP`), base = a=> app.evj(`FKHyroxEx.mediaBase(${JSON.stringify(a)})`);
      assert.equal(acts.length, 24); for(const a of ["db_thruster", "goblet_carry", "treadmill_push", "cable_hand_over_hand"]) assert.ok(acts.includes(a), a);
      let total = 0;
      acts.forEach(a=> ["m", "f"].forEach(g=>{
        const b = path.join(ROOT, base(a), a + "_" + g);
        const P = fs.readFileSync(b + ".webp"), S = fs.readFileSync(b + "_s.webp"); total += P.length + S.length;
        assert.deepEqual(webpSize(P), [640, 480], a + g); assert.ok(P.length <= 40 * 1024, a + g + " poster " + P.length);
        assert.deepEqual(webpSize(S), [192, 144], a + g + " nhỏ"); assert.ok(S.length <= 8 * 1024, a + g + " nhỏ " + S.length);
        if(noclip[a]){ assert.ok(!fs.existsSync(b + ".mp4"), a + ": không được có clip (động tác khác)"); return; }
        const V = fs.readFileSync(b + ".mp4"); total += V.length; const info = mp4Info(V);
        assert.ok(V.length <= 400 * 1024, a + g + " clip " + V.length);
        assert.ok(info && info.sec >= 3 && info.sec <= 5.2, a + g + " thời lượng " + (info && info.sec));
        assert.ok(info.avc && !info.audio && info.faststart, a + g + " phải H.264, câm, faststart");
      }));
      assert.ok(total < 13 * 1024 * 1024, "tổng dung lượng " + total);
      /* M3: không file mồ côi — mọi file trong hyrox/media là media của một hoạt động trong M3D_ACTS */
      const want = new Set(); acts.filter(a=> base(a) === "hyrox/media/").forEach(a=> ["m", "f"].forEach(g=> [".webp", "_s.webp"].concat(noclip[a] ? [] : [".mp4"]).forEach(x=> want.add(a + "_" + g + x))));
      const have = fs.readdirSync(path.join(ROOT, "hyrox/media"));
      assert.deepEqual(have.filter(f=> !want.has(f)), [], "file mồ côi trong hyrox/media"); assert.equal(have.length, want.size);
      /* mọi hoạt động trong M3D_ACTS được ít nhất một bài kho Hyrox (M3D_OF) hoặc một khối buổi tập (FKHyroxSessions.EX m3d) dùng */
      const used = new Set(Object.values(app.evj(`FKHyroxEx.M3D_OF`)).concat(app.evj(`Object.values(FKHyroxSessions.EX).map(e=> e.m3d).filter(Boolean)`)));
      assert.deepEqual(acts.filter(a=> !used.has(a)), [], "hoạt động 3D không bài nào dùng");
    });

    t.test("HM-03: chi tiết SkiErg (kho bài) — khối video đầu màn = clip 3D tự chạy câm lặp + nút ▶/tạm dừng + nhãn 'Minh hoạ 3D TapEasy'; YouTube 2 góc đã kiểm ở NGAY DƯỚI", async ()=>{
      app.ev(`FKHyrox.setProfile({ division:"open", gender:"male" }); openLibDetail("hx:hx-skierg")`);
      const sc = app.lastHtml("sheet-content"), vb = (sc.match(/class="vblock" id="(vb\d+)"/) || [])[1];
      assert.ok(vb, "không có khối video"); await app.settle(40);
      const h = app.lastHtml(vb);
      assert.match(h, /class="vb-own"/); assert.match(h, /<video class="vb-own-v" src="hyrox\/media\/skierg_m\.mp4" poster="hyrox\/media\/skierg_m\.webp"/);
      assert.match(h, / autoplay muted loop playsinline preload="metadata"/); assert.match(h, /Minh hoạ 3D TapEasy/); assert.match(h, /class="vb-own-btn" aria-label="Tạm dừng minh hoạ 3D"/);
      assert.match(h, new RegExp('id="' + vb + 'r"'), "thiếu phần YouTube bên dưới");
      assert.match(sc, /data-ytid="B0lIgT5PHc8"/, "tab Hướng dẫn thiếu video Concept2"); assert.match(sc, /data-ytid="IZHFGuf9cE4"/);
      assert.ok(!/Video hướng dẫn bài này có trên YouTube — mở trang tìm/.test(h + app.lastHtml(vb + "r")), "vẫn chỉ có câu mời tìm YouTube");
      /* nữ → bản nữ */
      app.ev(`closeSheet(); FKHyrox.setProfile({ gender:"female" }); openLibDetail("hx:hx-skierg")`);
      const vb2 = (app.lastHtml("sheet-content").match(/class="vblock" id="(vb\d+)"/) || [])[1]; await app.settle(40);
      assert.match(app.lastHtml(vb2), /skierg_f\.mp4/); app.ev(`closeSheet(); FKHyrox.setProfile({ gender:"male" })`);
      /* M3: sheet MỚI mở ở đầu (trước giữ vị trí cuộn sheet trước → chi tiết bài kế tiếp mất khối 3D đầu sheet); gán SAU khi hiện nền */
      assert.match(read("app.js"), /bd\.classList\.add\("open"\);\s*\n\s*if\(!wasOpen\)\{ try\{ sc\.scrollTop = 0; \}/, "openSheet phải đưa sheet mới về đầu");
    });

    t.test("HM-04: chi tiết bài trong giáo án (đúng màn trong ảnh chủ app) — ảnh bìa thật + clip 3D; nút ▶ trên ảnh bìa; ex-guide màn tập có slide 3D TapEasy", async ()=>{
      const it = app.evj(`(()=>{ const it = FKHyrox.makeItem("hx-skierg"); const p = getActivePlan(); p.days[state.selectedDay || todayDayKey()].items.unshift(it); saveState(); return it; })()`);
      assert.equal(app.evj(`fkPlanThumbSrc(${JSON.stringify(it)})`), "hyrox/media/skierg_m.webp");
      assert.equal(app.evj(`fkHasGuideVideo(${JSON.stringify(it)})`), "tapeasy");
      assert.match(app.evj(`fkPlayBadge(${JSON.stringify(it)})`), /cam-badge play/);
      assert.equal(app.evj(`getExerciseMeta(${JSON.stringify(it)}).img`), "hyrox/media/skierg_m.webp");
      app.ev(`state.selectedDay = state.selectedDay || todayDayKey(); openExerciseDetail(${JSON.stringify(it.uid)}, true)`); await app.settle(40);
      const vb = "vb" + app.ev("_vbSeq");   // khối video do video.js chèn bằng DOM (không nằm trong chuỗi HTML của sheet)
      assert.ok(vb && /skierg_m\.mp4/.test(app.lastHtml(vb)), "chi tiết giáo án không có clip 3D"); app.ev(`closeSheet()`);
      assert.match(read("ex-guide.js"), /fkOwn3D\(item\)[\s\S]{0,120}label: "3D TapEasy"/, "màn tập (ex-guide) chưa có slide 3D TapEasy");
    });

    t.test("HM-05: YouTube — chỉ ID đã kiểm oEmbed (11 ký tự, trong bảng YT/YT_GYM); trạm dùng khoá hx:, bài không cùng động tác KHÔNG mượn video", ()=>{
      const k = app.evj(`["hx-skierg","hx-sled-push","hx-sled-pull","hx-bbj","hx-row","hx-farmers","hx-lunge","hx-wallball","hx-thruster","hx-alt-db-row","hx-alt-lat-pulldown"].map(id=> [id, FKYT.exKeyOf(FKHyrox.makeItem(id), ""), FKYT.idsFor(FKYT.exKeyOf(FKHyrox.makeItem(id), ""))])`);
      const m = Object.fromEntries(k.map(x=> [x[0], x]));
      ["hx-skierg","hx-sled-push","hx-sled-pull","hx-bbj","hx-wallball"].forEach(id=>{ assert.equal(m[id][1], "hx:" + id); assert.equal(m[id][2].length, 2, id); });
      assert.deepEqual(m["hx-row"][2].slice(0, 1), ["4zWu1yuJ0_g"]); assert.equal(m["hx-row"][2].length, 2, "row: Concept2 + góc 2 bài Gym");
      assert.equal(m["hx-farmers"][1], "farmercarry"); assert.equal(m["hx-lunge"][2][0], "hiC0WzzdVwM"); assert.deepEqual(m["hx-thruster"][2], ["1KYPZ-Jzo3w"]);
      assert.equal(app.evj(`FKHyroxEx.ytKey("hx-alt-db-row")`), "x:Bent_Over_Two-Dumbbell_Row", "row 2 tạ đơn: video bài free-exercise-db CÙNG động tác (media/yt trên tapeasy.app) — KHÔNG mượn row MỘT tay của Gym (dbrow)");
      assert.notEqual(m["hx-alt-db-row"][1], "dbrow");
      assert.equal(m["hx-alt-lat-pulldown"][1], "latpulldown");
      const all = app.evj(`[].concat(...Object.values(FKHyroxEx.YT))`); all.forEach(id=> assert.match(id, /^[A-Za-z0-9_-]{11}$/));
      /* ID dùng chung chỉ được giữa các bài CHẠY (cùng kỹ thuật chạy Hyrox); trong 1 bài không trùng */
      /* "bài chạy" = nhóm Chạy HOẶC bài có khoá run (vd hx-alt-run "Chạy thay máy" run:"sub") */
      const yt = app.evj(`Object.entries(FKHyroxEx.YT).map(([id, v])=> { const x = FKHyroxEx.byId(id); return [id, x.cat === "run" || !!x.run ? "run" : x.cat, v]; })`), owner = {};
      yt.forEach(([id, cat, v])=>{ assert.equal(new Set(v).size, v.length, "ID trùng trong " + id);
        v.forEach(y=>{ if(owner[y] && !(owner[y].cat === "run" && cat === "run")) assert.fail("ID " + y + " dùng cho cả " + owner[y].id + " và " + id); owner[y] = owner[y] || { id, cat }; }); });
      assert.match(read("hyrox/hyrox-exercises.js"), /ĐÃ KIỂM oEmbed 01\/12\/2026/);
      /* M3 (02/12): bài phổ biến có thêm video đã kiểm — chạy (1 km / sau trạm / biến tốc / tempo), treo xà, lunge 2 góc, lunge bước đi, row 2 tạ đơn */
      const k2 = app.evj(`["hx-run-1k","hx-run-comp","hx-run-interval","hx-run-tempo","hx-hang","hx-lunge","hx-walk-lunge"].map(id=> [id, FKYT.exKeyOf(FKHyrox.makeItem(id), ""), FKYT.idsFor(FKYT.exKeyOf(FKHyrox.makeItem(id), "")).length])`);
      k2.forEach(([id, key, n])=>{ assert.ok(key, id + " không có khoá video"); assert.equal(n, 2, id + " phải có 2 video đã kiểm"); });
      /* Y (02/12): 7 bài thay thế / bổ trợ trước chỉ có nút tìm — ID đã kiểm oEmbed 02/12 (khoá hx:, đúng thứ tự) */
      const Y = { "hx-tm-push":["ub9awWoXAd4"], "hx-goblet-carry":["m1asi2vwlwA","ijl7oy_0A7k"], "hx-alt-band-ski":["eaBUQgt8vGo","jDAxfUpSypc"],
        "hx-alt-plate-push":["oRyDt3ivTag","5XszE8nfTm0"], "hx-alt-hill-sprint":["VzHQUh5jzsI","iuRkesShAAE"], "hx-alt-rope-pull":["J3iRU44n5gE"], "hx-alt-run":["apT8NGhN_0U","OGViZ7da018"] };
      const k3 = app.evj(`${JSON.stringify(Object.keys(Y))}.map(id=> [id, FKYT.exKeyOf(FKHyrox.makeItem(id), ""), FKYT.idsFor(FKYT.exKeyOf(FKHyrox.makeItem(id), ""))])`);
      k3.forEach(([id, key, ids])=>{ assert.equal(key, "hx:" + id, id); assert.deepEqual(ids, Y[id], id); });
      /* Y2 (02/12, chủ app "gắn link video YouTube vào"): roxzone + kéo cáp nay có video GẦN NHẤT đã kiểm oEmbed, kèm ghi chú YT_NOTE hiện dưới khung video */
      const Y2 = { "hx-roxzone":["MkbOCfFW8cA","eRfcV6WA71w"], "hx-cable-pull":["2lUKBftYajw"] };
      const k4 = app.evj(`${JSON.stringify(Object.keys(Y2))}.map(id=> [id, FKYT.exKeyOf(FKHyrox.makeItem(id), ""), FKYT.idsFor(FKYT.exKeyOf(FKHyrox.makeItem(id), "")), FKHyroxEx.ytNote(id)])`);
      k4.forEach(([id, key, ids, note])=>{ assert.equal(key, "hx:" + id, id); assert.deepEqual(ids, Y2[id], id); assert.ok(note.length > 20, id + " cần ghi chú video gần nhất"); });
      assert.match(app.evj(`FKHyroxEx.ytNote("hx-cable-pull")`), /tay đổi tay bằng dây[^]*tương tự cho cáp/);
      assert.match(app.evj(`FKYT.stripHTML("hx:hx-cable-pull", "Kéo cáp")`), /class="ytg-note"[^>]*>Video minh hoạ kỹ thuật kéo tay đổi tay/);
      assert.ok(!/ytg-note/.test(app.evj(`FKYT.stripHTML("hx:hx-skierg", "SkiErg")`)), "bài có video đúng: không ghi chú");
      /* mọi bài Hyrox chưa có clip 3D (NO3D) đều có ≥ 1 video YouTube (khoá "x:" = video thư viện nạp lúc chạy từ media/yt/index.json — vd hx-broad-jump Standing_Long_Jump) */
      const no3d = app.evj(`Object.keys(FKHyroxEx.NO3D).map(id=> [id, FKHyroxEx.ytKey(id), FKYT.idsFor(FKHyroxEx.ytKey(id)).length])`);
      no3d.forEach(([id, key, n])=> assert.ok(n >= 1 || /^x:/.test(key), id + " (không có 3D) phải có ≥ 1 video YouTube"));
      /* N (05/12): 4 bài này nay CÓ 3D riêng (không còn trong NO3D) — vẫn giữ video YouTube riêng đã kiểm ở dưới khối 3D */
      ["hx-thruster","hx-goblet-carry","hx-tm-push","hx-cable-pull"].forEach(id=>{ assert.ok(!no3d.find(x=> x[0] === id), id + " không còn trong NO3D"); assert.ok(app.evj(`FKYT.idsFor(FKHyroxEx.ytKey(${JSON.stringify(id)})).length`) >= 1, id + ": video riêng đã kiểm"); });
      assert.match(read("hyrox/hyrox-exercises.js"), /Y \(02\/12\/2026\)[^\n]*ĐÃ KIỂM oEmbed 02\/12\/2026/);
    });

    t.test("HM-06: giới thiệu buổi — mỗi khối có ảnh bài (cùng nguồn kho bài) hoặc chấm màu khi không có ảnh đúng; 3D chỉ dùng khi ĐÚNG động tác", ()=>{
      const r = app.evj(`(()=>{ const S = FKHyroxSessions, ks = new Set(S.STATION_KEYS.concat(Object.keys(S.EX)).concat(["run"]));
        return Array.from(ks).map(k=> [k, S.blockThumb(k)]); })()`);
      const m = Object.fromEntries(r), none = r.filter(x=> !x[1]).map(x=> x[0]).sort();
      assert.deepEqual(none, [], "N (05/12): không còn khối nào thiếu ảnh — 4 bài cuối đã có 3D riêng");
      assert.match(m.thruster, /db_thruster_m_s\.webp$/); assert.match(m.goblet_carry, /goblet_carry_m_s\.webp$/); assert.match(m.treadmill_push, /treadmill_push_m_s\.webp$/); assert.match(m.cable_pull, /cable_hand_over_hand_m_s\.webp$/);
      assert.match(m.skierg, /skierg_m_s\.webp$/); assert.match(m.air_squat, /air_squat_m_s\.webp$/); assert.match(m.bike, /air_bike_m_s\.webp$/); assert.match(m.run, /run_m_s\.webp$/);
      assert.ok(!/wall_ball/.test(m.thruster || ""), "thruster không được mượn ảnh wall ball");
      assert.equal(m.burpee, "hyrox/media/burpee_m_s.webp", "khối Burpee: ảnh burpee riêng của Hyrox (M3)");
      const w = read("hyrox/hyrox-workout.js"); assert.match(w, /sx\.blockThumb\(/); assert.match(w, /class="hw-blk-img/);
      assert.match(read("hyrox/hyrox-workout.css"), /\.hw-blk-img\{[^}]*var\(--border\)/);
    });

    t.test("HM-07: ảnh/clip KHÔNG có logo / chữ HYROX trong tên file; nạp lười — không trong ASSETS/HX_ASSETS, sw.js cache runtime MEDIA3D có giới hạn", ()=>{
      const sw = read("sw.js"), A = sw.slice(sw.indexOf("const ASSETS"), sw.indexOf("];", sw.indexOf("const ASSETS")));
      assert.ok(!/hyrox\/media|ex3d-tapeasy/.test(A), "không precache ảnh/clip 3D");
      assert.match(sw, /const MEDIA3D_MAX = \d+;/); assert.match(sw, /MEDIA3D_RE\.test\(url\.pathname\)\) return e\.respondWith\(media3d\(e\)\)/);
      fs.readdirSync(path.join(ROOT, "hyrox/media")).forEach(f=> assert.ok(!/hyrox/i.test(f), f));
      assert.match(read("scripts/prepare-www.sh"), /hyrox\/media/);
    });
  }
};
