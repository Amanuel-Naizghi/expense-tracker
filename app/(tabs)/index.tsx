

import { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { getDashboardData } from "../../services/dashboardService";
import { useTransactionRefresh } from '../../context/transactionRefresh';
import { supabase } from "../../utils/supabase";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
  }).format(amount);

const formatDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString("en-CA", {
    month: "short",
    day: "numeric",
  });

export default function HomeScreen() {
  const transactionRevision = useTransactionRefresh();
  const router = useRouter();

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      setError("");

      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setDashboard(null);
        setError("Please sign in to view your dashboard.");
        return;
      }

      const data = await getDashboardData();
      setDashboard(data);
    } catch (err) {
      setDashboard(null);
      setError(
        err instanceof Error ? err.message : "Unable to load dashboard.",
      );
      console.error(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Reload dashboard whenever Home becomes active
  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadDashboard();
    }, [loadDashboard, transactionRevision]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#008577" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={48} color="#DC2626" />

        <Text style={styles.errorText}>{error}</Text>

        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => {
            setLoading(true);
            loadDashboard();
          }}
        >
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const summary = dashboard?.summary;
  const recentTransactions = dashboard?.recentTransactions ?? [];

  const upcomingBills = dashboard?.upcomingBills ?? [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor="#008577"
          colors={["#008577"]}
        />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>SpendAhead</Text>
          <Text style={styles.subtitle}>Manage your money smarter.</Text>
        </View>

        <View style={styles.walletIcon}>
          <Ionicons name="wallet-outline" size={26} color="#008577" />
        </View>
      </View>

      {/* Balance Card */}
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total balance</Text>

        <Text style={styles.balanceAmount}>
          {formatCurrency(summary?.balance ?? 0)}
        </Text>

        <View style={styles.divider} />

        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <View style={styles.labelRow}>
              <Ionicons
                name="arrow-down-circle-outline"
                size={20}
                color="#A7F3D0"
              />
              <Text style={styles.summaryLabel}>Income</Text>
            </View>

            <Text style={styles.summaryAmount}>
              {formatCurrency(summary?.totalIncome ?? 0)}
            </Text>
          </View>

          <View style={styles.summaryItem}>
            <View style={styles.labelRow}>
              <Ionicons
                name="arrow-up-circle-outline"
                size={20}
                color="#FECACA"
              />
              <Text style={styles.summaryLabel}>Expenses</Text>
            </View>

            <Text style={styles.summaryAmount}>
              {formatCurrency(summary?.totalExpenses ?? 0)}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <TouchableOpacity accessibilityRole="button" style={styles.listItem} onPress={() => router.push("/budget")}>
          <Text style={styles.viewAll}>Budget details</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.listItem} onPress={() => router.push("/purchase-preview")}>
          <Text style={styles.viewAll}>Purchase preview</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" style={styles.listItem} onPress={() => router.push("/transaction")}>
          <Text style={styles.viewAll}>Add transaction</Text>
        </TouchableOpacity>
      </View>

      {/* Recent Transactions */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent transactions</Text>

        <TouchableOpacity onPress={() => router.push("/history")}>
          <Text style={styles.viewAll}>View all</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        {recentTransactions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={36} color="#94A3B8" />
            <Text style={styles.emptyText}>No transactions yet</Text>
          </View>
        ) : (
          recentTransactions.map((transaction) => {
            const isIncome = transaction.type.toLowerCase() === "income";

            return (
              <View key={transaction.id} style={styles.listItem}>
                <View
                  style={[
                    styles.itemIcon,
                    {
                      backgroundColor: isIncome ? "#DCFCE7" : "#FEE2E2",
                    },
                  ]}
                >
                  <Ionicons
                    name={isIncome ? "arrow-down-outline" : "arrow-up-outline"}
                    size={22}
                    color={isIncome ? "#15803D" : "#DC2626"}
                  />
                </View>

                <View style={styles.itemDetails}>
                  <Text style={styles.itemTitle}>
                    {transaction.note || (isIncome ? "Income" : "Expense")}
                  </Text>

                  <Text style={styles.itemDate}>
                    {formatDate(transaction.transaction_date)}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.itemAmount,
                    {
                      color: isIncome ? "#15803D" : "#DC2626",
                    },
                  ]}
                >
                  {isIncome ? "+" : "-"}
                  {formatCurrency(Number(transaction.amount))}
                </Text>
              </View>
            );
          })
        )}
      </View>

      {/* Upcoming Bills */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Upcoming bills</Text>

        <TouchableOpacity onPress={() => router.push("/bills")}>
          <Text style={styles.viewAll}>View all</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        {upcomingBills.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={36} color="#94A3B8" />

            <Text style={styles.emptyText}>No upcoming bills</Text>
          </View>
        ) : (
          upcomingBills.map((bill) => (
            <View key={bill.id} style={styles.listItem}>
              <View style={[styles.itemIcon, { backgroundColor: "#DDEDE7" }]}>
                <Ionicons name="receipt-outline" size={22} color="#008577" />
              </View>

              <View style={styles.itemDetails}>
                <Text style={styles.itemTitle}>{bill.name}</Text>

                <Text style={styles.itemDate}>
                  Due {formatDate(bill.next_due_date)}
                </Text>
              </View>

              <Text style={styles.itemAmount}>
                {formatCurrency(Number(bill.amount))}
              </Text>
            </View>
          ))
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

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F1F6F5",
    padding: 24,
  },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#123C35",
  },

  subtitle: {
    fontSize: 14,
    color: "#64748B",
    marginTop: 4,
  },

  walletIcon: {
    backgroundColor: "#DDEDE7",
    padding: 14,
    borderRadius: 30,
  },

  balanceCard: {
    backgroundColor: "#00695C",
    borderRadius: 22,
    padding: 24,
    marginBottom: 28,
  },

  balanceLabel: {
    color: "#D0EAE4",
    fontSize: 15,
  },

  balanceAmount: {
    color: "#FFFFFF",
    fontSize: 36,
    fontWeight: "bold",
    marginTop: 8,
  },

  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.25)",
    marginVertical: 20,
  },

  summaryRow: {
    flexDirection: "row",
    gap: 16,
  },

  summaryItem: {
    flex: 1,
  },

  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  summaryLabel: {
    color: "#D0EAE4",
    fontSize: 14,
  },

  summaryAmount: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "bold",
    marginTop: 8,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#123C35",
  },

  viewAll: {
    fontSize: 14,
    color: "#008577",
    fontWeight: "600",
  },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    marginBottom: 24,
  },

  listItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 12,
  },

  itemIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },

  itemDetails: {
    flex: 1,
  },

  itemTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1E293B",
  },

  itemDate: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 4,
  },

  itemAmount: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#1E293B",
  },

  emptyState: {
    alignItems: "center",
    paddingVertical: 25,
    gap: 10,
  },

  emptyText: {
    fontSize: 14,
    color: "#64748B",
  },

  loadingText: {
    marginTop: 12,
    color: "#64748B",
  },

  errorText: {
    color: "#DC2626",
    textAlign: "center",
    marginVertical: 16,
  },

  retryButton: {
    backgroundColor: "#008577",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 10,
  },

  retryText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
});
