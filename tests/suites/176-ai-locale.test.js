/* 10/12/2026 — v118: AI trả lời 13 ngôn ngữ. functions/lang.js (replyLocale) · aicoach.js aiChat nhận data.locale · vision.js analyzeInbodyReport
   nhận locale → eval đúng ngôn ngữ + result.eval_lang. Web chỉ gửi lang ("vi"|"en") → hành vi cũ giữ nguyên. */
"use strict";
const { assert } = require("../lib/framework");
const path = require("path");
const ROOT = path.join(__dirname, "..", "..");
class HttpsError extends Error { constructor(code, message){ super(message); this.code = code; } }
function load(name){
  const Module = require("module"), orig = Module._load;
  const mocks = { "firebase-functions/v2/https": { onCall: (o, h)=>{ const f = r=> h(r); f.opts = o; return f; }, HttpsError },
    "firebase-functions/params": { defineSecret: ()=> ({ value: ()=> "" }), defineString: (n, o)=> ({ value: ()=> (o && o.default) || "" }) },
    "firebase-functions/logger": { info(){}, warn(){}, error(){} }, "firebase-admin": { firestore: Object.assign(()=> ({}), { FieldValue: { increment: n=> n } }) },
    "./admin": { _adminTest: { actorOf: async r=> r._actor, hasPerm: ()=> false, writeAudit: async ()=>{} } } };
  Module._load = function(req){ if(mocks[req]) return mocks[req]; return orig.apply(this, arguments); };
  const file = path.join(ROOT, "functions", name);
  try{ delete require.cache[require.resolve(file)]; return require(file); } finally { Module._load = orig; }
}
const READY = { enabled: true, baseUrl: "https://api.example.com/v1", model: "m1", dailyLimit: 5 };
function store(T){
  const used = {};
  return { config: async ()=> T.cleanConfig(READY, T.DEFAULTS), key: async ()=> "sk-test-12345678",
    rate: async (uid, now, limit)=>{ const n = used[uid] || 0; if(n >= limit) return -1; used[uid] = n + 1; return limit - n - 1; },
    used: async uid=> used[uid] || 0, usage: async ()=>{} };
}
const okRes = body=> ({ ok: true, status: 200, json: async ()=> body, text: async ()=> JSON.stringify(body) });

