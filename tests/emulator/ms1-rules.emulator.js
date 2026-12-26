/* MS1 — thử firestore.rules (đã gộp luật quét máy) bằng Firestore emulator.
   Chạy:  firebase emulators:exec --only firestore --project demo-ms1 "node tests/emulator/ms1-rules.emulator.js"
   (cần @firebase/rules-unit-testing + firebase; đường dẫn rules: biến MS1_RULES hoặc ../../firestore.rules) */
"use strict";
const fs = require("fs"), path = require("path");
const { initializeTestEnvironment, assertFails, assertSucceeds } = require("@firebase/rules-unit-testing");
const { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, addDoc, query, where } = require("firebase/firestore");

(async ()=>{
  const rules = fs.readFileSync(process.env.MS1_RULES || path.join(__dirname, "..", "..", "firestore.rules"), "utf8");
  const env = await initializeTestEnvironment({ projectId: "demo-ms1", firestore: { rules } });
  const A = env.authenticatedContext("userA").firestore(), B = env.authenticatedContext("userB").firestore();
  const ADM = env.authenticatedContext("adm", { admin: true }).firestore(), ANON = env.unauthenticatedContext().firestore();
  const results = []; let failed = 0;
  const T = async (name, p)=>{ try{ await p; results.push("  ✓ " + name); }catch(e){ failed++; results.push("  ✗ " + name + " — " + String(e && e.message || e).slice(0, 160)); } };
  const machine = { name: "Máy đạp đùi", machineKey: "generic-leg-press", brand: "", type: "strength", locale: "vi", muscles: ["quads"], guide: { steps: ["a"] }, videos: [], confidence: 0.9, source: "ai", createdAt: 1, updatedAt: 1 };
  const mine = doc(A, "users/userA/machines/m1");

  await T("chủ tài khoản TẠO máy của mình (không có share)", assertSucceeds(setDoc(mine, machine)));
  await T("chủ tài khoản ĐỌC máy của mình", assertSucceeds(getDoc(mine)));
  await T("chủ tài khoản SỬA máy của mình (giữ nguyên share)", assertSucceeds(updateDoc(mine, { name: "Máy đạp đùi ngồi", updatedAt: 2 })));
  await T("chủ tài khoản tạo với share none", assertSucceeds(setDoc(doc(A, "users/userA/machines/m2"), Object.assign({}, machine, { share: { status: "none" } }))));
  await T("người khác KHÔNG đọc được máy của mình", assertFails(getDoc(doc(B, "users/userA/machines/m1"))));
  await T("người khác KHÔNG liệt kê được máy của mình", assertFails(getDocs(collection(B, "users/userA/machines"))));
  await T("người khác KHÔNG ghi được vào máy của mình", assertFails(setDoc(doc(B, "users/userA/machines/m9"), machine)));
  await T("chưa đăng nhập KHÔNG đọc được", assertFails(getDoc(doc(ANON, "users/userA/machines/m1"))));
  await T("tự ghi share.status = 'approved' khi SỬA bị chặn", assertFails(updateDoc(mine, { share: { status: "approved", machineKey: "generic-leg-press" } })));
  await T("tự ghi share.status = 'pending' khi SỬA bị chặn", assertFails(updateDoc(mine, { share: { status: "pending" } })));
  await T("TẠO mới với share approved bị chặn", assertFails(setDoc(doc(A, "users/userA/machines/m3"), Object.assign({}, machine, { share: { status: "approved" } }))));
  await T("máy thiếu name bị chặn", assertFails(setDoc(doc(A, "users/userA/machines/m4"), { machineKey: "x" })));
  // Function (Admin SDK) ghi share = pending → chủ tài khoản vẫn sửa tên được nếu giữ nguyên share, và rút về none được
  await env.withSecurityRulesDisabled(async ctx=>{ await setDoc(doc(ctx.firestore(), "users/userA/machines/m1"), Object.assign({}, machine, { share: { status: "pending", submissionId: "s1", at: 5 } })); });
  await T("share do máy chủ ghi (pending): sửa tên, giữ nguyên share → được", assertSucceeds(updateDoc(mine, { name: "Tên mới", updatedAt: 3 })));
  await T("share pending: tự nâng lên approved → bị chặn", assertFails(updateDoc(mine, { share: { status: "approved", submissionId: "s1", at: 5 } })));
  await T("share pending: rút về none → được", assertSucceeds(updateDoc(mine, { share: { status: "none" } })));
  await T("chủ tài khoản XOÁ máy của mình", assertSucceeds(deleteDoc(doc(A, "users/userA/machines/m2"))));

  await env.withSecurityRulesDisabled(async ctx=>{ const db = ctx.firestore();
    await setDoc(doc(db, "machineCatalog/generic-leg-press"), { status: "approved", names: { en: "Leg Press" } });
    await setDoc(doc(db, "machineSubmissions/s1"), { uid: "userA", status: "pending", machineKey: "generic-leg-press", submitterUids: ["userA"] });
    await setDoc(doc(db, "machine_rate/userA_2026-12-25"), { n: 1, uid: "userA" });
    await setDoc(doc(db, "machine_spend/2026-12-25"), { calls: 3 });
    await setDoc(doc(db, "config/machineScan"), { enabled: true, dailyLimit: 10, dailyCallBudget: 300 });
    await setDoc(doc(db, "ai_secret/main"), { key: "x" }); });
  await T("đã đăng nhập ĐỌC được machineCatalog", assertSucceeds(getDoc(doc(B, "machineCatalog/generic-leg-press"))));
  await T("đã đăng nhập truy vấn machineCatalog status == approved", assertSucceeds(getDocs(query(collection(B, "machineCatalog"), where("status", "==", "approved")))));
  await T("chưa đăng nhập KHÔNG đọc được machineCatalog", assertFails(getDoc(doc(ANON, "machineCatalog/generic-leg-press"))));
  await T("người dùng KHÔNG ghi được machineCatalog", assertFails(setDoc(doc(B, "machineCatalog/evil"), { status: "approved" })));
  await T("người dùng KHÔNG sửa được machineCatalog (gỡ hidden…)", assertFails(updateDoc(doc(B, "machineCatalog/generic-leg-press"), { hidden: false })));
  await T("người thường KHÔNG đọc được machineSubmissions", assertFails(getDoc(doc(B, "machineSubmissions/s1"))));
  await T("người GỬI cũng KHÔNG đọc trực tiếp machineSubmissions", assertFails(getDoc(doc(A, "machineSubmissions/s1"))));
  await T("claim admin cũng KHÔNG đọc trực tiếp machineSubmissions (đọc qua callable)", assertFails(getDoc(doc(ADM, "machineSubmissions/s1"))));
  await T("không ai ghi được machineSubmissions", assertFails(setDoc(doc(A, "machineSubmissions/s2"), { uid: "userA" })));
  await T("machine_rate khoá hẳn", assertFails(getDoc(doc(A, "machine_rate/userA_2026-12-25"))));
  await T("machine_spend khoá hẳn", assertFails(getDoc(doc(ADM, "machine_spend/2026-12-25"))));
  await T("config/machineScan: không đọc được", assertFails(getDoc(doc(A, "config/machineScan"))));
  await T("config/machineScan: không ghi được (kể cả claim admin)", assertFails(setDoc(doc(ADM, "config/machineScan"), { enabled: false })));
  await T("ai_secret vẫn khoá", assertFails(getDoc(doc(ADM, "ai_secret/main"))));
  // CR1 — phòng lớp nhóm: chủ phòng / thành viên / admin cũng không đọc ghi trực tiếp
  await env.withSecurityRulesDisabled(async ctx=>{ const db = ctx.firestore();
    await setDoc(doc(db, "class_rooms/123456"), { hostUid: "userA", uids: ["userA"], passHash: "x" });
    await setDoc(doc(db, "class_room_reports/r1"), { by: "userA" });
    await setDoc(doc(db, "config/classRoom"), { enabled: true }); });
  await T("CR1: chủ phòng KHÔNG đọc trực tiếp class_rooms", assertFails(getDoc(doc(A, "class_rooms/123456"))));
  await T("CR1: KHÔNG truy vấn được class_rooms theo uid của mình", assertFails(getDocs(query(collection(A, "class_rooms"), where("uids", "array-contains", "userA")))));
  await T("CR1: KHÔNG ghi được class_rooms", assertFails(updateDoc(doc(A, "class_rooms/123456"), { closed: true })));
  await T("CR1: class_room_reports khoá hẳn", assertFails(getDoc(doc(A, "class_room_reports/r1"))));
  await T("CR1: không tạo được class_room_reports", assertFails(addDoc(collection(A, "class_room_reports"), { by: "userA" })));
  await T("CR1: config/classRoom không đọc / ghi được (kể cả claim admin)", assertFails(setDoc(doc(ADM, "config/classRoom"), { enabled: false })));
  // báo sai
  await T("báo sai máy tập: reports type 'machine' tạo được", assertSucceeds(addDoc(collection(A, "reports"), { by: "userA", status: "open", type: "machine", refId: "generic-leg-press", parentId: "", reason: "Hướng dẫn sai", createdAt: 1 })));
  await T("reports type lạ vẫn bị chặn", assertFails(addDoc(collection(A, "reports"), { by: "userA", status: "open", type: "whatever", refId: "x", reason: "r" })));
  await T("reports mạo danh người khác bị chặn", assertFails(addDoc(collection(A, "reports"), { by: "userB", status: "open", type: "machine", refId: "x", reason: "r" })));

  console.log(results.join("\n"));
  console.log(`\nMS1 rules emulator: ${results.length - failed}/${results.length} đạt`);
  await env.cleanup();
  process.exit(failed ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(2); });
