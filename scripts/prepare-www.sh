#!/usr/bin/env bash
# TapEasy — gom file web vào www/ (webDir của Capacitor) + tải sẵn thư viện 800+ bài tập
set -e

# Vòng 2 (ux · FIX-security #6): bản nộp store KHÔNG được chạy chế độ demo.
#   STORE_BUILD=1 bash scripts/prepare-www.sh   → DỪNG nếu firebase-config.js còn trống (apiKey/projectId/appId rỗng)
#   (mặc định)                                   → chỉ cảnh báo (bản thử / web demo vẫn build được)
fb_empty=0
if [ ! -f firebase-config.js ]; then fb_empty=1
elif grep -Eq '(apiKey|projectId|appId)[[:space:]]*:[[:space:]]*(""|'"''"')' firebase-config.js; then fb_empty=1
fi
if [ "$fb_empty" = 1 ]; then
  if [ "${STORE_BUILD:-0}" = 1 ]; then
    echo "❌ STORE_BUILD=1 nhưng firebase-config.js trống (apiKey/projectId/appId) — bản store không được chạy chế độ demo. Điền cấu hình Firebase rồi build lại."
    exit 1
  fi
  echo "⚠️ firebase-config.js trống → app chạy CHẾ ĐỘ DEMO (chỉ dùng thử; bản nộp store: STORE_BUILD=1 sẽ dừng)"
fi

rm -rf www && mkdir -p www/vendor

# HTML + CSS (đúng thứ tự nạp trong index.html)
cp index.html manifest.json sw.js privacy-policy.html delete-account.html \
   style.css themes.css ui-kit.css nutrition-pro.css training-pro.css program-builder.css \
   pt-pro.css pt-connect.css community.css achievements.css health-safety.css events.css shop.css \
   findpt.css kb.css admin.css \
   themes-modules.css \
   www/
cp brand.css www/ 2>/dev/null || echo "⚠️ Chưa có brand.css (biến màu thương hiệu TapEasy) — app vẫn chạy với màu mặc định"
# JS lõi (rbac.js ngay sau cloud.js; analytics.js — thống kê có đồng ý — ngay sau rbac.js)
cp themes.js fk-lazy.js icons.js firebase-config.js media-config.js cloud.js rbac.js analytics.js data.js people-ai.js exercise-art.js templates.js exdb.js exercise-side.js app.js \
   meals.js meals-extra.js nutrition.js freevideos.js video.js library.js coach.js ptprofile.js pt.js \
   www/
# JS module mở rộng (nạp sau pt.js; health-safety.js luôn cuối)
cp ui-kit.js exdb-vi-1.js exdb-vi-2.js exdb-vi-3.js exdb-vi.js nutrition-pro.js training-pro.js \
   program-builder.js pt-pro.js \
   cloud-social.js pt-connect.js community.js \
   cloud-pt-directory.js findpt.js \
   achievements.js \
   cloud-events.js events-media.js events.js shop-data.js shop.js \
   kb-data-1.js kb-data-2.js kb-data-3.js kb-data-4.js kb-data-5.js kb-data-6.js kb.js \
   cloud-admin.js admin.js \
   feedback.js pulse.js admin-analytics.js plan-tools.js food-scan.js cardio-machine.js session-plus.js session-focus.js sport-picker.js schedule.js session-live.js session-review.js recovery.js coach-tips.js gyms.js guide-links.js stretch.js ex-guide-data.js ex-guide.js inbody-scan.js ai-coach.js admin-ai.js \
   press-feel.js \
   morph-icons.js \
   health-safety.js \
   www/
# Gói giao diện + thành phần chữ ký (nạp sau health-safety.js / sau themes-modules.css — docs/THEME-PACKS.md)
cp theme-packs.css ui-signature.css theme-packs.js ui-signature.js www/
# Cảm giác bấm (docs/PRESS-FEEL.md): CSS ngay trước brand.css, JS ngay trước morph-icons.js
cp press-feel.css www/
# Token accent theo theme + logo đổi màu (docs/THEME-PACKS.md §8): CSS ngay trước brand.css, JS ngay sau theme-packs.js
cp theme-accent.css theme-accent.js www/

