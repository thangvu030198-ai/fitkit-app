# Tích hợp bộ môn HYROX vào TapEasy — đặc tả (23/11/2026)

Đọc kèm: `docs/DEV-NOTES.md` (quy tắc repo, bẫy, test), `docs/HYROX-3D.md`, `hyrox/run3d/` (engine 3D `hyrox-run3d.js` + glb/webp — bản DUY NHẤT dùng thật từ H3; API trong `E:\khovideogym\clips\_hyrox3d\PHASE_E2.md`), báo cáo nghiên cứu `E:\khovideogym\clips\reports\Nghiên cứu chế độ HYROX TapEasy.md` (luật, mức tạ, tính năng MVP).

## 1. Nguyên tắc (chủ app đã duyệt)

- Hyrox là một **bộ môn** trong cùng app: chung tài khoản, theme, khung giao diện với Gym. Chọn ở ☰ → "Chọn bộ môn khác" (`sport-picker.js`, `FKSport`, `localStorage fk_sport`). Bỏ nhãn "coming soon" của Hyrox; Running/Cycling giữ nguyên.
- **APP PHẢI MƯỢT**: người chỉ tập Gym không tải thêm byte nào đáng kể. Mọi mã/dữ liệu Hyrox nằm trong file riêng (`hyrox/…`), nạp động (chèn `<script>` / `fetch`) CHỈ khi `FKSport` = hyrox; engine 3D + three.js + glb chỉ nạp khi mở màn mô phỏng race. Không thêm việc vào đường khởi động của Gym; không thêm listener/timer chạy nền khi không ở Hyrox. Đo: thời gian khởi động Gym và số request trước/sau không đổi.
- Không dùng logo/thương hiệu HYROX chính thức, không tự nhận "official". Chữ "Hyrox" chỉ là tên bộ môn.
- Theme: dùng token CSS sẵn có, rõ ở cả Sáng và Tối. Tiếng Việt.

## 2. Dùng chung hoàn toàn với Gym (một dữ liệu)

Cộng đồng + chia sẻ bài tập (bài/buổi Hyrox có nhãn "Hyrox"), gian hàng PT, thực đơn + chụp món ăn, Trợ lý AI (khi đang ở Hyrox thì gửi thêm ngữ cảnh: bộ môn, hạng thi, ngày đua, PB các trạm, giáo án đang theo), InBody, hồ sơ, cài đặt, thông báo.

Lịch sử/thống kê: **gộp một kho dữ liệu**, mỗi buổi có trường `sport` ("gym" mặc định khi thiếu | "hyrox"); màn hình lọc theo bộ môn đang chọn. Dữ liệu cũ không cần migrate.

## 3. Cùng giao diện, nội dung riêng

- **Kho bài tập Hyrox** (`hyrox/hyrox-exercises.js`): 8 trạm (SkiErg, Sled Push, Sled Pull, Burpee Broad Jump, Row, Farmers Carry, Sandbag Lunge, Wall Ball), chạy (1 km, interval, compromised running, roxzone), bài bổ trợ đặc thù; **cộng thêm bài bổ trợ sức mạnh lấy tham chiếu từ kho Gym** (squat, deadlift, lunge, row, press, core… — tham chiếu id, không sao chép dữ liệu). Bấm vào bài → màn chi tiết của Gym (video, hướng dẫn, lịch sử, ghi hiệp). Bài tính theo quãng/thời gian thì ô ghi là m / thời gian / kg thay cho kg × reps.
- **Kho video**: cùng giao diện; bài chưa có video xác minh → nút tìm YouTube theo tên tiếng Anh (không bịa ID).
- **Giáo án mẫu Hyrox** (`hyrox/hyrox-plans.js`): tối thiểu "8 tuần — lần đầu về đích", "12 tuần — cải thiện thành tích", "Tuần mô phỏng race"; chọn hạng (Open/Pro, Nam/Nữ, Doubles) → mức tạ theo báo cáo nghiên cứu.
- **Xung quanh**: lịch tập, lịch sử, thống kê, PB — cùng khung, số liệu Hyrox.

## 4. Trang chủ Hyrox

Bố cục như trang chủ Gym, thẻ chỉ gồm: ngày đua + đếm ngược (người dùng tự nhập; gợi ý AIA HYROX Hanoi 6–7/3/2027 nếu trống), thời gian mục tiêu / dự đoán, pace chạy 1 km gần nhất, PB từng trạm (lưới 8 ô), buổi hôm nay theo giáo án, tiến độ tuần, nút lớn "Mô phỏng race", và thẻ InBody (giữ nguyên của Gym).

## 5. Màn mô phỏng race (thiết kế của chủ app — "Luồng chạy 1 km khi chưa kết nối đồng hồ")

~~Nền tối, chữ tiêu đề đậm kiểu condensed, màu nhấn teal~~ → **H3 (chỉ đạo chủ app): bản demo chỉ minh hoạ LUỒNG; giao diện theo đúng hệ thiết kế app Gym** (token theme, theo Sáng/Tối, font/nút/thẻ/sheet/toast của app, nút Quay lại như màn tập Gym, viết hoa như Gym). Chữ in hoa dưới đây chỉ là nội dung mockup — xem §10. Ba màn:

1. **"Hôm nay bạn chạy ở đâu?"** (nhãn nhỏ `RACE SIMULATION · OPEN NAM`; phụ đề "App dùng lựa chọn này để biết khi nào bạn xong mỗi 1 km"). Bốn lựa chọn dạng thẻ:
   - **Đồng hồ** — "Chưa kết nối", nút "Kết nối" → **COMING SOON** (thẻ mờ, nhãn "Sắp ra mắt", bấm chỉ hiện thông báo).
   - **Ngoài trời** — GPS điện thoại tự đo 1 km; nút "Xong 1 km" chỉ để dự phòng.
   - **Máy chạy bộ** — nhìn km trên máy, đủ 1 km thì giữ nút; hoặc nhập tốc độ máy (ô tuỳ chọn, ví dụ 12.0 km/h → 1 km ≈ 5:00) để app tự chuyển chặng.
   - **Đếm vòng** — sân/phòng gym: nhập độ dài 1 vòng, chạm mỗi lần qua vạch.
   Nút "BẮT ĐẦU".
2. **Đang chạy 1 km**: TỔNG THỜI GIAN (số to) + nút tạm dừng; khung hình 3D (dùng engine chạy vô tận `hyrox/run3d/hyrox-run3d.js` thay cho bản đồ chữ S trong mockup), chip `KM 5 / 8` và `Vòng 3/4` (khi đếm vòng); thanh tiến độ "CHẠY 1 KM → TRẠM 05 · 790 m / 1000 m" (theo GPS / tốc độ máy / số vòng; nếu chỉ bấm tay thì ước lượng theo pace mục tiêu và ghi rõ là ước lượng); hai ô: PACE (5:08 /km, "Đúng nhịp · mục tiêu 5:10") và KM NÀY (4:04; dòng "Nhịp tim: chưa kết nối" → **coming soon**, không cho bấm kết nối); ô TIẾP THEO (ROWING · 1000 m); nút lớn **"GIỮ ĐỂ XONG 1 KM"** (nhấn giữ 1 giây, có vòng tiến độ; chống bấm nhầm); dòng dưới "Đo bằng: Máy chạy bộ · Đổi".
3. **Xong 1 km → vào trạm**: băng thông báo "Xong km 5 · 5:18 — Chậm 8 giây so với mục tiêu" + nút "Hoàn tác" (vài giây); TỔNG THỜI GIAN; khung 3D (nhân vật đang tập trạm đó), chip `TRẠM 5 / 8`; số trạm + tên to (05 ROWING, "1000 m · damper 6"); hai ô: THỜI GIAN TRẠM (0:42, mục tiêu 4:05) và ô nhập nhanh kết quả (ĐÃ CHÈO 170 / 1000 m — nhập từ màn hình máy; wall ball: số reps; sled: số lượt…; không bắt buộc); dòng "Roxzone: 0:38 (tự đo)" + "Tiếp: chạy km 6"; nút lớn **"GIỮ ĐỂ XONG TRẠM"** ("Nhân vật sẽ chạy sang km 6").
4. **Tổng kết** (sau trạm 8): tổng thời gian, bảng split 8 km + 8 trạm + roxzone, so mục tiêu và lần trước, PB mới; lưu vào lịch sử với `sport:"hyrox"`; chia sẻ lên cộng đồng (dùng luồng chia sẻ sẵn có).

Bền vững: buổi race đang dở phải sống sót khi chuyển app/tắt nền (cùng cơ chế `fk_active_session_v1` hoặc key riêng `fk_hyrox_race_v1`, dữ liệu JSON, thời gian tính theo mốc `Date.now()` chứ không đếm tick). Giữ màn hình sáng (Wake Lock nếu có). Khi tab ẩn → `pause()` engine 3D. Máy yếu / không có WebGL → ẩn 3D, luồng số vẫn chạy đủ.

## 6. Mục cần đồng hồ → "Sắp ra mắt"

App chưa tích hợp đồng hồ. Mọi chỗ phụ thuộc đồng hồ hiện nhãn "Sắp ra mắt", không có nút giả: kết nối đồng hồ (Apple Watch/Garmin/Wear OS), nhịp tim trực tiếp + vùng nhịp tim, tự phát hiện xong 1 km bằng đồng hồ, điều khiển "xong chặng" từ cổ tay, đồng bộ buổi tập từ đồng hồ, HRV/hồi phục.

## 7. Kiểm thử

`node tests/run.js` không thêm test đỏ (3 test đỏ cũ đã biết). Test mới cho: chuyển bộ môn, lazy-load (Gym không nạp file hyrox), lọc `sport`, máy trạng thái race (16 chặng, hoàn tác, khôi phục sau khi tắt app), coming soon đồng hồ. File js/css Hyrox nằm trong `HX_ASSETS` của `sw.js` (không tải lúc cài — §10), glb/three nạp lười → cache runtime `fitkit-hx3d-v1`; tăng `CACHE` mỗi lần đổi file.

## 8. API nội bộ (H1 cung cấp — module race của H2 gọi)

Tất cả nằm trong `hyrox/hyrox-core.js` (đối tượng `window.FKHyrox`), chỉ có khi bộ môn = hyrox (hoặc sau `FKSport.loadHyrox()`).

### `window.FKHyrox.getProfile()` → object (đồng bộ, luôn trả đủ khoá)

```js
{
  division: "open" | "pro" | "doubles",   // mặc định "open"
  gender: "male" | "female" | "mixed",    // mặc định "male" ("mixed" chỉ dùng với doubles)
  targetSec: 5400,                         // thời gian mục tiêu toàn race (giây); mặc định 5400 (1:30:00)
  raceDate: "2027-03-06" | "",             // YYYY-MM-DD, "" nếu chưa nhập
  stationPB: { skierg: 265, sled_push: 150, ... }, // giây tốt nhất từng trạm; thiếu khoá = chưa có PB
  runPaceSec: 318 | 0                      // pace 1 km gần nhất (giây/km); 0 = chưa có
}
```

Khoá trạm (cố định, đúng thứ tự race 1→8): `skierg`, `sled_push`, `sled_pull`, `burpee_broad_jump`, `row`, `farmers_carry`, `sandbag_lunge`, `wall_ball`. Danh sách đầy đủ (tên, quãng/reps, mức tạ theo hạng): `FKHyrox.STATIONS` và `FKHyrox.stationSpec(key, division, gender)` → `{key, name, nameVi, value, unit, loadKg, loadText}`.

### `window.FKHyrox.saveRaceResult(result)` → `id` (chuỗi, đồng bộ)

```js
result = {
  startedAt: 1795400000000,      // ms epoch
  totalSec: 5632,
  division: "open", gender: "male",
  method: "watch"|"outdoor"|"treadmill"|"laps"|"manual",
  targetSec: 5400,
  planId: "hx-sim-week" | null,  // tuỳ chọn
  splits: [ { type: "run"|"station"|"roxzone", idx: 1..8, name: "Row", sec: 245, targetSec: 240, value: 1000, unit: "m" }, ... ]
}
```

