import { Link } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, Display, Field } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function SignInScreen() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim() || !password) return setError('Enter your email and password');
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-stone-50">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
        <ScrollView contentContainerClassName="flex-grow justify-center gap-5 p-6" keyboardShouldPersistTaps="handled">
          <View className="items-center gap-3">
            <View className="size-14 items-center justify-center rounded-2xl bg-ink">
              <Text className="text-3xl font-bold text-saffron">₮</Text>
            </View>
            <Display className="text-3xl text-stone-900">Tögrög Wallet</Display>
            <Text className="text-stone-600">Sign in to send and receive money.</Text>
          </View>
          {error && <Banner tone="error">{error}</Banner>}
          <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={submit} />
          <Button title="Sign in" onPress={submit} loading={busy} testID="sign-in" />
          <Text className="text-center text-stone-600">
            New here?{' '}
            <Link href="/register" className="font-semibold text-ink underline">
              Open a wallet
            </Link>
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
