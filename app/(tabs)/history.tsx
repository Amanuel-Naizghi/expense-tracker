import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import TransactionDialog from '../../components/TransactionDialog';
import type { TransactionFormValues } from '../../schemas/transaction';
import { addCategory, getCategories } from '../../services/categoryService';
import { addTransaction, getTransactions } from '../../services/transactionService';
import type { Category, Transaction } from '../../types/database.types';

export default function HistoryScreen() {
  const [visible, setVisible] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const savingRef = useRef(false);
  const requestRef = useRef(0);

  const loadHistory = useCallback(async () => {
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

  useFocusEffect(useCallback(() => {
    loadHistory();
    return () => { requestRef.current += 1; };
  }, [loadHistory]));

  async function openDialog() {
    setLoadError('');
    setSaved(false);
    setLoadingCategories(true);
    try {
      const availableCategories = await getCategories();
      setCategories(availableCategories);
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
      await addTransaction({
        type: values.type,
        amount: Number(values.amount),
        category_id: values.category_id,
        transaction_date: values.transaction_date,
        note: values.note || null,
      });
      setVisible(false);
      setSaved(true);
      void loadHistory();
    } catch {
      setSaveError('Could not save the transaction. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function createCategory(name: string, type: TransactionFormValues['type']) {
    const created = await addCategory(name, type);
    setCategories((previous) => [...previous, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.title}>Transaction history</Text>
      <Text style={styles.description}>Your income and expenses, newest first.</Text>
      {saved ? <Text accessibilityRole="alert" style={styles.success}>Transaction saved.</Text> : null}
      {loadError ? <Text accessibilityRole="alert" style={styles.error}>{loadError}</Text> : null}
      <Pressable accessibilityRole="button" disabled={loadingCategories} onPress={openDialog} style={styles.button}>
        {loadingCategories ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Add transaction</Text>}
      </Pressable>
      {historyLoading ? <ActivityIndicator style={styles.listStatus} color="#146C73" /> : historyError ? (
        <View><Text accessibilityRole="alert" style={styles.error}>{historyError}</Text>
          <Pressable accessibilityRole="button" onPress={loadHistory} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable>
        </View>
      ) : transactions.length === 0 ? (
        <Text style={styles.listStatus}>No transactions yet. Add one to get started.</Text>
      ) : transactions.map((transaction) => {
        const isIncome = transaction.type.toLowerCase() === 'income';
        const category = categories.find((item) => item.id === transaction.category_id);
        return (
          <View key={transaction.id} style={styles.card}>
            <View style={styles.details}>
              <Text style={styles.cardTitle}>{transaction.note || category?.name || (isIncome ? 'Income' : 'Expense')}</Text>
              <Text style={styles.description}>{category?.name ?? 'Uncategorized'} · {transaction.transaction_date}</Text>
            </View>
            <Text style={[styles.amount, { color: isIncome ? '#146C73' : '#A52C48' }]}>
              {isIncome ? '+' : '−'}{new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(Number(transaction.amount))}
            </Text>
          </View>
        );
      })}
      </ScrollView>
      <TransactionDialog visible={visible} categories={categories} saving={saving} saveError={saveError}
        onCancel={() => setVisible(false)} onSave={saveTransaction} onAddCategory={createCategory} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8F8' },
  content: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 8, color: '#19323A' },
  description: { fontSize: 16, color: '#435351' },
  button: { minHeight: 48, backgroundColor: '#146C73', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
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