- Lưu một buổi vào mảng `state.sessions` (JSON, tối đa 200 buổi; nằm trong cùng `state` với nhật ký Gym) với `sport:"hyrox"`, `kind:"hyrox-race"`, `date`, `totalSec`, trường `race` = bản sao JSON đã chuẩn hoá của `result`; thêm ngày vào `state.finishedDates`, thêm một dòng `sport:"hyrox"` vào nhật ký buổi tập (`state.trainingPro.log`), rồi gọi `saveState()`.
- Cập nhật PB: với split `type:"station"` → khoá trạm suy từ `idx` (1→skierg … 8→wall_ball); PB = `sec` nhỏ nhất. `runPaceSec` = trung bình `sec` các split `type:"run"` của race này; PB race = `totalSec` nhỏ nhất.
- Trả về `id` của buổi vừa lưu (dùng để mở lại / chia sẻ). Trả về thêm thông tin PB mới qua `FKHyrox.lastRaceSummary` = `{id, newPB:{stations:[key…], total:boolean}, prevTotalSec}`.
- Không ném lỗi với dữ liệu thiếu: split thiếu `sec` bị bỏ qua khi tính PB.

### H1 gọi sang module race

- Bấm "Mô phỏng race": nạp `hyrox/hyrox-race.css`, `hyrox/hyrox-race-core.js`, rồi `hyrox/hyrox-race.js`, sau đó `window.FKHyroxRace.open({division, gender, targetSec, planId})`.
- Khởi động ở bộ môn Hyrox và có `localStorage fk_hyrox_race_v1` → nạp module rồi gọi `window.FKHyroxRace.resumeIfAny()`.
- Sau khi lưu kết quả, H1 phát `document` event `fk:hyrox-changed` và tự vẽ lại trang chủ Hyrox.

## 9. Cách H1 đã làm (23/11/2026) — đọc trước khi sửa

- **Nạp lười**: `sport-picker.js` (file duy nhất luôn nạp) có `FKSport.set(id)` / `apply()` / `loadHyrox()`; chọn Hyrox → chèn `hyrox/hyrox.css` + `hyrox-core.js`, `hyrox-exercises.js`, `hyrox-plans.js`, `hyrox-home.js` (không có trong `index.html`), rồi `FKHyrox.activate()`. Module race chỉ nạp khi bấm "Mô phỏng race" hoặc có `fk_hyrox_race_v1`. Ở Fitness: 0 request thêm, không timer/listener.
- **Đổi nội dung cả app = đổi giáo án đang dùng**: giáo án Hyrox là giáo án thật trong `state.plans` (`plan.sport = "hyrox"`, `plan.hx = { tpl, weeks, week, phase, division, gender }`). Vào Hyrox: nhớ giáo án Fitness ở `state.hyrox.gymPlanId`, đặt `state.activePlanId` = giáo án Hyrox → trang chủ, lịch tuần, màn tập, chi tiết bài, nhật ký của Gym chạy nguyên. Về Fitness: `FKSport.fixPlan()` trả lại (chạy cả lúc khởi động ở Fitness, phòng khi dữ liệu đồng bộ từ máy đang ở Hyrox).
- **Hàm bọc** (`hyrox-core.js · wrap()`): `renderHomeScreen`, `renderWorkoutScreen`, `renderPlanListHTML`, `openTemplateBrowser`, `libItems`, `renderExLib`, `libDetailTabsHTML`, `openAddToPlan`, `renderProgressRecordsTab`, `recordExerciseResult` — chỉ làm việc khi `FKHyrox.active()`, ngược lại gọi thẳng hàm gốc.
- **Móc trong file sẵn có** (đều vô hại khi không có `FKHyrox`): `app.js` — `fkSportNow / fkPlanInSport / fkDateSports / fkFinDates / fkLogInSport`, `finishSession` ghi `entry.sport`, màn tập gọi `FKHyrox.timedItem / setRowHTML / bindSetRows / recordRows` (ô m · phút:giây · kg · số lần); `pt.js` (dải tuần dùng `fkFinDates`), `training-pro.js` (nhật ký lọc `fkLogInSport`), `ai-coach.js` (`profileText` ghép `FKHyrox.aiContext()` — **không cần sửa/deploy Cloud Functions**).
- **Lọc theo bộ môn**: một kho dữ liệu; buổi thiếu `sport` = gym. Chuỗi ngày, tổng buổi, dải tuần, Kỷ lục, Nhật ký buổi tập lọc theo bộ môn đang chọn. Dùng chung không lọc: thành tích/huy hiệu, cấp độ hồ sơ, cộng đồng, PT, thực đơn, InBody.
- **Dữ liệu Hyrox**: `state.hyrox` (JSON) — xem đầu `hyrox/hyrox-core.js`. Bài Hyrox trong giáo án là mục `custom` có `custom.hxId`.
- **Trang chủ Hyrox**: vẽ sau trang chủ Gym; `hyrox.css` ẩn thẻ riêng của Fitness dưới `html[data-hx-on]`, giữ Chào · Tuần · Buổi hôm nay · Buổi với PT · InBody.
- Test: suite 120–124 (`tests/lib/hyrox-helper.js` thay `FKSport._inject` để nạp file vào vm).

## 10. H3 — ghép đầu-cuối + hệ thiết kế Gym (23/11/2026)

**Luồng trong app thật** (`index.html`, có CSP): ☰ → Chọn bộ môn → Hyrox → trang chủ → nút "Mô phỏng race" (`FKHyrox.openRace` nạp `hyrox-race.css` → `hyrox-race-core.js` → `hyrox-race.js`) → chọn cách đo → đang chạy → vào trạm → tổng kết → `FKHyrox.saveRaceResult` → lịch sử / Kỷ lục / PB trạm / pace / nhật ký buổi tập → "Chia sẻ" = `FKHyrox.shareRace(id, result)` mở **thẻ tổng kết sẵn có** (training-pro `openShareCard`, nhãn "Hyrox"; buổi race có `kind:"hyrox-race"` + `hx:{run,station,rox}` → thẻ ảnh hiện Chạy 8 km / Thời gian / Chặng / 8 trạm thay cho khối lượng / số hiệp). Về Fitness: như cũ.

**Giao diện (theo chỉ đạo (a))** — `hyrox/hyrox-race.css` chỉ thêm bố cục `.hr-*`, màu 100 % token (`--text`, `--surface`, `--border`, `--accent`, `--on-accent`, `--fk-ov-rgb`, `--fk-sheet-*-rgb`, `--warn`, `--link`…); màu cứng CHỈ trong khối `/* ===== KHUNG 3D ===== */` cuối file (cảnh nhà thi đấu tối là nội dung; khung bo `--radius-lg` như thẻ). Dựng bằng lớp của app: khung = `.sheet-backdrop` + `.sheet` toàn màn hình (z 39, sheet app z 40 nổi trên — thẻ chia sẻ, huy hiệu), "Quay lại" = `.sess-back` kéo ngang như màn tập Gym, thanh đáy = `.sf-bar` + nút giữ `.sf-done`, thẻ `.list-item` / `.stat-box` / `.card`, nút `.btn-primary` / `.btn-outline`, nhãn `.hero-eyebrow`, "Sắp ra mắt" = `.soon-badge`, thông báo = `toast()` của app, hộp thoại = sheet đáy của app. Chữ viết kiểu câu như Gym; in hoa chỉ ở eyebrow và nút giữ (giống "XONG HIỆP" của thanh hiệp). Hộp hỏi khôi phục nổi trên màn đang mở (không phủ nền trống). Khi race mở: thanh mời "Cài TapEasy" bị ẩn (`html.hr-open .fk-install`).
- Icon: 2 xe trượt (`sled_push`, `sled_pull` trong `hyrox-core.js · IC`) vẽ lại theo nét `FK_LINE` (24×24, stroke 1.8, ít nét, khối bo góc).
- Ô số to để trống = "–" (như ô kg của Gym); dòng nhỏ dùng "-:--" (gạch dài "–:––" liền nét trong font số tabular).

**Engine 3D (chỉ đạo (b))**: app dùng engine chạy vô tận của mình `hyrox/run3d/hyrox-run3d.js` (nhân vật chạy bất tận, xong chặng thì chạy tới trạm và tập, camera chéo, đổi mặt đường), nam/nữ theo hạng (`gender: f|m`), chất lượng `auto` (máy ≤ 4 nhân hoặc ≤ 3 GB RAM → `low`), `fx:false` (không nạp addon hậu kỳ; vendor chỉ có GLTFLoader + meshopt + BufferGeometryUtils). **MỘT bản engine/glb duy nhất: `hyrox/run3d/`**; `media/hyrox/run/` chỉ còn `viewer.html` trỏ sang `../../../hyrox/run3d/` (thư mục `media/` không vào gói deploy / bản native). Pipeline Blender (`_hyrox3d/export/run2`) từ nay chép vào `hyrox/run3d/`. three.js tự host `hyrox/vendor/three/` (importmap chèn lúc nạp; CSP thêm `'wasm-unsafe-eval'` cho bộ giải nén meshopt, KHÔNG mở `'unsafe-eval'`).

**Bền vững / hệ thống**: buổi dở `fk_hyrox_race_v1` (mốc `Date.now()`), mở lại app ở Hyrox → tự nạp module + hỏi Tiếp tục / Kết thúc & lưu / Bỏ; `pagehide` + mỗi 3 s lưu. Back Android = `fkHandleBack` (race bọc MỘT lần, chỉ can thiệp khi màn race mở và không có sheet app phía trên): chọn cách đo/tổng kết → đóng; đang chạy → tạm dừng; hộp thoại → đóng hộp (hộp khôi phục → đóng màn, buổi dở giữ). Esc trên web: cùng thứ tự (listener `keydown` của document chỉ sống khi màn mở). App không dùng `popstate` (Gym cũng không). Wake Lock khi đang chạy (không xin trùng; nhả khi tạm dừng/đóng). Tab ẩn → `pause()` engine.

**Service worker (v100)**: `HX_ASSETS` (8 file js/css Hyrox) KHÔNG tải lúc cài → người chỉ tập Fitness không tốn byte; tải sẵn khi (1) cài bản SW mới trên máy đã dùng Hyrox (`caches.match(hyrox-core.js)`), (2) trang gửi `FK_HX_PRECACHE` lúc bật Hyrox (`hyrox-core.js · precacheSoon`, lúc rảnh). three.js + engine + glb/webp → cache runtime `fitkit-hx3d-v1` (tối đa 48 mục, khoá bỏ `?v=`, giữ qua các lần nâng `CACHE`). `scripts/prepare-www.sh` chép `hyrox/*.js|css` + `hyrox/vendor` + `hyrox/run3d` vào `www/`, sinh lại `HX_ASSETS` và tính file Hyrox vào băm phiên bản.

**Giáo án**: có ngày đua → tuần căn NGƯỢC (tuần chứa ngày đua = tuần cuối/Taper; đua xa hơn độ dài giáo án → giữ tuần 1; ngày đua đã qua / xoá → tính theo ngày bắt đầu; giáo án 1 tuần không căn). Thanh hiệp đáy (`session-focus.js`): bài Hyrox có ô m / phút:giây / kg / lần thay "– lần"; bài Gym không đổi.

**Số đo (23/11, Playwright trên máy chủ 8772, 390×844, dpr 3, ngữ cảnh mới, không SW)**: khởi động Fitness 0 file `hyrox/`, `FKHyrox` không tồn tại, 133 tham chiếu index.html y hệt v98 (chỉ CSP thêm `'wasm-unsafe-eval'`), JS luôn nạp +≈12 KB (chưa nén); idle Hyrox 0 khung rAF/s. Chuyển Fitness→Hyrox 64 ms (lần đầu, nạp 5 file hyrox + dữ liệu thư viện lười), Hyrox↔Fitness ≈ 25 ms. Bấm "Mô phỏng race" → màn hiện 30–90 ms; Bắt đầu → số chạy 12–25 ms, 3D sẵn 290–510 ms. fps (GPU laptop RTX 3050, dpr trần 2): chạy ≈ 120–127, tập trạm ≈ 125, CPU chậm 4× ≈ 90 (min 72). Đóng race: geometry/texture của renderer = 0, canvas 0, rAF 0/s, interval như trước khi mở, 5 lần mở–đóng: DOM 3554→3555 nút, listener 279 không tăng.

