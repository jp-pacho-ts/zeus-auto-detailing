// P1-37: the percentage and money helpers. No database, no floating point.
import assert from "node:assert/strict";
import { test } from "node:test";
import { PayrollAdjustSchema } from "./admin-validation";
import { basisPointsToPercent, floorToWholePesos, formatPesos, formatWholePesos, percentToBasisPoints, safeCentavos, signedPesosToCentavos, wholePesosToCentavos } from "./commission";

test("a percentage string becomes exact basis points", () => {
  const cases: [string, number][] = [["0", 0], ["0.0", 0], ["0.00", 0], ["10", 1000], ["10.0", 1000], ["12.5", 1250], ["12.50", 1250], ["7.25", 725], ["0.01", 1], ["99.99", 9999], ["100", 10_000], ["100.0", 10_000], ["100.00", 10_000], [" 15 ", 1500], ["01", 100]];
  for (const [text, bp] of cases) assert.equal(percentToBasisPoints(text), bp, text);
});

test("anything that is not a percentage from 0 to 100 with at most two decimals is refused", () => {
  for (const text of ["", " ", "-1", "-0", "+5", "101", "100.01", "100.1", "1.234", "abc", "10%", "1e2", ".5", "5.", "1,5", "1 0", "0x10", "010", "NaN", "Infinity", "10.5.5"])
    assert.equal(percentToBasisPoints(text), null, JSON.stringify(text));
});

test("basis points print as the shortest exact percentage and round-trip for every possible value", () => {
  assert.deepEqual([0, 1, 725, 1000, 1250, 1260, 9999, 10_000].map(basisPointsToPercent), ["0", "0.01", "7.25", "10", "12.5", "12.6", "99.99", "100"]);
  for (let bp = 0; bp <= 10_000; bp++) assert.equal(percentToBasisPoints(basisPointsToPercent(bp)), bp, String(bp));
});

test("database amounts convert exactly, and one that could not be shown exactly is refused instead of rounded (Codex F2)", () => {
  assert.equal(safeCentavos(BigInt(0)), 0);
  assert.equal(safeCentavos(BigInt(200_000_000)), 200_000_000);
  assert.equal(safeCentavos(BigInt("1000000000000")), 1_000_000_000_000, "the top of the supported range");
  assert.equal(safeCentavos("20000000"), 20_000_000);
  assert.equal(safeCentavos(-250), -250);
  assert.equal(safeCentavos(BigInt(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER);
  assert.throws(() => safeCentavos(BigInt(Number.MAX_SAFE_INTEGER) + BigInt(1)), RangeError);
  assert.throws(() => safeCentavos(-BigInt(Number.MAX_SAFE_INTEGER) - BigInt(1)), RangeError);
  assert.throws(() => formatPesos(2 ** 53), RangeError);
  assert.throws(() => formatPesos(1.5), RangeError);
  assert.equal(formatPesos(1_000_000_000_000), "₱10,000,000,000.00");
  assert.equal(formatPesos(200_000_000), "₱2,000,000.00");
});

test("centavos print as pesos with integer arithmetic only", () => {
  assert.equal(formatPesos(0), "₱0.00");
  assert.equal(formatPesos(5), "₱0.05");
  assert.equal(formatPesos(99), "₱0.99");
  assert.equal(formatPesos(100), "₱1.00");
  assert.equal(formatPesos(123_456), "₱1,234.56");
  assert.equal(formatPesos(100_000_000), "₱1,000,000.00");
  assert.equal(formatPesos(-250), "-₱2.50");
});

test("a weekly commission drops its centavos: always down to the whole peso, never up", () => {
  assert.deepEqual([0, 99, 100, 111_334, 82_333, 82_367, 111_300, -50, -150].map(floorToWholePesos), [0, 0, 100, 111_300, 82_300, 82_300, 111_300, -100, -200]);
  assert.equal(formatWholePesos(111_334), "₱1,113");
  assert.equal(formatWholePesos(82_399), "₱823");
  assert.equal(formatWholePesos(0), "₱0");
  assert.throws(() => floorToWholePesos(1.5), RangeError);
});

test("a cash advance is typed in whole pesos only, and the payroll refuses one with centavos", () => {
  assert.deepEqual(["0", "500", " 1000 ", "10000000000"].map(wholePesosToCentavos), [0, 50_000, 100_000, 1_000_000_000_000]);
  for (const bad of ["", "500.50", "500.", ".5", "-5", "+5", "1e3", "1,000", "abc", "007", "10000000001"])
    assert.equal(wholePesosToCentavos(bad), null, bad);
  const base = { staffId: "00000000-0000-4000-8000-000000000001", weekStart: "2026-12-07", daysAbsent: 0 };
  assert.equal(PayrollAdjustSchema.safeParse({ ...base, cashAdvanceCentavos: 50_000 }).success, true);
  assert.equal(PayrollAdjustSchema.safeParse({ ...base, cashAdvanceCentavos: 50_050 }).success, false);
});

test("signed peso amounts typed by a person convert to whole centavos exactly, and anything else is refused", () => {
  assert.deepEqual(["300", "-150.50", "0.05", "-0.5", "12.3", " 7 ", "10000000000"].map(signedPesosToCentavos), [30_000, -15_050, 5, -50, 1_230, 700, 1_000_000_000_000]);
  for (const bad of ["", "0", "0.00", "-0", "1.234", "1,5", "+5", "5.", ".5", "1e2", "abc", "--5", "10000000000.01", "00", "007"])
    assert.equal(signedPesosToCentavos(bad), null, bad);
});
