import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, Field } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function RegisterScreen() {
  const { register } = useSession();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    if (form.fullName.trim().length < 2) return setError('Enter your full name');
    if (form.phone && !/^\d{8}$/.test(form.phone)) return setError('Phone must be 8 digits');
    if (form.password.length < 10) return setError('Password must be at least 10 characters');
    setBusy(true);
    setError(null);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone || undefined,
        password: form.password,
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-stone-50">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="gap-5 p-6" keyboardShouldPersistTaps="handled">
          <Text className="text-2xl font-bold text-stone-900">Open a wallet</Text>
          {error && <Banner tone="error">{error}</Banner>}
          <Field label="Full name" value={form.fullName} onChangeText={set('fullName')} autoComplete="name" textContentType="name" />
          <Field label="Email" value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Phone (optional)" hint="8 digits, so friends can pay you by phone" value={form.phone} onChangeText={set('phone')} keyboardType="number-pad" maxLength={8} />
          <Field label="Password" hint="At least 10 characters" value={form.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" textContentType="newPassword" />
          <Button title="Create wallet" onPress={submit} loading={busy} />
          <Text className="text-center text-stone-600">
            Already have one?{' '}
            <Link href="/" className="font-semibold text-ink underline">
              Sign in
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