Test: 130 (đầu-cuối), 131 (buổi dở không PB tổng), 132 (nhãn Hyrox + thẻ race), 133 (đơn vị thanh hiệp), 134 (căn tuần theo ngày đua, token theme, CSP, SW/HX_ASSETS, bản native, một bản engine). Ảnh: `E:\khovideogym\clips\_hyrox_app\H3_*.png`, `H3_sheet_dark.jpg`, `H3_sheet_light.jpg`; script chụp/đo ở `_hyrox_app\tools\` (`h3_shots.js`, `gym_shots.js`, `share_shot.js`, `h3_perf.js`, `h3_leak.js`, `diff_live.js` — chạy bằng Playwright `browser_run_code` với `filename`).


## 11. T2 — Buổi tập 3D + kho buổi tập Hyrox thật (24/11/2026)

**File mới** (đều trong `HX_ASSETS` của `sw.js`, CACHE **v101**):
- `hyrox/hyrox-sessions.js` — **kho 40 buổi** (nạp cùng Hyrox, thứ tự `core → exercises → sessions → plans → home` trong `sport-picker.js · HX_FILES`). 8 nhóm: Chạy sau trạm (4) · Kỹ năng trạm (6) · Engine EMOM/AMRAP (3) · Ngưỡng chạy (8, gồm taper + hồi phục) · Sức mạnh Hyrox (4) · Roxzone (3) · Mô phỏng 1/4–1/2–đủ race (5) · Bài kiểm tra (7: 1 km, 5 km, 1000 m Ski, 1000 m Row, 100 wall ball, 80 m BBJ, 200 m farmers). Mỗi buổi: `id, group, name, goal, level, int, warm[], cool[], parts[], tips[], test?`; phần = `{kind:'ft'|'rounds'|'interval'|'emom'|'amrap'|'ladder', rounds, rest, minutes, rungs, restAfter, label, blocks}`; khối = `{type, key, target:{m|reps|sec|cal}, load?, note?}`; `load:"race"` = mức tạ thi theo hạng (`FKHyrox.stationSpec`), hoặc `{om, of, pm, pf, pair?, note?}` kg (Doubles = Open). `FKHyroxSessions`: `byId, exInfo (anim 3D / id Gym / id Hyrox), loadFor, filler, validate, stepsOf, stripHTML (dải chặng), planEx (bài của ngày giáo án), SUBS (thay thế khi thiếu máy), sectionHTML/renderLib (mục "Kho buổi tập" dưới thẻ Buổi hôm nay của màn Tập luyện)`. Lớp CSS `.hxs-*` trong `hyrox.css` (**KHÔNG dùng `.hs-*` — trùng health-safety**).
- `hyrox/hyrox-workout-core.js` — máy trạng thái thuần (node test được): `compile` trải buổi thành bước (`goal` giữ để xong · `time` tự chuyển · `emom` bấm xong rồi chờ hết phút · `amrap` bấm từng khối, đủ vòng +1), `begin` (đếm 3 s), `tick(now)` → sự kiện `cue 3-2-1 / go / ten / rest / work / step / done` (bù nhiều bước sau nền → `quiet`), `complete`, `setValue`, `undo` (8 s), `pause/resume`, `finishEarly`, `buildResult`, `save/load` khoá **`fk_hyrox_workout_v1`** (hết hạn 20 giờ). Mọi mốc là `Date.now()`.
- `hyrox/hyrox-workout.js` + `hyrox/hyrox-workout.css` — màn chơi (`window.FKHyroxWorkout = {open(sessionId, opts), resumeIfAny(), isOpen(), isActive(), close()}`), dựng bằng khung `.hr-*` của màn race H3 (nạp kèm `hyrox-race.css`) + lớp Gym. Luồng: giới thiệu (cấu trúc, dải chặng, mức tạ theo hạng, khởi động/thả lỏng, bài thay thế, công tắc giọng đọc / 3D) → đếm 3-2-1 trên khung 3D → khối (tên to, mục tiêu + tạ, đồng hồ xuôi cho khối quãng/reps · ngược cho khối giờ/EMOM/AMRAP + vạch tiến độ, ô nhập số thật, khối tiếp theo, chip Khối x/N · Vòng/Phút x/N, dải chặng toàn buổi) ⇄ nghỉ (đếm ngược, khối tới, "Bỏ qua nghỉ") → tổng kết (thời gian, so lần trước, kỷ lục buổi, PB / pace mới, dự đoán thời gian thi với bài kiểm tra, split theo phần, Chia sẻ). Bíp WebAudio + rung + `speechSynthesis` vi-VN (nhớ ở `fk_hyrox_workout_prefs_v1`: voice, beep, no3d), Wake Lock, Back Android (bọc `fkHandleBack` 1 lần: hộp thoại → đóng; đang chơi → tạm dừng; khác → đóng), Esc, khôi phục buổi dở (activate Hyrox có khoá → hỏi Tiếp tục / Kết thúc & lưu / Bỏ).
- 3D: cùng engine `hyrox/run3d/hyrox-run3d.js` (import `?v=e4.0` như race để dùng chung module). `create({env:'box', activity:'rest', …})`; có `setActivity` (T1) → `hxApi='activity'`, mỗi bước gọi `setActivity(anim, {move})` (anim từ `FKHyroxSessions.EX[key].anim`; bài không có clip — deadlift, swing, xe đạp gió, treo xà — hiện chú thích "chưa có hoạt hình" + nhân vật nghỉ). Engine cũ không có `setActivity` → `legacy`: chạy = `setLeg(2)`, trạm = `setLeg(2n−1)`, còn lại đứng ở vạch (`setLeg(0)`).

**Lưu**: `FKHyrox.saveWorkoutResult(result)` → `id`; `state.sessions[]` `{sport:"hyrox", kind:"hyrox-workout", sessionId, workout:{…}}`, `finishedDates`, nhật ký `FKTP` (`kind:"hyrox-workout"`, `hx:{run, station, km, rounds}` → thẻ chia sẻ training-pro có ô CHẠY / THỜI GIAN / KHỐI hoặc VÒNG AMRAP / TRẠM & BÀI). PB trạm = split trạm **đủ cự ly thi** không bị cắt (kể cả buổi dở); pace 1 km = trung bình các đoạn chạy ≥ 1 km chạy hết; kỷ lục buổi = nhanh nhất (for time) / nhiều vòng nhất (AMRAP), buổi dở không tính. `FKHyrox.lastWorkoutSummary = {id, newPB:{stations, run}, newBest, prevSec, prevRounds, bestSec, bestRounds, count, predictBefore, predictAfter}`. `FKHyrox.shareWorkout(id)` = thẻ tổng kết sẵn có (nhãn Hyrox).

**Giáo án** (`hyrox-plans.js`): mỗi ô ngày = vòng xoay buổi trong kho theo giai đoạn (`ROT`), mốc kiểm tra/mô phỏng (`MARKS`: 5 km tuần 1 + giữa giáo án, nửa race giai đoạn chuyên biệt, race đủ tuần 9/12), tuần mô phỏng `SIMW`. Ngày có `hxSession` + `hxSig` (chữ ký uid bài do giáo án sinh); `plan.hx.v = 2` (giáo án cũ tự dựng lại một lần). **"Bắt đầu buổi tập"**: chặn ở `renderSessionStep` (bọc trong `hyrox-core.js · wrap`, sau mọi lớp bọc `startSession` — sàng lọc sức khoẻ, tập bù, XP) khi buổi Gym vừa tạo (< 5 s, chưa làm bài) của ngày có buổi kho và chữ ký khớp → bỏ buổi Gym, mở màn chơi. Ngày người dùng tự sửa → màn tập Gym như cũ. Trang chủ: thẻ "Buổi hôm nay" của Gym thêm nhóm + dải chặng, nút "Chơi buổi tập".

**Số đo** (Playwright, app thật 390×844, không SW/cache): Fitness khởi động 0 request `hyrox/`, `FKHyrox` không tồn tại; Fitness→Hyrox 57 ms (6 file); mở buổi 19–26 ms (nạp lười 4 file); Bắt đầu → số chạy 160–210 ms, 3D sẵn 560 ms (1,2 s khi GPU đang chia cho tab T1); fps khi chụp (GPU laptop RTX 3050): chạy 134–144, trạm 119–137, squat/nghỉ/AMRAP 131–144 — khi tab viewer của T1 cùng vẽ: 60–79. 5 lần mở–bắt đầu–đóng: DOM 2192→2192, canvas 0, rAF/s không đổi.

**Test**: 135 (lõi), 136 (kho hợp lệ, tạ 4 hạng, anim ∈ engine), 137 (giáo án trỏ buổi, Bắt đầu → màn chơi), 138 (lưu, PB, dự đoán, kỷ lục, chia sẻ), 139 (mở/đóng không rò, Back, khôi phục, giọng đọc, token theme, SW). 120 cập nhật danh sách 6 file nạp. Ảnh: `E:\khovideogym\clips\_hyrox_app\T2_*.png`, `T2_sheet_dark.jpg`, `T2_sheet_light.jpg`; script `_hyrox_app\tools\t2_reload.js` (tải lại không SW/cache), `t2_shots.js`, `t2_perf.js`, `t2_sheet.py`. **Trình duyệt Playwright dùng chung với T1** → script tự kiểm tab hiện tại là app.

## 12. P0 — 5 đề xuất từ phân tích RoxHype (01/12/2026, CHƯA phát hành)

Nguồn: `E:\khovideogym\clips\reports\Phân tích RoxHype & đề xuất Hyrox TapEasy.md` (P0-1…P0-5). Hai file mới, nạp cùng Hyrox (Fitness 0 byte): `hyrox/hyrox-p0.js` (LOGIC thuần, `window.FKHyroxP0`) và `hyrox/hyrox-p0-ui.js` (giao diện, `window.FKHyroxP0UI`); thứ tự `core → exercises → sessions → plans → p0 → p0-ui → home` (`sport-picker.js · HX_FILES`), cả hai trong `HX_ASSETS` của `sw.js` (KHÔNG tăng `CACHE`, không đụng `HYROX_LIVE`). CSS ở cuối `hyrox/hyrox.css` (khối "P0", 100 % token). Móc nhỏ: `hyrox-home.js` (topHTML/midHTML/onHomeClick/openSettings), `hyrox-plans.js` (`weekDef(t, w, layout)`, `buildDays(t, w, plan)`, `dayFrom/dayOf/monOf`, `create/use(tpl, layout)`, `decorateWorkout → mountWorkout`), `hyrox-core.js` (`getProfile/setProfile` thêm khoá, `predict()` = giữa dải, lưu kết quả bài kiểm tra 1 km / 5 km, `activate → autoSetup`, `deactivate → clear`), `ai-coach.js` (4 móc có điều kiện `FKHyrox.active()`).

**Dữ liệu (JSON trong `state.hyrox`, đồng bộ như mọi thứ khác):** `profile.{raceName, fiveKSec (5 km tự nhập), daysPerWeek, freeDays[]}`, `fiveKSec/fiveKDate`, `oneKSec/oneKDate` (bài kiểm tra 5 km / 1 km trong app), `gymEquip[gymId]` (dụng cụ theo phòng tập của `gyms.js`; không có phòng → `profile.equip`), `done[YYYY-MM-DD] = 1|0` (tick tay, dọn > 60 ngày), `keepMissed {mon, days}` ("Để nguyên"), `predLog [{d, m}]` (≤ 20 mốc, xu hướng dự đoán), `setup {v, at, done | dismissed}`. Giáo án: `plan.hx.layout` (bố cục ngày riêng: `{T2:"easy", T3:"stA", …}`; slot `easy2` = Zone 2 / hồi phục cho 6 buổi), `plan.hx.ovr = {mon, days:{T5:"st-push"|""}, note:{T3:"moved:T6"|"dropped"|"from:T3"|"ai"|"setup"}}` — mọi thay đổi của TUẦN NÀY (AI, xếp lại, thiết lập); `buildDays` áp lại khi dựng tuần nên `sync()` không xoá; sang tuần mới `ovr` cũ tự bỏ. Ngày đổi qua `dayOf(sid)` → có `hxSession` + `hxSig` mới → "Bắt đầu buổi tập" vẫn mở màn chơi 3D.

### 12.1 Dự đoán dạng dải + "Vì sao?" (P0-1)

Thẻ trên trang chủ (thay ô "Dự đoán"): giá trị giữa (số to) · thanh dải ngày tốt ↔ ngày mệt (vạch giữa + vạch mục tiêu) · độ tin cậy thấp/vừa/cao · "Nhanh/Chậm hơn mục tiêu x:xx" · "▼ nhanh hơn x:xx so với N tuần trước" (nhật ký `predLog`, mốc ≥ 7 ngày) · "Vì sao?" → sheet từng phần (nguồn số, khoảng tốt–mệt) + nút mở ĐÚNG buổi đo trong kho cho phần còn ước lượng + 3 gợi ý thu hẹp dải + "Cách app tính".

**Công thức** (`FKHyroxP0.band()`; mỗi phần có [ngày tốt, giữa, ngày mệt]; tổng = cộng từng cột — ngày tốt/mệt là tương quan hoàn toàn, nên dải trung thực, không thu nhỏ giả):
- **Tổng = 8 km chạy + mệt do chạy sau trạm + Σ 8 trạm + Roxzone.**
- **8 km chạy** — ưu tiên: (1) thi thử đủ 16 chặng ≤ 180 ngày: tổng 8 split chạy × [0,97 · 1 · 1,04] (đã gồm mệt); (2) bài kiểm tra 5 km: `T8 = T5 × (8/5)^1,06` (công thức Riegel) × [0,98 · 1 · 1,03]; (3) kiểm tra 1 km / pace 1 km gần nhất: `T8 = T1 × 8^1,06` × [0,96 · 1 · 1,06]; (4) 5 km tự nhập ở thiết lập: Riegel × [0,95 · 1 · 1,08]; (5) không có gì: mức điển hình theo hạng × [0,85 · 1 · 1,18] (đã gồm mệt).
- **Mệt do chạy sau trạm** (chỉ khi (2)–(4)): `8 km tươi × [3 % · 6 % · 12 %]` — giả định của mô hình, tham khảo khuyến nghị HLV "8 split chạy chênh nhau ≤ 10–15 %" (báo cáo nghiên cứu).
- **Trạm**: split thi thử × [0,97 · 1 · 1,06] → PB (đủ cự ly thi) × [1,00 · 1,05 · 1,12] (PB đo lúc tươi, race làm khi đã mệt) → chưa có: mức điển hình theo hạng × [0,8 · 1 · 1,4]. Doubles: số đo làm một mình × 0,6 (hai người chia khối lượng — giả định).
- **Roxzone**: đo trong thi thử × [0,9 · 1 · 1,15]; chưa có → điển hình × [0,75 · 1 · 1,4].
- **Mức điển hình** (báo cáo `E:\khovideogym\clips\reports\Nghiên cứu chế độ HYROX TapEasy.md`, không số liệu nào khác): Nam = split "Nam Open điển hình" (SkiErg 4:36, đẩy 3:10, kéo 5:03, BBJ 5:38, chèo 4:55, xách 2:13, lunge 5:22, wall ball 7:15, Roxzone 7:42) + chạy 8 km "Nam TB 2022" 42:26 (Rox Lyfe); Nữ = "Nữ TB 2022" (Rox Lyfe: 4:51 · 3:48 · 6:36 · 4:53 · 5:12 · 2:45 · 5:25 · 6:20 · Roxzone 6:12 · chạy 44:09); Mixed = trung bình hai giới. Pro / Doubles: báo cáo chưa có split → nhân hệ số trung vị hạng ÷ trung vị Open cùng giới (BoxLife 9/2026: Nam Open 1:27:56, Nữ Open 1:36:20, Nam Pro 1:20:54, Nữ Pro 1:26:53, Doubles Nam 1:16:13, Nữ 1:28:13, Mixed 1:23:05).
- **Độ tin cậy** (lượng dữ liệu CỦA NGƯỜI DÙNG): cao = có thi thử đủ, hoặc (kiểm tra 5 km/thi thử) + ≥ 6/8 trạm có số đo; vừa = có số đo chạy (kể cả tự nhập) + ≥ 3 trạm, hoặc ≥ 5 trạm; còn lại thấp. Chữ: "vừa (5 km tự nhập · 3/8 trạm có số đo)".
- Nút đo từng phần: chạy → `t-5k`; SkiErg `t-ski`, chèo `t-row`, wall ball `t-wb`, BBJ `t-bbj`, xách tạ `t-farmers`, đẩy/kéo xe `sk-sled` (50 m đủ cự ly → PB), lunge `sim-q4` (100 m), Roxzone → "Mô phỏng race".
- `FKHyrox.predict()` (tổng kết buổi tập, Trợ lý AI) trả CÙNG giá trị giữa khi đủ pace + 4 PB (giữ điều kiện cũ).

### 12.2 Đề xuất đổi giáo án từ Trợ lý AI (P0-2)

- **Không sửa Cloud Functions.** Khi ở Hyrox, `ai-coach.js` (a) nối vào ngữ cảnh `FKHyroxP0.aiCatalog()` = KHO BUỔI TẬP HYROX (id | tên | nhóm | cường độ | phút, 49 dòng) + LỊCH HYROX TUẦN NÀY; (b) nối vào CÂU HỎI CUỐI gửi đi (không lưu lịch sử chat) ghi chú ≤ 480 ký tự `FKHyroxP0.aiNote()` yêu cầu, nếu cần đổi, thêm MỘT khối:
  ```hx-change
  {"changes":[{"day":"T5","to":"<id trong kho> | rest","reason":"≤ 120 ký tự"}],"equip":{"skierg":false}}
  ```
  (máy chủ coi `<app_data>` là dữ liệu, không phải mệnh lệnh → ghi chú đặt ở câu hỏi; câu hỏi ≤ 2000 ký tự = MSG_MAX). Nếu model bỏ qua → chỉ có chữ, không vỡ.
- **Kiểm chứng phía app** (`parseReply` → `validate`): `day` ∈ T2…CN, từ HÔM NAY tới CN, không phải ngày đua / ngày đã tập; `to` = id CÓ trong `hyrox-sessions.js` hoặc `rest`; bỏ mục không đổi gì / trùng ngày; `reason` làm sạch ≤ 160 ký tự; `equip` chỉ nhận 7 khoá dụng cụ boolean; ≤ 7 thay đổi; còn 0 mục hợp lệ → chỉ hiện chữ. Số mục bị loại hiện trên thẻ. JSON hỏng → khối bị gỡ, chữ giữ.
- **Thẻ trong chat**: "ĐỀ XUẤT ĐỔI GIÁO ÁN" · mỗi ngày: buổi cũ gạch ngang → nhãn loại + tên + "~phút · khối · khối chính" + lý do · "Giáo án chỉ đổi khi bạn bấm Đồng ý." · [Đồng ý] (áp `applyProposal` + thanh Hoàn tác 8 s + nút Hoàn tác trên thẻ trong phiên) · [Sửa] (sheet chọn buổi khác — CHỈ từ kho: "Gợi ý" cùng nhóm/loại, nhẹ hơn hoặc bằng + lọc theo 9 nhóm + Nghỉ) · [Bỏ qua] · [Gửi cho PT duyệt] khi có PT (`ptData.asStudent[0]` → `cloud.social.sendMessage(cid, {text}, "student")`, luồng nhắn PT sẵn có; PT chưa có nút "duyệt" riêng).
- **An toàn**: người dùng nói đau nhói / sưng / chóng mặt / đau ngực / khó thở… → bỏ thẻ, thêm "dừng tập và đi khám".
- **Không có AI** (khách / AI tắt / lỗi / hết lượt): luật trên máy `localPropose` cho 4 ý định — đau gối/chân → 2 buổi nhiều va đập tới → "Hồi phục chủ động"; "bận, chỉ tập N buổi" → giữ N buổi ưu tiên cao nhất (luật 12.3), còn lại nghỉ; "không có SkiErg / xe trượt…" → ghi dụng cụ + đổi sang buổi "Không có máy" tương ứng; "mệt, muốn tập nhẹ" → buổi hôm nay → bản nhẹ (chạy → `th-shake`, trạm/mô phỏng → `tp-light`, khác → `rc-walk`). Thẻ ghi "Đề xuất từ bộ luật trên máy (chưa dùng AI)".
- Ở Hyrox, gợi ý nhanh trong chat: "Gối hơi đau…", "Tuần này bận, chỉ tập 3 buổi", "Phòng tập không có SkiErg", "Hôm nay mệt, muốn tập nhẹ".

### 12.3 Tự xếp lại tuần khi lỡ buổi (P0-3, bằng luật)

Buổi **lỡ** = ngày đã qua (trước hôm nay) có buổi, chưa tập (tự động hoặc tick), không trước ngày bắt đầu giáo án, chưa "Để nguyên". Băng "Bạn lỡ buổi Thứ 2 — xếp lại tuần?" trên trang chủ Hyrox + màn Tập luyện → [Xem cách xếp] (sheet xem trước: ngày lỡ → "Dời sang Thứ x" / "Bỏ — lý do"; ngày thay đổi: buổi cũ gạch → buổi mới; tổng "đã tập + còn lại ≤ y buổi/tuần"; "Luật xếp lại") → [Áp dụng] (+ Hoàn tác) / [Để nguyên] (+ Hoàn tác). Luật (`FKHyroxP0.reshuffle`):
1. Chỉ xếp vào các ngày từ hôm nay (đã tập hôm nay → từ mai) tới Chủ nhật; không đụng ngày đua và ngày ngay trước ngày đua; ngày tự soạn giữ nguyên chỗ.
2. Không vượt số buổi/tuần của giáo án: (đã tập + còn lại) ≤ số buổi tuần này.
3. Ưu tiên giữ: mô phỏng / kiểm tra (4) > chạy sau trạm / roxzone (3) > buổi chất lượng khác (2) > buổi nhẹ / hồi phục (1: Zone 2, hồi phục, chạy nhẹ, cường độ Nhẹ). Buổi ưu tiên 1 bị lỡ → bỏ, không dời.
4. Không xếp 2 buổi nặng (cường độ Cao / Rất cao) liền nhau — kể cả với buổi nặng đã tập hôm qua / ngày cố định.
5. Tuần Taper: buổi nặng bị lỡ → bỏ (giữ tuần nhẹ).
6. Trong các cách xếp hợp lệ (vét cạn ≤ 7 ngày): điểm = 2 × số ngày dời buổi sẵn có + 0,5 × độ trễ buổi lỡ + 3 × số lần đảo thứ tự; nhỏ nhất thắng. Không xếp được hết → bỏ buổi ưu tiên thấp nhất rồi thử lại.
Áp dụng ghi `ovr` (ngày lỡ thành nghỉ, `note "moved:T6"` / `"dropped"`, ngày nhận `"from:T3"`).

### 12.4 Lịch tuần (P0-4)

`FKHyroxP0.weekInfo()` → 7 ngày: nhãn loại (CHẠY = nhóm ngưỡng chạy · TRẠM = chạy sau trạm / kỹ năng / engine / roxzone / không có máy · SỨC MẠNH · MÔ PHỎNG = nhóm sim + nm-sim · KIỂM TRA · PHỤC HỒI = nghỉ / `rc-walk` · NGÀY ĐUA · TỰ SOẠN), tên, `~phút` (= `minutesOf`), `khối` (vòng × khối; EMOM = số phút; AMRAP = khối/vòng), cường độ, hôm nay, đã tập (tự động: buổi chơi 3D khớp id buổi — tập bù ngày khác vẫn đúng ngày —, mô phỏng race → ngày MÔ PHỎNG, buổi qua màn tập Gym `workoutLog.sport = hyrox` + `dayKey`; tay: `done[date]`), chưa tập, "Bài thay thế" (thiếu máy theo hồ sơ), ghi chú dời. Trang chủ: thẻ "Lịch tuần" (Tuần x/y · Giai đoạn Nền / Xây dựng / Chuyên biệt / Taper · x/y buổi + thanh tiến độ · dải 7 vòng có icon + chữ + chú giải · thẻ Hôm nay + Tiếp theo · "Cả tuần"); dải tuần Gym ẩn ở Hyrox (CSS) để chỉ có MỘT số x/y. Tập luyện: "Lịch tuần này" 7 thẻ ngày ngay dưới Buổi hôm nay (trên Kho buổi tập). Thẻ ngày: nhãn · tên · "~43 phút · 7 khối · Cao" · [Chơi] (mở màn chơi 3D của buổi, `from:"week"`) · ô tick (`role=checkbox`, chỉ hôm nay / đã qua; thanh Hoàn tác 8 s). Bấm thẻ → chọn ngày ở màn Tập luyện. Màu nhãn = token (CHẠY `--accent`, TRẠM CTA, SỨC MẠNH `--text`, MÔ PHỎNG nhãn đặc CTA, KIỂM TRA nhãn đặc `--accent`, PHỤC HỒI viền đứt) — luôn có chữ.

### 12.5 Thiết lập Hyrox trong 60 giây (P0-5)

Lần đầu vào Hyrox (chưa `setup`, chưa có ngày đua / PB / pace / buổi Hyrox) → tự mở sau 1,2 s (không chồng lên sheet / màn chơi khác); hoặc thẻ "Thiết lập Hyrox trong 60 giây" trên trang chủ, hoặc Cài đặt Hyrox → "Thiết lập lại (60 giây)". 6 bước, 1 câu hỏi/bước, thanh tiến độ 6 vạch, Bỏ qua / Quay lại / Đóng: (1) giải: AIA HYROX Hà Nội 6–7/3/2027 (chỉ tên giải, ghi "lịch dự kiến") · giải khác (tên + ngày) · chưa đăng ký; (2) hạng Open/Pro/Doubles × Nam/Nữ(/Mixed) + mức tạ; (3) 5 km hoặc pace 1 km (pace × 5) hoặc "Chưa biết"; (4) 3–6 buổi/tuần + ngày rảnh (app trải đều, buổi chạy sau trạm/mô phỏng vào ngày cuối); (5) dụng cụ (7 máy, "Không có máy nào"; có phòng tập ở `gyms.js` → chọn phòng, lưu theo phòng); (6) mục tiêu: 3 gợi ý từ dải dự đoán (Thử thách = ngày tốt, Thực tế = giữa, Thoải mái = ngày mệt, làm tròn phút) hoặc tự nhập. Xong (`finishSetup`): mẫu = **12 tuần** khi (chưa có ngày đua hoặc còn ≥ 9 tuần) + ≥ 4 buổi + 5 km ≤ 27:30, còn lại **8 tuần**; bố cục `layoutFor(n, ngày rảnh)` (2: stA, stB · 3: tempo, stA, stB · 4: easy, stA, tempo, stB · 5: + str · 6: + easy2); dựng lại giáo án Hyrox đang dùng (không tạo thêm), căn ngược theo ngày đua như cũ; chưa biết thời gian chạy → đặt bài kiểm tra 5 km vào buổi chạy gần nhất tuần này; dụng cụ thiếu → buổi tự đổi bài thay thế khi chơi (thẻ ngày có nhãn "Bài thay thế"). Màn kết: tên giáo án · "Căn tới … · còn N tuần · x buổi/tuần (ngày)" · dải dự đoán · tuần đầu tiên (7 thẻ ngày) · [Bắt đầu tuần 1].

**Test**: 153 (mô hình + dải co hẹp), 154 (đề xuất AI: schema, id ngoài kho, áp dụng/hoàn tác, luật trên máy, PT, Fitness), 155 (luật xếp lại), 156 (lịch tuần: nhãn, tick, tự động, Chơi), 157 (thiết lập → giáo án), 158 (nạp lười, SW, token, Gym không đổi, tốc độ); sửa kỳ vọng 120 (8 file nạp), 123 (khoá hồ sơ mới). **Ảnh**: `E:\khovideogym\clips\_hyrox_app\P0_*_{dark,light}.png`, `P0_sheet_dark.jpg`, `P0_sheet_light.jpg`; công cụ `_hyrox_app\tools\p0_serve.js` (máy chủ 8772 tắt + cầu nối Blender không chạy → phục vụ repo TỪ ĐĨA bằng `page.route`, gỡ SW qua CDP), `p0_shots.js`, `p0_sheet.py`. AI trong ảnh: thẻ "Luật trên máy" là đường thật; thẻ "Trợ lý AI" dùng phản hồi model GIẢ LẬP trong trình duyệt (`cloud.fn` giả — đi qua đúng code gửi ghi chú / tách khối / kiểm chứng của app).

## 13. M / M3 — Ảnh bìa + clip minh hoạ 3D TapEasy + video YouTube cho mọi bài Hyrox (01–02/12/2026, CHƯA phát hành)

**Yêu cầu chủ app:** "Bài SkiErg không có ảnh bìa, không có video minh hoạ — bổ sung và xem bài nào bị thế." Sau đó: kiểm khắt khe mọi poster + clip, chất lượng cao nhất.

**Kết quả (02/12):** 33 bài kho Hyrox: 29 bài có ảnh bìa + clip 3D TapEasy của CHÍNH động tác (dựng bằng engine `hyrox/run3d`, Box tập ban ngày, không logo/chữ HYROX), 1 bài chỉ ảnh 3D (burpee thay máy), 2 bài ảnh đúng bài khác nguồn (kéo xô máy = ảnh + video bài Gym; bật xa = free-exercise-db), 4 ngoại lệ có lý do (`NO3D`: thruster tạ đơn, goblet carry, đẩy máy chạy tắt điện, kéo cáp tay đổi tay — không có hoạt ảnh đúng động tác → ô trung tính, KHÔNG mượn ảnh bài khác). Khối buổi tập (giới thiệu buổi) cùng nguồn ảnh.

**Hiển thị:** chi tiết bài (kho bài + giáo án) — khối đầu = clip 3D tự chạy CÂM, LẶP, playsinline, preload=metadata, nút ▶/tạm dừng, nhãn "Minh hoạ 3D TapEasy" (giảm chuyển động → không tự chạy; lỗi tải → còn poster); video hướng dẫn (YouTube đã kiểm 2 góc / clip hướng dẫn thư viện / nút tìm) ở NGAY DƯỚI. Nam/nữ theo hồ sơ Hyrox. Nạp lười, `sw.js` cache runtime `MEDIA3D` ≤ 60 mục; người chỉ tập Fitness không tải `hyrox/media` (test 160 GM-03).

**M3 — kiểm khắt khe + làm lại (bảng kiểm `E:\khovideogym\clips\_hyrox_app\media_review.md`):**
- Mỗi hoạt động: poster, ảnh nhỏ, 8 khung đều + khung đầu/cuối, nam & nữ (`_hyrox_app/m_review3`, sau sửa `m_review4`), số đo dung lượng/thời lượng/mối nối.
- LÀM LẠI 7 bài có tịnh tiến (chạy, đẩy xe, kéo xe, burpee bật xa, xách tạ, lunge bao cát, đẩy đĩa): mối nối vòng lặp cũ để lại 0,4 s nền nhoè/chồng 2 lớp mỗi vòng. Dựng lại trong "thế giới tuần hoàn" (lát phòng tập dày Q = quãng đi 1 vòng / n, chỉ khi dựng clip) → vòng lặp liền tuyệt đối. Kéo xe: VĐV đứng trong ô kéo, thấy trọn dây + cuộn dây + xe.
- burpee: ảnh riêng Hyrox (ảnh Gym dùng chung dính cột biển trạm). Gỡ 6 hoạt động không bài nào dùng (back squat, goblet squat, deadlift, push-up, plank, hanging knee raise) + walk khỏi `M3D_ACTS` (27 → 20); `hyrox/media` 144 → 112 file (8,4 MB).
- Sửa `openSheet` (app.js): sheet mới luôn mở ở đầu (trước giữ vị trí cuộn của sheet trước → mất khối 3D).

**YouTube (kiểm oEmbed 02/12):** 8 trạm + thruster: ID cũ còn hết. Thêm: lunge bao cát góc 2 (Velites), chạy 1 km / sau trạm / biến tốc / tempo (Velites, Rox Lyfe, HYROX Workouts, Steven Collins), treo xà (FIT.nl, Move All Ways), lunge bước đi (dùng 2 video bài Gym "lunges"), row 2 tạ đơn (free-exercise-db Bent_Over_Two-Dumbbell_Row). **Y (02/12, oEmbed 200, tiêu đề khớp):** đẩy máy chạy ub9awWoXAd4 (Live Lean TV); goblet carry m1asi2vwlwA + ijl7oy_0A7k (OPEX, LukeyDPT); dây chun ski eaBUQgt8vGo + jDAxfUpSypc (Vintage CrossFit, To The Core Media); đẩy đĩa oRyDt3ivTag + 5XszE8nfTm0 (Bodybuilding.com, Optimum Health & Fitness — đẩy trên khăn); chạy dốc VzHQUh5jzsI + iuRkesShAAE (TaylorMade Coaching, Performance Lab); kéo dây thừng J3iRU44n5gE (Synergy — tư thế đứng); chạy thay máy = 2 video kỹ thuật chạy Hyrox (Rox Lyfe, Velites — dùng chung với bài chạy; HM-05 coi bài có `run` là bài chạy). **Y2 (02/12, chủ app "gắn link video YouTube vào" — video GẦN NHẤT, oEmbed 200 + nhúng được, có ghi chú `YT_NOTE` hiện dưới khung video `.ytg-note`):** **roxzone** MkbOCfFW8cA (Rox Lyfe "What is the Roxzone in HYROX?") + eRfcV6WA71w (HYROX Workouts "Use these Hyrox tips if you're a beginner", mục 5:09 "Master the roxzone"); **kéo cáp tay đổi tay** 2lUKBftYajw (Live Lean TV "Standing Overhead Alternating Rope Pull" — đứng, kéo dây tay đổi tay trên máy kéo dây Synrgy360; ghi chú "áp dụng tương tự cho cáp"; không dùng lại J3iRU44n5gE vì HM-05 cấm 1 ID cho 2 bài không phải chạy). Nay MỌI bài không có 3D (`NO3D`) có ≥ 1 video (bật xa = video thư viện Standing_Long_Jump nạp lúc chạy). Không bài Hyrox nào còn chỉ nút tìm. Bảng: `media_review.md` §4.

**Ảnh kiểm chứng app thật (localhost:8772, Tối + Sáng):** `_hyrox_app/M_*.png`, `M_sheet_dark.jpg`, `M_sheet_light.jpg` (kho bài 3 nhóm, chi tiết SkiErg + YouTube, đẩy/kéo xe, BBJ, chạy 1 km, lunge, xách tạ bản nữ, bài trong buổi + chi tiết giáo án, lịch tuần, kho buổi, 2 màn giới thiệu buổi, 5 bài thay thế/ngoại lệ).

**Test:** 159 (`159-hyrox-media-3d`: 33 bài + 25 bài Gym tham chiếu có ảnh thật hoặc ngoại lệ; file thật đúng kích thước/dung lượng/thời lượng, không mồ côi; khối video SkiErg; giáo án; YouTube — HM-05 kiểm cả 7 bài Y; khối buổi; nạp lười), 160 (Gym không tải hyrox/). Bẫy bộ test: `tests/lib/harness.js NO_SHARE` (xem DEV-NOTES §5c).

**Phát hành:** thư mục `hyrox/media/` đi cùng `hyrox/` khi bật `HYROX_LIVE` (không precache). Công cụ dựng: `E:\khovideogym\clips\_hyrox_app\tools\m*.js|py`.

### 13b. N — 4 động tác 3D còn thiếu + clip kéo xe có xe chạy (05/12/2026, CHƯA phát hành; engine t6.0)

**Kết quả:** không còn bài Hyrox nào thiếu clip 3D / ảnh bìa. 4 ngoại lệ `NO3D` cũ nay có hoạt động engine + ảnh bìa + clip minh hoạ riêng (nam + nữ):

| Bài (khoá buổi → khoá engine) | Nhân vật | Đạo cụ |
|---|---|---|
| Thruster tạ đơn (`thruster` → `db_thruster`) | clip MỚI `Work_DBThruster` (2,53 s): tạ ở vai, khuỷu chếch trước → squat đùi song song → đứng lên đẩy thẳng qua đầu, khoá khuỷu (6°) → hạ về vai liền vào squat | 2 tạ đơn lục giác, CẦM CỨNG theo xương bàn tay (`hyrox_run.json props.hold` — lệch tay 0 mm ở mọi tần số quét) |
| Đi bộ ôm tạ (`goblet_carry` → `goblet_carry`) | clip MỚI `Work_GobletCarry` (1,33 s, root motion đều 0,94 / 0,86 m/s): chân của clip đi bộ, tay ôm 2 sừng tạ ấm trước ngực, khuỷu khép, thân thẳng | tạ ấm gắn vào ngực |
| Đẩy máy chạy tắt điện (`treadmill_push` → `treadmill_push`) | dùng lại clip đẩy xe (tại chỗ), đứng trên băng tải (nâng 0,16 m) | máy chạy bộ: thân + ray + nắp motor + 2 tay vịn đứng đúng chỗ tay nắm + băng tải có vạch TRÔI theo bước chân (chân trụ không trượt trên băng) |
| Kéo cáp tay đổi tay (`cable_pull` → `cable_hand_over_hand`) | dùng lại clip kéo xe tay-qua-tay (tấn thấp) | cột puli ngang ngực + dây đi theo tay (puli → tay trước → tay sau → rủ xuống cuộn dây) |

- Dung lượng: `athlete_m/f.glb` 420,0 / 417,1 → **438,5 / 435,6 KB** (+18,5 KB, gzip +4,8 KB — chỉ 2 clip mới, thêm thẳng vào khối `hxa`); `box_props.glb` 119,7 → 163,1 KB (nạp lười); `hyrox_run.json` t6.
- Engine `hyrox/run3d/hyrox-run3d.js` **t6.0** (`?v=t6.0` ở hyrox-race.js, hyrox-workout.js, viewer): 4 khoá + bí danh (`thruster`, `cable_pull`, `treadmill`…), camera `thr/carry/tread/cable`, `lift` (đứng trên băng tải), `belt` (vạch băng tải theo bảng root motion), `props.hold` (đạo cụ cầm cứng). Hành vi cũ không đổi. `HYROX_LIVE` không đụng, `sw.js` giữ nguyên.
- Ánh xạ: `hyrox-sessions.js EX[].anim` (4 khối), `hyrox-exercises.js` (`M3D_ACTS` 20 → 24, `M3D_OF` + 4, `NO3D` còn 2: kéo xô máy, bật xa — đều có ảnh đúng bài).
- **Clip minh hoạ kéo xe làm lại:** trước xe ĐỨNG YÊN (dây chạy qua tay); nay VĐV đứng trong ô kéo, xe tiến từ 4,4 m về 2,1 m đúng theo nhịp tay thu dây, cuộn dây lớn dần, cuối vòng xe/dây hoà tan mềm 0,47 s về vị trí xa (nhân vật + nền trùng tuyệt đối nên chỉ xe đổi chỗ) → lặp liền. 3,73 s, ~195 KB.
- Số đo (Blender LBS + BVH, mọi khung; engine thật 120 Hz) và ảnh kiểm chứng: `E:\khovideogym\clips\_hyrox3d\PHASE_N.md`, `renders\N_<clip>.jpg`, `N_sheet.jpg`. Test: 140 (AM-05 mới), 159 (24 hoạt động, 0 khối thiếu ảnh).

## 14. S — Hết nhiễu/giật nền 3D khi chạy + video YouTube giống Gym ở màn chơi (07/12/2026, gói v113)

Phản hồi chủ app trên bản thật v112: (1) "khi nhân vật chạy, background nhiễu nhiễu, lag lag"; (2) "chưa có video YouTube như bên Gym".
Số đo trước/sau, ảnh, video: `E:\khovideogym\clips\_hyrox_release\v113\` (`S_so_do.txt`, `S_00…S_14`, công cụ `tools\s_*.js|py`).

**Nguyên nhân đo được (engine thật, Playwright, 390×844 dpr 3, CPU 4×):**
- Vạch kẻ sàn / viền phát sáng **trùng đúng độ cao sàn** (glb lượng tử hoá int16, bước 0,4–1,3 mm): chồng 37/6/28 m² mỗi ô box, 12 + 2,2 m² mỗi ô arena → z-fighting (vạch vàng "đứt" ở ảnh siêu lấy mẫu).
- Vạch mảnh 3–10 cm (sàn box, vạch làn) < 1 px ở xa/nhìn xiên → MSAA 4 mẫu không đủ → vạch đứt quãng, bò lấp lánh khi thế giới trôi (bản đồ lỗi `S_02b`).
- Mức **"low"** (máy ≤ 4 nhân / ≤ 3 GB) tắt hẳn khử răng cưa → nhấp nháy ×1,3–2.
- Cuối hành lang "nháy" mỗi 24 m: tile xa nhất hiện ở 107–131 m, FogExp2 ở đó mới 85–94 %.
- Chất lượng tự động: 2 giây < 45 fps (kể cả khung nạp trạm/biên dịch) → hạ dpr ngay, không bao giờ nâng lại; nghẽn CPU cũng hạ (đo: 3 lần hạ 2→1 trong 7,5 s, fps không đổi) — mỗi lần là 1 cú giật + hình nhoè (dpr 1,25 nhấp nháy +40 %).
- Nội suy bậc 3 quaternion (K) gọi `Math.hypot` (tham số rest) mỗi xương mỗi khung → **1,7 MB/s rác** (tổng 2,6–2,9 MB/s) → GC nhỏ liên tục.
- Không phải nguyên nhân (đã kiểm): texture (môi trường arena không có texture; atlas box đã mipmap), bóng (app fx:false → không shadow map, chỉ bóng tròn giả), bloom (tắt), LOD (không có), số thực xa gốc (nhân vật ở gốc, thế giới trôi theo `dist` — toạ độ GPU luôn < 150 m; test 161 RS-06 ở 10⁷ m).

**Đã sửa (engine `hyrox-run3d.js` t6.1; glb KHÔNG đổi, tài nguyên giữ `?v=t6.0` → máy đã cài không tải lại 2,4 MB):**
- `hxFixCoplanar`: lớp phụ ở cùng độ cao với sàn nâng `HX_DECAL_LIFT` = 2 mm (lane box nâng thêm 3 mm để luôn nằm trên vạch).
- `hxSplitThin` + `hxThinHook` ("phone-wire AA"): tam giác vạch mảnh (ngang, < 25 cm, có nền đỡ ≤ 8 mm bên dưới) được tách đỉnh + thuộc tính `hxO` (lệch tới trục vạch) và `hxB` (màu nền); vertex shader nới tối thiểu 0,6 px nửa bề rộng, màu = mix(nền, vạch, độ phủ) — VẪN ĐỤC (đã thử alpha-to-coverage: +15 % thời gian khung vì tắt early-Z → bỏ), 0 draw call thêm. Box tập: nhấp nháy −32 % (dpr 2), −25 % (dpr 1,25).
- MSAA mọi mức (cả low); texture môi trường: mipmap trilinear + anisotropy theo máy ≤ 8.
- Sương khép kín: vá `ShaderChunk.fog_fragment` một lần — hệ số sương → 1 trong 90–108 m (trước nơi tile mới hiện).
- Chất lượng tự động `_adapt` (HX_Q): bỏ cửa sổ có khung > 100 ms; hạ khi 3 cửa sổ < 45 fps VÀ JS/khung < 70 %; chờ 3 s sau mỗi lần đổi; nâng lại sau 8 cửa sổ ≥ 57 fps (≤ 2 lần/phiên, khoá 12 s sau khi hạ); nhớ dpr theo máy (`localStorage fk_hx3d_q`, 30 ngày).
- `HxQuatCubic` viết thẳng công thức CubicInterpolant + chuẩn hoá bằng `Math.sqrt` (kết quả trùng three, test RS-07) → cấp phát 2,6 → 1,2 MB/s; JS/khung p95 16,2 → 15,9 ms (arena), 16,1 → 15,0 (box).
- `getState().stats` thêm `msaa, aniso, dprStart, dprSteps, qChanges, cpuBound, busy` để soi trên máy thật.
- Còn lại (chưa sửa, cần sửa tài nguyên): dây giằng chéo hàng rào + giàn đèn trần ở nhà thi đấu là hình học mảnh < 1 px (vẫn lấp lánh nhẹ ở dpr ≤ 1,25) — nên làm dày ≥ 2–3 cm trong Blender hoặc thay bằng texture có mipmap.

**Video YouTube giống Gym (dùng đúng `guide-links.js FKYT.stripHTML` / `FKYT.button`, không ID viết tay):**
- `FKHyroxSessions.videoRef(type, key, name, ctx)` → `{ yt, name }`: trạm/bài Hyrox → `FKHyroxEx.ytKey`; bài lấy từ Gym → khoá Gym (`gym`, `air_squat → bwsquat`); chạy → `hx-run-1k` (buổi tập) / `hx-run-comp` "chạy sau trạm" (thi thử). Không có ID → nút "Xem video trên YouTube" tìm theo tên tiếng Anh. `videoHTML(ref)`, `videoRefsOf(session, n)`.
- Màn chơi buổi tập: nút "Video hướng dẫn" dưới tên khối (cả AMRAP), khối nghỉ có "Video khối tới". Thi thử: chặng chạy có "Video hướng dẫn" + "Video trạm tới", trạm có video trạm đó.
- **Hành vi đã chốt: mở video → buổi TỰ TẠM DỪNG (đồng hồ đứng, nhân vật 3D dừng, tắt giọng) — ghi rõ trên sheet; đóng (nút "Đóng video & tập tiếp" / Back / Esc) → chạy tiếp từ chỗ dừng. Người dùng đã tự tạm dừng trước đó thì đóng video không tự chạy lại.**
- Màn giới thiệu buổi: nút ▶ cạnh từng khối (chỉ mở/đóng). Thẻ đề xuất AI: nút "Video hướng dẫn" ở mỗi buổi đề xuất → sheet các khối chính + "Quay lại trò chuyện". Chi tiết bài kho Hyrox: như M (2 góc quay).
- Phủ: 26 loại khối trong 40 buổi → 25 có 2 góc đã kiểm (thruster 1 góc), 1 (bật nhảy dang tay) chỉ nút tìm. Kiểm nhúng trên bản thật: 67/67 ID phát được từ nguồn tapeasy.app (`S_yt_embed_check.txt`).
- Test: 161 (kết xuất), 162 (nút video màn chơi + thi thử, tạm dừng/chạy tiếp), 163 (giới thiệu buổi, thẻ AI, kho bài, phủ, SW v113); sửa 140 AM-01 (t6.[01]), 158 PI-02 (v11[0-3]).

## 15. X — Đẩy xe trượt đúng kỹ thuật thi đấu + nội dung chuyên môn (07/12/2026, gói v114)

Phản hồi chủ app (kèm ảnh VĐV đẩy xe ở giải): tư thế đẩy xe sai. Nghiên cứu: `E:\khovideogym\clips\reports\Hyrox chuyên môn — kỹ thuật, thở, giáo án.md`. Dựng 3D: `_hyrox3d\PHASE_X.md`.
- **3D (engine t6.2, tài nguyên ?v=t6.2):** `Work_SledPush` dựng lại (thân ~30° so với sàn, tay nắm THẤP trên 2 cọc ~0,74–0,76 m, khuỷu ~90°, chân sau duỗi, nửa trước bàn chân — gót không chạm, 90 bước/phút, root motion đều); xe đặt lại (`sled_push.offset`, clip `Prop_SledPush_M/F` 41 khoá) để tâm nắm trên trục cọc; `sled_shake` 0,3. Đẩy máy chạy tắt điện có clip RIÊNG `Work_TreadPush` (tay vịn đứng, bước = 1 chu kỳ vạch băng tải, `belt.div` 2). Dùng chung ở thi thử trạm 02 (nhà thi đấu), buổi tập (Box), bài `hx-sled-push`; `plate_push` giữ clip riêng. Media `sled_push_*`, `treadmill_push_*` dựng lại.
- **Kho bài (`hyrox-exercises.js` · `PRO`, `BREATH`):** 8 trạm + chạy 1 km + chạy sau trạm + roxzone có `how` (Kỹ thuật đúng), `mistakes` (Lỗi thường gặp), `breath` (Thở) — hiện ở chi tiết bài (`hyrox-home.js`). Sửa hướng dẫn đẩy xe, kéo xe, SkiErg, chèo, xách tạ, lunge, đẩy máy chạy.
- **Giáo án (`hyrox-plans.js`):** giai đoạn `deload` ("Giảm tải"): 8 tuần → tuần 5 (kèm 5 km); 12 tuần → tuần 4 và 8 (kèm kiểm tra), nửa race tuần 5 + 7, race đủ tuần 9; tuần giảm tải bỏ 1 buổi chạy nhẹ + buổi sức mạnh (nhẹ hơn ≥ 30 %). P0: tuần giảm tải như taper khi xếp lại buổi lỡ.
- Test: 164 (mới), sửa 121, 137, 140, 158, 160, 161, 163.

## 16. v115 — sửa lỗi QA bản thật v114 (08/12/2026)

QA: `E:\khovideogym\clips\_hyrox_release\qa_v114\` (QA_sheet.jpg). Ảnh trước/sau + công cụ: `E:\khovideogym\clips\_hyrox_release\v115\Q_*.png`, `tools\q_*.js` (Playwright, trình duyệt riêng, `context.route`: 8814 = v114, 8815 = v115).

| # | Lỗi | Gốc | Sửa | Test |
|---|---|---|---|---|
| 1 CAO | Người mới chọn Hyrox ngay sau onboarding → kẹt | Bảng chọn bộ môn mở trên màn "Kế hoạch đã sẵn sàng" (z 105, nền inert gồm cả `#sheet-backdrop`); chọn Hyrox → thiết lập 60 giây mở trong sheet z 40 (DƯỚI + inert) và `openSheet` inert luôn màn kế hoạch | Chọn Hyrox = `fkPlanReadyLeave` (như "Xem Trang chủ trước") rồi bật Hyrox; `autoSetup` chờ khi `fkOverlayBusy()`; sheet mở khi lớp phủ còn hiện → `fk-sheet-top` (z 125) + gỡ inert; bảng chọn bộ môn inert nền. Fitness giữ màn kế hoạch | 165 |
| 2 TB | "Có bản mới" lần đầu vào trang, che "Quay lại" | Lần cài SW đầu: `controllerchange` (claim) đặt `hadController = true` rồi `FK_SW_ACTIVATED` tới → coi là bản mới | So phiên bản (GET_VERSION / lần cài đầu), "có SW lúc mở" theo `workerStart` (claim có thể xảy ra trước khi ui-kit chạy); `html.fk-upd-on` đẩy khung app xuống dưới dải. Đo 6 lần cài đầu: v114 6/6 hiện dải, v115 0/6 | 166 |
| 3 TB | Giữ > 0,75 s → bấm xuyên "BỎ QUA NGHỈ" (thi thử: "TỚI TRẠM") | Nút đổi chế độ dưới ngón tay; chặn chỉ 600/700 ms tính từ lúc xong | `FKHyrox.holdGuard()`: nuốt lần thả + click kế (capture), khoá 400 ms sau khi thả — workout + race | 167 |
| 4a | "TUẦN 1/8" vs "TUẦN 0/8"; "0/3" → "1/4"; "8 tuần" vs "còn 12 tuần" | `finishSetup` đặt `hx.week = 0`, `sync` bỏ qua khi có buổi Gym dở; Lịch tuần đọc số lưu; ngày trước ngày bắt đầu vào x/y khi tick; tuần 1 lặp không giải thích | `weekOf/weekLabel` một nguồn; TUẦN CHUẨN BỊ (còn N tuần tới tuần 1) + câu giải thích ở màn kết; `sync(true, true)`; ngày trước bắt đầu ngoài x/y | 168, 156/157 (sửa kỳ vọng) |
| 4b | "Chào buổi sáng, Viên" | cắt từ cuối tên mặc định | `fkGreetName` → "bạn" | 169 |
| 4c | Cắt chữ màn kế hoạch | thẻ `.card` (overflow hidden) co trong cột flex | `.ob-ready-body > *{ flex-shrink:0 }` | 169 |
| 4d | ~22 vs ~30 phút | giới thiệu buổi tính riêng phần chính | `minutesOf(x, steps)` mọi nơi | 169 |
| 4e | Đẩy xe từ lịch: "thân nghiêng khoảng 45°" | ex-guide khớp TÊN với bài lõi Gym `sledpush` | `FKHyroxEx.guideHTML/proSectionsHTML` một nguồn; bài lõi Gym cập nhật | 169, 164 (sửa) |
| 4f | "Seated Cable Rows" → bài một tay | "rows" ≠ đầu từ "row" → bài chuẩn bị loại | chuẩn hoá số nhiều 2 phía (`exdb-vi.js`) | 169 |
| 4g | Không thấy "Nguồn dữ liệu & bản quyền" | chỉ ở cuối thẻ Tài khoản (Hồ sơ) | thêm nút ở menu ☰ | 169 |
| 4h | "MỚI TẬP" khi chọn 6 th–2 năm | — | CHỦ Ý: ≤ 3 buổi/tuần → Full Body 3 buổi (mẫu cấp Mới tập); 4+ buổi → mẫu Trung bình. Không đổi | 169 |
| 5 | Đẩy xe thi thử trông ~45° | Clip ĐÚNG (Work_SledPush mới, 41 khung): thân pelvis→neck_01 = **29,9°** ở trạm 02 thi thử và buổi tập Box; góc máy chéo 3/4 sau-cao chiếu thành **~52°** trên ảnh | Góc máy riêng `EX_CAM.sled` ngang-thấp → **~37°** trên ảnh; engine t6.3, glb giữ ?v=t6.2 | 170 |

