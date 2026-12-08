import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBillReserve } from './billReserve.ts';

const bill = (id, due, interval, amount = 10) => ({
  id, user_id: 'user', category_id: null, name: 'Bill', amount,
  next_due_date: due, repeat_interval: interval,
});
const payment = (billId, due) => ({ bill_id: billId, due_date: due, transaction_id: 'transaction' });

test('includes overdue bills and excludes bills due on or after payday', () => {
  const bills = [bill('overdue', '2026-01-01', 'once', 12.34), bill('boundary', '2026-01-15', 'once'), bill('later', '2026-01-16', 'once')];
  assert.deepEqual(calculateBillReserve(bills, [], '2026-01-15'), { total: 12.34, count: 1 });
});

test('counts every unpaid weekly occurrence and skips a paid occurrence', () => {
  const bills = [bill('weekly', '2026-01-01', 'weekly', 2.15)];
  assert.deepEqual(calculateBillReserve(bills, [payment('weekly', '2026-01-08')], '2026-01-23'), { total: 6.45, count: 3 });
});

test('advances monthly dates as PostgreSQL does at month end', () => {
  const bills = [bill('monthly', '2026-01-31', 'monthly')];
  assert.deepEqual(calculateBillReserve(bills, [payment('monthly', '2026-02-28')], '2026-04-01'), { total: 20, count: 2 });
});

test('does not reserve a paid one-time bill and restores it when its payment is removed', () => {
  const bills = [bill('once', '2026-01-10', 'once')];
  assert.deepEqual(calculateBillReserve(bills, [payment('once', '2026-01-10')], '2026-01-20'), { total: 0, count: 0 });
  assert.deepEqual(calculateBillReserve(bills, [], '2026-01-20'), { total: 10, count: 1 });
});

test('rejects invalid dates, amounts and unknown repeat intervals', () => {
  assert.throws(() => calculateBillReserve([], [], '2026-02-30'));
  assert.throws(() => calculateBillReserve([bill('bad', '2026-01-01', 'once', 0)], [], '2026-02-01'));
  assert.throws(() => calculateBillReserve([bill('bad', '2026-01-01', 'daily')], [], '2026-02-01'));
});
