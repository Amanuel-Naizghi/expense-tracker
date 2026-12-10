import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import TransactionDialog from '../../components/TransactionDialog';
import type { TransactionFormValues } from '../../schemas/transaction';
import { addCategory, getCategories } from '../../services/categoryService';
import { addTransaction, deleteTransaction, getTransactions, updateTransaction } from '../../services/transactionService';
import { getBillPayments } from '../../services/billService';
import type { Category, Transaction } from '../../types/database.types';
import { useTransactionRefresh } from '../../context/transactionRefresh';

export default function HistoryScreen() {
  const { revision: transactionRevision, notifyChange } = useTransactionRefresh();
  const [visible, setVisible] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [linkedBill, setLinkedBill] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [categoryFilterOpen, setCategoryFilterOpen] = useState(false);
  // Keep the selected month at day one so moving between months cannot skip a month.
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const savingRef = useRef(false);
  const requestRef = useRef(0);
  // Dates are stored as YYYY-MM-DD, so the prefix identifies the selected local month.
  const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
  const monthTransactions = transactions.filter((transaction) => transaction.transaction_date.slice(0, 7) === monthKey);
  // Monthly totals remain for the whole month; these filters affect the list only.
  const visibleTransactions = monthTransactions.filter((transaction) =>
    (typeFilter === 'all' || transaction.type.toLowerCase() === typeFilter) &&
    (categoryFilter === 'all' || transaction.category_id === categoryFilter)
  );
  const income = monthTransactions.filter((item) => item.type.toLowerCase() === 'income')
    .reduce((total, item) => total + Number(item.amount), 0);
  const expenses = monthTransactions.filter((item) => item.type.toLowerCase() === 'expense')
    .reduce((total, item) => total + Number(item.amount), 0);
  const currency = (amount: number) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(amount);

  const loadHistory = useCallback(async () => {
    // Ignore an older response if a newer refresh starts or the screen loses focus.
    const request = ++requestRef.current;
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const [records, userCategories] = await Promise.all([getTransactions(), getCategories()]);
      if (request !== requestRef.current) return;
      setTransactions(records);
      setCategories(userCategories);
    } catch {
      if (request === requestRef.current) setHistoryError('Could not load transaction history. Please try again.');
    } finally {
      if (request === requestRef.current) setHistoryLoading(false);
    }
  }, []);

  // Refresh when returning to History so changes made elsewhere are reflected here.
  useFocusEffect(useCallback(() => {
    loadHistory();
    return () => { requestRef.current += 1; };
  }, [loadHistory, transactionRevision]));

  async function openDialog(transaction: Transaction | null = null) {
    setLoadError('');
    setSaved(false);
    setLoadingCategories(true);
    try {
      const [availableCategories, payments] = await Promise.all([getCategories(), transaction ? getBillPayments() : Promise.resolve([])]);
      setCategories(availableCategories);
      setEditing(transaction);
      setLinkedBill(!!transaction && payments.some((payment) => payment.transaction_id === transaction.id));
      setSaveError('');
      setVisible(true);
    } catch {
      setLoadError('Could not load categories. Please try again.');
    } finally {
      setLoadingCategories(false);
    }
  }

  async function saveTransaction(values: TransactionFormValues) {
    // A synchronous guard prevents two quick taps from creating duplicate records.
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      const input = {
        type: values.type,
        amount: Number(values.amount),
        category_id: values.category_id,
        transaction_date: values.transaction_date,
        note: values.note || null, // Store an empty optional note as null.
      };
      if (editing) await updateTransaction(editing.id, input);
      else await addTransaction(input);
      setVisible(false);
      setSaved(true);
      notifyChange();
    } catch {
      setSaveError('Could not save the transaction. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!editing || savingRef.current) return;
    const transaction = editing;
    const message = linkedBill
      ? 'This expense is linked to a bill. Deleting it will reopen that bill occurrence.'
      : 'This transaction will be deleted.';
    async function removeTransaction() {
        if (savingRef.current) return;
        savingRef.current = true;
        setSaving(true);
        setSaveError('');
        try {
          await deleteTransaction(transaction.id);
          setVisible(false);
          setSaved(false);
          notifyChange();
        } catch {
          setSaveError('Could not delete the transaction. Please try again.');
        } finally {
          savingRef.current = false;
          setSaving(false);
        }
    }
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete transaction?\n\n${message}`)) void removeTransaction();
      return;
    }
    Alert.alert('Delete transaction?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void removeTransaction(); } },
    ]);
  }

  async function createCategory(name: string, type: TransactionFormValues['type']) {
    const created = await addCategory(name, type);
    // Make the saved category available in the open dialog without another fetch.
    setCategories((previous) => [...previous, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Transaction history</Text>
      <Text style={styles.description}>Your monthly income and expenses, newest first.</Text>
      <View style={styles.monthCard}>
        <View style={styles.monthRow}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} style={styles.monthButton}><Text style={styles.monthArrow}>‹</Text></Pressable>
          <Text accessibilityRole="header" style={styles.monthTitle}>{month.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} style={styles.monthButton}><Text style={styles.monthArrow}>›</Text></Pressable>
        </View>
        {!historyLoading && !historyError ? <Text style={styles.description}>Income {currency(income)}   Expenses {currency(expenses)}</Text> : null}
      </View>
      {saved ? <Text accessibilityRole="alert" style={styles.success}>Transaction saved.</Text> : null}
      {loadError ? <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text> : null}
      <Pressable accessibilityRole="button" disabled={loadingCategories} onPress={() => openDialog()} style={styles.button}>
        {loadingCategories ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Add transaction</Text>}
      </Pressable>
      <Text style={styles.filterTitle}>Filter transactions</Text>
      <View style={styles.filterRow}>
        {(['all', 'income', 'expense'] as const).map((type) => (
          <Pressable key={type} accessibilityRole="radio" accessibilityState={{ checked: typeFilter === type }}
            onPress={() => setTypeFilter(type)} style={[styles.filterButton, typeFilter === type && styles.filterSelected]}>
            <Text style={styles.filterText}>{type === 'all' ? 'All types' : type === 'income' ? 'Income' : 'Expense'}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: categoryFilterOpen }}
        accessibilityLabel={`Category filter: ${categories.find((item) => item.id === categoryFilter)?.name ?? 'All categories'}`}
        onPress={() => setCategoryFilterOpen((open) => !open)} style={styles.categoryFilter}>
        <Text style={styles.filterText}>{categories.find((item) => item.id === categoryFilter)?.name ?? 'All categories'}</Text>
        <Text style={styles.filterText}>{categoryFilterOpen ? '▲' : '▼'}</Text>
      </Pressable>
      {categoryFilterOpen ? (
        <ScrollView nestedScrollEnabled style={styles.filterList} keyboardShouldPersistTaps="handled">
          {[{ id: 'all', name: 'All categories' }, ...categories].map((category) => (
            <Pressable key={category.id} accessibilityRole="radio" accessibilityState={{ checked: categoryFilter === category.id }}
              onPress={() => { setCategoryFilter(category.id); setCategoryFilterOpen(false); }} style={styles.filterOption}>
              <Text style={styles.filterText}>{category.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {historyLoading ? <ActivityIndicator style={styles.listStatus} color="#146C73" /> : historyError ? (
        <View><Text accessibilityRole="alert" style={styles.error}>{historyError}</Text>
          <Pressable accessibilityRole="button" onPress={loadHistory} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : visibleTransactions.length === 0 ? (
        <Text style={styles.listStatus}>{monthTransactions.length === 0 ? 'No transactions for this month. Add one or choose another month.' : 'No transactions match these filters.'}</Text>
      ) : visibleTransactions.map((transaction) => {
        const isIncome = transaction.type.toLowerCase() === 'income';
        const category = categories.find((item) => item.id === transaction.category_id);
        return (
          <Pressable key={transaction.id} accessibilityRole="button" accessibilityLabel={`View transaction ${transaction.note || category?.name || (isIncome ? 'Income' : 'Expense')}`} disabled={loadingCategories} onPress={() => openDialog(transaction)} style={styles.card}>
            <View style={styles.details}>
              <Text style={styles.cardTitle}>{transaction.note || category?.name || (isIncome ? 'Income' : 'Expense')}</Text>
              <Text style={styles.description}>{category?.name ?? 'Uncategorized'} · {transaction.transaction_date}</Text>
            </View>
            <Text style={[styles.amount, { color: isIncome ? '#146C73' : '#A52C48' }]}>
              {isIncome ? '+' : '−'}{currency(Number(transaction.amount))}
            </Text>
          </Pressable>
        );
      })}
      </ScrollView>
      <TransactionDialog visible={visible} categories={categories} saving={saving} saveError={saveError}
        onCancel={() => setVisible(false)} onSave={saveTransaction} onAddCategory={createCategory}
        initialTransaction={editing} linkedBill={linkedBill} onDelete={editing ? confirmDelete : undefined} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8F8' },
  content: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8, color: '#19323A' },
  description: { fontSize: 16, color: '#435351' },
  monthCard: { marginTop: 20, backgroundColor: '#fff', borderRadius: 14, padding: 12 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  monthArrow: { fontSize: 28, color: '#146C73' },
  monthTitle: { fontSize: 18, fontWeight: '600', color: '#19323A' },
  button: { minHeight: 48, backgroundColor: '#146C73', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  filterTitle: { color: '#19323A', fontSize: 16, fontWeight: '600', marginTop: 24, marginBottom: 8 },
  filterRow: { flexDirection: 'row', gap: 8 },
  filterButton: { flex: 1, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#CCDAD9', alignItems: 'center', justifyContent: 'center' },
  filterSelected: { backgroundColor: '#DFF2ED', borderColor: '#146C73' },
  filterText: { color: '#19323A', fontSize: 14 },
  categoryFilter: { marginTop: 8, minHeight: 48, borderRadius: 10, borderWidth: 1, borderColor: '#CCDAD9', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filterList: { maxHeight: 200, backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: '#CCDAD9', marginTop: 4 },
  filterOption: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  error: { color: '#B4234C', marginTop: 12 },
  success: { color: '#146C73', marginTop: 12 },
  listStatus: { marginTop: 24, color: '#435351' },
  retry: { minHeight: 48, justifyContent: 'center' },
  retryText: { color: '#146C73', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  details: { flex: 1 },
  cardTitle: { color: '#19323A', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  amount: { fontSize: 16, fontWeight: '700' },
});
