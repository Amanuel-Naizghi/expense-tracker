import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import TransactionDialog from './TransactionDialog';
import { addCategory, getCategories } from '../services/categoryService';
import { addTransaction } from '../services/transactionService';
import type { Category } from '../types/database.types';
import type { TransactionFormValues } from '../schemas/transaction';

export default function GlobalTransactionAction({ onSaved, label }: { onSaved: () => void; label?: string }) {
  const [visible, setVisible] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const busyRef = useRef(false);

  async function open() {
    if (busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    try {
      setCategories(await getCategories());
      setSaveError('');
      setVisible(true);
    } catch {
      Alert.alert('Unable to load categories', 'Please try again.');
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  }

  async function save(values: TransactionFormValues) {
    if (busyRef.current) return;
    busyRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      await addTransaction({ type: values.type, amount: Number(values.amount), category_id: values.category_id, transaction_date: values.transaction_date, note: values.note || null });
      setVisible(false);
      onSaved();
    } catch {
      setSaveError('Could not save the transaction. Please try again.');
    } finally {
      setSaving(false);
      busyRef.current = false;
    }
  }

  async function createCategory(name: string, type: TransactionFormValues['type']) {
    const category = await addCategory(name, type);
    setCategories((previous) => [...previous, category].sort((a, b) => a.name.localeCompare(b.name)));
    return category;
  }

  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Add transaction" disabled={loading} onPress={open}
      style={label ? { minHeight: 48, justifyContent: 'center' } : { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>
      {loading ? <ActivityIndicator color="#007F7A" /> : label ? <Text style={{ color: '#008577', fontWeight: '600' }}>{label}</Text> : <Ionicons name="add" size={28} color="#007F7A" />}
    </Pressable>
    <TransactionDialog visible={visible} categories={categories} saving={saving} saveError={saveError}
      onCancel={() => setVisible(false)} onSave={save} onAddCategory={createCategory} />
  </>;
}