## 17. W1 — Dụng cụ của tôi · Dinh dưỡng dùng chung · Lịch tuần chung Gym + Hyrox (09/12/2026 · ĐÃ PHÁT HÀNH 10/12/2026 trong **v118** = W1 + AI trả lời 13 ngôn ngữ, gói `E:\khovideogym\clips\_hyrox_release\v118\`; gói W1 riêng `…\w1\` CACHE v117 không lên riêng)

> **v118 (W2, 10/12/2026):** tapeasy.app chạy `fitkit-v118` = toàn bộ §17 + Cloud Functions `aiChat` / `analyzeInbodyReport` nhận `data.locale` (vi, en, ja, ko, zh, zh-Hant, th, id, es, fr, de, pt — `functions/lang.js`, test 176). Web vẫn gửi `lang` như cũ (không đổi client). Pháp lý L2 (v116) KHÔNG nằm trong v118 — khi phát hành dùng CACHE ≥ v119.

Yêu cầu chủ app (anh Thắng): (1) Hyrox đổi bài theo dụng cụ đang có; (2) Hyrox + Fitness dùng chung Dinh dưỡng, mục tiêu tính cả buổi Gym lẫn Hyrox; (3) lịch tuần chung sáng/chiều, xem từ cả hai phía.

**Hiện trạng TRƯỚC W1 (đã kiểm mã):**
- Dụng cụ: CÓ một phần (T5 + P0-5): 7 máy (`FKHyroxEx.EQUIP`), `equip` trong hồ sơ Hyrox (theo phòng tập `gymEquip`), "Tôi không có máy" + chip máy ở màn giới thiệu buổi, `FKHyroxSessions.adapt` đổi khối cần MÁY sang MỘT bài cố định (`SWAP`), mục "Không có máy? Thay bằng" ở chi tiết 7 trạm. THIẾU: dụng cụ nhỏ (tạ ấm, tạ đơn, dây, bóng slam, đĩa, cáp, xà, dây thừng…) — bài thay thế của T5 (slam, row tạ đơn, đẩy đĩa…) tự nó cần dụng cụ nhưng không kiểm; hồ sơ dụng cụ sẵn; đổi bài THỦ CÔNG từng khối; giải thích "tương đương thế nào" trong buổi.
- Dinh dưỡng: CÓ một nguồn (tab đáy "Dinh dưỡng" là màn `#screen-nutrition` duy nhất, `state.foodLog / waterLog / profile.goalKcal…`). THIẾU: trang chủ Hyrox ẩn ô calo/nước (CSS `data-hx-on`) → không có lối vào từ Hyrox ngoài tab đáy; mục tiêu calo cố định (TDEE × hệ số vận động), KHÔNG tính buổi tập trong ngày (cả Gym lẫn Hyrox).
- Lịch tuần: CHƯA có lịch chung. Gym có dải tuần theo `plan.days`; Hyrox có "Lịch tuần" P0-4 chỉ của giáo án Hyrox; không có khung sáng/chiều, hai môn không thấy nhau.

