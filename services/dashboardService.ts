import {
  getTransactions,
  getTransactionsByDateRange,
} from "./transactionService";

import { getCategories } from "./categoryService";
import { getUpcomingBills } from "./billService";

// Convert a local date to YYYY-MM-DD
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Get total income, expenses and balance
export async function getDashboardSummary() {
  const transactions = await getTransactions();

  const totalIncome = transactions
    .filter((t) => t.type.toLowerCase() === "income")
    .reduce((total, t) => total + Number(t.amount), 0);

  const totalExpenses = transactions
    .filter((t) => t.type.toLowerCase() === "expense")
    .reduce((total, t) => total + Number(t.amount), 0);

  return {
    totalIncome,
    totalExpenses,
    balance: totalIncome - totalExpenses,
    transactionCount: transactions.length,
  };
}

// Get recent transactions
export async function getRecentTransactions(limit = 5) {
  const transactions = await getTransactions();

  return transactions.slice(0, limit);
}

// Get monthly income and expenses
export async function getMonthlySummary(
  year: number,
  month: number
) {
  const startDate = formatDate(new Date(year, month - 1, 1));
  const endDate = formatDate(new Date(year, month, 0));

  const transactions = await getTransactionsByDateRange(
    startDate,
    endDate
  );

  const income = transactions
    .filter((t) => t.type.toLowerCase() === "income")
    .reduce((total, t) => total + Number(t.amount), 0);

  const expenses = transactions
    .filter((t) => t.type.toLowerCase() === "expense")
    .reduce((total, t) => total + Number(t.amount), 0);

  return {
    year,
    month,
    income,
    expenses,
    balance: income - expenses,
  };
}

// Get spending grouped by category
export async function getSpendingByCategory() {
  const [transactions, categories] = await Promise.all([
    getTransactions(),
    getCategories(),
  ]);

  const spending = new Map<string, number>();

  transactions
    .filter((t) => t.type.toLowerCase() === "expense")
    .forEach((transaction) => {
      const categoryId =
        transaction.category_id ?? "uncategorized";

      spending.set(
        categoryId,
        (spending.get(categoryId) ?? 0) +
          Number(transaction.amount)
      );
    });

  return Array.from(spending.entries())
    .map(([categoryId, amount]) => ({
      categoryId,
      category:
        categories.find((c) => c.id === categoryId)?.name ??
        "Uncategorized",
      amount,
    }))
    .sort((a, b) => b.amount - a.amount);
}

// Get bills due within the next 30 days
export async function getDashboardUpcomingBills(days = 30) {
  const today = new Date();
  const endDate = new Date();

  endDate.setDate(today.getDate() + days);

  return getUpcomingBills(
    formatDate(today),
    formatDate(endDate)
  );
}

// Get income and expense trends for the last six months
export async function getMonthlyTrends(monthCount = 6) {
  const today = new Date();

  const months = Array.from(
    { length: monthCount },
    (_, index) => {
      const date = new Date(
        today.getFullYear(),
        today.getMonth() - monthCount + index + 1,
        1
      );

      return {
        year: date.getFullYear(),
        month: date.getMonth() + 1,
      };
    }
  );

  return Promise.all(
    months.map(({ year, month }) =>
      getMonthlySummary(year, month)
    )
  );
}

// Load all Home dashboard data
export async function getDashboardData() {
  const [summary, recentTransactions, upcomingBills] =
    await Promise.all([
      getDashboardSummary(),
      getRecentTransactions(5),
      getDashboardUpcomingBills(30),
    ]);

  return {
    summary,
    recentTransactions,
    upcomingBills,
  };
}