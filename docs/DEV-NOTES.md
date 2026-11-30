# TapEasy — Ghi chú phát triển (cập nhật 30/11/2026, web v109 — gói "chỉ Gym" G1 + G2, Hyrox CHƯA phát hành; tapeasy.app đang v98 cho tới khi gói v109 được upload)

Đọc file này trước khi sửa app. Nó ghi lại các quyết định, lỗi đã sửa và "bẫy" dễ làm sai.

## 1. Hạ tầng & cách đưa bản mới lên

- Web: https://tapeasy.app — JS thuần (không framework), Capacitor cho Android/iOS. Repo GitHub `thangvu030198-ai/fitkit-app`.
- Deploy web: nén file đã sửa thành `deploy-bundle.zip` → upload vào `github.com/thangvu030198-ai/fitkit-app/upload/main` → workflow "Giải nén gói mã nguồn" tự giải nén → "Web — build & đưa lên tapeasy.app" (~1–2 phút). Android/iOS tự build theo.
- **Mỗi lần đổi file web phải tăng số `CACHE = "fitkit-vNN"` trong `sw.js`** (hiện v109 trong repo; tapeasy.app đang v98 cho tới khi gói v109 lên), nếu không máy người dùng vẫn chạy bản cũ. File JS/asset mới phải thêm vào danh sách `ASSETS` trong `sw.js` (test 08-integration kiểm tra) và `scripts/prepare-www.sh` nếu có danh sách.
- Kiểm tra bản mới đã lên: mở tapeasy.app, xem `caches.keys()` có `fitkit-vNN` và nội dung file trong cache đó (fetch thường có thể bị service worker cũ trả bản cũ).
- Cloud Functions (AI): workflow "Firebase — đẩy rules + Cloud Functions" → Run workflow, ô functions = `true` (~3 phút). Lỗi "Failed to list functions" là lỗi tạm của Google → chạy lại.
- Log máy chủ: Google Cloud Logging, project `tapeasy-2ce8f`, lọc `analyzeInbodyReport` / `analyzeFoodPhoto`.
- Test: `node tests/run.js` (≈1000 test, ~7 phút) hoặc `--only <số suite>`. **3 test đỏ CŨ, đã biết, không liên quan**: 06-security (quét library.js), 70-people-ai ×2. Không được để thêm test đỏ mới.
- Bảo mật: không ghi khoá API/mật khẩu vào code hay chat; khoá AI nằm ở Admin → Trợ lý AI (Firestore `ai_secret/main`) và secret `VISION_API_KEY`.

## 1b. Cờ phát hành Hyrox — `HYROX_LIVE` (30/11, gói v109 "chỉ Gym")

- `sport-picker.js` có MỘT cờ `const HYROX_LIVE = true|false;`. **Repo làm việc: `true`** (test Hyrox 120–143 và bản xem thử cổng 8772 chạy). **Bản trên GitHub / tapeasy.app khi Hyrox chưa phát hành: `false`** — đây là dòng DUY NHẤT khác giữa hai bên (ngoài việc không có thư mục `hyrox/`).
- Cờ `false`: thẻ Hyrox trong màn chọn bộ môn là "COMING SOON" như v98 (nút "Hyrox · Sắp ra mắt" khoá), `FKSport.set("hyrox")` trả `false`, `FKSport.loadHyrox()` bị từ chối (không chèn `<script>`/`<link>` nào tới `hyrox/`), máy đang lưu `fk_sport=hyrox` được ghi lại `fitness` lúc khởi động + `fixPlan()` trả giáo án Fitness, dòng "Bộ môn" ở Hồ sơ ghi "Fitness — Hyrox, Running, Cycling sắp ra mắt". Các móc Hyrox trong `app.js`, `ai-coach.js`, `training-pro.js`, `community.js`, `pt.js`, `session-focus.js` đều có điều kiện `window.FKHyrox && …` / `FKSport.current()` → không làm gì.
- `sw.js` không cần cờ: `HX_ASSETS` không nằm trong `ASSETS` (không tải lúc cài); `precacheHx()` chỉ chạy khi cache cũ đã có `hyrox-core.js` hoặc trang gửi `FK_HX_PRECACHE` (chỉ `hyrox-core.js` gửi) — cả hai không xảy ra khi cờ tắt. `scripts/prepare-www.sh` (bản native) và workflow build web chạy được khi thiếu `hyrox/` (chỉ cảnh báo).
- **Gói deploy "chỉ Gym" KHÔNG được chứa**: `hyrox/` (nhất là `hyrox/run3d/*.glb`, `hyrox/vendor`), `tests/suites/120…143-hyrox-*`, `tests/lib/hyrox-helper.js`, `docs/HYROX-*.md`, `scripts/hyrox3d/`. Test 151 (`151-hyrox-release-flag`) kiểm cờ tắt ở cả hai cây và báo đỏ nếu cây phát hành (cờ `false`) lại có thư mục `hyrox/`.
- **Khi phát hành Hyrox: đặt `HYROX_LIVE = true` + đưa thư mục `hyrox/` lên** (kèm test 120–143, `tests/lib/hyrox-helper.js`, docs Hyrox), tăng `CACHE`. Gói v109 + cách kiểm / quay lui: `E:\khovideogym\clips\_gym_upgrade\DEPLOY_v109.md`.

