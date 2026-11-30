import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { signInSchema, signUpSchema } from '../schemas/auth';
import { supabase } from '../utils/supabase';
import { setSigningUp } from '../utils/authFlow';

type Field = 'email' | 'password' | 'confirmPassword';

export default function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const isSignUp = mode === 'sign-up';
  const router = useRouter();
  const [values, setValues] = useState({ email: '', password: '', confirmPassword: '' });
  // Validation messages belong to individual fields; request errors apply to the whole form.
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field: Field, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
    setError('');
    setMessage('');
  };

  const submit = async () => {
    if (loading) return;
    setError('');
    setMessage('');
    // Validate locally before sending credentials to Supabase.
    const result = (isSignUp ? signUpSchema : signInSchema).safeParse(values);
    if (!result.success) {
      const fieldErrors: Partial<Record<Field, string>> = {};
      // Show the first validation message for each field.
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as Field;
        if (!fieldErrors[field]) fieldErrors[field] = issue.message;
      });
      setErrors(fieldErrors);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const credentials = { email: result.data.email, password: result.data.password };
      if (isSignUp) {
        setSigningUp(true);
        try {
          const { data, error: authError } = await supabase.auth.signUp(credentials);
          if (authError) throw authError;
          if (data.session) {
            // Confirmation disabled: Supabase signs the new user in automatically.
            const { error: signOutError } = await supabase.auth.signOut();
            if (signOutError) throw signOutError;
            router.replace('./sign-in');
          } else {
            setMessage('If sign-up was successful, check your email for a confirmation link before signing in.');
          }
        } finally {
          setSigningUp(false);
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword(credentials);
        if (authError) throw authError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const field = (name: Field, label: string, secure = false) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} style={[styles.input, errors[name] && styles.invalid]}
        value={values[name]} onChangeText={(value) => update(name, value)} autoCapitalize="none" autoCorrect={false}
        keyboardType={name === 'email' ? 'email-address' : 'default'}
        autoComplete={name === 'email' ? 'email' : isSignUp ? 'new-password' : 'current-password'}
        secureTextEntry={secure} editable={!loading} />
      {errors[name] ? <Text accessibilityRole="alert" style={styles.error}>{errors[name]}</Text> : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <Text style={styles.brand}>SpendAhead</Text>
        <Text style={styles.title}>{isSignUp ? 'Create an account' : 'Welcome back'}</Text>
        <Text style={styles.subtitle}>{isSignUp ? 'Start managing your money.' : 'Sign in to manage your money.'}</Text>
        <View style={styles.card}>
          {field('email', 'Email')}
          {field('password', 'Password', true)}
          {isSignUp && field('confirmPassword', 'Confirm password', true)}
          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
          <TouchableOpacity accessibilityRole="button" disabled={loading} onPress={submit} style={[styles.button, loading && styles.disabled]}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{isSignUp ? 'Sign up' : 'Sign in'}</Text>}
          </TouchableOpacity>
        </View>
        <Text style={styles.switchText}>
          {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
          <Link href={isSignUp ? './sign-in' : './sign-up'} style={styles.link}>{isSignUp ? 'Sign in' : 'Sign up'}</Link>
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F8F8' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  brand: { color: '#008577', fontSize: 18, fontWeight: '700', marginBottom: 24 },
  title: { color: '#123C35', fontSize: 28, fontWeight: '700' },
  subtitle: { color: '#64748B', fontSize: 16, marginTop: 8, marginBottom: 24 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 20 },
  field: { marginBottom: 16 },
  label: { color: '#123C35', fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { minHeight: 48, borderColor: '#CBD5D1', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, color: '#1E293B', fontSize: 16 },
  invalid: { borderColor: '#B4234C' },
  error: { color: '#B4234C', marginTop: 6, marginBottom: 8 },
  message: { color: '#00695C', marginBottom: 12 },
  button: { minHeight: 48, backgroundColor: '#008577', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  switchText: { textAlign: 'center', marginTop: 24, color: '#435351', fontSize: 14 },
  link: { color: '#007F7A', fontWeight: '700' },
});
