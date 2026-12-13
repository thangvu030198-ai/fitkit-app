/* DEL1 — kịch bản dùng chung: test web 178 + tools/gen_golden_del1.js (app Flutter so với golden) */
"use strict";
function base(){
  return {
    onboarded: true, zLa: { giu: "khoá lạ phải còn" },
    trainingPro: { cycles: {}, links: {}, amrapItems: {}, amrap: {}, log: [
      { id: "tpA", sid: "sA", date: "2026-12-10", dayKey: "T5", title: "Ngực A", volume: 1800, exercises: [{ key: "bench", name: "Đẩy ngực", vol: 1800 }], prs: [] },
      { id: "tpB", sid: "sB", date: "2026-12-10", dayKey: "T5b", title: "Ngực B", volume: 900, exercises: [{ key: "bench", name: "Đẩy ngực", vol: 900 }], prs: [] },
      { id: "tpC", sid: "sC", date: "2026-12-11", dayKey: "T6", title: "Chân", volume: 2400, exercises: [{ key: "bench", name: "Đẩy ngực" }, { key: "tread", name: "Máy chạy", cm: {} }], prs: [{ name: "Đẩy ngực", text: "~93 kg" }] },
      { id: "run_1", sid: "run_1", date: "2026-12-12", kind: "run-gps", title: "Chạy bộ", volume: 0, exercises: [], prs: [] },
    ] },
    sessions: [ { id: "run_1", sport: "run", kind: "run-gps", date: "2026-12-12", totalSec: 1800 }, { id: "hxw_9", sport: "hyrox", kind: "hyrox-workout", date: "2026-12-01", totalSec: 600 } ],
    setHist: {
      bench: { name: "Đẩy ngực", list: [
        { date: "2026-12-10", e1rm: 90, top: 75, vol: 2700, sets: [{ kg: 75, reps: 6 }, { kg: 70, reps: 8 }, { kg: 60, reps: 10, L: { kg: 30, reps: 10 }, R: { kg: 30, reps: 9 } }], mode: "mixed",
          parts: { sA: [{ kg: 75, reps: 6 }, { kg: 70, reps: 8 }], sB: [{ kg: 60, reps: 10, L: { kg: 30, reps: 10 }, R: { kg: 30, reps: 9 } }] } },
        { date: "2026-12-11", e1rm: 93.3, top: 80, vol: 2400, sets: [{ kg: 80, reps: 5 }, { kg: 80, reps: 5 }], sid: "sC" },
      ] },
      squat: { name: "Squat", list: [ { date: "2026-12-10", e1rm: 100, top: 90, vol: 900, sets: [{ kg: 90, reps: 10 }], sid: "sA" }, { date: "2026-12-03", e1rm: 95, top: 85, vol: 850, sets: [{ kg: 85, reps: 10 }] } ] },
    },
    cardioLog: { tread: { name: "Máy chạy", kind: "treadmill", list: [
      { date: "2026-12-11", sid: "sC", sets: [{ incline: 6, speed: 5.5, min: 20 }], min: 20, km: 1.83 },
      { date: "2026-12-10", sets: [{ speed: 6, min: 10 }, { speed: "7,5", min: 12 }], parts: { sA: [{ speed: 6, min: 10 }], sB: [{ speed: "7,5", min: 12 }] }, min: 22, km: 2.5 },
    ] } },
    workoutLog: {
      "2026-12-10": { dayKey: "T5b", completedExerciseIds: ["b1"], finishedAt: 1000, earlier: [{ dayKey: "T5", completedExerciseIds: ["a1"], finishedAt: 900 }] },
      "2026-12-11": { dayKey: "T6", completedExerciseIds: ["c1"], finishedAt: 2000 },
      "2026-12-12": { dayKey: "T7", completedExerciseIds: [], finishedAt: 3000 },
    },
    finishedDates: ["2026-12-10", "2026-12-11", "2026-12-12"],
  };
}
/* Kịch bản bia mộ → state vào (bản "cũ" còn buổi, như bản cloud / máy khác chưa biết đã xoá) */
const CASES = [
  { name: "none", tombs: null },
  { name: "restored", tombs: { tpC: { at: 5000, d: "2026-12-11", sid: "sC", wl: 2000, fd: 1, r: 6000 } } },
  { name: "dayOnly", tombs: { tpC: { at: 5000, d: "2026-12-11", sid: "sC", wl: 2000, fd: 1 } } },
  { name: "partOfTwo", tombs: { tpA: { at: 5000, d: "2026-12-10", sid: "sA" } } },
  { name: "bothSameDay", tombs: { tpA: { at: 5000, d: "2026-12-10", sid: "sA" }, tpB: { at: 5100, d: "2026-12-10", sid: "sB", wl: 1000, fd: 1 } } },
  { name: "run", tombs: { run_1: { at: 5000, d: "2026-12-12", sid: "run_1", wl: 3000, fd: 1 } } },
  { name: "wlChanged", tombs: { tpC: { at: 5000, d: "2026-12-11", sid: "sC", wl: 1999, fd: 1 } } },
  { name: "noSid", tombs: { tpC: { at: 5000, d: "2026-12-11" } } },
  { name: "corrupt", tombs: { tpC: "x", tpA: { d: "2026-12-10", sid: "sA" }, zz: { at: 1, d: 5 } } },
];
const MERGES = [
  { name: "baseLocal", l: { deletedSessions: { a: { at: 10, d: "2026-12-01" }, b: { at: 10, d: "2026-12-02", r: 20 } }, x: 1 }, r: { deletedSessions: { b: { at: 10, d: "2026-12-02" }, c: { at: 30, d: "2026-12-03" } }, y: 2 }, la: 200, ra: 100 },
  { name: "baseRemote", l: { deletedSessions: { b: { at: 10, d: "2026-12-02", r: 20 } } }, r: { deletedSessions: { b: { at: 10, d: "2026-12-02" }, a: { at: 5, d: "2026-12-01" } } }, la: 100, ra: 200 },
  { name: "reDelete", l: { deletedSessions: { b: { at: 40, d: "2026-12-02" } } }, r: { deletedSessions: { b: { at: 10, d: "2026-12-02", r: 20 } } }, la: 100, ra: 200 },
  { name: "oneSide", l: { trainingPro: { log: [] } }, r: { deletedSessions: { q: { at: 1, d: "2026-12-05" } } }, la: 200, ra: 100 },
  { name: "neither", l: { a: { x: 1 } }, r: { a: { y: 2 } }, la: 1, ra: 2 },
];
function withTombs(c){ const s = base(); if(c.tombs) s.deletedSessions = JSON.parse(JSON.stringify(c.tombs)); return s; }
module.exports = { base, CASES, MERGES, withTombs };
