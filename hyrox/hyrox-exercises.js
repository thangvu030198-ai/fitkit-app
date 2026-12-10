/* =========================================================================
   TapEasy · HYROX — kho bài tập (hyrox/hyrox-exercises.js) · 23/11/2026
   CHỈ nạp khi bộ môn = hyrox (sport-picker.js · FKSport.loadHyrox). Dữ liệu thuần, không chạy gì lúc nạp.
   - 8 trạm (đúng thứ tự race), nhóm chạy, bài bổ trợ đặc thù; bài sức mạnh THAM CHIẾU id kho Gym (GYM_REFS — không sao chép dữ liệu).
   - Tên: "Tên Việt (English Name)" → nút YouTube của Gym (guide-links.js) tìm theo tên tiếng Anh; KHÔNG có ID video bịa.
   - Luật / mức tạ: rulebook 25/26 (báo cáo "Nghiên cứu chế độ HYROX TapEasy"). "Hyrox" chỉ là tên bộ môn — app không phải sản phẩm chính thức.
   - fields: ô ghi của bài — "m" quãng (m) · "t" thời gian (phút:giây) · "kg" · "n" số lần.
   ========================================================================= */
(function(G){
"use strict";
const CATS = [
  { id:"station", label:"8 trạm",      icon:"flag",           sub:"Đúng thứ tự thi đấu" },
  { id:"run",     label:"Chạy",        icon:"directions_run", sub:"1 km · interval · chạy sau trạm" },
  { id:"support", label:"Bổ trợ",      icon:"bolt",           sub:"Bài thay thế & đặc thù" },
  { id:"strength",label:"Sức mạnh",    icon:"fitness_center", sub:"Lấy từ kho Fitness" },
  { id:"alt",     label:"Không có máy", icon:"swap_horiz",     sub:"Bài thay thế khi phòng tập thiếu máy / dụng cụ" }
];
/* st = khoá trạm (FKHyrox.STATIONS) → mức tạ tự hiện theo hạng */
const LIST = [
  { id:"hx-skierg", st:"skierg", cat:"station", name:"SkiErg (SkiErg)", muscle:"Lưng xô / Tay sau / Bụng", equipment:"Máy SkiErg", sets:1, reps:"1000 m", restSec:0, fields:["m","t"],
    guide:"Đứng hai chân trên bệ, rộng bằng hông, tay nắm hai tay cầm trên cao. Kéo xuống bằng cả thân người: gập khuỷu kéo tay về ngang mặt rồi gập hông, siết bụng, tay đi sát đùi; trả lên chậm hơn lúc kéo. Giữ nhịp đều 35–45 nhịp/phút, đừng dốc sức — trạm này chênh rất ít giữa người nhanh và chậm.",
    rules:["Hai chân trên bệ, gót không chạm sàn", "Xong 1000 m giơ tay chờ trọng tài xác nhận", "Rời bệ sớm: phạt từ 10 giây"],
    alt:"Máy chèo, Assault bike, BikeErg; hoặc ném bóng slam 6–10 kg (50–80 lần), kéo dây chun hai tay (80–120 lần) — quy theo thời gian và RPE 7–8." },
  { id:"hx-sled-push", st:"sled_push", cat:"station", name:"Đẩy xe trượt (Sled Push)", muscle:"Đùi trước / Mông / Bắp chân", equipment:"Xe trượt", sets:1, reps:"50 m", restSec:0, fields:["m","t","kg"],
    guide:"Hai tay nắm phần THẤP của hai cọc (ngang hông), khuỷu gập khoảng 90° ép sát thân hoặc tay duỗi khoá khi hông đã rất thấp; thân đổ về trước thấp, khoảng 30–45° so với mặt sàn, lưng thẳng, đầu theo cột sống. Đạp từng bước ngắn, nhanh, liên tục bằng nửa trước bàn chân (gót không chạm), chân sau duỗi gần hết. Giữ xe trôi đều — dừng giữa lượt thì khởi động lại rất tốn sức; cần nghỉ thì nghỉ ngắn ở vạch đổi chiều.",
    rules:["Xe và người xuất phát sau vạch", "Cả xe qua vạch 12,5 m mới được đổi chiều", "Mùa 26/27: mặt quay theo hướng di chuyển", "Thiếu một lượt: phạt 3 phút"],
    alt:"Đẩy máy chạy bộ tắt điện 30–45 giây × 4–6; đặt bánh tạ lên khăn/tấm trượt (40–80 kg, 15–25 m); đi bộ ôm tạ goblet nặng. Không quy đổi kg tạ đơn sang lực cản xe." },
  { id:"hx-sled-pull", st:"sled_pull", cat:"station", name:"Kéo xe trượt (Sled Pull)", muscle:"Lưng / Tay trước / Gân kheo", equipment:"Xe trượt + dây", sets:1, reps:"50 m", restSec:0, fields:["m","t","kg"],
    guide:"Đứng trong ô, chân rộng hơn vai, gối chùng, hạ hông như tư thế deadlift, lưng thẳng. Căng dây trước khi kéo, rồi kéo bằng cả thân: ngả người + lùi bước trong ô (ô dài khoảng 2 m) kết hợp tay đổi tay đưa dây về sát hông. Thả dây thừa gọn trong làn để không vướng chân.",
    rules:["Đứng trong ô, không giẫm vạch trước hoặc sau", "CẤM ngồi hay quỳ để kéo", "Dây giữ trong làn", "Thiếu một lượt: phạt 3 phút"],
    alt:"Kéo cáp tay đổi tay ở tư thế ĐỨNG (40–60 kg, 30–50 lần); row nặng 15–25 lần." },
  { id:"hx-bbj", st:"burpee_broad_jump", cat:"station", name:"Burpee bật xa (Burpee Broad Jump)", muscle:"Toàn thân", equipment:"Trọng lượng cơ thể", sets:1, reps:"80 m", restSec:0, fields:["m","t"],
    guide:"Đặt tay sát mũi chân, hạ ngực chạm sàn, bước hoặc bật chân lên rồi bật xa về trước bằng hai chân. Bật vừa sức, đều nhịp thở — bật quá xa làm nhịp tim vọt lên và hỏng đoạn chạy sau (chạy 5 thường là km chậm nhất).",
    rules:["Ngực chạm sàn mỗi lần", "Hai bàn chân song song khi bật và khi đáp (26/27: lệch tối đa 5 cm)", "Tay đặt không quá 30 cm trước mũi chân", "Chân chạm vạch đích phải làm thêm một lần"],
    alt:"Burpee tại chỗ + bật xa tách riêng; hoặc 40–60 burpee liên tục theo thời gian." },
  { id:"hx-row", st:"row", cat:"station", name:"Chèo thuyền (Rowing)", muscle:"Lưng / Chân / Tay trước", equipment:"Máy chèo", sets:1, reps:"1000 m", restSec:0, fields:["m","t"],
    guide:"Ngồi vững, chân trên bàn đạp rồi mới cầm tay kéo. Đạp chân trước, ngả lưng nhẹ, kéo tay về xương sườn dưới; trả về theo thứ tự tay → lưng → chân, thời gian trả về khoảng gấp đôi lúc đạp. Nhịp 24–28 lần/phút, coi đây là trạm hồi sức có kiểm soát.",
    rules:["Đã ngồi và đặt chân lên bàn đạp trước khi cầm tay kéo", "Ngồi yên đến khi trọng tài xác nhận", "Rời máy sớm: phạt từ 10 giây"],
    alt:"Swing tạ ấm 16–24 kg (60–100 lần trong 3–5 phút); deadlift kết hợp row tạ đơn." },
  { id:"hx-farmers", st:"farmers_carry", cat:"station", name:"Xách tạ đi bộ (Farmers Carry)", muscle:"Cẳng tay / Cầu vai / Bụng", equipment:"2 tạ ấm", sets:1, reps:"200 m", restSec:0, fields:["m","t","kg"],
    guide:"Nắm chặt hai tạ ở giữa quai, tay duỗi, vai kéo ra sau – xuống, ngực mở, bụng siết. Bước nhanh và ngắn, gần như đi bộ nhanh / chạy bước nhỏ. Đặt tạ xuống nghỉ vài giây trước khi tay mỏi hẳn — tốt hơn là tuột tạ.",
    rules:["Tay duỗi, mang cả hai quả", "Được đặt xuống nghỉ nhưng không được đẩy tạ tiến lên", "Trả tạ sai ô / không dựng đứng: phạt 30 giây", "Sai mức tạ phải làm lại trạm"],
    alt:"Tạ đơn hoặc trap bar đúng mức tạ thi; xô cát 25–30 kg." },
  { id:"hx-lunge", st:"sandbag_lunge", cat:"station", name:"Lunge vác bao cát (Sandbag Lunges)", muscle:"Đùi trước / Mông", equipment:"Bao cát", sets:1, reps:"100 m", restSec:0, fields:["m","t","kg"],
    guide:"Bao nằm trên hai vai, sau gáy, suốt trạm. Bước dài vừa phải, thân thẳng hoặc hơi đổ trước, gối sau chạm sàn rõ ràng rồi đứng thẳng hoàn toàn (hông duỗi hết), đổi chân luân phiên, không bước đệm. Giữ nhịp đều: chậm mà chắc nhanh hơn bị trọng tài bắt lỗi.",
    rules:["Bao trên HAI vai suốt trạm", "Gối sau chạm sàn, đứng thẳng hoàn toàn mỗi lần", "Đổi chân luân phiên, không bước đệm", "Rơi bao: phạt 15 giây mỗi lần (26/27)"],
    alt:"Lunge bước đi với tạ đơn, đòn tạ hoặc áo tạ — đúng 100 m, tải đặt trên vai." },
  { id:"hx-wallball", st:"wall_ball", cat:"station", name:"Ném bóng tường (Wall Balls)", muscle:"Đùi / Mông / Vai", equipment:"Bóng tạ + đích", sets:1, reps:"100 lần", restSec:0, fields:["n","t","kg"],
    guide:"Bóng trước ngực, squat xuống thấp hơn gối rồi bật lên ném bóng chạm đích bằng hai tay; bắt bóng và xuống squat liền mạch. Chia hiệp ngay từ đầu (ví dụ 25-25-20-15-15), nghỉ ngắn 5–8 giây thay vì ném tới kiệt sức.",
    rules:["100 lần cho MỌI hạng", "Nếp hông xuống thấp hơn gối", "Ném bằng hai tay, bóng chạm đích (nữ 2,70 m · nam 3,00 m)", "Thiếu mỗi lần: phạt 15 giây", "Lấy đúng bóng của hạng mình"],
    alt:"Thruster tạ đơn hoặc đòn (50–100 lần); ném bóng lên mốc vẽ sẵn ngoài trời." },

  { id:"hx-run-1k", run:"1k", cat:"run", name:"Chạy 1 km (1 km Run)", muscle:"Tim mạch / Chân", equipment:"Đường chạy / máy chạy", sets:1, reps:"1000 m", restSec:0, fields:["m","t"],
    guide:"Chạy 1 km ở pace mục tiêu của race — gần pace bán marathon, chậm hơn pace 10 km. Giữ đều từ đầu đến cuối; ghi thời gian để app cập nhật pace 1 km gần nhất trên trang chủ.",
    rules:["Mỗi đoạn chạy khoảng 1000 m, chia 1–5 vòng tuỳ sân", "Giữ 8 đoạn chạy chênh nhau không quá 10–15%"], alt:"Máy chạy dốc 1% khi trời nóng ẩm, hoặc chạy sáng sớm." },
  { id:"hx-run-comp", run:"comp", cat:"run", name:"Chạy sau trạm (Compromised Running)", muscle:"Tim mạch / Chân", equipment:"Đường chạy + 1 trạm", sets:4, reps:"1000 m", restSec:0, fields:["m","t"],
    guide:"Chạy 1 km NGAY sau khi xong một trạm, không nghỉ. Ghi thời gian từng km và theo dõi độ tụt tốc so với khi chạy tươi. Người mới bắt đầu với 4 vòng \"1 km + 1 trạm\". Đây là buổi cốt lõi của Hyrox.",
    rules:["Không nghỉ giữa trạm và đoạn chạy", "Chấp nhận km sau burpee chậm hơn khoảng 10 giây"], alt:"Thiếu dụng cụ: thay trạm bằng 20 burpee, 40 lunge bước đi hoặc 30 thruster." },
  { id:"hx-run-interval", run:"interval", cat:"run", name:"Chạy biến tốc 400 m (400 m Intervals)", muscle:"Tim mạch / Chân", equipment:"Đường chạy / máy chạy", sets:6, reps:"400 m", restSec:90, fields:["m","t"],
    guide:"6–8 lần 400 m nhanh hơn pace race 10–15 giây/km, nghỉ đi bộ 90 giây giữa các lần. Lần cuối phải giữ được tốc độ như lần đầu — nếu tụt quá 5 giây thì dừng.",
    rules:[], alt:"Máy chạy: tăng tốc 1,5–2 km/h so với pace race." },
  { id:"hx-run-tempo", run:"tempo", cat:"run", name:"Chạy tempo (Tempo Run)", muscle:"Tim mạch / Chân", equipment:"Đường chạy / máy chạy", sets:1, reps:"25 phút", restSec:0, fields:["m","t"],
    guide:"Khởi động 10 phút rồi chạy 25–35 phút ở mức \"khó nhưng nói được từng câu ngắn\" (RPE 6–7). Buổi này nâng ngưỡng để pace race trở nên dễ thở hơn.", rules:[], alt:"Fartlek: 3 phút nhanh + 2 phút chậm × 5–6." },
  { id:"hx-run-z2", run:"z2", cat:"run", name:"Chạy nhẹ Zone 2 (Zone 2 Easy Run)", muscle:"Tim mạch", equipment:"Đường chạy / máy chạy", sets:1, reps:"40 phút", restSec:0, fields:["m","t"],
    guide:"Chạy rất nhẹ 30–45 phút, nói chuyện được cả câu dài. Nền sức bền quyết định thành tích Hyrox nhiều hơn sức mạnh — đừng biến buổi này thành buổi chạy nhanh.", rules:[], alt:"Đạp xe, đi bộ dốc hoặc máy chèo cùng thời lượng." },
  { id:"hx-roxzone", run:"rox", cat:"run", name:"Chuyển tiếp Roxzone (Roxzone Transition)", muscle:"Tim mạch", equipment:"Đường chạy + trạm", sets:4, reps:"2 phút", restSec:60, fields:["t"],
    guide:"Tập đoạn chuyển giữa đường chạy và trạm: chạy 200 m → vào trạm làm 20–30 giây → ra chạy tiếp 200 m. Mục tiêu là không đi bộ, không đứng thở ở cửa trạm. Roxzone được tính giờ riêng và thường ngốn 5–8 phút cả race.",
    rules:["Đi đúng cổng IN / OUT: sai phạt 2 phút"], alt:"Bất kỳ trạm thay thế nào; trọng tâm là vào–ra nhanh." },

  { id:"hx-tm-push", cat:"support", name:"Đẩy máy chạy tắt điện (Treadmill Push)", muscle:"Đùi trước / Mông", equipment:"Máy chạy bộ", sets:5, reps:"40 giây", restSec:60, fields:["t"],
    guide:"Tắt điện máy chạy, tay tì chắc lên tay vịn, thân nghiêng và đạp cho băng chạy quay bằng lực chân. Thay thế đẩy xe trượt khi phòng tập không có xe. Kiểm tra máy có an toàn khi đẩy trước khi tập.", rules:[], alt:"" },
  { id:"hx-slam", cat:"support", name:"Ném bóng slam (Slam Ball)", muscle:"Lưng xô / Bụng", equipment:"Bóng slam 6–10 kg", sets:4, reps:"20 lần", restSec:45, fields:["n","kg"],
    guide:"Nâng bóng qua đầu, kiễng nhẹ rồi đập mạnh xuống sàn bằng cả thân người, gập hông như động tác SkiErg. Thay thế SkiErg khi không có máy.", rules:[], alt:"" },
  { id:"hx-cable-pull", cat:"support", name:"Kéo cáp tay đổi tay (Hand-over-Hand Cable Pull)", muscle:"Lưng / Tay trước", equipment:"Cáp + dây thừng", sets:4, reps:"30 lần", restSec:60, fields:["n","kg"],
    guide:"ĐỨNG hạ hông, kéo dây cáp tay đổi tay liên tục, giữ lưng phẳng. Thay thế kéo xe trượt — luôn tập ở tư thế đứng vì luật cấm ngồi kéo.", rules:[], alt:"" },
  { id:"hx-thruster", cat:"support", name:"Thruster tạ đơn (Dumbbell Thruster)", muscle:"Đùi / Vai", equipment:"Tạ đơn", sets:4, reps:"15 lần", restSec:60, fields:["n","kg"],
    guide:"Tạ ở vai, squat sâu rồi bật lên đẩy tạ thẳng qua đầu trong một nhịp liền. Thay thế ném bóng tường khi không có đích ném.", rules:[], alt:"" },
  { id:"hx-walk-lunge", cat:"support", name:"Lunge bước đi (Walking Lunge)", muscle:"Đùi trước / Mông", equipment:"Tạ đơn / áo tạ", sets:4, reps:"25 m", restSec:60, fields:["m","kg"],
    guide:"Bước dài, gối sau chạm sàn, đứng thẳng hoàn toàn rồi mới bước chân kia. Tập đúng chuẩn thi đấu để không bị bắt lỗi ở trạm lunge.", rules:[], alt:"" },
  { id:"hx-goblet-carry", cat:"support", name:"Đi bộ ôm tạ (Goblet Carry)", muscle:"Bụng / Lưng trên", equipment:"Tạ ấm 24–40 kg", sets:4, reps:"40 m", restSec:60, fields:["m","kg"],
    guide:"Ôm tạ sát ngực, bụng siết, bước nhanh và ngắn. Rèn thân người vững cho đẩy xe và xách tạ.", rules:[], alt:"" },
  { id:"hx-broad-jump", cat:"support", name:"Bật xa (Broad Jump)", muscle:"Mông / Đùi", equipment:"Trọng lượng cơ thể", sets:4, reps:"8 lần", restSec:60, fields:["n"],
    guide:"Hai chân song song, vung tay bật xa về trước và đáp êm bằng cả hai chân. Tập bật vừa sức, lặp lại đều — đúng nhịp dùng trong burpee bật xa.", rules:[], alt:"" },
  { id:"hx-hang", cat:"support", name:"Treo xà (Dead Hang)", muscle:"Cẳng tay", equipment:"Xà đơn", sets:3, reps:"40 giây", restSec:60, fields:["t"],
    guide:"Treo người trên xà, vai chủ động kéo nhẹ xuống, thở đều. Rèn sức nắm cho xách tạ và kéo xe.", rules:[], alt:"" }
];

/* ---------- T5: BÀI THAY THẾ KHI KHÔNG CÓ MÁY (cat "alt") ----------
   key  = khoá bài trong kho buổi (hyrox-sessions.js EX) — chế độ "Tôi không có máy" đổi khối trạm sang khoá này.
   anim = khoá hoạt động 3D (hyrox-run3d setActivity) — clip đúng dụng cụ (bóng slam, dây chun, puli cao, tạ đơn, đĩa tạ…).
   spr  = giây / lần (bài đếm lần) · spm = giây / m (bài tính quãng) — dùng để giữ THỜI LƯỢNG khi đổi khối (ước lượng).
   how  = 3–4 ý kỹ thuật ngắn. Quy đổi khối lượng (ALTS.conv) là ƯỚC LƯỢNG theo thời gian làm việc + RPE 7–8 (cách quy đổi phổ biến của
   huấn luyện viên Hyrox / CrossFit), không phải chuẩn thi đấu. */
const ALT_LIST = [
  { id:"hx-alt-slam", cat:"alt", key:"slam_ball", anim:"slam_ball", spr:2.6, name:"Ném bóng slam (Medicine Ball Slam)", muscle:"Lưng xô / Bụng / Vai", equipment:"Bóng slam 6–10 kg", sets:4, reps:"20 lần", restSec:45, fields:["n","kg"],
    guide:"Vươn bóng thẳng tay qua đầu, kiễng nhẹ mũi chân. Gập hông, khuỵu gối, đập bóng xuống sàn trước mũi chân rồi ngồi xuống nhặt bóng, lặp lại.",
    how:["Đứng rộng bằng vai, vươn bóng thẳng tay qua đầu, kiễng nhẹ mũi chân — giống đỉnh cú kéo SkiErg", "Gập hông + khuỵu gối, siết bụng, đập bóng mạnh xuống sàn ngay trước mũi chân", "Nhặt bóng bằng chân (ngồi xuống), lưng phẳng — không cúi gập lưng", "Thở ra khi đập; giữ nhịp đều 20–25 lần/phút"] },
  { id:"hx-alt-band-ski", cat:"alt", key:"band_ski_pull", anim:"band_ski_pull", spr:1.9, name:"Kéo dây chun kiểu ski (Band Ski Pull)", muscle:"Lưng xô / Tay sau / Bụng", equipment:"2 dây kháng lực treo cao (khung rig / xà)", sets:4, reps:"30 lần", restSec:45, fields:["n","t"],
    guide:"Treo hai dây chun trên khung cao, lùi tới khi dây căng lúc tay vươn thẳng. Kéo y như SkiErg: gập khuỷu kéo xuống ngang mặt rồi gập hông đẩy tay qua hông.",
    how:["Treo 2 dây chun ở điểm cao (rig, xà), lùi tới khi dây căng khi tay duỗi thẳng trên cao", "Pha 1: hạ gót, gập khuỷu ~90° kéo tay xuống ngang trán – cằm", "Pha 2: gập hông sâu, tay duỗi đẩy xuống qua hông, kết thúc sát hai bên đùi", "Hồi chậm hơn kéo (≈ 1 : 1,5), dựng thân, tay theo dây lên cao"] },
  { id:"hx-alt-sa-pulldown", cat:"alt", key:"straight_arm_pulldown", anim:"straight_arm_pulldown", spr:2.4, name:"Kéo cáp tay thẳng (Straight-Arm Cable Pulldown)", muscle:"Lưng xô / Bụng", equipment:"Puli cao + thanh hoặc dây thừng", sets:4, reps:"15 lần", restSec:60, fields:["n","kg"],
    guide:"Đứng trước puli cao, gập hông nhẹ, tay gần thẳng nắm thanh ngang trán. Siết xô kéo thanh vòng cung xuống tới đùi rồi trả lên chậm.",
    how:["Đứng cách puli 1 bước, gập hông ~20°, tay gần thẳng nắm thanh / dây ngang trán", "Siết xô kéo thanh theo vòng cung xuống chạm đùi, khuỷu gần như không gập", "Vai hạ xa tai, bụng siết, thân không lắc", "Trả lên chậm 2 giây"] },
  { id:"hx-alt-lat-pulldown", cat:"alt", key:"lat_pulldown", anim:"straight_arm_pulldown", spr:3.0, gym:"latpulldown", name:"Kéo xô máy (Lat Pulldown)", muscle:"Lưng xô / Tay trước", equipment:"Máy kéo xô (puli cao)", sets:4, reps:"12 lần", restSec:75, fields:["n","kg"],
    guide:"Ngồi đệm gối chặn đùi, nắm thanh rộng hơn vai. Ưỡn ngực, kéo thanh xuống trước ngực trên, khuỷu đi xuống dưới – ra sau, trả lên có kiểm soát.",
    how:["Nắm thanh rộng hơn vai, đệm gối chặn chắc đùi", "Ưỡn ngực, kéo thanh tới ngực trên — khuỷu hướng xuống sàn", "Không ngả người ra sau quá 15–20°", "Trả lên chậm tới khi tay duỗi hết"] },
  { id:"hx-alt-db-row", cat:"alt", key:"db_row", anim:"db_bent_over_row", spr:2.3, gym:"dbrow", name:"Row tạ đơn cúi người (Dumbbell Bent-Over Row)", muscle:"Lưng / Tay trước / Thân sau", equipment:"2 tạ đơn", sets:4, reps:"15 lần", restSec:60, fields:["n","kg"],
    guide:"Gập hông khoảng 45°, lưng phẳng, gối chùng, hai tạ treo dưới vai. Kéo tạ về hông, khuỷu sát thân, siết bả vai rồi hạ chậm.",
    how:["Gập hông ~45°, lưng phẳng, gối chùng nhẹ, tạ treo dưới vai", "Kéo tạ về phía hông, khuỷu đi sát thân, siết hai bả vai", "Hạ chậm có kiểm soát — không giật thân lấy đà", "Thở ra khi kéo, hít vào khi hạ"] },
  { id:"hx-alt-kb-swing", cat:"alt", key:"kb_swing", anim:"kb_swing", spr:1.6, gym:"kbswing", name:"Swing tạ ấm thay chèo (Kettlebell Swing)", muscle:"Mông / Gân kheo / Lưng", equipment:"Tạ ấm 16–24 kg (hoặc 1 tạ đơn)", sets:4, reps:"20 lần", restSec:45, fields:["n","kg"],
    guide:"Gập hông đẩy mông ra sau, đưa tạ qua giữa hai chân rồi bật hông đẩy tạ lên ngang vai. Lực từ hông, tay chỉ dẫn hướng.",
    how:["Chân rộng hơn vai, gập hông (không squat sâu), lưng phẳng", "Bật hông dứt khoát, tạ bay lên ngang vai nhờ hông", "Siết mông + bụng ở đỉnh, không ngả người ra sau", "Thở ra mạnh khi bật hông"] },
  { id:"hx-alt-plate-push", cat:"alt", key:"plate_push", anim:"plate_push", spm:1.5, name:"Đẩy đĩa tạ trên khăn (Plate / Towel Push)", muscle:"Đùi trước / Mông / Bắp chân", equipment:"Đĩa tạ 20–25 kg + khăn / thảm trượt", sets:4, reps:"12,5 m", restSec:45, fields:["m","t","kg"],
    guide:"Đặt đĩa tạ lên khăn trên sàn trơn, hai tay chống lên đĩa, thân nghiêng khoảng 45°, hông thấp, đạp từng bước ngắn bằng mũi bàn chân.",
    how:["Đĩa tạ trên khăn / thảm trượt, hai tay chống thẳng lên mép đĩa", "Thân nghiêng ~45°, lưng phẳng, hông thấp hơn vai", "Bước ngắn, dứt khoát bằng mũi bàn chân — như đẩy xe trượt", "Không có sàn trơn: đẩy tường (wall drive) 20–30 giây hoặc chạy dốc"] },
  { id:"hx-alt-hill-sprint", cat:"alt", key:"run", anim:"run", run:"hill", name:"Chạy dốc nước rút (Hill Sprint)", muscle:"Mông / Đùi / Bắp chân", equipment:"Dốc 6–10% / cầu thang", sets:6, reps:"12 giây", restSec:60, fields:["t"],
    guide:"Chạy hết sức lên dốc 10–15 giây, thân nghiêng về trước, đánh tay mạnh; đi bộ xuống để hồi.",
    how:["Thân nghiêng theo dốc, đạp bằng mũi bàn chân", "Gối nâng cao, tay đánh mạnh trước – sau", "10–15 giây mỗi lần, đi bộ xuống hồi hoàn toàn", "Không có dốc: chạy cầu thang hoặc đẩy tường bước chân"] },
  { id:"hx-alt-rope-pull", cat:"alt", key:"rope_pull", anim:"rope_pull", spr:1.0, name:"Kéo dây thừng buộc tạ (Rope Pull with Weight)", muscle:"Lưng / Tay trước / Gân kheo", equipment:"Dây thừng 10–15 m + tạ buộc trên khăn", sets:4, reps:"12,5 m", restSec:60, fields:["m","t","kg"],
    guide:"Buộc tạ (đĩa / tạ ấm) vào đầu dây, đặt trên khăn cho trượt. Đứng chân rộng, hông thấp, kéo tay đổi tay tới khi tạ về chân.",
    how:["Buộc tạ vào đầu dây, đặt trên khăn / thảm để trượt", "Đứng chân rộng, hông thấp như deadlift — KHÔNG ngồi", "Kéo tay đổi tay, dây về sát thân, ngả người nhẹ ra sau", "Hết dây: đi lại vị trí đầu, lặp đủ cự ly"] },
  { id:"hx-alt-run", cat:"alt", key:"run", anim:"run", run:"sub", name:"Chạy thay máy (Run Substitute)", muscle:"Tim mạch / Chân", equipment:"Đường chạy", sets:1, reps:"1000 m", restSec:0, fields:["m","t"],
    guide:"Khi không có máy tim mạch (chèo, Air bike), chạy cùng thời lượng ở cường độ tương đương (RPE 7–8).",
    how:["Giữ cùng thời gian làm việc như trên máy", "Cường độ RPE 7–8: thở mạnh nhưng còn nói được 2–3 từ", "Ra khỏi khối chạy là vào khối kế ngay, như race", "Đầu gối yếu: đi bộ dốc nhanh thay chạy"] },
  { id:"hx-alt-burpee", cat:"alt", key:"burpee", anim:"burpee_broad_jump", spr:4.0, gym:"burpee", name:"Burpee thay máy (Burpee)", muscle:"Toàn thân", equipment:"Trọng lượng cơ thể", sets:4, reps:"10 lần", restSec:45, fields:["n"],
    guide:"Đặt tay xuống sàn, bật chân ra sau, ngực chạm sàn, bật chân về rồi nhảy lên vỗ tay trên đầu.",
    how:["Tay đặt rộng bằng vai sát mũi chân", "Ngực chạm sàn, thân thẳng", "Bật chân về gần tay, đứng lên nhảy nhẹ", "Nhịp đều — đừng dốc sức 30 giây đầu"] }
];
/* trạm / máy → bài thay thế (conv = quy đổi ƯỚC LƯỢNG). machine = thiết bị cần có (hồ sơ Hyrox "Dụng cụ có ở phòng tập") */
const EQUIP = [
  { id:"skierg",   label:"SkiErg",            icon:"downhill_skiing" },
  { id:"rower",    label:"Máy chèo",          icon:"rowing" },
  { id:"sled",     label:"Xe trượt (sled)",   icon:"sledding" },
  { id:"air_bike", label:"Air bike",          icon:"directions_bike" },
  { id:"treadmill",label:"Máy chạy bộ",       icon:"directions_run" },
  { id:"wallball", label:"Bóng tường + đích", icon:"sports_volleyball" },
  { id:"sandbag",  label:"Bao cát",           icon:"shopping_bag" }
];
/* W1 (09/12/2026) — "Dụng cụ của tôi": dụng cụ NHỎ (ngoài 7 máy EQUIP). Lưu chung đối tượng với equip (false = không có; mặc định có). */
const KIT = [
  { id:"kettlebell", label:"Tạ ấm (KB)" },
  { id:"dumbbell",   label:"Tạ đơn" },
  { id:"barbell",    label:"Thanh đòn" },
  { id:"plate",      label:"Đĩa tạ" },
  { id:"band",       label:"Dây kháng lực" },
  { id:"slamball",   label:"Bóng slam" },
  { id:"cable",      label:"Máy cáp / puli" },
  { id:"pullbar",    label:"Xà đơn" },
  { id:"rope",       label:"Dây thừng" }
];
/* Hồ sơ dụng cụ sẵn — chọn 1 chạm rồi chỉnh từng món. has = danh sách CÓ (mọi id khác = không có). */
const ALL_EQ = ["skierg", "rower", "sled", "air_bike", "treadmill", "wallball", "sandbag", "kettlebell", "dumbbell", "barbell", "plate", "band", "slamball", "cable", "pullbar", "rope"];
const PRESETS = [
  { id:"full",    label:"Phòng gym đủ máy",  sub:"Có đủ 8 trạm + máy cáp, tạ",        has: ALL_EQ },
  { id:"gym",     label:"Phòng gym thường",  sub:"Máy chèo, máy chạy, xe đạp gió, tạ — không SkiErg / xe trượt", has:["rower", "treadmill", "air_bike", "kettlebell", "dumbbell", "barbell", "plate", "band", "slamball", "cable", "pullbar"] },
  { id:"box",     label:"Box CrossFit",      sub:"SkiErg, chèo, xe đạp gió, wall ball, bao cát, xe trượt, tạ", has:["skierg", "rower", "air_bike", "wallball", "sandbag", "sled", "kettlebell", "dumbbell", "barbell", "plate", "band", "slamball", "pullbar", "rope"] },
  { id:"home_db", label:"Ở nhà có tạ đơn",   sub:"Tạ đơn + dây kháng lực",            has:["dumbbell", "band"] },
  { id:"none",    label:"Không dụng cụ",     sub:"Chỉ trọng lượng cơ thể + chạy",      has:[] }
];
function presetMap(id){ const p = PRESETS.find(x=> x.id === id); if(!p) return null; const o = {}; ALL_EQ.forEach(k=> o[k] = p.has.includes(k)); return o; }
function presetOf(eq){ eq = eq || {}; const hit = PRESETS.find(p=> ALL_EQ.every(k=> (eq[k] !== false) === p.has.includes(k))); return hit ? hit.id : "custom"; }
const ALTS = {
  skierg: { machine:"skierg", list:[
    { id:"hx-alt-slam",         conv:"1000 m SkiErg (~4–5 phút) ≈ 100 lần slam liên tục, hoặc 60 lần + 400 m chạy" },
    { id:"hx-alt-band-ski",     conv:"1000 m SkiErg ≈ 130–150 lần kéo dây chun (~4–5 phút)" },
    { id:"hx-alt-sa-pulldown",  conv:"1000 m SkiErg ≈ 4 × 20 lần kéo cáp tay thẳng xen 4 × 200 m chạy" },
    { id:"hx-alt-lat-pulldown", conv:"1000 m SkiErg ≈ 4 × 15 lần kéo xô + 800 m chạy / đạp nhẹ" } ] },
  row: { machine:"rower", list:[
    { id:"hx-alt-db-row",   conv:"1000 m chèo (~4–4,5 phút) ≈ 4 × 15 row tạ đơn xen 4 × 200 m chạy" },
    { id:"hx-alt-kb-swing", conv:"1000 m chèo ≈ 80 swing tạ ấm 16–24 kg" },
    { id:"hx-alt-run",      conv:"1000 m chèo ≈ 1000–1200 m chạy ở RPE 7–8" } ] },
  sled_push: { machine:"sled", list:[
    { id:"hx-alt-plate-push", conv:"50 m đẩy xe ≈ 4 × 12,5 m đẩy đĩa 20–25 kg (+ đĩa trên đĩa nếu sàn trơn quá)" },
    { id:"hx-alt-hill-sprint", conv:"50 m đẩy xe ≈ 6 × 12 giây chạy dốc nước rút" },
    { id:"hx-tm-push",        conv:"50 m đẩy xe ≈ 4 × 40 giây đẩy máy chạy tắt điện (cần máy chạy bộ cơ)" } ] },
  sled_pull: { machine:"sled", list:[
    { id:"hx-alt-rope-pull", conv:"50 m kéo xe ≈ 4 × 12,5 m kéo dây buộc 20–40 kg" },
    { id:"hx-alt-db-row",    conv:"50 m kéo xe ≈ 4 × 12 row tạ đơn nặng (RPE 8)" } ] },
  bike: { machine:"air_bike", list:[
    { id:"hx-alt-run",    conv:"10 cal Air bike ≈ 150 m chạy nhanh (ước lượng)" },
    { id:"hx-alt-burpee", conv:"10 cal Air bike ≈ 10 burpee" } ] },
  treadmill_push: { machine:"treadmill", list:[
    { id:"hx-alt-plate-push", conv:"40 giây đẩy máy chạy ≈ 12,5 m đẩy đĩa" },
    { id:"hx-alt-hill-sprint", conv:"40 giây đẩy máy chạy ≈ 2 × 12 giây chạy dốc" } ] },
  wall_ball: { machine:"wallball", list:[
    { id:"hx-thruster", conv:"100 wall ball ≈ 100 thruster tạ đơn 2 × 7,5–10 kg" },
    { id:"hx-alt-slam", conv:"100 wall ball ≈ 80 slam + 40 squat tay không" } ] },
  sandbag_lunge: { machine:"sandbag", list:[
    { id:"hx-walk-lunge", conv:"100 m lunge bao cát ≈ 100 m lunge với tạ đơn / đòn tạ trên vai cùng mức tạ" } ] }
};
/* Bài sức mạnh bổ trợ: tham chiếu id trong EXERCISES của Gym (data.js / templates.js) — dữ liệu, video, lịch sử dùng chung với Fitness */
const GYM_REFS = ["squat", "frontsquat", "gobletsquat", "deadlift", "rdl", "lunges", "bulgarian", "stepup", "legpress", "hipthrust",
  "bentoverrow", "dbrow", "cablerow", "pullup", "latpulldown", "overheadpress", "pushup", "kbswing", "burpee",
  "plank", "sideplank", "deadbug", "hangingleg", "mountainclimber", "stretch"];
ALT_LIST.forEach(x=> LIST.push(x));
/* bài cũ dùng làm bài thay thế: thêm 3–4 ý kỹ thuật */
const HOW_EXTRA = {
  "hx-tm-push": ["Máy chạy CƠ hoặc TẮT điện, hai tay nắm chắc tay vịn đứng / thân máy, khuỷu hơi gập", "Thân nghiêng ~40° về trước, lưng thẳng, hông thấp, đạp băng chạy bằng nửa trước bàn chân", "Bước ngắn, dứt khoát, chân sau duỗi — 30–45 giây mỗi lượt", "Đừng dùng máy chạy điện đang bật; kiểm tra máy chịu được lực đẩy"],
  "hx-thruster": ["Tạ đơn đặt trên vai, khuỷu hướng trước, chân rộng bằng vai", "Squat sâu tới ngang đùi, gót bám sàn", "Bật đứng dậy dùng lực chân đẩy tạ thẳng lên đầu", "Hạ tạ về vai và vào lần kế liền mạch"],
  "hx-walk-lunge": ["Tạ đơn / đòn / áo tạ đặt TRÊN VAI như bao cát", "Bước dài, gối sau chạm nhẹ sàn mỗi bước", "Thân thẳng, gối trước không đổ vào trong", "Đổi chân liên tục, đủ quãng"]
};
const KEY_EXTRA = { "hx-tm-push":"treadmill_push", "hx-thruster":"thruster", "hx-walk-lunge":"lunge" };
LIST.forEach(x=>{ if(HOW_EXTRA[x.id] && !x.how) x.how = HOW_EXTRA[x.id]; if(KEY_EXTRA[x.id] && !x.key) x.key = KEY_EXTRA[x.id]; });
LIST.forEach(x=>{ const k = x.st || (x.id === "hx-tm-push" ? "treadmill_push" : null); if(k && ALTS[k]) x.alternatives = ALTS[k].list.map(a=> a.id); });

/* ---------- X (07/12/2026): CHUYÊN MÔN — kỹ thuật đúng (how), lỗi thường gặp (mistakes), cách thở (breath) cho 8 trạm + chạy ----------
   Nguồn: báo cáo "Hyrox chuyên môn — kỹ thuật, thở, giáo án" (E:\khovideogym\clips\reports) — HYROX rulebook 25/26, Rox Lyfe, Centr (đối tác HYROX),
   Concept2, RoxRace/FitnessVolt, BOXROX, Hybrid Pro Coach. Chỉ thêm trường; bài đã có `how` riêng giữ nguyên. */
const PRO = {
  "hx-skierg": {
    how:["Đứng rộng bằng hông, nắm tay cầm trên cao, gót có thể nhón nhẹ khi vươn", "Pha 1: gập khuỷu kéo tay xuống ngang mặt; pha 2: gập hông, siết bụng, đẩy tay qua đùi", "Kết thúc tay sát hai bên đùi, gối chùng nhẹ — không ngồi xổm", "Trả lên chậm hơn lúc kéo; giữ 35–45 nhịp/phút đều tay"],
    mistakes:["Kéo chỉ bằng tay (không gập hông) → mỏi vai, hụt sức cho đẩy xe", "Ngồi xổm sâu, tay kéo xuống TRƯỚC đùi", "Xuất phát quá nhanh vì vừa chạy km 1 — trạm này chênh lệch rất ít, dốc sức không đáng"],
    breath:"Thở ra mạnh khi kéo xuống, hít vào khi tay đi lên — mỗi nhịp kéo một hơi." },
  "hx-sled-push": {
    how:["Tay nắm phần THẤP của cọc (ngang hông); khuỷu gập ~90° ép sát thân, hoặc duỗi khoá tay khi hông đã thấp", "Thân đổ về trước thấp: 30–45° so với sàn; lưng thẳng, đầu theo cột sống, mắt nhìn xuống – hơi trước", "Đạp bằng nửa trước bàn chân, gót không chạm; chân sau duỗi gần hết mỗi bước", "Bước ngắn, nhanh, liên tục — xe trôi đều, đừng để xe dừng giữa lượt", "Mỏi là thân tự nhổm lên: chủ động hạ hông lại mỗi ~10 m"],
    mistakes:["Đứng quá thẳng, tay nắm cao → lực dồn xuống sàn thay vì đẩy xe về trước", "Bước dài kiểu lunge, gót chạm sàn → trượt chân, xe giật cục", "Võng lưng hoặc cúi gập lưng, ngửa cổ nhìn thẳng", "Dốc hết sức 10 m đầu rồi dừng giữa lượt — khởi động lại xe nặng rất tốn sức", "Giày trơn đế: chân trượt trên thảm"],
    breath:"Không nín thở: thở ra ngắn, mạnh theo mỗi bước đạp, hít nhanh giữa các bước; nghỉ ở vạch thì thở chậm 2–3 hơi sâu." },
  "hx-sled-pull": {
    how:["Đứng trong ô, chân rộng, gối chùng, hông thấp, lưng thẳng", "Căng dây trước khi kéo — dây chùng là kéo hụt", "Kéo bằng cả thân: ngả người + lùi bước trong ô, tay đổi tay đưa dây về sát hông", "Dây thừa thả gọn sang một bên trong làn, không giẫm lên"],
    mistakes:["Đứng yên chỉ kéo bằng tay → cẳng tay và nắm cháy rất nhanh", "Bước ra khỏi ô khi lùi, ngồi hoặc quỳ để kéo (bị phạt)", "Dây rối dưới chân, vướng khi lùi"],
    breath:"Thở ra khi kéo/ngả người, hít vào lúc vươn tay lấy dây mới; giữ bụng siết nhưng không nín thở." },
  "hx-bbj": {
    how:["Đặt tay sát mũi chân, rộng bằng vai; hạ ngực chạm sàn", "Đứng dậy kiểu tiết kiệm: bước từng chân lên (hoặc chống gối) thay vì bật cả hai chân", "Bật xa vừa sức, đáp nhẹ bằng hai chân song song rồi vào lần kế ngay — không bước đệm", "Giữ nhịp đều từ đầu đến cuối 80 m"],
    mistakes:["Bật quá xa, quá cao → nhịp tim vọt, chạy 5 tụt mạnh", "Đặt tay quá xa trước mũi chân (> 30 cm) hoặc ngực không chạm sàn", "Bước đệm giữa lúc đáp và lần xuống kế tiếp", "Nín thở khi chống đẩy"],
    breath:"Thở ra khi hạ người xuống sàn, hít vào khi đẩy lên, thở ra khi bật — không để hơi thở bị ngắt quãng." },
  "hx-row": {
    how:["Thứ tự đạp: chân → lưng → tay; trả về: tay → lưng → chân", "Thời gian trả về khoảng gấp đôi lúc đạp (1 : 2)", "Kéo tay cầm về xương sườn dưới, khuỷu ra sau, vai thả lỏng", "Nhịp 24–28 lần/phút ở race — dùng làm trạm hồi sức có kiểm soát"],
    mistakes:["Kéo tay trước khi đạp chân", "Co gối sớm khi tay chưa qua gối (gối cản đường tay)", "Lao người ở đầu tầm, trả về quá nhanh", "Đạp quá sức rồi hỏng đoạn chạy sau"],
    breath:"Thở ra khi đạp (drive), hít vào khi trả về; nhịp thở khớp nhịp chèo." },
  "hx-farmers": {
    how:["Nắm giữa quai, tay duỗi, tạ sát thân", "Vai kéo ra sau – xuống, ngực mở, bụng siết, đầu thẳng", "Bước ngắn, nhanh như đi bộ nhanh — không lắc thân", "Đặt tạ xuống nghỉ chủ động trước khi tuột tay"],
    mistakes:["Nhún vai lên tai, gù lưng → thở khó, mỏi cổ", "Bước dài, chậm → tạ đung đưa đập vào chân", "Gắng tới khi tuột tạ (mất nhiều thời gian hơn nghỉ ngắn)"],
    breath:"Ngực mở để thở đều, có thể thở mũi khi còn nhẹ; mỏi thì chuyển sang thở miệng, đừng nín thở khi siết tay." },
  "hx-lunge": {
    how:["Bao trên hai vai sau gáy, tay giữ bao chắc", "Bước vừa phải, gối trước thẳng hướng mũi chân, gối sau chạm sàn rõ", "Đứng thẳng hoàn toàn (hông duỗi hết) rồi mới bước chân kia", "Nhịp đều, chậm mà chắc — không bị bắt lỗi là nhanh"],
    mistakes:["Gối sau không chạm sàn hoặc không đứng thẳng hết → no-rep", "Bước quá dài rồi bước đệm", "Gối trước đổ vào trong", "Làm rơi bao (phạt)"],
    breath:"Hít vào khi hạ gối, thở ra khi đứng lên — mỗi bước một hơi." },
  "hx-wallball": {
    how:["Bóng trước ngực, khuỷu khép, chân rộng bằng vai", "Squat xuống thấp hơn gối, đứng dậy dứt khoát và dùng lực chân đẩy bóng lên đích", "Bắt bóng ở tầm cao rồi xuống squat liền mạch", "Chia hiệp từ đầu (vd 25-25-20-15-15), nghỉ ngắn 5–8 giây"],
    mistakes:["Squat nông (hông không thấp hơn gối) hoặc bóng không chạm đích → no-rep", "Ném bằng tay, không dùng lực chân → vai cháy", "Ném tới kiệt rồi phải nghỉ dài", "Lấy nhầm bóng khác hạng"],
    breath:"Hít vào khi bắt bóng và xuống squat, thở ra mạnh khi ném; giữa các hiệp thở chậm, sâu." },
  "hx-run-1k": {
    how:["Pace mục tiêu ≈ pace bán marathon (chậm hơn pace 10 km)", "Km 1 chạy chậm hơn pace race vài giây — đừng đua đầu", "100–200 m đầu sau trạm: bước ngắn, nhịp chân nhanh cho chân 'mở' lại", "Giữ 8 km chênh nhau không quá 10–15%"],
    mistakes:["Chạy km 1 như chạy 5 km", "Đi bộ ở Roxzone vì thở dốc từ trạm trước", "Nhìn đồng hồ liên tục thay vì nghe nhịp thở"],
    breath:"Nhịp thở theo bước: nhẹ – vừa 3 bước hít, 2 bước thở (hoặc 2–2); gắng sức 2 hít – 1 thở. Thở bằng bụng, vai thả lỏng; hơi thở loạn ngay đầu km là đang chạy quá nhanh." },
  "hx-run-comp": {
    breath:"100 m đầu sau trạm: thở ra dài, chậm 3–4 hơi để hạ nhịp tim, rồi vào nhịp thở theo bước như chạy thường." },
  "hx-roxzone": {
    how:["Đi bộ nhanh / chạy chậm qua Roxzone — không đứng thở ở cửa trạm", "Biết trước vị trí trạm kế và cổng IN/OUT", "Uống nước nhanh (nếu cần) mà không dừng hẳn", "Dùng 20–30 giây Roxzone để chỉnh nhịp thở"],
    mistakes:["Đứng nghỉ lâu ở cửa trạm", "Đi sai cổng (phạt 2 phút)", "Dừng hẳn để uống nước"],
    breath:"Thở ra dài, chậm (thở ra lâu hơn hít vào) để kéo nhịp tim xuống trước trạm/đoạn chạy kế." }
};
LIST.forEach(x=>{ const pr = PRO[x.id]; if(!pr) return; if(pr.how && !(x.how && x.how.length)) x.how = pr.how; if(pr.mistakes) x.mistakes = pr.mistakes; if(pr.breath) x.breath = pr.breath; });
/* nhịp thở chung (thẻ "Thở" ở chi tiết bài chạy / trạm) */
const BREATH = { run:"3 bước hít – 2 bước thở (nhẹ) · 2–1 khi gắng sức · thở bụng, vai thả lỏng", effort:"Thở ra khi gắng sức (đạp, kéo, ném, đứng lên); không nín thở", recover:"Roxzone / nghỉ: thở ra dài hơn hít vào để hạ nhịp tim" };
/** bài thay thế của một trạm / khoá bài: [{ex, conv}] */
function alternativesFor(key){ const A = ALTS[key]; return A ? A.list.map(a=> ({ ex: LIST.find(x=> x.id === a.id) || null, conv: a.conv })).filter(a=> a.ex) : []; }

/* ---------- M (01/12/2026): ẢNH BÌA + CLIP MINH HOẠ 3D TAPEASY ----------
   Dựng TỰ ĐỘNG bằng chính engine hyrox/run3d (Box tập ban ngày, góc 3/4 thấy rõ dụng cụ, pha đặc trưng của động tác) — tài sản tự làm,
   không lo bản quyền, KHÔNG có logo / chữ thương hiệu HYROX. Mỗi hoạt động × nam/nữ: <act>_<m|f>.webp (640×480, ≤ 40 KB) · _s.webp (192×144, thẻ danh sách)
   · .mp4 (H.264 câm 720×540, 3–5 s, 2 vòng động tác, lặp liền mạch). Công cụ dựng: E:\khovideogym\clips\_hyrox_app\tools\m_*.js|py (PHASE M).
   Thư mục: hyrox/media/ (chỉ Hyrox) · assets/ex3d-tapeasy/ (dùng chung với Gym: kb_swing — gói Gym v111). Nạp lười, KHÔNG precache.
   M2 (02/12): wall_ball + run có bản RIÊNG của Hyrox trong hyrox/media/ (wall ball quay ngang thấy rõ squat → ném → đích thay vì sau lưng;
   run ghép mối nối vòng lặp có mặt nạ nhân vật — hết "bóng ma" nền). Bản Gym trong assets/ex3d-tapeasy/ giữ nguyên (không đụng gói Gym).
   M3 (02/12): 7 bài có tịnh tiến (run, sled_push, sled_pull, burpee_broad_jump, farmers_carry, sandbag_lunge, plate_push) dựng lại trong THẾ GIỚI TUẦN HOÀN
   (lát phòng tập dày Q = quãng 1 vòng / n, chỉ lúc dựng clip — tools m3_periodic.js) → khung sau khung cuối TRÙNG khung đầu, hết 0,4 s nền nhoè/chồng lớp mỗi vòng;
   kéo xe: VĐV đứng trong ô kéo, thấy trọn dây + cuộn dây + xe. Gỡ 6 hoạt động không bài nào dùng (back_squat, goblet_squat, deadlift, push_up, plank,
   hanging_knee_raise — khối buổi dùng ảnh bài Gym) + walk (Hyrox dùng ảnh Gym "walking") khỏi M3D_ACTS; 36 file mồ côi xoá khỏi hyrox/media (bản lưu ở _hyrox_app/m_work/bak_media_M2).
   M3D_OF[id bài] = hoạt động 3D ĐÚNG động tác. Bài không có ở đây → NO3D (lý do) → ảnh free-exercise-db ĐÚNG bài (exdb) / bài Gym (gym) / ô trung tính.
   yt = video YouTube hướng dẫn kỹ thuật ĐÃ KIỂM oEmbed 01/12/2026 (tiêu đề khớp bài, kênh Concept2 / HYROX chính thức / Rox Lyfe / Team Training Day);
   ytGym = dùng chung 2 góc đã kiểm của bài Gym (guide-links.js EX_YT). Không bịa ID. */
const M3D_SHARED = { kb_swing:1 };   // M3: burpee có ảnh RIÊNG của Hyrox (ngực chạm sàn, dựng từ clip bật xa M3 — ảnh Gym dính cột biển trạm sau lưng); walk không bài Hyrox nào dùng
const M3D_NOCLIP = { burpee:1 };   // burpee: chỉ ẢNH (khung "ngực chạm sàn" của clip burpee bật xa M3 — pha chung của 2 kiểu); clip bật XA ≠ burpee thường → không gắn clip
const M3D_ACTS = ["run", "air_squat", "jumping_jack", "kb_swing", "air_bike", "dead_hang",
  "slam_ball", "band_ski_pull", "straight_arm_pulldown", "db_bent_over_row", "plate_push", "skierg", "sled_push", "sled_pull", "burpee_broad_jump", "row", "farmers_carry", "sandbag_lunge", "wall_ball", "burpee",
  /* N (05/12/2026, engine t6.0): 4 bài cuối có clip 3D RIÊNG đúng dụng cụ → không còn bài Hyrox nào thiếu ảnh / clip 3D (PHASE_N.md) */
  "db_thruster", "goblet_carry", "treadmill_push", "cable_hand_over_hand"];
const M3D_OF = {
  "hx-skierg":"skierg", "hx-sled-push":"sled_push", "hx-sled-pull":"sled_pull", "hx-bbj":"burpee_broad_jump", "hx-row":"row", "hx-farmers":"farmers_carry", "hx-lunge":"sandbag_lunge", "hx-wallball":"wall_ball",
  "hx-run-1k":"run", "hx-run-comp":"run", "hx-run-interval":"run", "hx-run-tempo":"run", "hx-run-z2":"run", "hx-roxzone":"run",
  "hx-slam":"slam_ball", "hx-walk-lunge":"sandbag_lunge", "hx-hang":"dead_hang",
  "hx-alt-slam":"slam_ball", "hx-alt-band-ski":"band_ski_pull", "hx-alt-sa-pulldown":"straight_arm_pulldown", "hx-alt-db-row":"db_bent_over_row", "hx-alt-kb-swing":"kb_swing",
  "hx-alt-plate-push":"plate_push", "hx-alt-hill-sprint":"run", "hx-alt-rope-pull":"sled_pull", "hx-alt-run":"run", "hx-alt-burpee":"burpee",
  "hx-thruster":"db_thruster", "hx-goblet-carry":"goblet_carry", "hx-tm-push":"treadmill_push", "hx-cable-pull":"cable_hand_over_hand"   // N: thruster 2 tạ đơn · ôm tạ ấm đi bộ · đẩy máy chạy tắt điện (băng tải quay theo bước) · kéo cáp tay đổi tay (cột puli + dây theo tay)
};
/* bài KHÔNG dùng 3D (không có clip ĐÚNG động tác / dụng cụ) → nguồn ảnh thay thế + lý do (báo cáo media_audit_after.csv) */
const NO3D = {
  "hx-alt-lat-pulldown": { gym:"latpulldown", why:"Ảnh + video bài Gym 'Kéo xô máy' (cùng bài) — clip 3D kéo cáp tay thẳng là động tác khác" },
  "hx-broad-jump": { exdb:"Standing_Long_Jump", why:"Ảnh free-exercise-db 'Standing Long Jump' (đúng bài); clip 3D chỉ có burpee bật xa" }
  /* N (05/12/2026): hx-thruster, hx-goblet-carry, hx-tm-push, hx-cable-pull đã có clip 3D riêng (M3D_OF) — gỡ khỏi danh sách ngoại lệ */
};
const YT = {
  "hx-skierg": ["B0lIgT5PHc8", "IZHFGuf9cE4"],      // Concept2 — "SkiErg Technique | Learn How to Use the SkiErg" · "SkiErg Technique Drills"
  "hx-sled-push": ["K7LCUYFZ2J8", "yKAxMSmHrd0"],   // HYROX chính thức "WORKOUT 2 - Sled Push" · Rox Lyfe "HYROX Sled Push Techniques"
  "hx-sled-pull": ["0wJzmDcpLR4", "ZBqWXVjdTls"],   // HYROX "WORKOUT 3 - Sled Pull" · Rox Lyfe "HYROX Sled Pull Techniques…"
  "hx-bbj": ["Z8Pyhi0-lGI", "W5gc1Inyha0"],         // HYROX "WORKOUT 4 - Burpee Broad Jump" · Rox Lyfe "HYROX Burpee Broad Jump Technique"
  "hx-row": ["4zWu1yuJ0_g"],                         // Concept2 "Correct Rowing Machine Technique" (+ góc 2 = bài Gym Rowing)
  "hx-lunge": ["hiC0WzzdVwM", "xYucnNaRfNg"],        // HYROX "WORKOUT 7 - Sandbag Lunges" · Velites "HYROX Sandbag Lunges Technique | Common Mistakes and Strategy" (M3 02/12)
  "hx-wallball": ["253mMOlazhQ", "-JVVcS3wJn8"],     // HYROX "WORKOUT 8 - Wall Balls" · Team Training Day "5 Tips to Help You Dominate Wall Balls"
  "hx-thruster": ["1KYPZ-Jzo3w"],                    // Rogue Fitness "Movement Demo - The Dumbbell Thruster"
  /* M3 (02/12/2026) — bài Hyrox phổ biến còn thiếu video, ĐÃ KIỂM oEmbed 02/12/2026 (200 = còn + nhúng được; tiêu đề khớp bài) */
  "hx-run-1k": ["OGViZ7da018", "apT8NGhN_0U"],       // Velites "How to run smarter in HYROX | Technique, mistakes to avoid and pacing strategy" · Rox Lyfe "Foot Mechanics and Running Technique for HYROX - Shane Benzie"
  "hx-run-comp": ["7bf2vWxWDcE", "OGViZ7da018"],     // HYROX Workouts "How To Improve Your Compromised Running" · Velites (như trên)
  "hx-run-interval": ["OGViZ7da018", "apT8NGhN_0U"], // kỹ thuật chạy Hyrox (biến tốc dùng chung kỹ thuật + nhịp)
  "hx-run-tempo": ["ksjzEyu3WPs", "OGViZ7da018"],    // Steven Collins "Single Best Method for Hyrox Running" (chạy tempo) · Velites
  "hx-hang": ["2vspW4N4BMs", "g0I7Jv3oqKw"],         // FIT.nl "Dead Hang | Proper Form Tutorial for Grip & Shoulder Health" · Move All Ways "How to Dead Hang Properly - Grip, Form & Progressions"
  /* Y (02/12/2026) — bài thay thế / bổ trợ trước chỉ có nút tìm; ĐÃ KIỂM oEmbed 02/12/2026 (200, tiêu đề khớp ĐÚNG bài + dụng cụ).
     Y2 (02/12/2026, chủ app: "gắn link video YouTube vào") — 2 bài cuối nay có video GẦN NHẤT, ĐÃ KIỂM oEmbed 02/12/2026 (200 + nhúng được), có ghi chú YT_NOTE:
     hx-roxzone (Rox Lyfe giải thích Roxzone + mẹo chuyển trạm; HYROX Workouts mục "Master the roxzone" 5:09), hx-cable-pull (kéo dây tay đổi tay ĐỨNG trên máy kéo dây — tương tự cáp) */
  "hx-tm-push": ["ub9awWoXAd4"],                     // Live Lean TV "How To: Sled Push On Treadmill" (máy chạy cơ, không điện)
  "hx-goblet-carry": ["m1asi2vwlwA", "ijl7oy_0A7k"], // OPEX Fitness "Goblet Carry - OPEX Exercise Library" · LukeyDPT "KB Goblet Carry"
  "hx-alt-band-ski": ["eaBUQgt8vGo", "jDAxfUpSypc"], // Vintage CrossFit "Resistance Band Ski Erg Demo & Setup | Banded Ski Erg" · To The Core Media "Resistance Band Modified Ski Erg"
  "hx-alt-plate-push": ["oRyDt3ivTag", "5XszE8nfTm0"], // Bodybuilding.com "How to Plate Push | Conditioning Exercise Guide" · Optimum Health & Fitness "Sled Push Alternative" (đẩy tạ trên khăn, sàn gỗ)
  "hx-alt-hill-sprint": ["VzHQUh5jzsI", "iuRkesShAAE"], // TaylorMade Coaching "Hill Sprints Tutorial" · Performance Lab "Hill Sprints Technique Uphill and Downhill | How To Run Faster"
  "hx-alt-rope-pull": ["J3iRU44n5gE"],               // Synergy Strength and Sports Therapy "Rope arm over arm sled pulls" (ĐỨNG kéo tay đổi tay — mô tả video)
  "hx-roxzone": ["MkbOCfFW8cA", "eRfcV6WA71w"],      // Rox Lyfe "What is the Roxzone in HYROX?" (Roxzone là gì, cỡ, cách tập ở phòng tập) · HYROX Workouts "Use these Hyrox tips if you're a beginner" (mục 5:09 "Master the roxzone")
  "hx-cable-pull": ["2lUKBftYajw"],                  // Live Lean TV "How To Do A STANDING OVERHEAD ALTERNATING ROPE PULL" (đứng, kéo dây tay đổi tay trên máy kéo dây Synrgy360 — mô tả video)
  "hx-alt-run": ["apT8NGhN_0U", "OGViZ7da018"]       // bài CHẠY (run:"sub") — kỹ thuật chạy Hyrox: Rox Lyfe "Foot Mechanics and Running Technique for HYROX" · Velites "How to run smarter in HYROX"
};
/* Y2: ghi chú hiện dưới khung video khi video là bản GẦN NHẤT (không đúng 100% dụng cụ / không phải bài kỹ thuật động tác) */
const YT_NOTE = {
  "hx-roxzone": "Video giải thích Roxzone và mẹo chuyển trạm trong HYROX (chiến thuật, không phải kỹ thuật một động tác).",
  "hx-cable-pull": "Video minh hoạ kỹ thuật kéo tay đổi tay bằng dây (máy kéo dây) — áp dụng tương tự cho cáp."
};
/* bài có 3D riêng nhưng video YouTube lấy theo bài free-exercise-db CÙNG động tác + dụng cụ (media/yt/index.json, đã lọc YT_DENY) */
const YT_EXDB = { "hx-slam":"Overhead_Slam", "hx-alt-slam":"Overhead_Slam", "hx-alt-sa-pulldown":"Straight-Arm_Pulldown",
  "hx-alt-db-row":"Bent_Over_Two-Dumbbell_Row" };   // M3: row HAI tạ đơn cúi người (z0rtLeSW5Cc Elite Performance "How to do Dumbbell Bent Over Row!" · dD-jK2l_zQE Rosati — oEmbed 02/12)
const YT_GYM = { "hx-row":"rowing", "hx-farmers":"farmercarry", "hx-alt-kb-swing":"kbswing", "hx-alt-burpee":"burpee", "hx-alt-lat-pulldown":"latpulldown", "hx-run-z2":"zone2",
  "hx-walk-lunge":"lunges" };   // M3: lunge bước đi = bài Gym "lunges" (2 video Walking Lunge đã kiểm: 5smjqy11Ibc NeuStrength, YYWhkctnP2o LIVESTRONG)
LIST.forEach(x=>{ if(M3D_OF[x.id]) x.m3d = M3D_OF[x.id]; if(YT[x.id]) x.yt = YT[x.id].slice(); if(YT_NOTE[x.id]) x.ytNote = YT_NOTE[x.id]; if(YT_GYM[x.id]) x.ytGym = YT_GYM[x.id]; const n = NO3D[x.id]; if(n){ if(n.gym) x.gym = x.gym || n.gym; if(n.exdb) x.exdb = n.exdb; x.no3d = n.why; } });
function mediaBase(act){ return M3D_SHARED[act] ? "assets/ex3d-tapeasy/" : "hyrox/media/"; }
/** nam/nữ: hồ sơ Hyrox (gender female → f; mixed/male → m), ngoài Hyrox theo hồ sơ app */
function mediaGender(g){
  if(g === "f" || g === "m") return g;
  try{ const H = G.FKHyrox; if(H && H.getProfile) return H.getProfile().gender === "female" ? "f" : "m"; }catch(e){}
  try{ return G.state && G.state.profile && G.state.profile.gender === "female" ? "f" : "m"; }catch(e){ return "m"; }
}
/** media 3D của MỘT hoạt động: { act, poster, small, mp4|null, label } hoặc null */
function mediaOfAct(act, g){
  if(!act || M3D_ACTS.indexOf(act) < 0) return null;
  const b = mediaBase(act) + act + "_" + mediaGender(g);
  return { kind:"tapeasy3d", act, poster: b + ".webp", small: b + "_s.webp", mp4: M3D_NOCLIP[act] ? null : b + ".mp4", label:"Minh hoạ 3D TapEasy" };
}
/** media của bài kho Hyrox (id) → mediaOfAct | { gym } | { exdb } | null */
function mediaFor(id, g){
  const x = LIST.find(e=> e.id === id); if(!x) return null;
  if(x.m3d) return mediaOfAct(x.m3d, g);
  if(x.gym) return { kind:"gym", gym: x.gym };
  if(x.exdb) return { kind:"exdb", exdb: x.exdb };
  return null;
}
/** khoá video YouTube (guide-links.js FKYT.idsFor): "hx:<id>" khi bài có ID riêng, khoá bài Gym khi dùng chung, "" = chỉ nút tìm */
function ytKey(id){ const x = LIST.find(e=> e.id === id); if(!x) return ""; if(x.yt && x.yt.length) return "hx:" + id; if(x.ytGym) return x.ytGym;
  /* KHÔNG mượn video của x.gym nói chung (vd hx-alt-db-row gym "dbrow" = row MỘT tay ≠ row tạ đơn 2 tay) — chỉ NO3D.gym (cùng bài) */
  if(NO3D[id] && NO3D[id].gym) return NO3D[id].gym; const xd = x.exdb || YT_EXDB[id]; return xd ? "x:" + xd : ""; }
function ytIds(id){ const x = LIST.find(e=> e.id === id); return x && x.yt ? x.yt.slice() : []; }
function ytNote(id){ return YT_NOTE[id] || ""; }
/* v115 (QA Q4e): MỘT nguồn nội dung chuyên môn cho mọi lối vào chi tiết bài Hyrox (kho bài, bài trong buổi/giáo án, màn tập Gym của ngày Hyrox):
   Chuẩn thi đấu · Kỹ thuật đúng · Lỗi thường gặp · Thở (PRO/BREATH ở trên). Trước: mở "Đẩy xe trượt" từ buổi trong lịch → ex-guide.js khớp TÊN với
   bài lõi Gym "sledpush" → mô tả cũ "thân nghiêng khoảng 45°". */
const escH = s=> String(s == null ? "" : s).replace(/[&<>"']/g, c=> ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const normName = s=> String(s || "").normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");
function byName(n){ const k = normName(n); return k ? LIST.find(x=> normName(x.name) === k) || null : null; }
function proSectionsHTML(ex){
  if(!ex) return "";
  const li = a=> a.map(r=> `<li>${escH(r)}</li>`).join("");
  return (ex.rules && ex.rules.length ? `<div class="hx-rules"><h5>Chuẩn thi đấu & lỗi bị phạt</h5><ul>${li(ex.rules)}</ul></div>` : "")
    + (ex.how && ex.how.length ? `<div class="hx-how"><h5>Kỹ thuật đúng</h5><ul>${li(ex.how)}</ul></div>` : "")
    + (ex.mistakes && ex.mistakes.length ? `<div class="hx-how hx-mistakes"><h5>Lỗi thường gặp</h5><ul>${li(ex.mistakes)}</ul></div>` : "")
    + (ex.breath ? `<div class="hx-breath"><h5>Thở</h5><p>${escH(ex.breath)}</p></div>` : "");
}
/** khối "Hướng dẫn" đầy đủ (chuẩn bị + khi thực hiện từ guide, rồi các mục chuyên môn) — ex-guide.js dùng cho bài Hyrox ngoài kho bài */
function guideHTML(ex){
  if(!ex) return "";
  const sents = String(ex.guide || "").split(/(?<=[.!?])\s+/).filter(Boolean);
  return `<div class="ld-guide exg hx-guide">${sents.length > 1 ? `<div><h5>Tư thế chuẩn bị</h5><p>${escH(sents[0])}</p></div>` : ""}
    ${sents.length ? `<div><h5>Khi thực hiện</h5><p>${escH(sents.length > 1 ? sents.slice(1).join(" ") : sents[0])}</p></div>` : ""}${proSectionsHTML(ex)}</div>`;
}
G.FKHyroxEx = { CATS, LIST, GYM_REFS, ALTS, EQUIP, KIT, PRESETS, ALL_EQ, presetMap, presetOf, PRO, BREATH, alternativesFor, byName, proSectionsHTML, guideHTML, byId: id=> LIST.find(x=> x.id === id) || null,
  M3D_ACTS, M3D_OF, M3D_SHARED, M3D_NOCLIP, NO3D, YT, YT_NOTE, YT_GYM, YT_EXDB, mediaBase, mediaGender, mediaOfAct, mediaFor, ytKey, ytIds, ytNote };
})(typeof window !== "undefined" ? window : globalThis);