### 17.1 Dụng cụ của tôi (`hyrox-exercises.js` KIT/PRESETS · `hyrox-sessions.js` KIT_NEED/CHAIN/adapt · `hyrox-core.js` · `hyrox-workout.js` · `hyrox-home.js`)
- 16 món = 7 máy (`EQUIP`) + 9 dụng cụ nhỏ (`KIT`: kettlebell, dumbbell, barbell, plate, band, slamball, cable, pullbar, rope). Lưu CHUNG đối tượng cũ: `state.hyrox.profile.equip` (và `gymEquip[phòng]`) chỉ chứa khoá `false` (mặc định CÓ) → dữ liệu cũ đọc đúng, không migrate.
- 5 hồ sơ sẵn (`PRESETS`): Phòng gym đủ máy · Phòng gym thường · Box CrossFit · Ở nhà có tạ đơn · Không dụng cụ. `setProfile({equipPreset})` đặt cả 16 món; chỉnh 1 món → `equipPreset:"custom"`. `getProfile()` thêm `kit`, `equipPreset`; `FKHyrox.equipMap()` = máy + dụng cụ nhỏ.
- **Tự thay bài**: `adapt(x, equipMap, picks)` — khối nào thiếu dụng cụ (`blockNeeds`: `NEED` máy + `KIT_NEED`, "a|b" = một trong hai) → bài ĐẦU TIÊN trong `CHAIN[khoá]` có đủ dụng cụ. Mỗi chuỗi kết thúc bằng bài KHÔNG cần dụng cụ (burpee, chạy dốc, squat tay không, lunge tay không, xách can nước…) → luôn tập được. Mục đầu của 8 khoá máy = `SWAP` cũ (T5) → hành vi cũ giữ nguyên. Quy đổi giữ THỜI LƯỢNG/KHỐI LƯỢNG (`convTarget`: keepM · keepN(nMul) · keepSec · per giây/lần · spm · mPer · cal). Mỗi bài thay có `why` (vd "Sát kỹ thuật SkiErg nhất: 2 pha gập khuỷu → gập hông; số lần quy theo thời gian") hiện dưới khối. Khối thay luôn `type:"exercise"` → KHÔNG cộng PB trạm. Xách tạ / ôm tạ khi thiếu tạ: `improv` (giữ động tác, đổi vật nặng: đĩa / can nước), bỏ mức tạ thi đấu.
- **Đổi bài thủ công**: nút ⇄ cạnh từng khối ở màn giới thiệu buổi → sheet đáy (của màn chơi): bài gốc + mọi bài thay thế, mục tiêu đã quy đổi + mức tạ, "Cần: … — bạn có" / "Thiếu: …", lý do tương đương. Chọn → `FKHyrox.setSwapPick(sessionId, "phần:khối", id | "orig")` → `state.hyrox.swapPicks[sid]` (≤ 60 buổi), thắng luật tự động; "Tự động theo dụng cụ" gỡ. Đổi tay trong lúc ĐANG chơi: chưa làm (đổi bước đã biên dịch giữa chừng làm sai đồng hồ / hoàn tác) — đổi ở màn giới thiệu trước khi Bắt đầu.
- Giao diện: màn giới thiệu buổi "Dụng cụ của tôi" (5 hồ sơ dạng pill + "Tôi không có máy" + chip dụng cụ buổi này cần) · trang chủ Hyrox dòng "Dụng cụ của tôi · <hồ sơ>" · Cài đặt Hyrox → "Dụng cụ của tôi" (sheet: 5 hồ sơ + 16 chip). Lịch tuần P0 gắn "Bài thay thế" theo `adapt` (cả dụng cụ nhỏ + bài đổi tay). Bài Hyrox nằm trong giáo án Gym dạng mục `custom.hxId` (ngày người dùng tự sửa → màn tập Gym) KHÔNG đổi tự động — chỉ buổi chơi 3D.

