import { useEffect, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { transactionSchema, type TransactionFormValues } from '../schemas/transaction';
import type { Category } from '../types/database.types';

type Props = {
  visible: boolean;
  // The parent supplies categories and decides what happens on save or cancel.
  categories: Category[];
  saving: boolean;
  saveError: string;
  onCancel: () => void;
  onSave: (values: TransactionFormValues) => void;
  onAddCategory: (name: string, type: TransactionFormValues['type']) => Promise<Category>;
  initialTransaction?: import('../types/database.types').Transaction | null;
  linkedBill?: boolean;
  onDelete?: () => void;
};

type FieldErrors = Partial<Record<keyof TransactionFormValues, string>>;

function today() {
  // Use the device's local date rather than UTC, which can represent a different day.
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function initialValues(): TransactionFormValues {
  return { type: 'expense', amount: '', category_id: '', transaction_date: today(), note: '' };
}

export default function TransactionDialog({ visible, categories, saving, saveError, onCancel, onSave, onAddCategory, initialTransaction, linkedBill = false, onDelete }: Props) {
  const [values, setValues] = useState<TransactionFormValues>(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [addingCategory, setAddingCategory] = useState(false);
  const [categoryName, setCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [categorySaving, setCategorySaving] = useState(false);
  const categorySavingRef = useRef(false);
  const amountRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Unclassified categories are excluded until their type is set in the database.
  const availableCategories = categories.filter((category) =>
    category.category_type === values.type || category.category_type === 'both'
  );
  const selectedCategory = availableCategories.find((category) => category.id === values.category_id);

  // Each new opening starts a fresh entry; cancelling never saves it.
  useEffect(() => {
    if (visible) {
      setValues(initialTransaction ? {
        type: initialTransaction.type.toLowerCase() === 'income' ? 'income' : 'expense',
        amount: String(initialTransaction.amount),
        category_id: initialTransaction.category_id ?? '',
        transaction_date: initialTransaction.transaction_date,
        note: initialTransaction.note ?? '',
      } : initialValues());
      setErrors({});
      setCategoryOpen(false);
      setShowDatePicker(false);
      setAddingCategory(false);
      setCategoryName('');
      setCategoryError('');
    }
  }, [visible, initialTransaction]);

  function update<K extends keyof TransactionFormValues>(field: K, value: TransactionFormValues[K]) {
    setValues((previous) => ({ ...previous, [field]: value }));
    // Clear only the error for the field the user is correcting.
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function changeType(type: TransactionFormValues['type']) {
    setValues((previous) => {
      const selected = categories.find((category) => category.id === previous.category_id);
      const compatible = selected && (selected.category_type === type || selected.category_type === 'both');
      return { ...previous, type, category_id: compatible ? previous.category_id : '' };
    });
    setErrors((previous) => ({ ...previous, type: undefined, category_id: undefined }));
    setCategoryOpen(false);
    setAddingCategory(false);
    setCategoryError('');
  }

  async function createCategory() {
    const name = categoryName.trim();
    if (!name) { setCategoryError('Enter a category name.'); return; }
    if (categories.some((category) => category.name.trim().toLowerCase() === name.toLowerCase())) {
      setCategoryError('A category with this name already exists.');
      return;
    }
    if (categorySavingRef.current) return;
    categorySavingRef.current = true;
    setCategorySaving(true);
    setCategoryError('');
    try {
      const created = await onAddCategory(name, values.type);
      update('category_id', created.id);
      setAddingCategory(false);
      setCategoryName('');
    } catch {
      setCategoryError('Could not add the category. Please try again.');
    } finally {
      categorySavingRef.current = false;
      setCategorySaving(false);
    }
  }

  function save() {
    const result = transactionSchema.safeParse(values);
    if (!result.success) {
      const nextErrors: FieldErrors = {};
      // Keep the first message for each field so it can be displayed beside the input.
      for (const issue of result.error.issues) {
        const field = issue.path[0] as keyof TransactionFormValues;
        if (!nextErrors[field]) nextErrors[field] = issue.message;
      }
      setErrors(nextErrors);
      // Phase 2 specifies that an invalid amount should receive focus.
      if (nextErrors.amount) amountRef.current?.focus();
      return;
    }
    if (!availableCategories.some((category) => category.id === result.data.category_id)) {
      setErrors({ category_id: 'Select a category for this transaction type.' });
      return;
    }
    setErrors({});
    // Pass validated values to the parent; the dialog does not write to Supabase.
    onSave(result.data);
  }

  return (
    // Android Back follows the same no-save path as Cancel.
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => { if (!saving && !categorySaving) onCancel(); }}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.dialog} accessibilityViewIsModal>
            <Text style={styles.title}>{initialTransaction ? 'Edit transaction' : 'Add transaction'}</Text>
            {linkedBill ? <Text style={styles.supporting}>This expense is linked to a bill. Delete it to reopen the bill; editing is unavailable.</Text> : null}
            <View style={styles.typeRow}>
              {(['expense', 'income'] as const).map((type) => (
                <Pressable key={type} disabled={saving || categorySaving || linkedBill} accessibilityRole="radio" accessibilityState={{ checked: values.type === type, disabled: saving || categorySaving || linkedBill }}
                  onPress={() => changeType(type)} style={[styles.typeButton, values.type === type && (type === 'expense' ? styles.expenseSelected : styles.selected)]}>
                  <Text style={[styles.typeText, values.type === type && type === 'expense' && styles.expenseText]}>{type === 'expense' ? 'Expense' : 'Income'}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Amount (CAD)</Text>
            <TextInput ref={amountRef} accessibilityLabel="Amount in Canadian dollars" keyboardType="decimal-pad"
              editable={!saving && !linkedBill} value={values.amount} onChangeText={(value) => update('amount', value)} placeholder="0.00"
              style={[styles.input, errors.amount && styles.invalid]} />
            {errors.amount ? <Text accessibilityRole="alert" style={styles.error}>{errors.amount}</Text> : null}

            <Text style={styles.label}>Category</Text>
            {availableCategories.length ? (
              <View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Category: ${selectedCategory?.name ?? 'Select a category'}`}
                  accessibilityState={{ expanded: categoryOpen, disabled: saving || linkedBill }} disabled={saving || linkedBill}
                  onPress={() => setCategoryOpen((open) => !open)} style={[styles.categorySelector, errors.category_id && styles.invalid]}>
                  <Text style={styles.categoryText}>{selectedCategory?.name ?? 'Select a category'}</Text>
                  <Text style={styles.categoryText}>{categoryOpen ? '▲' : '▼'}</Text>
                </Pressable>
                {categoryOpen ? (
                  <ScrollView style={styles.categoryList} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                    {availableCategories.map((category) => (
                      <Pressable key={category.id} disabled={saving} accessibilityRole="radio"
                        accessibilityState={{ checked: values.category_id === category.id, disabled: saving }}
                        onPress={() => { update('category_id', category.id); setCategoryOpen(false); }}
                        style={[styles.categoryOption, values.category_id === category.id && styles.selected]}>
                        <Text style={styles.categoryText}>{category.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                ) : null}
              </View>
            ) : <Text style={styles.supporting}>No {values.type} categories available. A category is needed before you can save.</Text>}
            {errors.category_id ? <Text accessibilityRole="alert" style={styles.error}>{errors.category_id}</Text> : null}
            {addingCategory ? (
              <View>
                <Text style={styles.label}>New {values.type} category</Text>
                <TextInput accessibilityLabel="New category name" value={categoryName} editable={!saving && !categorySaving}
                  onChangeText={(value) => { setCategoryName(value); setCategoryError(''); }}
                  placeholder="Category name" style={styles.input} />
                {categoryError ? <Text accessibilityRole="alert" style={styles.error}>{categoryError}</Text> : null}
                <Text style={styles.supporting}>Adding a category saves it to your account immediately.</Text>
                <Pressable accessibilityRole="button" disabled={saving || categorySaving} onPress={createCategory} style={styles.categoryAction}>
                  {categorySaving ? <ActivityIndicator color="#146C73" /> : <Text style={styles.typeText}>Save category</Text>}
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving || categorySaving} onPress={() => { setAddingCategory(false); setCategoryError(''); }} style={styles.categoryAction}>
                  <Text style={styles.cancelText}>Cancel category</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable accessibilityRole="button" disabled={saving || linkedBill} onPress={() => { setAddingCategory(true); setCategoryOpen(false); }} style={styles.categoryAction}>
                <Text style={styles.typeText}>+ Add category</Text>
              </Pressable>
            )}

            <Text style={styles.label}>Date</Text>
            {Platform.OS === 'web' ? (
              <input type="date" aria-label="Date" value={values.transaction_date} disabled={saving || linkedBill}
                onChange={(event) => update('transaction_date', event.currentTarget.value)}
                style={{ minHeight: 48, boxSizing: 'border-box', width: '100%', border: `1px solid ${errors.transaction_date ? '#B4234C' : '#CCDAD9'}`, borderRadius: 10, padding: '0 12px', color: '#19323A', fontSize: 16 }} />
            ) : <>
            <Pressable accessibilityRole="button" accessibilityLabel={`Date: ${values.transaction_date}`}
              accessibilityState={{ disabled: saving || linkedBill }} disabled={saving || linkedBill}
              onPress={() => setShowDatePicker(true)} style={[styles.dateButton, errors.transaction_date && styles.invalid]}>
              <Text style={styles.categoryText}>{values.transaction_date}</Text>
            </Pressable>
            {showDatePicker ? <DateTimePicker
              value={new Date(Number(values.transaction_date.slice(0, 4)), Number(values.transaction_date.slice(5, 7)) - 1, Number(values.transaction_date.slice(8, 10)))}
              mode="date"
              onChange={(event, selectedDate) => {
                if (Platform.OS === 'android') setShowDatePicker(false);
                if (event.type === 'dismissed' || !selectedDate) return;
                // Keep the selected calendar day in local time, without a UTC conversion.
                const year = selectedDate.getFullYear();
                const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
                const day = String(selectedDate.getDate()).padStart(2, '0');
                update('transaction_date', `${year}-${month}-${day}`);
              }}
            /> : null}
            {showDatePicker && Platform.OS === 'ios' ? <Pressable accessibilityRole="button" onPress={() => setShowDatePicker(false)} style={styles.cancel}><Text style={styles.cancelText}>Done</Text></Pressable> : null}
            </>}
            {errors.transaction_date ? <Text accessibilityRole="alert" style={styles.error}>{errors.transaction_date}</Text> : null}

            <Text style={styles.label}>Note (optional)</Text>
            <TextInput editable={!saving && !linkedBill} accessibilityLabel="Note, optional" value={values.note} onChangeText={(value) => update('note', value)}
              placeholder="Add a note" style={styles.input} />

            {saveError ? <Text accessibilityRole="alert" style={styles.error}>{saveError}</Text> : null}
            {!linkedBill ? <Pressable accessibilityRole="button" disabled={saving || categorySaving} onPress={save} style={[styles.save, values.type === 'expense' && styles.expenseSave]}>
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>{initialTransaction ? 'Save changes' : 'Save transaction'}</Text>}
            </Pressable> : null}
            {initialTransaction && onDelete ? <Pressable accessibilityRole="button" disabled={saving || categorySaving} onPress={onDelete} style={styles.cancel}><Text style={styles.error}>Delete transaction</Text></Pressable> : null}
            <Pressable accessibilityRole="button" disabled={saving || categorySaving} onPress={onCancel} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(25, 50, 58, 0.5)' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  dialog: { backgroundColor: '#fff', borderRadius: 18, padding: 20 },
  title: { color: '#19323A', fontSize: 28, fontWeight: '700', marginBottom: 16 },
  typeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  typeButton: { flex: 1, minHeight: 48, borderRadius: 10, backgroundColor: '#F0F5F4', justifyContent: 'center', alignItems: 'center' },
  selected: { backgroundColor: '#DFF2ED', borderColor: '#146C73', borderWidth: 1 },
  expenseSelected: { backgroundColor: '#FCE8EC', borderColor: '#A52C48', borderWidth: 1 },
  expenseText: { color: '#92223C' },
  typeText: { color: '#146C73', fontSize: 16, fontWeight: '600' },
  label: { color: '#19323A', fontSize: 14, fontWeight: '600', marginTop: 16, marginBottom: 8 },
  input: { borderColor: '#CCDAD9', borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12, fontSize: 16, color: '#19323A' },
  dateButton: { borderColor: '#CCDAD9', borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  invalid: { borderColor: '#B4234C' },
  error: { color: '#B4234C', marginTop: 6 },
  categorySelector: { minHeight: 48, borderWidth: 1, borderColor: '#CCDAD9', borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  categoryList: { maxHeight: 200, borderWidth: 1, borderColor: '#CCDAD9', borderRadius: 10, marginTop: 4 },
  categoryOption: { minHeight: 48, paddingHorizontal: 12, justifyContent: 'center' },
  categoryText: { color: '#19323A', fontSize: 14 },
  categoryAction: { minHeight: 48, justifyContent: 'center' },
  supporting: { color: '#5E7377', fontSize: 14 },
  save: { backgroundColor: '#146C73', minHeight: 48, borderRadius: 10, marginTop: 24, alignItems: 'center', justifyContent: 'center' },
  expenseSave: { backgroundColor: '#A52C48' },
  saveText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  cancel: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  cancelText: { color: '#5E7377', fontSize: 16, fontWeight: '600' },
});
