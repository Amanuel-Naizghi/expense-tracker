import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { addBill, deleteBill, editBill, getBillPayments, getBills, payBill, type BillPayment } from '../../services/billService';
import { billSchema } from '../../schemas/bill';
import type { Bill } from '../../types/database.types';
import { useTransactionRefresh } from '../../context/transactionRefresh';

const currency = (amount: number) => new Intl.NumberFormat('en-CA', {
  style: 'currency', currency: 'CAD',
}).format(amount);

export default function BillsScreen() {
  const { notifyChange } = useTransactionRefresh();
  const [bills, setBills] = useState<Bill[]>([]);
  const [payments, setPayments] = useState<BillPayment[]>([]);
  const [working, setWorking] = useState(false);
  const workingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Bill | null>(null);
  const hasPaymentHistory = !!editing && payments.some((payment) => payment.bill_id === editing.id);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [form, setForm] = useState<{ name: string; amount: string; next_due_date: string; repeat_interval: 'once' | 'weekly' | 'monthly' | 'yearly' }>({ name: '', amount: '', next_due_date: '', repeat_interval: 'once' });
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof typeof form, string>>>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const requestRef = useRef(0);

  const loadBills = useCallback(async () => {
    // Ignore responses from a previous request or after leaving the screen.
    const request = ++requestRef.current;
    setLoading(true);
    setError('');
    try {
      const [records, paid] = await Promise.all([getBills(), getBillPayments()]);
      if (request === requestRef.current) { setBills(records); setPayments(paid); }
    } catch {
      if (request === requestRef.current) setError('Could not load bills. Please try again.');
    } finally {
      if (request === requestRef.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadBills();
    return () => { requestRef.current += 1; };
  }, [loadBills]));

  async function performBillAction(action: () => Promise<void>) {
    if (workingRef.current) return;
    workingRef.current = true;
    setWorking(true);
    try {
      await action();
      notifyChange();
      await loadBills();
    } catch {
      if (Platform.OS === 'web') window.alert('Unable to update bill. Please refresh and try again.');
      else Alert.alert('Unable to update bill', 'Please refresh and try again.');
      await loadBills();
    } finally {
      workingRef.current = false;
      setWorking(false);
    }
  }

  function confirmPayment(bill: Bill) {
    const message = `Record one ${currency(Number(bill.amount))} expense for ${bill.name}, due ${bill.next_due_date}?`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Mark bill as paid?\n\n${message}`)) void performBillAction(() => payBill(bill.id, bill.next_due_date));
      return;
    }
    Alert.alert('Mark bill as paid?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark paid', onPress: () => { void performBillAction(() => payBill(bill.id, bill.next_due_date)); } },
    ]);
  }

  function confirmDeletion(bill: Bill) {
    const message = 'This also deletes all expenses linked to this bill.';
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete bill?\n\n${message}`)) void performBillAction(() => deleteBill(bill.id));
      return;
    }
    Alert.alert('Delete bill?', message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void performBillAction(() => deleteBill(bill.id)); } },
    ]);
  }

  async function saveBill() {
    if (savingRef.current) return;
    const result = billSchema.safeParse(form);
    if (!result.success) {
      const errors: Partial<Record<keyof typeof form, string>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof typeof form;
        if (!errors[field]) errors[field] = issue.message;
      }
      setFormErrors(errors);
      return;
    }
    savingRef.current = true;
    setSaving(true);
    setSaveError('');
    try {
      if (editing) {
        await editBill(editing.id, { ...result.data, amount: Number(result.data.amount) });
      } else {
        await addBill({ ...result.data, amount: Number(result.data.amount), category_id: null });
      }
      setShowForm(false);
      notifyChange();
      void loadBills();
    } catch {
      setSaveError('Could not save the bill. Please try again.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function openForm(bill: Bill | null = null) {
    setEditing(bill);
    setForm(bill ? {
      name: bill.name,
      amount: String(bill.amount),
      next_due_date: bill.next_due_date,
      repeat_interval: bill.repeat_interval as 'once' | 'weekly' | 'monthly' | 'yearly',
    } : { name: '', amount: '', next_due_date: '', repeat_interval: 'once' });
    setFormErrors({});
    setSaveError('');
    setShowDatePicker(false);
    setShowForm(true);
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Upcoming bills</Text>
      <Text style={styles.subtitle}>Your bills, ordered by due date.</Text>
      <Pressable accessibilityRole="button" onPress={() => openForm()} style={styles.button}><Text style={styles.buttonText}>Add a bill</Text></Pressable>
      {loading ? <ActivityIndicator style={styles.status} color="#146C73" /> : error ? (
        <View>
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={loadBills} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : bills.length === 0 ? (
        <Text style={styles.status}>No bills yet.</Text>
      ) : bills.map((bill) => (
        <View key={bill.id} style={styles.card}>
          <View style={styles.details}>
            <Text style={styles.billName}>{bill.name}</Text>
            <Text style={styles.subtitle}>Due {bill.next_due_date}</Text>
            <Text style={styles.subtitle}>{bill.repeat_interval === 'once' && payments.some((payment) => payment.bill_id === bill.id && payment.due_date === bill.next_due_date) ? 'Paid' : 'Unpaid'}</Text>
            {!(bill.repeat_interval === 'once' && payments.some((payment) => payment.bill_id === bill.id && payment.due_date === bill.next_due_date)) ? (
              <Pressable accessibilityRole="button" disabled={working} onPress={() => confirmPayment(bill)} style={styles.action}>
                <Text style={styles.retryText}>Mark paid</Text>
              </Pressable>
            ) : null}
            {!(bill.repeat_interval === 'once' && payments.some((payment) => payment.bill_id === bill.id && payment.due_date === bill.next_due_date)) ? (
              <Pressable accessibilityRole="button" disabled={working} onPress={() => openForm(bill)} style={styles.action}>
                <Text style={styles.retryText}>Edit bill</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" disabled={working} onPress={() => confirmDeletion(bill)} style={styles.action}>
              <Text style={styles.deleteText}>Delete bill</Text>
            </Pressable>
          </View>
          <Text style={styles.amount}>{currency(Number(bill.amount))}</Text>
        </View>
      ))}
      <Modal visible={showForm} transparent animationType="fade" onRequestClose={() => { if (!saving) setShowForm(false); }}>
        <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView contentContainerStyle={styles.modalScroll} keyboardShouldPersistTaps="handled">
            <View style={styles.dialog} accessibilityViewIsModal>
              <Text style={styles.title}>{editing ? 'Edit bill' : 'Add a bill'}</Text>
              {editing ? <Text style={styles.subtitle}>Changes apply to this bill going forward. Existing payment expenses are unchanged.</Text> : null}
              {([
                ['name', 'Bill name', 'default'],
                ['amount', 'Amount (CAD)', 'decimal-pad'],
              ] as const).map(([field, label, keyboard]) => (
                <View key={field}>
                  <Text style={styles.label}>{label}</Text>
                  <TextInput accessibilityLabel={label} value={form[field]} editable={!saving} keyboardType={keyboard}
                    onChangeText={(value) => { setForm((previous) => ({ ...previous, [field]: value })); setFormErrors((previous) => ({ ...previous, [field]: undefined })); }}
                    style={styles.input} />
                  {formErrors[field] ? <Text accessibilityRole="alert" style={styles.error}>{formErrors[field]}</Text> : null}
                </View>
              ))}
              <Text style={styles.label}>Due date</Text>
              {Platform.OS === 'web' ? (
                <input type="date" aria-label="Due date" value={form.next_due_date} disabled={saving || hasPaymentHistory}
                  onChange={(event) => {
                    const date = event.currentTarget.value;
                    setForm((previous) => ({ ...previous, next_due_date: date }));
                    setFormErrors((previous) => ({ ...previous, next_due_date: undefined }));
                  }}
                  style={{ minHeight: 48, boxSizing: 'border-box', width: '100%', border: '1px solid #CCDAD9', borderRadius: 10, padding: '0 12px', color: '#19323A', fontSize: 16 }} />
              ) : <>
              <Pressable accessibilityRole="button" accessibilityLabel={`Due date: ${form.next_due_date || 'Select a date'}`}
                disabled={saving || hasPaymentHistory} accessibilityState={{ disabled: saving || hasPaymentHistory }} onPress={() => setShowDatePicker(true)} style={styles.dateButton}>
                <Text style={styles.repeatText}>{form.next_due_date || 'Select a date'}</Text>
              </Pressable>
              {showDatePicker ? <DateTimePicker
                value={form.next_due_date ? new Date(Number(form.next_due_date.slice(0, 4)), Number(form.next_due_date.slice(5, 7)) - 1, Number(form.next_due_date.slice(8, 10))) : new Date()}
                mode="date"
                onChange={(event, selectedDate) => {
                  if (Platform.OS === 'android') setShowDatePicker(false);
                  if (event.type === 'dismissed' || !selectedDate) return;
                  // Store a local date without converting it through UTC.
                  const year = selectedDate.getFullYear();
                  const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
                  const day = String(selectedDate.getDate()).padStart(2, '0');
                  setForm((previous) => ({ ...previous, next_due_date: `${year}-${month}-${day}` }));
                  setFormErrors((previous) => ({ ...previous, next_due_date: undefined }));
                }}
              /> : null}
              {showDatePicker && Platform.OS === 'ios' ? <Pressable accessibilityRole="button" onPress={() => setShowDatePicker(false)} style={styles.retry}><Text style={styles.retryText}>Done</Text></Pressable> : null}
              </>}
              {formErrors.next_due_date ? <Text accessibilityRole="alert" style={styles.error}>{formErrors.next_due_date}</Text> : null}
              <Text style={styles.label}>Repeat</Text>
              <View style={styles.repeatRow}>
                {(['once', 'weekly', 'monthly', 'yearly'] as const).map((interval) => (
                  <Pressable key={interval} accessibilityRole="radio" accessibilityState={{ checked: form.repeat_interval === interval, disabled: saving || hasPaymentHistory }}
                    disabled={saving || hasPaymentHistory} onPress={() => setForm((previous) => ({ ...previous, repeat_interval: interval }))}
                    style={[styles.repeatOption, form.repeat_interval === interval && styles.repeatSelected]}>
                    <Text style={styles.repeatText}>{interval.charAt(0).toUpperCase() + interval.slice(1)}</Text>
                  </Pressable>
                ))}
              </View>
              {hasPaymentHistory ? <Text style={styles.subtitle}>The schedule cannot be changed because this bill has payment history.</Text> : null}
              {saveError ? <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text> : null}
              <Pressable accessibilityRole="button" disabled={saving} onPress={saveBill} style={styles.button}>
                {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{editing ? 'Save changes' : 'Save bill'}</Text>}
              </Pressable>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => setShowForm(false)} style={styles.retry}>
                <Text style={styles.retryText}>Cancel</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8F8' },
  content: { padding: 24, paddingBottom: 40 },
  title: { color: '#19323A', fontSize: 28, fontWeight: '700', marginBottom: 8 },
  subtitle: { color: '#435351', fontSize: 16 },
  status: { marginTop: 24, color: '#435351', fontSize: 16 },
  error: { color: '#B4234C', marginTop: 24 },
  retry: { minHeight: 48, justifyContent: 'center' },
  retryText: { color: '#146C73', fontWeight: '600' },
  action: { minHeight: 48, justifyContent: 'center' },
  deleteText: { color: '#B4234C', fontWeight: '600' },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  details: { flex: 1 },
  billName: { color: '#19323A', fontSize: 16, fontWeight: '600', marginBottom: 4 },
  amount: { color: '#19323A', fontSize: 16, fontWeight: '700' },
  button: { minHeight: 48, marginTop: 20, backgroundColor: '#146C73', borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(25,50,58,0.5)' },
  modalScroll: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  dialog: { backgroundColor: '#fff', padding: 20, borderRadius: 18 },
  label: { color: '#19323A', fontWeight: '600', marginTop: 16, marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#CCDAD9', borderRadius: 10, minHeight: 48, paddingHorizontal: 12, color: '#19323A', fontSize: 16 },
  dateButton: { borderWidth: 1, borderColor: '#CCDAD9', borderRadius: 10, minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  repeatRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  repeatOption: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center', borderWidth: 1, borderColor: '#CCDAD9', borderRadius: 10 },
  repeatSelected: { backgroundColor: '#DFF2ED', borderColor: '#146C73' },
  repeatText: { color: '#19323A', fontSize: 14 },
});