### 17.2 Dinh dưỡng dùng chung (`schedule.js` dayEnergy/dayTargets/nutriCardHTML/decorateNutrition)
- KHÔNG thêm kho dữ liệu nào: Hyrox đọc/ghi đúng `state.foodLog / waterLog / profile`. Trang chủ Hyrox có thẻ "Dinh dưỡng hôm nay" (kcal / mục tiêu ngày, đạm – tinh bột – béo, nước, "cùng nhật ký với Gym") → "Mở Dinh dưỡng" = `goto("nutrition")` (màn của app). Ẩn số calo (`nuHideKcal`) → chỉ hiện số bữa đã ghi.
- **Mục tiêu ngày** = `profile.goalKcal` (nền, đã gồm vận động trung bình) + điều chỉnh = (năng lượng buổi tập HÔM NAY − trung bình/ngày của lịch tuần chung), kẹp ±500 kcal, không dưới sàn 1.200/1.500. Phần chênh vào TINH BỘT (÷4); đạm, béo giữ. Tổng tuần ≈ không đổi. Năng lượng buổi = (MET − 1) × cân nặng × phút/60 (MET Compendium 2011: Gym Thấp/Nhẹ 3,5 · Vừa 5 · Cao 6 · Rất cao 6,5; Hyrox Nhẹ 6 · Vừa 7,5 · Cao 9 · Rất cao 10; trừ 1 MET vì BMR đã trong nền). Tắt được: "Điều chỉnh calo theo buổi tập" (`schedule.nutri.adjust`).
- Màn Dinh dưỡng (bọc `renderNutritionScreen`, chỉ THÊM): thẻ "Gym + Hyrox hôm nay" (buổi, kcal ước, mục tiêu ngày, "Vì sao?") + đồng hồ calo / "Còn …" / thanh tinh bột theo mục tiêu ngày. Ô "Calo hôm nay" trang chủ Gym cũng theo mục tiêu ngày. Thực đơn gợi ý 7 ngày (nutrition-pro) GIỮ mục tiêu nền (không sinh lại thực đơn mỗi ngày).

