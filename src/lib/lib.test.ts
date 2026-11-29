import test from "node:test";
import assert from "node:assert/strict";
import { addDays, dateKey, daysBetween, greetingFor, lastNDays, msUntilNextMidnight, todayKey } from "./time";
import { cmToFtIn, ftInToCm, kgToLb, lbToKg } from "./units";
import { bmi, hitRate, paceCheck, sumTotals, targetWeightCheck, trendLine, weeklyRate } from "./nutrition";

const KTM = "Asia/Kathmandu"; // UTC+05:45, the awkward offset that breaks naive "toISOString().slice(0,10)" code

test("day key follows the user's timezone, not UTC", () => {
  const instant = new Date("2026-11-22T18:30:00Z"); // 00:15 on the 23rd in Kathmandu
  assert.equal(dateKey(instant, "UTC"), "2026-11-22");
  assert.equal(dateKey(instant, KTM), "2026-11-23");
  assert.equal(todayKey("America/Los_Angeles", instant), "2026-11-22");
});

test("midnight countdown handles a +05:45 offset", () => {
  assert.equal(msUntilNextMidnight(KTM, new Date("2026-11-22T18:00:00Z")), 15 * 60_000); // 23:45 local
  assert.equal(msUntilNextMidnight(KTM, new Date("2026-11-22T18:14:59.500Z")), 1000); // clamped: never below 1s
});

test("greeting uses local hour", () => {
  assert.equal(greetingFor(KTM, new Date("2026-11-22T03:00:00Z")), "Good morning"); // 08:45
  assert.equal(greetingFor(KTM, new Date("2026-11-22T10:00:00Z")), "Good afternoon"); // 15:45
});

test("date key arithmetic", () => {
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(daysBetween("2026-11-01", "2026-11-22"), 21);
  assert.deepEqual(lastNDays("2026-11-22", 3), ["2026-11-20", "2026-11-21", "2026-11-22"]);
});

test("unit conversion round trips", () => {
  assert.ok(Math.abs(lbToKg(kgToLb(72.5)) - 72.5) < 1e-9);
  assert.deepEqual(cmToFtIn(182.88), { ft: 6, inch: 0 });
  assert.deepEqual(cmToFtIn(179.9), { ft: 5, inch: 11 });
  assert.ok(Math.abs(ftInToCm(5, 11) - 180.34) < 0.01);
});

test("bmi", () => assert.equal(Math.round(bmi(70, 175) * 10) / 10, 22.9));

test("pace warnings scale with goal", () => {
  // 70 kg person: 4 kg/month loss ~ 1.3%/wk
  assert.equal(paceCheck("lose_weight", 70, 4).level, "aggressive");
  assert.equal(paceCheck("lose_weight", 70, 2).level, "ok");
  // same monthly gain is aggressive when building lean muscle, fine for plain weight gain
  assert.equal(paceCheck("gain_weight_build_muscle", 70, 2).level, "aggressive");
  assert.equal(paceCheck("gain_weight", 70, 1.5).level, "ok");
});

test("target weight direction and floor", () => {
  assert.equal(targetWeightCheck("lose_weight", 80, 85, 180)?.level, "error");
  assert.equal(targetWeightCheck("gain_weight", 60, 55, 180)?.level, "error");
  assert.equal(targetWeightCheck("lose_weight", 70, 50, 180)?.level, "warning"); // BMI 15.4
  assert.equal(targetWeightCheck("lose_weight", 85, 75, 180), null);
});

test("trend smooths daily noise and needs a week of data for a rate", () => {
  const pts = [
    { date: "2026-11-01", weightKg: 80 },
    { date: "2026-11-02", weightKg: 81 },
    { date: "2026-11-03", weightKg: 80 },
  ];
  assert.equal(trendLine(pts)[2]?.trendKg, 80.33);
  assert.equal(weeklyRate(pts), null);
  const week = [0, 7, 14].map((d, i) => ({ date: addDays("2026-11-01", d), weightKg: 80 - i }));
  assert.ok(Math.abs((weeklyRate(week) ?? 0) + 1) < 1e-9);
});

test("totals and hit rate", () => {
  assert.deepEqual(sumTotals([{ calories: 100, proteinG: 5, carbsG: 10, fatG: 2 }, { calories: 50, proteinG: 1, carbsG: 4, fatG: 1 }]), {
    calories: 150,
    proteinG: 6,
    carbsG: 14,
    fatG: 3,
  });
  assert.deepEqual(hitRate([1800, 2000, 2300, 1500], 2000, 0.9, 1.1), { hit: 2, total: 4, pct: 50 });
  assert.equal(hitRate([], 2000, 0.9).pct, 0);
});
