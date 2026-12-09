import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { BarChart, PieChart } from "react-native-gifted-charts";
import { useFocusEffect } from "expo-router";
import { useTransactionRefresh } from '../../context/transactionRefresh';

import { supabase } from "../../utils/supabase";

import {
  getMonthlySummary,
  getMonthlyTrends,
} from "../../services/dashboardService";

const COLORS = [
  "#007F7A",
  "#F59E0B",
  "#6366F1",
  "#EF4444",
  "#3B82F6",
  "#8B5CF6",
  "#EC4899",
];

type MonthlySummary = {
  income: number;
  expenses: number;
  balance: number;
};

type CategorySpending = {
  category: string;
  amount: number;
  color: string;
};

type MonthlyTrend = {
  year: number;
  month: number;
  income: number;
  expenses: number;
  balance: number;
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(amount);

export default function ChartsScreen() {
  const { revision: transactionRevision } = useTransactionRefresh();
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [summary, setSummary] = useState<MonthlySummary>({
    income: 0,
    expenses: 0,
    balance: 0,
  });

  const [categories, setCategories] = useState<CategorySpending[]>([]);
  const [trends, setTrends] = useState<MonthlyTrend[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth() + 1;

  const monthLabel = selectedDate.toLocaleDateString("en-CA", {
    month: "long",
    year: "numeric",
  });

  // Change selected month
  const changeMonth = (direction: number) => {
    setSelectedDate(
      (previous) =>
        new Date(previous.getFullYear(), previous.getMonth() + direction, 1),
    );
  };

  // Retrieve spending categories for the selected month
  const loadCategories = async () => {
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;

    const lastDay = new Date(year, month, 0).getDate();

    const endDate = `${year}-${String(month).padStart(2, "0")}-${lastDay}`;

    const { data: transactions, error: transactionError } = await supabase
      .from("transactions")
      .select("amount, category_id, type")
      .gte("transaction_date", startDate)
      .lte("transaction_date", endDate);

    if (transactionError) {
      throw transactionError;
    }

    const { data: categoryData, error: categoryError } = await supabase
      .from("categories")
      .select("id, name");

    if (categoryError) {
      throw categoryError;
    }

    const categoryNames = new Map<string, string>();

    categoryData?.forEach((category) => {
      categoryNames.set(category.id, category.name);
    });

    const grouped = new Map<string, number>();

    transactions?.forEach((transaction) => {
      if (transaction.type.toLowerCase() !== "expense") {
        return;
      }

      const categoryName =
        categoryNames.get(transaction.category_id ?? "") ?? "Uncategorized";

      grouped.set(
        categoryName,
        (grouped.get(categoryName) ?? 0) + Number(transaction.amount),
      );
    });

    return Array.from(grouped.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, amount], index) => ({
        category,
        amount,
        color: COLORS[index % COLORS.length],
      }));
  };

  // Load all chart data
  const loadData = async () => {
    try {
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in to view your financial insights.");
        return;
      }

      const [monthlySummary, categorySpending, monthlyTrends] =
        await Promise.all([
          getMonthlySummary(year, month),
          loadCategories(),
          getMonthlyTrends(6),
        ]);

      setSummary(monthlySummary);
      setCategories(categorySpending);
      setTrends(monthlyTrends);
    } catch (err) {
      console.error("Charts error:", err);
      setError("Unable to load financial insights.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void loadData();
    }, [year, month, transactionRevision]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    void loadData();
  };

  // Income and expense chart
  const barData = [
    {
      value: summary.income,
      label: "Income",
      frontColor: "#007F7A",
    },
    {
      value: summary.expenses,
      label: "Expenses",
      frontColor: "#F59E0B",
    },
  ];

  // Category donut chart
  const pieData = categories.map((item) => ({
    value: item.amount,
    color: item.color,
  }));

  // Six-month spending chart
  const trendData = trends.map((item) => ({
    value: item.expenses,
    label: new Date(item.year, item.month - 1).toLocaleDateString("en-CA", {
      month: "short",
    }),
    frontColor: "#007F7A",
  }));

  const totalCategorySpending = categories.reduce(
    (total, item) => total + item.amount,
    0,
  );

  const topCategory = categories[0];

  const topCategoryPercentage =
    topCategory && totalCategorySpending > 0
      ? ((topCategory.amount / totalCategorySpending) * 100).toFixed(1)
      : "0";

  const isCurrentMonth =
    year === new Date().getFullYear() && month === new Date().getMonth() + 1;

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#007F7A" />
        <Text style={styles.loadingText}>Loading financial insights...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />

        <Text style={styles.errorText}>{error}</Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            void loadData();
          }}
        >
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#007F7A"
        />
      }
    >
      {/* Header */}
      <Text style={styles.title}>Charts & Insights</Text>

      <Text style={styles.subtitle}>Understand your spending habits</Text>

      {/* Month Selector */}
      <View style={styles.monthSelector}>
        <TouchableOpacity
          style={styles.arrowButton}
          onPress={() => changeMonth(-1)}
          accessibilityLabel="Previous month"
        >
          <Ionicons name="chevron-back" size={22} color="#007F7A" />
        </TouchableOpacity>

        <View style={styles.monthCenter}>
          <Ionicons name="calendar-outline" size={20} color="#007F7A" />

          <Text style={styles.monthText}>{monthLabel}</Text>
        </View>

        <TouchableOpacity
          style={styles.arrowButton}
          disabled={isCurrentMonth}
          onPress={() => changeMonth(1)}
          accessibilityLabel="Next month"
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={isCurrentMonth ? "#CBD5E1" : "#007F7A"}
          />
        </TouchableOpacity>
      </View>

      {/* Total Spending */}
      <View style={styles.spendingCard}>
        <View style={styles.spendingHeader}>
          <Text style={styles.spendingLabel}>Total Spending</Text>

          <Ionicons name="wallet-outline" size={25} color="#FFFFFF" />
        </View>

        <Text style={styles.spendingAmount}>
          {formatCurrency(summary.expenses)}
        </Text>

        <Text style={styles.spendingPeriod}>{monthLabel}</Text>
      </View>

      {/* Income and Expenses */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Ionicons name="arrow-down-circle" size={26} color="#007F7A" />

          <Text style={styles.summaryLabel}>Income</Text>

          <Text style={styles.incomeAmount}>
            {formatCurrency(summary.income)}
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <Ionicons name="arrow-up-circle" size={26} color="#F59E0B" />

          <Text style={styles.summaryLabel}>Expenses</Text>

          <Text style={styles.expenseAmount}>
            {formatCurrency(summary.expenses)}
          </Text>
        </View>
      </View>

      {/* Income vs Expenses Chart */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Income vs Expenses</Text>

        <Text style={styles.cardSubtitle}>Monthly financial comparison</Text>

        {summary.income > 0 || summary.expenses > 0 ? (
          <View style={styles.barChartContainer}>
            <BarChart
              data={barData}
              height={180}
              barWidth={48}
              spacing={55}
              initialSpacing={30}
              noOfSections={4}
              barBorderRadius={6}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor="#E2E8F0"
              yAxisLabelPrefix="$"
              rulesColor="#E2E8F0"
              yAxisTextStyle={styles.chartLabel}
              xAxisLabelTextStyle={styles.chartLabel}
              disablePress
            />
          </View>
        ) : (
          <Text style={styles.emptyText}>No transactions for this month.</Text>
        )}
      </View>

      {/* Spending by Category */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Spending by Category</Text>

        <Text style={styles.cardSubtitle}>Where your money goes</Text>

        {totalCategorySpending > 0 ? (
          <>
            <View style={styles.pieContainer}>
              <PieChart
                data={pieData}
                donut
                radius={100}
                innerRadius={72}
                innerCircleColor="#FFFFFF"
                centerLabelComponent={() => (
                  <View style={styles.pieCenter}>
                    <Text style={styles.pieAmount}>
                      {formatCurrency(totalCategorySpending)}
                    </Text>

                    <Text style={styles.pieLabel}>Total</Text>
                  </View>
                )}
              />
            </View>

            {categories.map((item, index) => (
              <View key={index} style={styles.categoryRow}>
                <View
                  style={[styles.categoryDot, { backgroundColor: item.color }]}
                />

                <View style={styles.categoryInfo}>
                  <Text style={styles.categoryName}>{item.category}</Text>

                  <Text style={styles.categoryPercentage}>
                    {((item.amount / totalCategorySpending) * 100).toFixed(1)}%
                  </Text>
                </View>

                <Text style={styles.categoryAmount}>
                  {formatCurrency(item.amount)}
                </Text>
              </View>
            ))}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="pie-chart-outline" size={48} color="#CBD5E1" />

            <Text style={styles.emptyText}>
              No spending categories available.
            </Text>
          </View>
        )}
      </View>

      {/* Spending Trends */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Spending Trends</Text>

        <Text style={styles.cardSubtitle}>
          Your expenses over the last six months
        </Text>

        {trends.some((item) => item.expenses > 0) ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <BarChart
              data={trendData}
              height={170}
              barWidth={24}
              spacing={18}
              initialSpacing={12}
              noOfSections={4}
              barBorderRadius={5}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor="#E2E8F0"
              rulesColor="#E2E8F0"
              yAxisLabelPrefix="$"
              yAxisTextStyle={styles.chartLabel}
              xAxisLabelTextStyle={styles.chartLabel}
              disablePress
            />
          </ScrollView>
        ) : (
          <Text style={styles.emptyText}>
            Not enough spending data available.
          </Text>
        )}
      </View>

      {/* Financial Insights */}
      <View style={styles.card}>
        <View style={styles.insightHeader}>
          <Ionicons name="bulb-outline" size={24} color="#007F7A" />

          <Text style={styles.cardTitle}>Financial Insights</Text>
        </View>

        {topCategory && (
          <View style={styles.insightItem}>
            <Ionicons name="pie-chart-outline" size={22} color="#007F7A" />

            <View style={styles.insightContent}>
              <Text style={styles.insightTitle}>Top Spending Category</Text>

              <Text style={styles.insightText}>
                {topCategory.category} accounts for {topCategoryPercentage}% of
                your monthly expenses.
              </Text>
            </View>
          </View>
        )}

        <View style={styles.insightItem}>
          <Ionicons
            name={
              summary.balance >= 0
                ? "trending-up-outline"
                : "trending-down-outline"
            }
            size={24}
            color={summary.balance >= 0 ? "#007F7A" : "#EF4444"}
          />

          <View style={styles.insightContent}>
            <Text style={styles.insightTitle}>Monthly Balance</Text>

            <Text style={styles.insightText}>
              {summary.income === 0 && summary.expenses === 0
                ? "Add transactions to receive financial insights."
                : summary.balance >= 0
                  ? `Your income exceeds or equals your expenses, with a balance of ${formatCurrency(
                      summary.balance,
                    )}.`
                  : `Your expenses exceed your income by ${formatCurrency(
                      Math.abs(summary.balance),
                    )}.`}
            </Text>
          </View>
        </View>

        {summary.income > 0 && (
          <View style={styles.insightItem}>
            <Ionicons name="wallet-outline" size={24} color="#007F7A" />

            <View style={styles.insightContent}>
              <Text style={styles.insightTitle}>Income Usage</Text>

              <Text style={styles.insightText}>
                You spent{" "}
                {((summary.expenses / summary.income) * 100).toFixed(1)}% of
                your monthly income.
              </Text>
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F1F6F5",
  },

  content: {
    padding: 20,
    paddingBottom: 40,
  },

  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#123C35",
  },

  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 5,
    marginBottom: 22,
  },

  monthSelector: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 18,
  },

  arrowButton: {
    padding: 8,
  },

  monthCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  monthText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#123C35",
  },

  spendingCard: {
    backgroundColor: "#007F7A",
    padding: 22,
    borderRadius: 20,
    marginBottom: 16,
  },

  spendingHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  spendingLabel: {
    color: "#D1FAE5",
    fontSize: 15,
  },

  spendingAmount: {
    color: "#FFFFFF",
    fontSize: 36,
    fontWeight: "bold",
    marginVertical: 10,
  },

  spendingPeriod: {
    color: "#D1FAE5",
    fontSize: 13,
  },

  summaryRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 18,
  },

  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
  },

  summaryLabel: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 10,
    marginBottom: 5,
  },

  incomeAmount: {
    color: "#007F7A",
    fontSize: 19,
    fontWeight: "bold",
  },

  expenseAmount: {
    color: "#D97706",
    fontSize: 19,
    fontWeight: "bold",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 18,
    marginBottom: 18,
  },

  cardTitle: {
    color: "#123C35",
    fontSize: 18,
    fontWeight: "700",
  },

  cardSubtitle: {
    color: "#64748B",
    fontSize: 13,
    marginTop: 5,
    marginBottom: 20,
  },

  barChartContainer: {
    alignItems: "center",
    paddingVertical: 10,
  },

  chartLabel: {
    fontSize: 10,
    color: "#64748B",
  },

  pieContainer: {
    alignItems: "center",
    paddingVertical: 15,
    marginBottom: 10,
  },

  pieCenter: {
    alignItems: "center",
    justifyContent: "center",
  },

  pieAmount: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#123C35",
  },

  pieLabel: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },

  categoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },

  categoryDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },

  categoryInfo: {
    flex: 1,
  },

  categoryName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#123C35",
  },

  categoryPercentage: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 3,
  },

  categoryAmount: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#123C35",
  },

  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },

  insightItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    backgroundColor: "#F1F6F5",
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },

  insightContent: {
    flex: 1,
  },

  insightTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#123C35",
    marginBottom: 5,
  },

  insightText: {
    fontSize: 13,
    lineHeight: 20,
    color: "#64748B",
  },

  emptyContainer: {
    alignItems: "center",
    paddingVertical: 20,
  },

  emptyText: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 14,
    paddingVertical: 20,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F1F6F5",
    padding: 24,
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },

  errorText: {
    color: "#EF4444",
    textAlign: "center",
    fontSize: 15,
    marginVertical: 16,
  },

  retryButton: {
    backgroundColor: "#007F7A",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
});
