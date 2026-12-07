# Hyrox — Buổi tập 3D (24/11/2026)

Phản hồi chủ app: "Phần tập luyện Hyrox chả có gì, bài tập rất đơn sơ; hay ho mỗi phần chạy thi thử. Tìm cách tập trải nghiệm sáng tạo như thi thử." Chủ app đã chọn:
1. **Buổi tập 3D** — mọi buổi trong giáo án Hyrox mở ra một "màn chơi" giống thi thử.
2. **Kho buổi tập Hyrox thật** — giáo án gồm các buổi có cấu trúc thật.
3. **Buổi tập 3D đổi bối cảnh chỗ khác** — KHÔNG dùng nhà thi đấu (nhà thi đấu dành cho thi thử).

Giao diện: tuân thủ hệ thiết kế app Gym (token, thẻ, nút, theme Sáng/Tối) như màn race H3. App phải mượt (nạp lười, không ảnh hưởng người tập Fitness).

## 1. Bối cảnh 3D mới — "Box tập" (agent T1, sở hữu `hyrox/run3d/*`)

- Phòng tập functional kiểu nhà kho ban ngày (đối lập nhà thi đấu tối): sàn cao su đen, làn cỏ nhân tạo ở giữa, khung rig xà, giá tạ, kệ wall ball + bia ném trên tường, máy SkiErg/Row xếp hàng, cửa cuốn mở ra ánh sáng ngày, đèn công nghiệp ấm, cây xanh/biển chữ tự chế (không thương hiệu thật). Tile vô tận cùng quy ước với arena (trục −Z, tile 24 m, làn 4,5 m) để engine dùng lại logic chạy vô tận. File: `hyrox/run3d/box_tiles.glb` (+ tex nếu cần), ngân sách ≤ 400 KB.
- Engine `hyrox-run3d.js`: thêm `opts.env: 'arena' | 'box'` (mặc định 'arena' — thi thử giữ nguyên), ánh sáng/sương/màu nền theo env.
- Clip bổ sung cho bài ngoài 8 trạm (cả nam + nữ, gắn vào athlete_m/f.glb, không xuyên thủng, chân không trượt): `Rest_Breathe` (nghỉ: chống tay lên gối thở / đi bộ chậm), `Work_AirSquat`, `Work_PushUp`, `Work_Plank`, (tuỳ chọn) `Work_JumpingJack`, `Work_Walk` (đi bộ hồi phục). Dữ liệu clip trong `hyrox_run.json`.
- API mới cho buổi tập (giữ API cũ): `setActivity(key, {move?:boolean})` — key: 'run' | 'rest' | 8 khoá trạm (`skierg`, `sled_push`, `sled_pull`, `burpee_broad_jump`, `row`, `farmers_carry`, `sandbag_lunge`, `wall_ball`) | 'air_squat' | 'push_up' | 'plank' | 'jumping_jack' | 'walk'; nhân vật chuyển sang hoạt động đó (đạo cụ/máy hiện ra như thi thử, có chuyển tiếp mượt, không cần đúng thứ tự 1→8), khoá lạ → 'rest'. `getActivities()` trả danh sách khoá hỗ trợ.

## 2. Buổi tập 3D (agent T2, sở hữu file mới `hyrox/hyrox-workout-core.js`, `hyrox/hyrox-workout.js`, `hyrox/hyrox-workout.css`, `hyrox/hyrox-sessions.js`)

- Một buổi = danh sách **khối** (block): `{type:'run'|'station'|'exercise'|'rest', key, target:{m|reps|sec|cal}, load?}`, gói trong cấu trúc: thẳng (for time), `rounds` (N vòng), `emom` (mỗi phút một khối), `amrap` (tối đa vòng trong X phút), `interval` (làm/nghỉ), `ladder` (tăng dần).
- Màn chơi giống thi thử (cùng phong cách H3): khởi động (tuỳ chọn) → đếm 3-2-1 → khối hiện tại (tên to, mục tiêu, đồng hồ, khung 3D nhân vật làm đúng bài trong Box tập), khối tiếp theo, tiến độ toàn buổi (dải chặng), "GIỮ ĐỂ XONG" cho khối theo quãng/reps, tự chuyển khi hết giờ cho khối theo thời gian/EMOM, ô nhập nhanh (reps/m thật), hoàn tác, tạm dừng, bíp + rung + giọng đọc tiếng Việt (speechSynthesis vi-VN, tắt được) "3-2-1", "Còn 10 giây", "Nghỉ", tổng kết (thời gian, split từng khối, so lần trước, kỷ lục mới) + chia sẻ (nhãn Hyrox) + lưu lịch sử `sport:'hyrox'`, `kind:'hyrox-workout'`.
- Bền vững khi chuyển app (localStorage `fk_hyrox_workout_v1`), Wake Lock, Back Android, không 3D vẫn chạy đủ.

