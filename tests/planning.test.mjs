import test from "node:test";
import assert from "node:assert/strict";
import {
  allowance,
  cents,
  dateError,
  monthlySpent,
} from "../utils/planning.ts";

const today = "2026-11-28";
const plan = {
  opening: 100000,
  buffer: 10000,
  defaultBudget: 50000,
  start: "2026-11-01",
  payday: "2026-12-01",
};
const ledger = {
  entries: [
    { date: today, kind: "expense", amount: 10000 },
    { date: "2026-11-03", kind: "income", amount: 5000 },
    { date: "2026-10-31", kind: "expense", amount: 1000 },
    { date: "2026-11-30", kind: "income", amount: 20000 },
  ],
  bills: [
    { due: "2026-11-15", amount: 5000, paid: false },
    { due: today, amount: 10000, paid: true },
    { due: plan.payday, amount: 15000, paid: false },
  ],
};
test("CAD input retains cents and rejects malformed amounts", () => {
  assert.equal(cents("13.07"), 1307);
  for (const input of ["1.004", "-2", "1e4", "", "Infinity"])
    assert.equal(cents(input), null);
});
test("validates calendar dates, start and future payday", () => {
  for (const [start, payday] of [
    ["2026-02-30", plan.payday],
    [today, today],
    [plan.payday, "2027-01-01"],
  ])
    assert.ok(dateError(start, payday, today));
  assert.equal(allowance({ ...plan, payday: today }, ledger, today), null);
});
test("posted cash excludes future income and reserves unpaid bills once", () => {
  assert.deepEqual(allowance(plan, ledger, today), {
    available: 80000,
    daily: 26666,
    days: 3,
    reserved: 5000,
  });
});
test("a hypothetical purchase can use the last cent or produce a shortfall without recording expense", () => {
  const initial = structuredClone(ledger);
  assert.equal(allowance(plan, ledger, today, 80000).available, 0);
  const result = allowance(plan, ledger, today, 80001);
  assert.equal(result.available, -1);
  assert.equal(result.daily, 0);
  assert.deepEqual(ledger, initial);
});
test("monthly budget includes only posted monthly expenses", () => {
  assert.equal(
    monthlySpent(
      [...ledger.entries, { date: "2026-11-29", kind: "expense", amount: 50 }],
      "2026-11",
      today,
    ),
    10000,
  );
});