## 2. AI (Trợ lý, chụp món ăn, đọc InBody)

- Mọi chức năng AI dùng chung khoá + cấu hình của **Trợ lý AI** (Admin) và chung hạn mức **20 lượt/người/ngày** (`ai_rate`). Mỗi lần quét = 1 lượt; lỗi máy chủ thì hoàn lượt.
- Thứ tự model đọc ảnh (`functions/vision.js`): "Model đọc ảnh" trong Admin (nên ĐỂ TRỐNG trừ khi cổng apivn.vn có model đọc ảnh) → Gemini gọi thẳng Google: `gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.8-flash` → `gemini-flash-latest` → model chat còn lại.
- Bẫy đã gặp: model deepseek trên apivn **không xem được ảnh** (luôn trả "không có món"); Google đã khoá `gemini-2.5-*` với tài khoản mới (404); `gemini-3.8-flash` hay quá tải (503) và chậm → đã giảm suy luận (`reasoning_effort: low`), mỗi model chờ tối đa 40 s (InBody 55 s), tổng 115 s, app chờ 130 s.
- InBody: AI đọc đủ chỉ số (cân, cơ xương, mỡ kg/%, nước, protein, khoáng, nội tạng, BMR, điểm, BMI, FFM, SLM, ECW/TBW, SMI, eo/hông, cân mục tiêu, kiểm soát cân/mỡ/cơ, phân tích nạc & mỡ từng phần) + khối đánh giá `eval` (tóm tắt, trạng thái 4 chỉ số, điểm tốt, cần cải thiện, lời khuyên, so với lần trước, đo lại sau X ngày) trong CÙNG 1 lần gọi. App gửi kèm hồ sơ + ≤6 lần đo trước. Không có `eval` → app tự đánh giá bằng luật (không tốn lượt).
- InBody lưu ở `state.inbodyLogs` (trường camelCase: weight, bodyFatPct, muscleMassKg, ffmKg, segLean, segFat, eval…). Có xoá từng lần / xoá tất cả (thẻ "Thành phần cơ thể" trang chủ → Xoá kết quả). Trang chi tiết có hình cơ thể nam/nữ tự vẽ (SVG) 5 vùng.

## 3. Buổi tập — các lỗi nghiêm trọng đã sửa (đừng làm hỏng lại)

- **Mất buổi tập khi chuyển app** (iOS/Android tắt app nền): buổi đang dở giờ được chụp vào `localStorage` key `fk_active_session_v1` sau mỗi thao tác, mỗi 3 s, khi app xuống nền. Mở lại → hỏi "Tiếp tục / Kết thúc & lưu / Bỏ buổi". Hết hạn sau 20 giờ. Hàm: `fkSessSnapshot`, `fkSessRestore`, `fkSessRestoreSoon` (gọi từ `finishBoot` trong pt.js — lưu ý `init()` trong app.js KHÔNG được gọi khi chạy thật). Mọi trường mới thêm vào `session` phải là dữ liệu JSON được.
- Test harness: `setTimeout` > 1000 ms không chạy trong test → hẹn giờ khởi động phải ≤ 1000 ms.

## 4. Bài tập: một bên / hai bên

- Phân loại 944 bài trong `exercise-side.js` (`fkExerciseSide(meta)`): **uni** (luôn từng bên, 107 bài), **either** (làm được cả hai kiểu, 164), **bi** (chỉ hai bên, 673). Sửa nhóm: bảng `CORE` (bài lõi) / `X` (thư viện). Danh sách duyệt: `E:\khovideogym\clips\_side_audit\side.csv`.
- Bài "either" có bộ chọn "Hai tay | Từng tay" (chân: "Hai chân | Từng chân"), nhớ theo từng bài; giáo án có thể đặt sẵn. Bài "uni" mặc định ghi T/P, có "Ghi gộp".
- Dữ liệu hiệp từng bên: trái ở `r.kg/r.reps/r.rpe`, phải ở `r.R.{kg,reps,rpe}`; `fkRowRpe` lấy RPE cao hơn. setLog có `mode: "uni"|"both"`; "Lần trước" và gợi ý tăng tạ chỉ so với **cùng kiểu**. Khối lượng từng bên = cộng 2 bên; giữ quy ước kg/quả cho tạ đơn.
- Thanh hiệp ở đáy (`session-focus.js`) có tab T/P + RPE từng bên khi tập từng bên. Màn superset/circuit (`training-pro.js`) vẫn ghi gộp.