module.exports = {
  name: "AI trả lời 13 ngôn ngữ (aiChat + analyzeInbodyReport nhận locale)",
  area: "functions/lang.js, functions/aicoach.js, functions/vision.js",
  async define(t){
    t.test("LOC-01: replyLocale — locale thắng lang; zh-TW/zh-HK → zh-Hant; pt-BR → pt; mã lạ → theo lang; mặc định vi", ()=>{
      const { replyLocale, LOCALE_NAMES } = require(path.join(ROOT, "functions", "lang.js"));
      assert.equal(Object.keys(LOCALE_NAMES).length + 1, 12, "11 ngôn ngữ + vi (zh và zh-Hant là 2 mã)");
      assert.equal(replyLocale({}), "vi"); assert.equal(replyLocale(null), "vi"); assert.equal(replyLocale({ lang: "vi" }), "vi");
      assert.equal(replyLocale({ lang: "en" }), "en"); assert.equal(replyLocale({ lang: "en", locale: "ja" }), "ja");
      assert.equal(replyLocale({ locale: "zh-Hant" }), "zh-Hant"); assert.equal(replyLocale({ locale: "zh-TW" }), "zh-Hant"); assert.equal(replyLocale({ locale: "zh_Hant_HK" }), "zh-Hant");
      assert.equal(replyLocale({ locale: "zh" }), "zh"); assert.equal(replyLocale({ locale: "zh-CN" }), "zh"); assert.equal(replyLocale({ locale: "pt-BR" }), "pt");
      assert.equal(replyLocale({ locale: "xx" }), "vi"); assert.equal(replyLocale({ locale: "xx", lang: "en" }), "en"); assert.equal(replyLocale({ locale: "vi", lang: "en" }), "vi");
      assert.equal(replyLocale({ locale: "__proto__" }), "vi"); assert.equal(replyLocale({ locale: "constructor" }), "vi"); assert.equal(replyLocale({ locale: { x: 1 } }), "vi");
    });
    t.test("LOC-02: buildSystem — vi không có khối ngôn ngữ; en = LANG_EN y như cũ; ja / zh-Hant / ko có khối riêng, giữ rào an toàn", ()=>{
      const T = load("aicoach.js")._aiTest, cfg = T.cleanConfig({});
      const vi = T.buildSystem(cfg, "chat", "x", "vi");
      assert.ok(!/LANGUAGE \(overrides/.test(vi)); assert.equal(T.buildSystem(cfg, "chat", "x"), vi);
      assert.ok(T.buildSystem(cfg, "chat", "x", "en").includes(T.LANG_EN)); assert.equal(T.langBlock("en"), T.LANG_EN);
      const ja = T.buildSystem(cfg, "chat", "x", T.replyLocale({ lang: "en", locale: "ja" }));
      assert.ok(ja.includes("set to JAPANESE") && ja.includes("natural Japanese") && !ja.includes("natural English") && ja.includes("KHÔNG phải bác sĩ"));
      const zt = T.buildSystem(cfg, "plan", "x", "zh-Hant");
      assert.ok(zt.includes("TRADITIONAL CHINESE") && zt.includes("must be in Traditional Chinese") && zt.includes("[[type:id]]"));
      ["ko", "zh", "th", "id", "es", "fr", "de", "pt"].forEach(l=> assert.ok(/set to [A-Z ]+\./.test(T.langBlock(l)), l));
      assert.equal(T.langBlock("xx"), ""); assert.equal(T.langBlock("vi"), "");
    });
    t.test("LOC-03: aiChat — locale ja gửi khối JAPANESE tới model; web gửi lang en/vi như cũ", async ()=>{
      const T = load("aicoach.js")._aiTest; const seen = [];
      const fetch = async (u, o)=>{ seen.push(JSON.parse(o.body).messages[0].content); return okRes({ choices: [{ message: { content: "ok" } }], usage: {} }); };
      const S = store(T), call = data=> T.aiChatCore({ auth: { uid: "u1" }, data: Object.assign({ messages: [{ role: "user", content: "hi" }] }, data) }, { store: S, fetch });
      await call({ lang: "en", locale: "ja" }); await call({ lang: "en" }); await call({ lang: "vi" });
      assert.ok(seen[0].includes("JAPANESE")); assert.ok(seen[1].includes(T.LANG_EN)); assert.ok(!/LANGUAGE \(overrides/.test(seen[2]));
    });
    t.test("LOC-04: analyzeInbodyReport — locale de → lời nhắc German + eval_lang 'de'; không gửi gì → tiếng Việt như cũ", async ()=>{
      const V = load("vision.js")._visionTest;
      assert.ok(V.buildInbodyPrompt({}, [], Date.UTC(2026, 11, 10), "de").includes("viết bằng German"));
      assert.ok(V.buildInbodyPrompt({}, [], Date.UTC(2026, 11, 10)).includes('PHẦN 2 — ĐÁNH GIÁ ("eval"), tiếng Việt'));
      const zt = V.buildInbodyPrompt({}, [], Date.UTC(2026, 11, 10), "zh-Hant");
      assert.ok(zt.includes("Traditional Chinese") && zt.includes("PHẦN 1 — ĐỌC SỐ"), "phần chép số giữ nguyên");
      const out = { is_report: true, weight: 70, smm: 32, pbf: 18, eval: { summary: "Gut", good: ["a"] } };
      const sent = [];
      const deps = { key: "K-12345678", base: "https://ai.example/v1", model: "m", rate: async ()=> 3, now: ()=> Date.UTC(2026, 11, 10),
        fetch: async (u, o)=>{ sent.push(JSON.parse(o.body).messages[0].content[0].text); return okRes({ choices: [{ message: { content: JSON.stringify(out) } }] }); } };
      const img = "data:image/jpeg;base64," + "A".repeat(200);
      const r = await V.analyzeInbodyReportCore({ auth: { uid: "u1" }, data: { image: img, locale: "de" } }, deps);
      assert.equal(r.result.eval_lang, "de"); assert.ok(sent[0].includes("viết bằng German"));
      const r2 = await V.analyzeInbodyReportCore({ auth: { uid: "u1" }, data: { image: img } }, deps);   // web: không gửi lang/locale
      assert.equal(r2.result.eval_lang, "vi"); assert.ok(sent[1].includes('PHẦN 2 — ĐÁNH GIÁ ("eval"), tiếng Việt'));
    });
    t.test("LOC-05: lang.js không phụ thuộc gói ngoài; aicoach.js + vision.js đều nạp ./lang", ()=>{
      const fs = require("fs"), rd = f=> fs.readFileSync(path.join(ROOT, "functions", f), "utf8");
      assert.ok(!/require\(/.test(rd("lang.js").replace(/^\s*\/\*[\s\S]*?\*\//, "")));
      assert.ok(/require\("\.\/lang"\)/.test(rd("aicoach.js")) && /require\("\.\/lang"\)/.test(rd("vision.js")));
    });
  }
};