## 3. Kho buổi tập Hyrox thật (`hyrox/hyrox-sessions.js`)

Khoảng 30–40 buổi có cấu trúc, theo nhóm: Compromised running (ví dụ 4 vòng: chạy 1 km + 1 trạm), Station skill (kỹ thuật + khối lượng từng trạm), Engine/EMOM/AMRAP, Ngưỡng chạy (interval 400 m/1 km, tempo), Sức mạnh Hyrox (squat/lunge/carry/push), Roxzone/chuyển trạm, Mô phỏng một nửa / một phần tư race, Bài kiểm tra (1 km chạy, 1000 m Ski, 1000 m Row, 100 wall ball, 80 m BBJ…) → cập nhật PB và dự đoán thời gian thi. Mức tạ theo hạng (Open/Pro, Nam/Nữ). Viết lại 3 giáo án mẫu bằng các buổi này (mỗi ngày tập trỏ tới một buổi), căn theo ngày đua đã có. Nút "Bắt đầu buổi tập" của buổi Hyrox mở màn chơi 3D (Gym giữ nguyên). Tham khảo nội dung: báo cáo `E:\khovideogym\clips\reports\Nghiên cứu chế độ HYROX TapEasy.md`.

## Trạng thái (24/11/2026)

- **T2 xong** (mục 2 + 3): 40 buổi / 8 nhóm trong `hyrox/hyrox-sessions.js`; màn chơi `hyrox/hyrox-workout*.js|css` dùng API thật của T1 (`env:'box'`, `setActivity`, `getActivities`) và có chế độ dự phòng cho engine cũ; 3 giáo án mẫu trỏ tới buổi trong kho; mục "Kho buổi tập" trên màn Tập luyện; "Bắt đầu buổi tập" của ngày Hyrox mở màn chơi 3D (Gym không đổi). Chi tiết kỹ thuật: `docs/HYROX-INTEGRATION.md` §11.
- ~~Chưa có clip 3D: deadlift, swing, xe đạp gió, treo xà~~ → xong ở T4 (mục 4).

## 4. T4 (24/11/2026) — làm nốt 4 hạn chế

**Trạng thái: xong, chạy được** (chi tiết + số đo: `E:\khovideogym\clips\_hyrox3d\PHASE_T4.md`).

