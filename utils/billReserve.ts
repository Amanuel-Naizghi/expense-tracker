import type { Bill } from '../types/database.types';
import type { BillPayment } from '../services/billService';

function nextDate(date: string, interval: string): string | null {
  const [year, month, day] = date.split('-').map(Number);
  if (interval === 'once') return null;
  if (interval === 'weekly') {
    const next = new Date(Date.UTC(year, month - 1, day + 7));
    return next.toISOString().slice(0, 10);
  }
  if (interval !== 'monthly' && interval !== 'yearly') throw new Error('Unsupported bill interval');
  const nextMonth = interval === 'monthly' ? month : month - 1;
  const nextYear = interval === 'yearly' ? year + 1 : year;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(nextYear, nextMonth, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

// Include overdue occurrences and those strictly before payday, excluding payments.
export function calculateBillReserve(bills: Bill[], payments: BillPayment[], payday: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payday) || Number.isNaN(Date.parse(`${payday}T00:00:00Z`)) || new Date(`${payday}T00:00:00Z`).toISOString().slice(0, 10) !== payday) {
    throw new Error('Payday must be a valid YYYY-MM-DD date');
  }
  const paid = new Set(payments.map((payment) => `${payment.bill_id}:${payment.due_date}`));
  let totalCents = 0;
  let count = 0;
  for (const bill of bills) {
    const amount = Number(bill.amount);
    if (!Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(bill.next_due_date) || Number.isNaN(Date.parse(`${bill.next_due_date}T00:00:00Z`)) || new Date(`${bill.next_due_date}T00:00:00Z`).toISOString().slice(0, 10) !== bill.next_due_date) throw new Error('Invalid bill amount or due date');
    let due: string | null = bill.next_due_date;
    while (due && due < payday) {
      if (!paid.has(`${bill.id}:${due}`)) {
        totalCents += Math.round(amount * 100);
        count += 1;
      }
      due = nextDate(due, bill.repeat_interval);
    }
  }
  return { total: totalCents / 100, count };
}