## 5. Video & ảnh bài tập

- Khớp video ↔ bài phải **chặt** (`freevideos.js`): một tay/hai tay, tư thế quỳ/ngồi/đứng/nằm, dụng cụ, cáp cao/thấp, biến thể đặc thù phải khớp. Không chắc → không gắn clip, hiện nút YouTube đúng tên bài. (Lỗi cũ: kéo cáp cao một tay quỳ hiện clip ngồi kéo cáp hai tay.) Báo cáo: `E:\khovideogym\clips\_video_audit\`.
- YouTube: `guide-links.js` + `yt-manual.json` (ID đã xác minh qua oEmbed). Bài chưa có ID → link tìm kiếm YouTube theo tên tiếng Anh. Không bịa ID.
- Ảnh bìa (`fkThumb` trong exdb.js): ưu tiên poster video 3D của chính bài (`media/ex3d`) → ảnh free-exercise-db đúng bài → ô minh hoạ trung tính `assets/ex-thumbs/*.svg`. **Không dùng ảnh nhóm cơ chung** (lỗi cũ: cả nhóm Đùi trước cùng 1 ảnh). Báo cáo: `E:\khovideogym\clips\_thumb_audit\`.
- Không dùng ảnh người thật/người nổi tiếng/thương hiệu mới; ảnh người dùng tự gửi thì được.

## 6. Giao diện & khác

- Theme qua token CSS (`--accent`, `--text`, `--fk-ov-rgb`, `--fk-sheet-2-rgb`…); mọi màn mới phải rõ ở theme Sáng & tối.
- "Chế độ gọn" (Hồ sơ) chỉ ẩn bớt khối phụ, không đổi bố cục.
- Bộ môn (`sport-picker.js`, `FKSport`): Fitness + **Hyrox** chạy (23/11); Running / Cycling "coming soon". Chọn lại ở menu ☰ → "Chọn bộ môn khác". Lựa chọn lưu `localStorage fk_sport`. **Mã/dữ liệu Hyrox nằm trong `hyrox/` và chỉ nạp khi chọn Hyrox** (không thêm vào `index.html`; js/css liệt kê ở `HX_ASSETS` của `sw.js` — KHÔNG ở `ASSETS`, để người chỉ tập Fitness không tải lúc cài). Giáo án Hyrox có `plan.sport = "hyrox"`; buổi/giáo án thiếu `sport` = gym; màn thống kê dùng `fkFinDates()` thay cho đọc thẳng `state.finishedDates`. Chi tiết: `docs/HYROX-INTEGRATION.md` §8–9.
- Đã bỏ hiệu ứng mở app (lag). Màn tập toàn màn hình, có nút Quay lại; sheet không có header tự thêm nút Quay lại.
- Chụp món ăn: camera trực tiếp + chọn ảnh thư viện; InBody: chụp hoặc chọn ảnh có sẵn.

## 6b. Hyrox — màn mô phỏng race (H3, 23/11) — bẫy & quy tắc

- **Giao diện mọi màn mới (kể cả Hyrox) theo hệ thiết kế Gym**: token theme, Sáng/Tối, lớp sẵn có (`.sheet`, `.sess-back`, `.sf-bar`/`.sf-done`, `.stat-box`, `.btn-*`, `.soon-badge`, `toast()`); không màu cứng / font riêng (test 134 HR-04 quét `hyrox-race.css`; màu cứng chỉ trong khối `KHUNG 3D`). Bản demo/mockup chỉ để minh hoạ LUỒNG.
- **Engine 3D + glb chỉ MỘT bản ở `hyrox/run3d/`** (app + bản native + `media/hyrox/run/viewer.html` dùng chung). `media/` không vào gói deploy → đừng trỏ app vào `media/`.
- CSP có `'wasm-unsafe-eval'` (giải nén meshopt) — KHÔNG thêm `'unsafe-eval'`.
- Màn toàn màn hình tự dựng (không qua `#sheet-backdrop`) phải: bọc `fkHandleBack` một lần, nghe Esc ở `document` khi mở, ẩn thanh mời cài (`.fk-install`, z 940), gỡ mọi listener/timer khi đóng.
- Test vm (DOM giả `tests/lib/dom.js`): `getElementById` LUÔN trả phần tử (tự tạo), `querySelector(".x")` trả phần tử rời → đừng kiểm "đã đóng" bằng `getElementById`; giữ tham chiếu (vd `FKHyroxRace.isOpen()`, `modalEl`).
- Đo rò bộ nhớ bằng Playwright: `waitForSelector` trả ElementHandle giữ cây DOM đã gỡ → phải `.dispose()`, nếu không sẽ tưởng rò. Chụp màn hình lúc đang giữ chuột làm Chromium huỷ con trỏ (pointercancel) → khi chụp nút "giữ", giữ bằng phím Space.
- Script chụp/đo dùng lại: `E:\khovideogym\clips\_hyrox_app\tools\` (xem `docs/HYROX-INTEGRATION.md` §10).

## 6c. Hyrox — buổi tập 3D + kho buổi tập (T2, 24/11) — bẫy & quy tắc

- Mỗi ngày của giáo án mẫu Hyrox trỏ tới một buổi trong `hyrox/hyrox-sessions.js` (`day.hxSession` + `day.hxSig`). "Bắt đầu buổi tập" bị chặn ở `renderSessionStep` (không phải `startSession`) để giữ mọi lớp bọc (sàng lọc sức khoẻ, tập bù, XP). Sửa ngày (thêm/bớt bài) → chữ ký lệch → màn tập Gym. Đổi cấu trúc ngày giáo án → tăng `plan.hx.v` để giáo án cũ tự dựng lại.
- Tiền tố CSS `.hs-*` đã thuộc health-safety (`.hs-card`, `.hs-today`, `.hs-home`…) → kho buổi tập dùng `.hxs-*`, màn chơi dùng `.hw-*` (+ `.hr-*` của race).
- Icon: chỉ tên có trong `icons.js` mới hiện hình; tên lạ hiện CHẤM TRÒN (vd `volume_up`, `pause`, `view_in_ar`, `speed`) → vẽ SVG nét riêng (xem `OWN` trong `hyrox-workout.js`, `IC3D` trong `hyrox-sessions.js`).
- Máy trạng thái buổi tập (`hyrox-workout-core.js`) thuần JSON + `Date.now()`; khoá `fk_hyrox_workout_v1` (20 giờ). EMOM: bấm xong KHÔNG sang bước — chờ hết phút.
- Test vm: `document.removeEventListener` của DOM giả không gỡ gì → đo rò bằng cách bọc add/remove (test 139); `closest()` trả phần tử rời → gọi hành động qua `FKHyroxWorkout._act(name, k)`.
- Chụp ảnh / đo bằng Playwright MCP: **trình duyệt dùng chung với agent khác** (tab "current" có thể đổi) → script phải kiểm `page.url()` trước; service worker trả file cũ (SWR) → dùng `_hyrox_app/tools/t2_reload.js` (gỡ SW, tắt cache HTTP).
- Bộ test đầy đủ > 10 phút → chạy từng suite (`--only <tên file>`), gộp kết quả.

## 6d. Hyrox — clip có dụng cụ, plank cẳng tay, giọng đọc ghi sẵn (T4, 24/11)

- Engine `hyrox/run3d/hyrox-run3d.js` **t2.0**: khoá mới `back_squat`, `goblet_squat`, `deadlift`, `kb_swing`, `air_bike`, `dead_hang`, `hanging_knee_raise` (bí danh `front_squat`→`back_squat`, `bike`→`air_bike`, `hang`→`dead_hang`). Đạo cụ (thanh đòn, tạ ấm, khung xà, xe đạp gió) ở `box_props.glb` (71 KB, nạp lười lần đầu gặp bài có tạ), gắn vào gốc nhân vật, clip `Prop_<Clip>_<M|F>` chạy theo `ath.cur.time`. Đổi `?v=` engine ở 3 nơi (race, workout, viewer) khi đổi VERSION.
- Ánh xạ bài → hoạt động: `anim` trong `EX` của `hyrox-sessions.js`. Quy tắc (test 140): khối có tạ KHÔNG được dùng hoạt động tay không (air_squat/rest/…); bài chưa có clip riêng → clip gần nhất CÓ dụng cụ (thruster tạ đơn → wall_ball bóng, lunge tạ đơn → sandbag_lunge, slam_ball → wall_ball, goblet_carry → farmers_carry).
- Giọng đọc: `hyrox/voice/vi.mp3` + `vi.json` (47 câu, Piper `vi_VN-vais1000-medium`, CC BY 4.0, tạo cục bộ bằng `E:\khovideogym\clips\_hyrox3d\tools\tts\`). Thứ tự: file ghi sẵn (câu trọn) → speechSynthesis nếu máy CÓ giọng vi-VN (câu có số) → ghép mảnh ghi sẵn → bíp. `say(text, urgent, keys, full)` — thêm câu mới: thêm vào `phrases.json`, chạy lại gen + `sprite.py`, tăng `v` trong vi.json và `?v=` trong `voiceLoad`. `actx` bị đóng khi đóng màn → `vReady()` gọi `audio()` để tạo lại.
- Nguồn Blender: `hyrox_box6.blend`; script `E:\khovideogym\clips\_hyrox3d\scripts\t4\` (PHASE_T4.md).

## 6e. Hyrox — SkiErg đúng kỹ thuật + bài thay thế khi không có máy (T5, 24/11)

- Engine **t3.0** (`?v=t3.0` ở hyrox-race.js, hyrox-workout.js, viewer), `sw.js` CACHE **fitkit-v103**. Sửa SW: cache 3D (HX3D) nay giữ `?v=` trong khoá (trước đây bỏ ?v nên lần mở đầu sau khi nâng engine vẫn nhận engine cũ); lưu bản mới thì xoá bản cũ cùng file; mất mạng → bản cũ.
- `Work_SkiErg` (nam+nữ) dựng lại: đứng sát máy, đỉnh kiễng mũi chân, gập khuỷu ~95° tay ngang trán–cằm, gập hông 65° + gối 60°, tay kết thúc ngang gối sát chân; 2 ròng rọc SkiErg nới ra ±0,28 m (station_01.glb). Máy SkiErg trang trí trong box_tiles.glb CHƯA đổi.
- Khoá mới: `slam_ball`, `band_ski_pull`, `straight_arm_pulldown` (bí danh lat_pulldown), `db_bent_over_row` (bí danh db_row), `plate_push` (root motion Work_PlatePush, có tịnh tiến). Đạo cụ trong `box_props.glb` (nạp lười, 120 KB).
- Dữ liệu: `hyrox-exercises.js` — cat `alt` (11 bài thay thế, `how` 3–4 ý, `ALTS[trạm].conv` quy đổi ƯỚC LƯỢNG, `EQUIP`, `alternativesFor()`); bài trạm có `alternatives`. `hyrox-sessions.js` — nhóm `nomach` (8 buổi), `NEED`/`SWAP`/`adapt(x, equip)` (đổi khối cần máy, giữ cấu trúc + thời lượng ước). Hồ sơ Hyrox `equip` (`FKHyrox.setProfile({equip:{skierg:false}})`). Màn giới thiệu buổi: "Tôi không có máy" + chip "Dụng cụ có ở phòng tập". Màn chi tiết bài trạm: mục "Không có máy? Thay bằng".
- Giọng đọc +6 câu (vi.json v t5.1). Test mới 142, 143; sửa kỳ vọng 123/124/136/140/141 cho thay đổi chủ ý.
- Nguồn Blender `hyrox_box7.blend`; script `E:\khovideogym\clips\_hyrox3d\scripts\t5\` (PHASE_T5.md).

## 6f. Hyrox — rà soát hoạt ảnh buổi tập (K, 26/11) — bẫy & quy tắc
- **Hoạt ảnh nhân vật không còn là `animations` glTF**: `athlete_m/f.glb` chỉ có lưới + skin; 30 clip nằm trong khối gọn **hxa** (`scenes[0].extras.hxa` + 1 bufferView: quaternion int16 sai phân bậc 2, vị trí chỉ cho `pelvis`). Engine t5.0 giải mã (`hxDecodeAnim`), glb cũ có `animations` vẫn chạy. Test đọc tên clip qua `athClips()` (140, 143).
- **Mọi track nội suy bậc 3** (`hxSmoothClips`: Catmull-Rom vị trí; quaternion theo thành phần + chuẩn hoá; vòng lặp `WrapAroundEnding`). Ngoại lệ giữ slerp: track quay trọn vòng (dấu quaternion lật ở mối nối) và track khoá thưa (bước > ~74°). **Không dùng `resample` cho `box_props.glb`** (compress_run.mjs tham số `noresample`): resample từng để lại 3 khoá cách nhau 180° cho tay quay xe đạp gió → slerp quay ngược nửa vòng, tay quay "bay" khỏi trục.
- **Root motion** (`_rmAt`) nội suy Catmull-Rom trên bảng 30 Hz; bảng `Work_Walk` đều, `Work_Lunge` đã làm mượt (chân ghim lại theo thế giới). Đổi bảng root motion thì phải ghim lại chân trong clip (scripts k: `k_run.py`).
- **Chuyển clip** (`_play` + `_fadeStep`): trọng số Hermite bậc 3 tự quản (không dùng fadeIn/fadeOut của three), tổng trọng số luôn = 1, đổi bài giữa lúc đang chuyển vẫn liên tục vận tốc. Đừng gọi `action.fadeIn/fadeOut/crossFadeTo` trực tiếp cho nhân vật.
- Engine **t5.0** (`?v=t5.0` ở hyrox-race.js, hyrox-workout.js, viewer), `hyrox_run.json` version **t5**, `sw.js` CACHE **fitkit-v106**. Dựng lại: `E:\khovideogym\clips\_hyrox3d\PHASE_K.md`.

## 6g. Gym G1 (26/11) — sao chép buổi tập sang ngày khác + bài máy chạy bộ (độ dốc · tốc độ · thời gian)

**Sao chép buổi** (`plan-tools.js` §5, `FKDays.__v = 2`):
- `FKDays.copy(plan, srcKey, dstKeys, { title })` → `{ ok, copied, replaced, undo() }` — sao chép SÂU bằng JSON (mọi trường của buổi + của từng bài, kể cả trường thêm sau này), **uid mới** cho từng bài (`mãBài_uid` như app vẫn tạo). Thứ gắn theo uid phải chép kèm bằng bảng uid cũ → mới: `state.trainingPro.links[planId][ngày]` ("uidA>uidB") và `state.trainingPro.amrapItems[uid]`. **Thêm kho mới gắn theo uid bài của giáo án → nhớ bổ sung vào `copyDay` (và `undo`)**. Lịch sử "lần trước" / tự tăng tạ / kỷ lục theo `exKey` (mã bài) nên bản sao dùng chung, không chép.
- Giao diện: nút "Sao chép buổi này sang ngày khác" (ngày có bài) / "Chép từ ngày khác" (ngày trống) do `mountCopy` gắn vào màn sửa giáo án (trong lớp bọc `renderPlansScreen` của `installDays`); tờ `openCopy` (chọn nhiều ngày, đặt tên, bước xác nhận khi ghi đè), `openCopyFrom`; lối tắt `[data-days-copy]` trong tờ "Đổi ngày tập" (đang có thay đổi chưa lưu → nhắc lưu trước). `commitCopy` = chép + `saveState` + vẽ lại + thanh Hoàn tác 6 giây (dùng lớp `.nu-undo` của Dinh dưỡng; tự đẩy lên trên thanh mời cài `.fk-install` z 940). Số buổi/tuần, lịch tuần… đều SUY RA từ `plan.days` — không có bộ đếm riêng.
- App **không có** giáo án "chỉ đọc" hay khoá quyền sửa theo PT trong màn sửa giáo án (mẫu `builtin` vẫn sửa trực tiếp, có "Khôi phục mặc định") → sao chép đi đúng đường sửa giáo án hiện có.
- Bẫy test: DOM giả giữ listener cũ của phần tử có id qua các lần `openSheet` → bấm nút bằng `getElementById(..).click()` sau lần vẽ thứ 2 sẽ chạy cả listener cũ (test 147 cắt còn listener mới nhất; `openCopy` có cờ chống chép 2 lần).

**Cardio trên máy** (`cardio-machine.js`, `window.FKCardio`, nạp trước session-plus/session-focus; có trong `ASSETS`):
- Nhận diện bằng metadata: `FKCardio.kind(item)` → `"treadmill"` | `""` (mã `inclinewalk`, mã thư viện `*Treadmill*`, tên "đi bộ dốc / treadmill / … trên máy", dụng cụ "Máy chạy bộ" + nhóm Tim mạch). Bài Hyrox (`custom.hxId`) KHÔNG nhận — giữ luồng `FKHyrox`. **Thêm xe đạp / elliptical**: thêm mục vào `KINDS` (danh sách trường riêng) + luật trong `kindOf` + nhãn trong `CM_F` của `session-focus.js`.
- Dữ liệu: hàng hiệp trong buổi `r.cm = { inc, spd, min }` (chuỗi người gõ, dấu phẩy thập phân; JSON → sống qua `fk_active_session_v1`); bản ghi đã lưu ở `state.setLog[key].sets[i]` thêm `incline`, `speed` (km/h), `min` — `kg = 0`, `reps = 0` như bài tính giờ cũ nên **không vào khối lượng / 1RM / `setHist` / tự tăng tạ**. Lịch sử riêng `state.cardioLog[key].list` (≤ 60 buổi: `sets`, `min`, `km`) → kỷ lục quãng đường / thời gian (đẩy vào `session._tp.prs` + toast). Giáo án: `item.cm = { inc, spd, min }` (mục tiêu đặt tay, `item.reps` vẫn "30 phút").
- Điền sẵn từng hiệp: mục tiêu đặt tay trong giáo án > lần trước > suy từ tên / "số lần" (mẫu `x-y-z` trong tên, vd 12-3-30 = dốc 12 % · 3 **dặm/giờ** ≈ 4,8 km/h · 30 phút; app luôn ghi km/h).
- Móc trong `app.js` (`renderSessionStep`: biến `cmk`; `openPlanItemEditor`), `session-focus.js` (`isCm` / `cmHTML`, nút `data-sf="cm:<ô>:±"`), `training-pro.js` (`buildSummary` thêm `exercises[].cm = { kind, sets, min, km }`, `vol = 0`), `session-review.js` (Buổi hôm nay + chi tiết nhật ký), `session-plus.js` / `training-pro.ctxFor` (bài máy luôn là bài tính giờ). Màn superset/circuit (`renderGroupStep`): xem §6h (G2).
- Sửa kèm: `FKEquip.familyOf` từng xếp "Incline Treadmill Walk" vào nhóm "Đẩy ngực dốc lên" (khớp chữ *incline*) → hiện nút "Đổi dụng cụ" sai; nay bỏ qua bài cardio máy.
- Test 144–147. Ảnh + công cụ chụp: `E:\khovideogym\clips\_gym_upgrade\` (`tools/g1_setup.js` → `g1_shots.js` → `g1_sheet.py`). `sw.js` CACHE **fitkit-v107**.

## 6h. Gym G2 (26/11) — cardio máy trong superset · buổi PT giao · sửa nhật ký

**Superset / circuit** (`training-pro.js` `renderGroupStep`): mảng `cmks[k]` = `FKCardio.kind` của từng bài trong nhóm; bài cardio dùng `FKCardio.headHTML / setRowHTML(it, r, i, last, k) / noteHTML(it, rows, k) / bindSetRows(it, rows, k)` — tham số cuối `k` (thứ tự bài trong nhóm) thêm `data-cm-x="k"` + `#cm-est-k` để 2 bài cardio cùng màn không lẫn ô. Lưu như màn bài đơn: `keep[j]` + `rowRecord` → `recordExerciseResult(…, timed)` + `FKCardio.record` (kỷ lục vào `tp.prs`). Bài tạ cùng nhóm không đổi. Thanh hiệp đáy (`session-focus.js`) vốn không chạy ở màn nhóm (chỉ `.set-row[data-set]`).
- **Bẫy tên lớp**: `.cm-plan`, `.cm-card`, `.cm-…` là lớp của `community.css` (thẻ có viền) → khối 3 ô mục tiêu của cardio dùng lớp **`fkc-plan`** (G1 từng dùng `cm-plan` nên tờ sửa bài giáo án bị dính viền thẻ — đã sửa). Lớp mới cho cardio: đừng đặt tiền tố `cm-` trần.

**Buổi PT giao** (`pt-connect.js`, `coach.js`, `cloud-social.js`):
- Bài trong buổi trên cloud có thêm trường tuỳ chọn `cm: { inc, spd, min }` (số). PT đặt ở trình soạn buổi (`coach.js openSessionEditor`: bài nhận diện bằng `FKCardio.sessKind(e)` → ẩn ô "Lần", hiện 3 ô `data-exf-i="i:cm.inc|spd|min"`; `sync()` gom vào `e._cmIn` rồi `FKCardio.sessApply` → `e.cm` + `e.reps = "25 phút"`). Danh sách bài của buổi hiện `2 hiệp · 10 % · 5 km/h · 25 phút` (`fkSessCmTxt`).
- Học viên: `toPlanItem` chép `cm` qua `FKCardio.cleanCm` (chỉ nhận số / chuỗi thuần số, kẹp khoảng) → màn tập thường tự hiện 3 ô. `finishPTSession`: hiệp gửi về có `incline / speed / min` (`kg 0, reps 0`), bài có `timed: true`, `exercises[i].result = "10 % · 5 km/h · 25 phút ≈ 2,08 km"`; khối lượng không cộng.
- PT xem: `resultCardHTML` + bảng "Mức tạ gần nhất" (`tabTrack`) dùng `FKCardio.resultTxt` (ép số chặt `strictNum` — dữ liệu của người khác). Tóm tắt đồng bộ `trainingSync.ex[key].last` thêm `c: [[dốc, km/h, phút]…]` bên cạnh `s: [[kg, lần]…]`.
- **Tương thích ngược**: mọi trường đều là THÊM. Bản app cũ của PT thấy bài cardio là "✓" (nhờ `timed: true`) và `s = [[0,0]]`; bản cũ của học viên bỏ qua `cm`, vẫn đọc `reps "25 phút"`. Bản mới đọc dữ liệu cũ (không có `incline…` / `c` / `timed`) → vẽ như trước. Bẫy: PT dùng bản CŨ sửa ô "Lần" của bài đã có `cm` → `cm.min` cũ vẫn thắng ở máy học viên bản mới (chấp nhận; PT bản mới không còn ô "Lần" cho bài này).
- Chưa làm: "Tập cùng — log thay" (`renderPx`, `saveProxyLog`, `applyProxyLog`) vẫn coi bài máy là bài tính giờ (✓, không có 3 ô).

**Sửa nhật ký** (`session-review.js`): chi tiết buổi hiện 3 ô cho từng hiệp cardio (`cmRowsHTML`, ô `data-cm-e` / `data-cm-k`, dòng ước tính đổi ngay khi gõ). Nút Lưu: chạy thử `editCardio(e, i, vals, true)` cho mọi bài cardio (có lỗi → báo, không ghi gì), rồi mới áp. `FKReview.editCardio(e, i, vals)` cập nhật `x.cm` (hiệp / phút / km), `state.setLog[key]` (chỉ khi bản ghi gần nhất đúng ngày của buổi và cùng số hiệp), `state.cardioLog` qua `FKCardio.amend(key, date, sid, sets)` (đúng phần `parts[sid]` khi 1 ngày có 2 buổi), và dòng kỷ lục cardio của buổi (`e.prs`: gỡ dòng cũ, thêm `FKCardio.prsAt` — so với các NGÀY TRƯỚC). Kỷ lục hiện tại luôn SUY RA từ lịch sử: `FKCardio.best(key)`. Khối lượng / hiệp tạ không đổi. Nhật ký cũ (bài tính giờ không có `x.cm.sets`) vẫn hiện "Không có kg × lần để sửa".
- Test 148 (superset) · 149 (PT, động cơ demo) · 150 (sửa nhật ký). DOM giả không có `querySelectorAll` thật → nút Lưu được kiểm qua `editCardio` + đọc mã nguồn; thao tác gõ / Lưu thật đã chạy trong trình duyệt Playwright (`tools/g2_shots.js`).
- Ảnh: `E:\khovideogym\clips\_gym_upgrade\G2_*.png` + `G2_sheet.jpg` (`tools/g2_reload.js` → `g2_theme_light|dark.js` → `g2_shots.js` → `g2_sheet.py`). Màn PT trong ảnh là dữ liệu mẫu dựng trong trình duyệt bằng hàm vẽ thật (app nối Firebase thật, không có chế độ khách cho PT). `sw.js` CACHE **fitkit-v108** (30/11: gói phát hành "chỉ Gym" là **v109** — §1b).

## 7. Việc còn treo

- iOS Live Activity / Dynamic Island: chờ tài khoản Apple Developer.
- ~400 bài thư viện chưa có ID YouTube xác minh (đang dùng link tìm kiếm).
- Superset/circuit chưa tách trái/phải.
- Ảnh free-exercise-db chưa được duyệt tận mắt từng bài.
- 3 test đỏ cũ (06-security library.js, 70-people-ai ×2).
- Hyrox buổi tập 3D (T4 xong): còn thiếu clip riêng front squat (dùng back squat), thruster/lunge tạ đơn (dùng bóng/bao cát), goblet carry, slam ball, leo núi (dùng plank); giọng ghi sẵn CHƯA được người nghe duyệt — chủ app nghe thử `hyrox/voice/vi.mp3` trước khi phát hành; fps đo khi GPU dùng chung.
- Hyrox T5: rope pull dùng clip kéo xe (trạm 03); band row / renegade row / wall drive chỉ có trong mô tả (chưa có clip); 6 câu đọc mới chưa người nghe duyệt.
- Hyrox: chưa deploy (gói v103 — danh sách file ở báo cáo H3); đồng hồ/nhịp tim "Sắp ra mắt"; fps 3D mới đo trên GPU laptop + CPU chậm 4× giả lập, chưa đo trên điện thoại thật.
- Gym G1/G2: chưa có loại máy xe đạp / elliptical; thẻ chia sẻ ảnh chưa in quãng đường cardio; "Tập cùng — log thay" của PT chưa có 3 ô cho bài máy (vẫn ✓); luồng PT ↔ học viên với bài cardio mới kiểm bằng test (động cơ demo) + ảnh dựng dữ liệu mẫu — CHƯA thử với 2 tài khoản thật trên Firebase; sửa nhật ký cardio không tính lại dòng kỷ lục của các buổi SAU buổi được sửa.
- Thanh mời cài app (`.fk-install`, z 940) đè lên đáy mọi tờ (sheet) trên web — lỗi cũ, chưa xử lý chung.
