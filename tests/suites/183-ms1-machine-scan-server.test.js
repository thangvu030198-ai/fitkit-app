/* 25/12/2026 (MS1) — Quét máy tập bằng AI của app Flutter (codebase functions:machines) — phần máy chủ / rules nằm ở repo web:
   - firestore.rules: luật users/{uid}/machines (chủ tài khoản, không tự ghi share ≠ none), machineCatalog (đọc khi đăng nhập, không ghi),
     machineSubmissions (khoá hẳn — admin đọc qua callable), machine_rate / machine_spend / config/machineScan (khoá hẳn); reports nhận type "machine".
   - Không có luật rộng nào (users/{uid}/{x=**}, config/{x}) làm mất tác dụng luật mới.
   - firestore.indexes.json: 2 chỉ mục machineSubmissions.
   - functions/index.js: xoá tài khoản dọn machine_rate + gỡ uid / ghi chú khỏi machineSubmissions (machineSubmissionCleanup). */
"use strict";
const fs = require("fs"), path = require("path");
const { assert } = require("../lib/framework");
const ROOT = path.join(__dirname, "..", "..");
const read = f=> fs.readFileSync(path.join(ROOT, f), "utf8");
module.exports = {
  name: "MS1 — quét máy tập: rules, chỉ mục, dọn dữ liệu khi xoá tài khoản",
  area: "firestore.rules, firestore.indexes.json, functions/index.js (cleanupUserData bước h3, machineSubmissionCleanup)",
  async define(t){
    const rules = read("firestore.rules");
    t.test("MS1-01: có đủ 6 luật quét máy; bộ đếm / công tắc khoá hẳn; hàng đợi khoá hẳn (admin đọc qua callable); kho chỉ đọc", ()=>{
      assert.ok(/match \/users\/\{uid\}\/machines\/\{id\} \{/.test(rules));
      assert.ok(/match \/machineCatalog\/\{key\} \{\s*allow read: if request\.auth != null;\s*allow write: if false;/.test(rules));
      for(const m of ["match /machineSubmissions/{id} { allow read, write: if false; }", "match /machine_rate/{id} { allow read, write: if false; }", "match /machine_spend/{day} { allow read, write: if false; }", "match /config/machineScan { allow read, write: if false; }"]) assert.ok(rules.includes(m), m);
    });
    t.test("CR1-01: phòng lớp nhóm — class_rooms, class_room_reports, config/classRoom khoá hẳn với máy khách", ()=>{
      for(const m of ["match /class_rooms/{id}", "match /class_room_reports/{id}", "match /config/classRoom"]){
        assert.ok(rules.includes(m + " { allow read, write: if false; }"), m);
        assert.equal(rules.split(m + " ").length, 2, m + " phải khai báo đúng 1 lần");
      }
    });
    t.test("MS1-02: máy của tôi — tạo phải share none; sửa phải giữ nguyên share hoặc rút về none (không tự ghi approved)", ()=>{
      const blk = rules.slice(rules.indexOf("match /users/{uid}/machines/{id} {"), rules.indexOf("match /machineCatalog/{key}"));
      assert.ok(/allow read, delete: if isOwner\(\);/.test(blk));
      assert.ok(/allow create: if isOwner\(\) && okMachine\(request\.resource\.data\) && shareNone\(request\.resource\.data\);/.test(blk));
      assert.ok(/allow update: if isOwner\(\) && okMachine\(request\.resource\.data\)\s*&& \(request\.resource\.data\.get\('share', null\) == resource\.data\.get\('share', null\) \|\| shareNone\(request\.resource\.data\)\);/.test(blk));
    });
    t.test("MS1-03: KHÔNG có luật rộng làm mất tác dụng: users/{uid}/{x=**}, config/{x}, /{document=**}", ()=>{
      assert.ok(!/match \/users\/\{[a-zA-Z]+\}\/\{[a-zA-Z]+=\*\*\}/.test(rules), "có luật users/{uid}/{x=**}");
      assert.ok(!/match \/config\/\{[a-zA-Z=*]+\}/.test(rules), "có luật config/{x}");
      assert.ok(!/match \/\{document=\*\*\}/.test(rules), "có luật /{document=**}");
      const wild = rules.match(/match \/\{path=\*\*\}\/[a-zA-Z]+\/\{[a-zA-Z]+\}/g) || [];
      assert.ok(wild.every(w=> !/machine|config/.test(w)), "collection group trùng tên quét máy: " + wild.join(", "));
      assert.ok(!/token\.admin|isAdmin\(\)/.test(rules.replace(/\/\/.*$/gm, "")), "rules web dùng RBAC hasPerm — không dùng token.admin");
      assert.equal((rules.match(/match \/users\/\{uid\}\/machines\//g) || []).length, 1);
    });
    t.test("MS1-04: reports nhận type 'machine' (app báo sai máy), các loại cũ giữ nguyên", ()=>{
      const m = rules.match(/match \/reports\/\{id\} \{[\s\S]*?request\.resource\.data\.type in \[([^\]]+)\]/);
      assert.ok(m, "không thấy luật reports");
      const types = m[1].split(",").map(s=> s.trim().replace(/'/g, ""));
      assert.deepEqual(types, ["routine", "review", "pt", "listing", "user", "comment", "kb", "post", "machine"]);
    });
    t.test("MS1-05: 2 chỉ mục machineSubmissions (status + createdAt↓, machineKey + status); JSON hợp lệ, không trùng", ()=>{
      const ix = JSON.parse(read("firestore.indexes.json")).indexes.filter(i=> i.collectionGroup === "machineSubmissions");
      const sig = ix.map(i=> i.fields.map(f=> f.fieldPath + ":" + (f.order || f.arrayConfig)).join(",")).sort();
      assert.deepEqual(sig, ["machineKey:ASCENDING,status:ASCENDING", "status:ASCENDING,createdAt:DESCENDING"]);
    });
    t.test("MS1-05b: chỉ mục reports (status + createdAt↓) cho hàng đợi kiểm duyệt của app (callable moderationList)", ()=>{
      const ix = JSON.parse(read("firestore.indexes.json")).indexes.filter(i=> i.collectionGroup === "reports" && i.queryScope === "COLLECTION");
      assert.deepEqual(ix.map(i=> i.fields.map(f=> f.fieldPath + ":" + f.order).join(",")), ["status:ASCENDING,createdAt:DESCENDING"]);
    });
    t.test("MS1-06: xoá tài khoản — bước h3 dọn machine_rate + machineSubmissions; có trong CLEANUP_PLAN; chạy SAU khi bulkWriter đóng thì ghi trực tiếp", ()=>{
      const src = read("functions/index.js");
      const h3 = src.slice(src.indexOf("// h3) MS1"), src.indexOf("// i) Storage"));
      assert.ok(h3.includes('collection("machine_rate").where("uid", "==", uid)'));
      assert.ok(h3.includes('collection("machineSubmissions").where("submitterUids", "array-contains", uid)'));
      assert.ok(!/writer\./.test(h3), "h3 không được dùng bulkWriter đã đóng");
      assert.ok(src.indexOf("await writer.close()") < src.indexOf("// h3) MS1"));
      assert.ok(/col: "machine_rate,machineSubmissions"/.test(src));
    });
    t.test("MS1-07: machineSubmissionCleanup — chờ duyệt chỉ mình gửi → xoá; nhiều người → gỡ mình, chuyển người gửi đầu; đã duyệt → để trống uid, giữ bài", ()=>{
      const src = read("functions/index.js");
      const fnSrc = src.slice(src.indexOf("function machineSubmissionCleanup"), src.indexOf("async function cleanupUserData"));
      const fn = new Function(fnSrc.replace(/\/\*[\s\S]*$/, "") + "; return machineSubmissionCleanup;")();
      const me = { uid: "A", userMachineId: "m1", locale: "vi", note: "ghi chú của A", at: 1 }, other = { uid: "B", userMachineId: "m9", locale: "en", note: "note B", at: 2 };
      assert.equal(fn({ uid: "A", status: "pending", submitters: [me], submitterUids: ["A"], count: 1 }, "A"), null);
      const p = fn({ uid: "A", userMachineId: "m1", note: "ghi chú của A", status: "pending", submitters: [me, other], submitterUids: ["A", "B"], count: 2 }, "A");
      assert.deepEqual(p.submitterUids, ["B"]); assert.equal(p.count, 1); assert.equal(p.uid, "B"); assert.equal(p.userMachineId, "m9"); assert.equal(p.note, "note B");
      assert.ok(!JSON.stringify(p).includes("ghi chú của A"));
      const q = fn({ uid: "B", status: "pending", submitters: [other, me], submitterUids: ["B", "A"], count: 2 }, "A");
      assert.deepEqual(q.submitterUids, ["B"]); assert.ok(!("uid" in q));
      const a = fn({ uid: "A", userMachineId: "m1", note: "ghi chú của A", status: "approved", submitters: [me], submitterUids: ["A"], count: 1 }, "A");
      assert.notEqual(a, null); assert.equal(a.uid, ""); assert.equal(a.note, ""); assert.deepEqual(a.submitters, []); assert.equal(a.count, 0);
      const old = fn({ uid: "A", status: "pending" }, "A");   // bản cũ thiếu submitters
      assert.equal(old, null);
    });
  }
};