# morphicons (MIT) — icon biến hình, tự host (tạo bằng .github/workflows/vendor-morphicons.yml); chưa có → app đổi icon tức thì
if [ -f vendor/morphicons.min.js ]; then cp vendor/morphicons.min.js www/vendor/; cp vendor/morphicons.LICENSE vendor/morphicons.VERSION www/vendor/ 2>/dev/null || true
else echo "⚠️ Chưa có vendor/morphicons.min.js (chạy workflow vendor-morphicons) — icon đổi tức thì, không biến hình"; fi

# free-exercise-db (Unlicense / Public Domain) — đóng gói kèm app để dùng offline
curl -fsSL https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json -o www/vendor/exercises.json \
  || echo "⚠️ Không tải được exercises.json — app sẽ tự tải khi có mạng"

# Ảnh: nền, icon app, favicon, lối tắt PWA, ảnh chia sẻ, logo thương hiệu TapEasy (assets/brand/ — không chép source/)
mkdir -p www/assets/brand
mkdir -p www/hyrox && cp hyrox/*.js hyrox/*.css www/hyrox/ 2>/dev/null || true   # 23/11: bộ môn Hyrox — nạp lười lúc chạy (không có trong index.html)
# 23/11 (H3): màn mô phỏng race 3D — three.js tự host (hyrox/vendor) + engine chạy vô tận & glb/webp (hyrox/run3d) nạp lười bằng import().
#   Phải nằm trong www/ để bản native chạy được (thư mục media/ không vào bản build). Không precache trong sw.js (cache runtime HX3D_CACHE).
if [ -d hyrox/vendor ] && [ -d hyrox/run3d ]; then
  cp -R hyrox/vendor www/hyrox/ && cp -R hyrox/run3d www/hyrox/
  [ -f www/hyrox/vendor/three/three.module.min.js ] && [ -f www/hyrox/run3d/hyrox-run3d.js ] && [ -f www/hyrox/run3d/athlete_m.glb ] || { echo "❌ Thiếu file 3D Hyrox trong www/hyrox (vendor/three, run3d)"; exit 1; }
else echo "⚠️ Chưa có hyrox/vendor hoặc hyrox/run3d — màn mô phỏng race Hyrox sẽ chạy không có khung 3D"; fi
mkdir -p www/assets/sports && cp assets/sports/*.png www/assets/sports/   # 21/11: logo bộ môn (màn chọn bộ môn)
mkdir -p www/assets/ex-thumbs && cp assets/ex-thumbs/*.svg www/assets/ex-thumbs/   # 22/11: ô minh hoạ trung tính khi bài chưa có ảnh đúng (exdb.js · fkThumb)
# 01/12 (v111): ảnh bìa + clip minh hoạ 3D TapEasy (exdb.js FK_T3D_CORE — Gym) + hyrox/media (chỉ khi có thư mục hyrox/ — bản Hyrox)
if ls assets/ex3d-tapeasy/* >/dev/null 2>&1; then mkdir -p www/assets/ex3d-tapeasy && cp assets/ex3d-tapeasy/*.webp assets/ex3d-tapeasy/*.mp4 www/assets/ex3d-tapeasy/ 2>/dev/null; else echo "⚠️ Chưa có assets/ex3d-tapeasy/ — 5 bài Gym bổ sung sẽ là ô trung tính"; fi
if [ -d hyrox/media ]; then mkdir -p www/hyrox/media && cp hyrox/media/*.webp hyrox/media/*.mp4 www/hyrox/media/ 2>/dev/null || true; fi
cp assets/bg-storm.jpg www/assets/
cp assets/icon-*.png assets/apple-touch-icon-180.png assets/shortcut-*.png www/assets/ 2>/dev/null || echo "⚠️ Thiếu một số icon PNG trong assets/"
cp assets/favicon.svg assets/favicon-32.png assets/favicon-16.png assets/favicon.ico www/assets/ 2>/dev/null || echo "⚠️ Thiếu favicon trong assets/"
cp assets/og-tapeasy.jpg www/assets/ 2>/dev/null || echo "⚠️ Thiếu assets/og-tapeasy.jpg (ảnh chia sẻ mạng xã hội)"
cp assets/brand/*.svg assets/brand/*.png www/assets/brand/ 2>/dev/null || echo "⚠️ Chưa có assets/brand/ (logo TapEasy) — app vẫn chạy, logo sẽ thiếu"
# Ảnh sản phẩm Gian hàng (shop-data.js → assets/shop/<slug>-<màu>-1|2.webp; không chép _build/)
if ls assets/shop/*.webp >/dev/null 2>&1; then mkdir -p www/assets/shop && cp assets/shop/*.webp www/assets/shop/; else echo "⚠️ Chưa có assets/shop/*.webp — Gian hàng dùng hình minh hoạ SVG"; fi

# R3-store (R3-STORE-22): module MỚI của các vòng sau (vd i18n.js + từ điển i18n-*.js, terms.html) không còn làm hỏng bản native:
#   · tự chép mọi JS/CSS cục bộ mà index.html tham chiếu (kể cả thẻ nạp lười) nhưng chưa có trong danh sách cp ở trên
#   · tự chép từ điển dịch i18n*.js (i18n.js nạp theo tên lúc chạy) và trang pháp lý terms.html (pt.js liên kết tới) nếu có
for f in $(grep -oE '(src|href)="[^"#:?]+\.(js|css)"' index.html | sed -E 's/^(src|href)="//; s/"$//' | sort -u); do
  case "$f" in /*|*..*) continue;; esac
  if [ ! -f "www/$f" ] && [ -f "$f" ]; then mkdir -p "www/$(dirname "$f")"; cp "$f" "www/$f"; echo "• tự chép $f (chưa có trong danh sách cp của prepare-www.sh)"; fi
done
for f in i18n*.js terms.html; do
  if [ -f "$f" ] && [ ! -f "www/$f" ]; then cp "$f" www/; echo "• tự chép $f"; fi
done

# Kiểm tra: mọi <script src>/<link href> cục bộ trong index.html đều có trong www/
missing=0
for f in $(grep -oE '(src|href)="[^"#:]+\.(js|css)"' index.html | sed -E 's/^(src|href)="//; s/"$//'); do
  [ -f "www/$f" ] || { echo "❌ Thiếu www/$f"; missing=1; }
done
# … và mọi ảnh assets/… mà index.html, manifest.json, sw.js tham chiếu
for f in $(grep -ohE '(\./)?assets/[A-Za-z0-9_./-]+\.(png|jpe?g|svg|ico|webp)' index.html manifest.json sw.js | sed -E 's#^\./##' | sort -u); do
  [ -f "www/$f" ] || { echo "❌ Thiếu www/$f"; missing=1; }
done
# … và ảnh sản phẩm mà shop-data.js trỏ tới (assets/shop/<slug>-<màu>-1|2.webp + hero) nếu thư mục ảnh có trong mã nguồn
if ls assets/shop/*.webp >/dev/null 2>&1; then
  for f in assets/shop/*.webp; do [ -f "www/$f" ] || { echo "❌ Thiếu www/$f"; missing=1; }; done
fi
[ "$missing" = 0 ] && echo "✅ Đủ mọi file JS/CSS/ảnh mà index.html, manifest.json, sw.js, Gian hàng cần"
[ "$missing" = 0 ] || { echo "❌ www/ thiếu file — dừng (xem danh sách ở trên)"; exit 1; }

# =====================================================================================
# R3-store (D) — CỜ NỀN TẢNG: www/fk-build.js đặt window.FK_BUILD + thuộc tính trên <html> để module ẩn thứ không hợp lệ trên store.
#   FK_PLATFORM=web|android|ios   (mặc định web)        STORE_BUILD=1 → store:true (bản nộp Google Play / App Store)
#   FK_BUILD_NUMBER=<số build>    (CI: github.run_number)    FK_AUTH_PROVIDERS="apple,google"|"none" (ghi đè danh sách đăng nhập native)
#   Module đọc:  (window.FK_BUILD || {}).store / .platform / .hide.comingSoon / .hide.externalDigitalPay / .authProviders
#   Không cần JS: gắn  data-store-hide  (ẩn trên mọi bản store) hoặc  data-store-hide="ios" | "android"  vào phần tử.
#   Bản web GitHub Pages chạy thẳng từ gốc repo (không qua script này) ⇒ FK_BUILD = undefined = web, không ẩn gì.
#   File riêng (không phải script nội tuyến) để vẫn chạy khi CSP bỏ 'unsafe-inline'. Chi tiết: docs/RELEASE-CHECKLIST.md §D.
# =====================================================================================
FK_PLATFORM="${FK_PLATFORM:-web}"
case "$FK_PLATFORM" in web|android|ios) ;; *) echo "❌ FK_PLATFORM phải là web|android|ios (đang là '$FK_PLATFORM')"; exit 1;; esac
if command -v node >/dev/null 2>&1; then
  FK_PLATFORM="$FK_PLATFORM" STORE_BUILD="${STORE_BUILD:-0}" FK_BUILD_NUMBER="${FK_BUILD_NUMBER:-0}" FK_AUTH_PROVIDERS="${FK_AUTH_PROVIDERS:-}" node - <<'FKBUILD_EOF' || { echo "❌ Không tạo được www/fk-build.js — dừng"; exit 1; }
const fs = require("fs");
const E = process.env, platform = E.FK_PLATFORM || "web", store = E.STORE_BUILD === "1";
let version = "0.0.0", providers = [];
try{ version = String(JSON.parse(fs.readFileSync("package.json", "utf8")).version || version); }catch(e){}
try{ providers = (((JSON.parse(fs.readFileSync("capacitor.config.json", "utf8")).plugins || {}).FirebaseAuthentication || {}).providers || []).map(p => String(p).replace(/\.com$/, "")); }catch(e){}
const B = {
  platform, store, version, build: String(E.FK_BUILD_NUMBER || "0"),
  // nhà cung cấp đăng nhập mạng xã hội ĐÃ cấu hình SDK gốc (capacitor.config.json); web: null = không giới hạn
  //   FK_AUTH_PROVIDERS="apple,google" | "none" ghi đè (workflow đặt "none" khi thiếu secret GoogleService → plugin bị gỡ)
  authProviders: platform === "web" ? null
    : (E.FK_AUTH_PROVIDERS ? (E.FK_AUTH_PROVIDERS === "none" ? [] : E.FK_AUTH_PROVIDERS.split(",").map(x => x.trim()).filter(Boolean)) : providers),
  hide: {
    comingSoon: store,                                  // App Store 2.1 / Play "Minimum functionality": không để mục "Sắp ra mắt"
    emptyShop: store,                                   // gian hàng chưa có sản phẩm thật → ẩn lối vào trên bản store
    externalDigitalPay: store && platform === "ios",    // App Store 3.1.1: hàng số/gói trong app không dẫn ra thanh toán ngoài
  },
};
const js = `/* SINH TỰ ĐỘNG bởi scripts/prepare-www.sh (R3-store) — ĐỪNG sửa tay. Cờ nền tảng cho bản đóng gói. */
(function(){
  var B = ${JSON.stringify(B)};
  try{ Object.freeze(B.hide); Object.freeze(B); }catch(e){}
  window.FK_BUILD = B;
  try{
    var r = document.documentElement;
    r.setAttribute("data-fk-platform", B.platform);
    if(B.store){
      r.setAttribute("data-fk-store", "1");
      var s = document.createElement("style"); s.setAttribute("data-fk-build", "");
      s.textContent = 'html[data-fk-store] [data-store-hide=""],html[data-fk-store] [data-store-hide="all"],' +
        'html[data-fk-store][data-fk-platform="ios"] [data-store-hide~="ios"],' +
        'html[data-fk-store][data-fk-platform="android"] [data-store-hide~="android"],' +
        'html[data-fk-store] .role-card.soon{display:none !important}';
      (document.head || r).appendChild(s);
    }
  }catch(e){}
})();
`;
try{ new Function(js); }catch(e){ console.log("❌ fk-build.js sinh ra không hợp lệ: " + e.message); process.exit(1); }
fs.writeFileSync("www/fk-build.js", js);
let html = fs.readFileSync("www/index.html", "utf8");
if(!/<script src="fk-build\.js"><\/script>/.test(html)){
  const tag = '<script src="fk-build.js"></script>  <!-- R3-store: cờ nền tảng (prepare-www.sh) — phải là script ĐẦU TIÊN -->\n';
  const i = html.search(/<script\b[^>]*\bsrc="/);
  const j = i >= 0 ? html.lastIndexOf("\n", i) + 1 : -1;
  if(j >= 0) html = html.slice(0, j) + tag + html.slice(j);
  else if(/<head[^>]*>/.test(html)) html = html.replace(/<head[^>]*>/, m => m + "\n" + tag);
  else { console.log("❌ www/index.html không có <head>/<script> để chèn fk-build.js"); process.exit(1); }
  fs.writeFileSync("www/index.html", html);
}
console.log(`• FK_BUILD: platform=${B.platform} store=${B.store} version=${B.version} build=${B.build}` + (B.authProviders ? ` authProviders=${B.authProviders.join("+") || "(không)"}` : ""));
FKBUILD_EOF
else
  echo "⚠️ Không có node — bỏ qua cờ nền tảng FK_BUILD (app coi như bản web)"
  if [ "${STORE_BUILD:-0}" = 1 ]; then echo "❌ STORE_BUILD=1 cần node để chèn cờ FK_BUILD — dừng"; exit 1; fi
fi

# =====================================================================================
# Tối ưu bản phát hành (vòng sửa UX — QU-01 / QU-09, docs/qa/FIX-ux.md)
#   BUNDLE=0     không gộp CSS            (mặc định 1: 20 file CSS → 1 file app.<băm>.css, GIỮ NGUYÊN thứ tự cascade)
#   JS KHÔNG gộp: ghép các <script> cổ điển thành 1 file đổi ngữ nghĩa — `typeof X` của hằng/let khai báo ở file sau
#   ném ReferenceError (TDZ) thay vì "undefined" (đã thử: renderHomeScreen → teHomeExplore hỏng), và 1 lỗi chặn mọi module sau.
#   Gộp JS chỉ làm được sau khi nạp lười theo nhóm (QU-01, docs/qa/FIX-ux.md §Chuyển giao).
#   MINIFY=0     không nén CSS            (mặc định 1: bộ nén CSS an toàn viết sẵn bên dưới — đã kiểm ảnh chụp giống hệt bản gốc)
#   MINIFY_JS=0  không nén JS            (mặc định 1 từ 19/11/2026 — cùng cờ với web tapeasy.app đã chạy ổn: chỉ bỏ khoảng trắng/rút cú pháp,
#                KHÔNG đổi tên biến; tìm esbuild: PATH →
#                node_modules/.bin → npx --yes esbuild@0.24; không có/offline → tự bỏ qua; bản nén không parse được → giữ bản gốc)
# Luôn làm: sinh lại danh sách ASSETS + băm phiên bản cache trong www/sw.js từ CHÍNH www/index.html
#   (không còn phải sửa tay "fitkit-vN" mỗi lần đổi file). File gốc vẫn được giữ trong www/ (mã có thể nạp lười theo tên).
# =====================================================================================
BUNDLE="${BUNDLE:-1}"; MINIFY="${MINIFY:-1}"; MINIFY_JS="${MINIFY_JS:-1}"
if [ "$MINIFY_JS" = 1 ] && [ -z "${ESBUILD:-}" ]; then
  TO=""; command -v timeout >/dev/null 2>&1 && TO="timeout 120"
  if command -v esbuild >/dev/null 2>&1; then ESBUILD="esbuild"
  elif [ -x node_modules/.bin/esbuild ]; then ESBUILD="node_modules/.bin/esbuild"
  elif command -v npx >/dev/null 2>&1 && $TO npx --yes esbuild@0.24 --version >/dev/null 2>&1; then ESBUILD="npx --yes esbuild@0.24"
  fi
fi
if [ "$MINIFY_JS" = 1 ]; then [ -n "${ESBUILD:-}" ] && echo "• Nén JS bằng: $ESBUILD" || echo "⚠️ MINIFY_JS=1 nhưng không có esbuild (offline?) — bỏ qua nén JS"; fi
if command -v node >/dev/null 2>&1; then
  BUNDLE="$BUNDLE" MINIFY="$MINIFY" MINIFY_JS="$MINIFY_JS" ESBUILD="${ESBUILD:-}" node - <<'NODE_EOF' || { echo "❌ Bước tối ưu www/ lỗi — dừng"; exit 1; }
const fs = require("fs"), path = require("path"), crypto = require("crypto"), cp = require("child_process");
const W = "www", rd = f => fs.readFileSync(path.join(W, f), "utf8"), wr = (f, s) => fs.writeFileSync(path.join(W, f), s);
const E = process.env, hash = s => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);
const kb = n => (n / 1024).toFixed(0) + " KB";
let html = rd("index.html");
const LOCAL = /^(?!https?:|\/\/|data:)[^"?#]+$/;

/* Bộ nén CSS an toàn: bỏ chú thích (ngoài chuỗi), gộp khoảng trắng, bỏ khoảng trắng quanh { } ; , — KHÔNG đụng ":" (".a :is()" ≠ ".a:is()") hay "+ -" (calc) */
function minCss(src){
  let out = "", i = 0, n = src.length;
  while(i < n){
    const c = src[i];
    if(c === "/" && src[i+1] === "*"){ const j = src.indexOf("*/", i + 2); i = j < 0 ? n : j + 2; out += " "; continue; }
    if(c === '"' || c === "'"){ let j = i + 1; while(j < n && src[j] !== c){ if(src[j] === "\\") j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
    if(/\s/.test(c)){ while(i < n && /\s/.test(src[i])) i++; out += " "; continue; }
    out += c; i++;
  }
  // khoảng trắng quanh dấu phân cách — chỉ làm ngoài chuỗi: tách theo chuỗi rồi xử lý phần lẻ
  return out.split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/).map((part, k)=> k % 2 ? part :
    part.replace(/\s*([{};,])\s*/g, "$1").replace(/;}/g, "}")).join("").trim();
}
function esb(file, loader){
  if(E.MINIFY_JS !== "1" || !E.ESBUILD) return null;
  try{ return cp.execSync(`${E.ESBUILD} ${loader === "js" ? "--minify-whitespace --minify-syntax" : "--minify"} --loader=${loader} --charset=utf8 --log-level=error`, { input: fs.readFileSync(file), maxBuffer: 64 << 20 }).toString(); }
  catch(e){ console.log("⚠️ esbuild lỗi ở " + file + " — giữ bản gốc"); return null; }
}

/* ---------- 1. CSS: gộp mọi <link rel=stylesheet> cục bộ theo đúng thứ tự → app.<băm>.css ---------- */
const cssRe = /<link rel="stylesheet" href="([^"]+\.css)"[^>]*>[^\n]*\n?/g;
const cssList = [...html.matchAll(cssRe)].map(m => m[1]).filter(h => LOCAL.test(h));
let cssOut = null;
if(E.BUNDLE !== "0" && cssList.length > 1){
  const raw = cssList.map(f => `/* ${f} */\n` + rd(f)).join("\n");
  let css = raw;
  if(E.MINIFY !== "0") css = minCss(raw);
  cssOut = `app.${hash(css)}.css`; wr(cssOut, css);
  let first = true;
  html = html.replace(cssRe, (m, h) => {
    if(!LOCAL.test(h)) return m;
    if(!first) return "";
    first = false;
    // program-builder.js tìm link program-builder.css hoặc style[data-pb-css] → giữ dấu hiệu để không chèn trùng
    return `<link rel="stylesheet" href="${cssOut}">  <!-- gộp ${cssList.length} file CSS (prepare-www.sh) -->\n<style data-pb-css></style>\n`;
  });
  console.log(`• CSS: ${cssList.length} file ${kb(raw.length)} → ${cssOut} ${kb(css.length)}`);
} else if(E.MINIFY !== "0"){
  for(const f of cssList) wr(f, minCss(rd(f)));
  console.log(`• CSS: nén từng file (${cssList.length})`);
}

/* ---------- 2. JS: nén từng file (nếu có esbuild) — giữ nguyên từng <script> ---------- */
const jsRe = /<script src="([^"]+\.js)"(?: defer)?><\/script>[^\n]*\n?/g;
// + dữ liệu nạp lười (vòng 2, fkLazy): <script type="text/fk-lazy" data-group=… src=…> — trình duyệt không tự tải,
//   fk-lazy.js chèn khi cần ⇒ file vẫn phải có trong www/ (bước kiểm bên trên) + precache (bước 3 lấy mọi src=)
const lazyList = [...html.matchAll(/<script\b[^>]*\btype="text\/fk-lazy"[^>]*>/g)]
  .map(m => (/\bsrc="([^"]+\.js)"/.exec(m[0]) || [])[1]).filter(h => h && LOCAL.test(h));
if(lazyList.length) console.log(`• Nạp lười (fkLazy): ${lazyList.length} file dữ liệu — giữ file rời + precache`);
const jsList = [...html.matchAll(jsRe)].map(m => m[1]).filter(h => LOCAL.test(h)).concat(lazyList);
let jsBefore = 0, jsAfter = 0, nMin = 0;
const jsCode = {};
for(const f of jsList){
  const s = rd(f); jsBefore += s.length;
  const m = esb(path.join(W, f), "js");
  if(m){ try{ new Function(m); }catch(e){ console.log("⚠️ bản nén " + f + " không hợp lệ — giữ bản gốc"); jsCode[f] = s; jsAfter += s.length; continue; } wr(f, m); nMin++; }
  jsCode[f] = m || s; jsAfter += (m || s).length;
}
if(nMin) console.log(`• JS: nén ${nMin}/${jsList.length} file ${kb(jsBefore)} → ${kb(jsAfter)}`);
wr("index.html", html);

/* ---------- 3. sw.js: ASSETS + phiên bản cache sinh từ www/index.html ---------- */
let sw = rd("sw.js");
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m => m[1].replace(/^\.\//, ""))
  .filter(h => LOCAL.test(h) && /\.(js|css|png|jpe?g|svg|ico|webp|json)$/i.test(h));
const old = (sw.match(/const ASSETS = \[([\s\S]*?)\];/) || [, ""])[1];
const oldAssets = [...old.matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]).filter(h => /^assets\//.test(h));
const extra = ["manifest.json", "theme-packs.js", "theme-accent.js", "ui-signature.js", "vendor/morphicons.min.js"];      // + icon biến hình (nạp lười, nếu đã vendor) · tài nguyên phụ luôn có
const hxList = []; try{ for(const f of fs.readdirSync(path.join(W, "hyrox")).sort()) if(/\.(js|css)$/.test(f)) hxList.push("hyrox/" + f); }catch(e){}   // 23/11 (H3): bộ môn Hyrox — KHÔNG vào ASSETS (người chỉ tập Fitness không tải), sinh HX_ASSETS (tải sẵn khi máy dùng Hyrox) + vẫn tính vào băm phiên bản
for(const f of fs.readdirSync(W)) if(/^i18n[\w.-]*\.js$/.test(f) && !extra.includes(f)) extra.push(f);                 // R3-store: từ điển dịch nạp theo tên lúc chạy → precache để đổi ngôn ngữ khi offline
const all = [...new Set(["index.html", ...refs, ...extra, ...oldAssets])].filter(f => fs.existsSync(path.join(W, f)));
const ver = hash(all.concat(hxList).map(f => f + ":" + crypto.createHash("sha1").update(fs.readFileSync(path.join(W, f))).digest("hex")).join("|"));
sw = sw.replace(/const ASSETS = \[[\s\S]*?\];/, "const ASSETS = [  // SINH TỰ ĐỘNG bởi scripts/prepare-www.sh từ www/index.html\n  " +
  all.map(f => JSON.stringify("./" + f)).join(", ") + ",\n];")
  .replace(/const HX_ASSETS = \[[\s\S]*?\];/, () => "const HX_ASSETS = [  // SINH TỰ ĐỘNG từ www/hyrox (H3)\n  " + hxList.map(f => JSON.stringify("./" + f)).join(", ") + ",\n];")
  .replace(/const CACHE = "(fitkit-v\d+)[^"]*";/, (m, v) => `const CACHE = "${v}-${ver}";`);
wr("sw.js", sw);
try{ new Function(sw); }catch(e){ console.log("❌ www/sw.js sau khi sinh không hợp lệ: " + e.message); process.exit(1); }
console.log(`• sw.js: ${all.length} tài nguyên precache · cache ${(sw.match(/const CACHE = "([^"]+)"/) || [])[1]}`);

/* ---------- 4. Kiểm lại: mọi tham chiếu cục bộ trong www/index.html có thật ---------- */
const miss = refs.filter(f => !fs.existsSync(path.join(W, f)));
if(miss.length){ console.log("❌ www/index.html trỏ tới file không có: " + miss.join(", ")); process.exit(1); }
console.log(`✅ www/index.html: ${refs.length} tham chiếu cục bộ đều có · ${(html.match(/<link rel="stylesheet"/g) || []).length} stylesheet · ${(html.match(/<script src=/g) || []).length} script`);
NODE_EOF
else
  echo "⚠️ Không có node — bỏ qua gộp/nén và sinh ASSETS của sw.js (www/ vẫn chạy với file gốc)"
fi
ls -la www www/vendor