### 17.3 Lịch tuần chung Gym + Hyrox (`schedule.js`, nạp luôn — sau `sport-picker.js`, trước `session-live.js`; trong `ASSETS` của `sw.js` + `prepare-www.sh`)
**Schema (bản Flutter dùng y hệt — `E:\tapeasy_flutter\docs\09-shared-schedule-nutrition.md`):**
```
state.schedule = {
  v: 1,                                   // tăng khi đổi cấu trúc; bản đọc v > mình: giữ nguyên khoá lạ, không hạ cấp
  follow: { gym: "am"|"pm"|"", hyrox: "am"|"pm"|"" },   // buổi của giáo án tự hiện ĐÚNG THỨ ở khung này ("" = tắt); hai môn không cùng khung
  userSet: { gym?: 1, hyrox?: 1 },        // người dùng đã tự chọn follow → app không tự bật lại
  slots: { T2: { am: Entry | {off:1}, pm: … }, … CN },  // GHI ĐÈ từng ô; {off:1} = đã xoá / dời đi; khoá khung lạ (vd "eve") giữ nguyên
  nutri: { adjust: true },                // điều chỉnh mục tiêu calo theo buổi tập
  createdAt, updatedAt                    // ms
}
Entry = { id, sport:"gym"|"hyrox", ref:"plan", plan:"@gym"|"@hyrox"|planId, dk:"T2"…"CN" }      // ngày của giáo án (liên kết)
      | { id, sport:"hyrox", ref:"session", sid:"<id kho hyrox-sessions>", c:{ t, min, int, g[] } } // buổi kho; c = nhãn đệm để Gym vẽ khi chưa nạp Hyrox
state.scheduleDone = { "YYYY-MM-DD": { am: 1|0, pm: 1|0 } }   // tick tay (1 xong, 0 = bỏ đánh dấu tự động), giữ 120 ngày; khoá RIÊNG cấp 1 để syncMerge hợp theo ngày
state.hyrox.swapPicks = { "<sid>": { "<phần>:<khối>": "<id CHAIN>" | "orig" } }
state.hyrox.profile.equip  (thêm khoá dụng cụ nhỏ, chỉ giá trị false) · state.hyrox.profile.equipPreset = "full"|"gym"|"box"|"home_db"|"none"|"custom"
```
- `"@gym"` = giáo án Gym đang dùng (`activePlanId` nếu không phải Hyrox, else `state.hyrox.gymPlanId`, else giáo án Gym đầu tiên); `"@hyrox"` = giáo án Hyrox (`activePlanId` nếu Hyrox, else `state.hyrox.planId`, else giáo án `sport:"hyrox"` đầu tiên). Ô hiệu lực = `slots[thứ][khung]` nếu có, ngược lại `follow` (ngày giáo án có bài).
- **Migration v0 → v1** (`FKSched.ensure()`, lần đầu vẽ trang chủ / Tập luyện / Dinh dưỡng; hàm thuần `FKSched.migrate(state, sport)`): `follow.gym` = khung theo giờ nhắc tập (đa số ≥ 12:00 → "pm", còn lại "am") nếu đang ở Fitness hoặc có buổi Gym trong 42 ngày; `follow.hyrox` = khung còn lại nếu có giáo án Hyrox và đang ở Hyrox / có buổi Hyrox 42 ngày. Lần đầu bật Hyrox sau đó → tự thêm `follow.hyrox` (trừ khi `userSet.hyrox`). Không khoá cũ nào bị đổi (test 175). Dữ liệu hỏng → `normalize` (bỏ thứ/entry sai, cắt ký tự HTML, kẹp số).
- Hành vi: thêm buổi ("+ Thêm buổi" → ngày giáo án Gym / Hyrox hoặc 49 buổi kho Hyrox khi đã nạp Hyrox), menu ⋮ (Bắt đầu, chuyển sang ô bất kỳ trong lưới 7 × 2 — ô có buổi thì ĐỔI CHỖ, đánh dấu đã tập, xoá), Hoàn tác 6 s, "Đặt lại theo giáo án". Đã tập: tick tay hoặc tự động (nhật ký Gym `workoutLog[ngày]` + `earlier[]`, buổi Hyrox `state.sessions` sport hyrox, không tính buổi dở) — chia theo môn, theo thứ tự khung. Buổi theo giáo án trước `plan.startedAt` không tính x/y (như P0).
- Cảnh báo nhẹ (`warnings`): cùng ngày 2 buổi nặng chung nhóm cơ (chân / đẩy / kéo / bụng; nhóm từ mô tả cơ của bài + khoá khối Hyrox; "nặng" = cường độ Cao/Rất cao với ≥ 2 bài nhóm đó, hoặc Gym ≥ 3 bài cùng nhóm) · 2 buổi cường độ cao · tổng > 150 phút.
- Hai lối nhìn: trang chủ Hyrox + trang chủ Fitness thẻ "Lịch hôm nay · Gym + Hyrox" (Fitness chỉ hiện khi lịch có Hyrox hoặc hôm nay 2 buổi → người chỉ tập Gym không đổi); màn Tập luyện của cả hai môn: lưới tuần 7 × 2 + "Sắp xếp". Bắt đầu buổi khác môn → `FKSport.set()` rồi `startSession(dk)` (Gym, qua mọi lớp bọc) / `FKHyrox.openWorkout(sid)` (Hyrox). Thống kê tuần: buổi x/y, phút, kcal tập — tách Gym / Hyrox.
- Đồng bộ: toàn bộ `state` đã lên `users/{uid}/appState` (khúc JSON) — khoá mới đi theo, không cần đổi rules. Bản web cũ (không có schedule.js) giữ khoá (không xoá khoá lạ); Flutter giữ cây JSON thô (`AppState.raw`).
- Lazy: Fitness KHÔNG nạp file hyrox/ (test 174 SC-01); schedule.js không timer / listener nền, CSS chèn 1 thẻ `<style id="fk-sched-css">`, 100 % token.