1. **Clip mới (nam + nữ, IK trong Blender, 0 khung xuyên > 5 mm đo BVH LBS)**: `Work_Deadlift` (thanh đòn + đĩa, thanh đi thẳng trên giữa bàn chân, tay ngoài gối), `Work_KBSwing` (kiểu Nga, tạ qua giữa hai chân → ngang vai), `Work_AirBike` (60 vòng/phút, chân trên bàn đạp, tay cầm nối với tay đòn, quạt quay — máy đạp gió mới trong `box_props.glb`), `Work_Hang` (treo xà thụ động, nhún vai, đung đưa nhẹ) + `Work_HangKneeRaise` (nâng gối tới ngang hông) trên khung xà cùng kiểu rig của Box (chân không chạm sàn: ≥ 0,21 m nam / 0,38 m nữ), `Work_BackSquat` (thanh trên cơ thang, cân trên giữa bàn chân), `Work_GobletSquat` (tạ ấm ôm trước ngực, cầm 2 sừng).
2. **Bài có tạ cầm dụng cụ thật** — ánh xạ khoá (`hyrox-sessions.js` → engine): back_squat → `back_squat` (đòn), goblet_squat → `goblet_squat` (tạ ấm), deadlift → `deadlift`, kb_swing → `kb_swing`, dead_hang → `dead_hang`, bike → `air_bike`; chưa có clip riêng → clip gần nhất CÓ dụng cụ: thruster tạ đơn → `wall_ball` (bóng), lunge tạ đơn → `sandbag_lunge` (bao cát), slam_ball → `wall_ball` (trước đây skierg), goblet_carry → `farmers_carry`. Front squat: chưa có clip — engine nhận khoá `front_squat` như bí danh của `back_squat` (thanh đòn). Không còn khối nào hiện "chưa có hoạt hình" (test 140).
3. **Plank** = plank cẳng tay: khuỷu đúng dưới vai (lệch 0–2 mm), cẳng tay song song nằm trên sàn (đáy cẳng tay +4 mm), thân thẳng, đáy bàn tay +2 mm.
4. **Giọng đọc không phụ thuộc máy**: `hyrox/voice/vi.mp3` (MP3 mono 32 kbps, 173 KB, 47 câu: 3-2-1, Bắt đầu, Còn mười giây, Nghỉ, Khối tiếp theo, Hết giờ, Xong, Giữ nhịp, Tốt lắm, Nửa chặng, Còn một phút, 8 trạm, chạy, đi bộ, mọi bài trong kho) + `vi.json` (mốc thời gian). Nạp lười khi bật giọng đọc, service worker cache runtime (`HX3D_CACHE`). Thứ tự phát: câu ghi sẵn → speechSynthesis nếu máy có giọng vi-VN (câu có số) → ghép mảnh ghi sẵn → chỉ bíp.
   - **Nguồn + giấy phép TTS**: tạo CỤC BỘ bằng Piper (`piper-tts` 1.8.0, https://github.com/OHF-voice/piper1-gpl — GPL-3.0, chỉ dùng làm công cụ, không phân phối kèm app) với giọng `vi_VN-vais1000-medium` tải từ Hugging Face chính thức `rhasspy/piper-voices` (repo MIT; MODEL_CARD: dataset VAIS-1000 — **CC BY 4.0**, tinh chỉnh từ `hifi_tts_92` / Hi-Fi TTS — CC BY 4.0). Dùng thương mại được, **phải ghi công**: "Giọng đọc tạo bằng Piper, mô hình vi_VN-vais1000 (VAIS-1000, CC BY 4.0)" — nên thêm dòng này vào trang Giới thiệu / Giấy phép của app. Không dùng dịch vụ đám mây, không khoá API.
- Engine `?v=t2.0` (race, workout, viewer); `sw.js` CACHE `fitkit-v102`, `HX3D_RE` nhận `hyrox/voice/*.mp3|json`. Test mới 140 (ánh xạ), 141 (giọng đọc).


## T5 (24/11) — SkiErg đúng kỹ thuật + bài thay thế khi không có máy

1. **SkiErg** (`Work_SkiErg`, 48 khung 1,6 s, kéo 0,58 s : hồi 0,92 s ≈ 1 : 1,6): đứng sát máy (mũi chân cách mặt bánh đà 0,34 m, trước 0,50 m), đỉnh kiễng mũi chân (gót nâng 52–57 mm) + vươn cao, pha 1 hạ gót + gập khuỷu ~95° (tay ngang trán–cằm), pha 2 gập hông (thân 65°) + gối gập 60° (góc trong 120°), tay duỗi đẩy qua hông kết thúc ngang gối sát chân (tâm nắm cách tim người 0,29 / 0,32 m, trước 0,40 / 0,34). Ròng rọc nới ±0,28 m để dây không cắt vai (khe dây ↔ thân ≥ 10 mm). 0 khung xuyên.
2. **Bài thay thế** (`FKHyroxEx` cat `alt`, `ALTS`): SkiErg → slam ball, kéo dây chun kiểu ski, kéo cáp tay thẳng, kéo xô; chèo → row tạ đơn, swing tạ ấm, chạy; đẩy xe → đẩy đĩa trên khăn, chạy dốc, đẩy máy chạy; kéo xe → kéo dây buộc tạ, row tạ đơn nặng; Air bike → chạy, burpee; máy chạy → đẩy đĩa, chạy dốc; wall ball → thruster, slam; bao cát → lunge tạ đơn. Quy đổi = ước lượng (thời gian làm việc + RPE 7–8).
3. **"Tôi không có máy"** ở màn giới thiệu mọi buổi + chip "Dụng cụ có ở phòng tập" (lưu `state.hyrox.profile.equip`). `FKHyroxSessions.adapt()` đổi khối cần máy sang bài thay thế: bài đếm lần quy theo thời gian ước (slam 2,6 s/lần, row 4 s/lần), bài quãng giữ nguyên m (đẩy/kéo xe, lunge), Air bike → chạy. Nhóm buổi mới **Không có máy** (8 buổi, có mô phỏng nửa race + race đủ không máy).
4. **3D mới** (nam+nữ, Box): `slam_ball` (bóng rơi + nảy, nhặt lên), `band_ski_pull` (rig + 2 dây chun co giãn), `straight_arm_pulldown` (cột puli cao + thanh + cáp), `db_bent_over_row` (2 tạ đơn), `plate_push` (đĩa trên khăn, tịnh tiến 0,62 m/s). Engine t3.0, camera `slam`/`band`/`ski`/`push`.
