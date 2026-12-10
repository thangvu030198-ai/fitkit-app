/* TapEasy — ngôn ngữ trả lời của AI (dùng chung aicoach.js + vision.js) · 10/12/2026 · v118
   App Flutter gửi `locale` (vi, en, ja, ko, zh, zh-Hant, th, id, es, fr, de, pt); web cũ chỉ gửi `lang` ("vi" | "en") → giữ nguyên hành vi cũ.
   replyLocale(data) → mã ngôn ngữ trả lời: một khoá của LOCALE_NAMES hoặc "vi" (mặc định). Không nhận giá trị lạ (chặn chèn chữ vào lời nhắc). */
"use strict";
const LOCALE_NAMES = { en: "English", ja: "Japanese", ko: "Korean", zh: "Simplified Chinese", "zh-Hant": "Traditional Chinese",
  th: "Thai", id: "Indonesian", es: "Spanish", fr: "French", de: "German", pt: "Portuguese" };
/* biến thể hay gặp của tiếng Trung phồn thể (zh-TW, zh-HK, zh_Hant_TW…) */
const HANT = /^zh[-_](hant|tw|hk|mo)(?=$|[-_])/i;
function replyLocale(d){
  const loc = String(d && d.locale != null ? d.locale : "").trim().slice(0, 16);
  if(loc){
    if(loc.toLowerCase() === "vi" || /^vi[-_]/i.test(loc)) return "vi";
    if(HANT.test(loc)) return "zh-Hant";
    if(Object.prototype.hasOwnProperty.call(LOCALE_NAMES, loc)) return loc;
    const base = loc.split(/[-_]/)[0].toLowerCase();
    if(Object.prototype.hasOwnProperty.call(LOCALE_NAMES, base)) return base;
  }
  return d && d.lang === "en" ? "en" : "vi";
}
const localeName = loc=> LOCALE_NAMES[loc] || "";
module.exports = { LOCALE_NAMES, replyLocale, localeName };