**Test**: 172 (dụng cụ + thay bài, 6) · 173 (dinh dưỡng chung, 4) · 174 (lịch tuần, 7) · 175 (migration, 5); sửa kỳ vọng 123 (getProfile thêm `kit`, `equipPreset`), 158/160/163 (CACHE tới v117). **QA Playwright** 390×844: `E:\khovideogym\clips\_hyrox_release\w1\shots\*.png` + `QA_sheet.jpg`, công cụ `w1\tools\w1_*.js` (`w1_serve.js` phục vụ repo từ đĩa bằng `context.route` cổng 8817, `w1_reset.js`, `w1_s1…s4`, `w1_sheet.py`).

## 18. UI-D2 — sửa 3 lỗi màn chi tiết buổi dùng chung web + app Flutter (12/12/2026, gói **v120** dựng trên v118, `E:\khovideogym\clips\_hyrox_release\v120\`)
- **Viên cấu trúc** (`FKHyroxSessions.structChips(x)`): gộp các phần cùng kiểu → một viên khoảng — `["2–3 vòng"]` thay cho `["2 vòng", "3 vòng"]`. Phần "rounds" → "a–b vòng", "interval" → "a–b lần", EMOM / AMRAP → "EMOM a–b phút"; thang / làm liên tục giữ nhãn riêng (khử trùng). Tối đa 3 viên.
- **Đổi bài cho bài không cần dụng cụ** (`CHAIN`): burpee_broad_jump → burpee / bật xa (1,6 m/lần: 80 m ≈ 50 lần); burpee → leo núi / bật nhảy dang tay / squat (theo thời gian); air_squat → lunge (cùng số lần) / bật nhảy dang tay (×1,5); push_up → plank (cùng thời gian) / leo núi; plank → leo núi / treo xà (cùng thời gian); jumping_jack → leo núi / squat (×0,67); lunge → (bỏ tạ nếu có tạ) / squat; walk (≥ 300 giây, `minSec`) → xe đạp gió / chèo nhẹ cùng thời gian. Chạy không có nút đổi (trục chính). Chỉ đổi tay ("Đổi bài") — tự đổi theo dụng cụ không đụng các khối này.
- **Chú thích dải chặng** (`legendHTML(steps)`, `legendTypes(steps)`): chỉ các loại khối có trong buổi (Chạy / Trạm / Bài bổ trợ / Nghỉ); màn giới thiệu buổi truyền `steps` của chính lần chơi (đã áp bài thay thế). Gọi không tham số = chú thích chung (Kho).
- Dữ liệu không đổi định dạng (`state.hyrox.swapPicks` như §17 — id bài thay mới: "burpee", "broad_jump", "mountain_climber", "jumping_jack", "air_squat", "lunge", "plank", "dead_hang", "bike", "row"). Test 177.
