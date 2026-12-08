import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Banner, Button, Field } from '@/components/ui';
import { useIdempotencyKey } from '@/components/use-idempotency-key';
import { ApiError } from '@/lib/api';
import { formatMNT, parseAmount } from '@/lib/money';
import { useSession } from '@/lib/session';
import type { MoveResult } from '@/lib/types';

const PRESETS = [10_000, 50_000, 100_000];

export default function TopUpScreen() {
  const { api } = useSession();
  const [key] = useIdempotencyKey();
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const amount = parseAmount(input);
    if (!amount) return setError('Enter a whole amount above zero');
    setBusy(true);
    setError(null);
    try {
      await api.request<MoveResult>('/wallet/top-ups', { method: 'POST', body: { amount, idempotencyKey: key } });
      router.back();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Connection lost. Try again; you will not be charged twice.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerClassName="gap-5 p-4" keyboardShouldPersistTaps="handled">
      {error && <Banner tone="error">{error}</Banner>}
      <View className="flex-row gap-2">
        {PRESETS.map((preset) => (
          <Pressable
            key={preset}
            accessibilityRole="button"
            onPress={() => setInput(String(preset))}
            className={`flex-1 items-center rounded-xl border py-3 ${input === String(preset) ? 'border-ink bg-ink' : 'border-stone-300 bg-white'}`}
          >
            <Text className={`font-semibold ${input === String(preset) ? 'text-paper' : 'text-stone-800'}`}>{formatMNT(preset)}</Text>
          </Pressable>
        ))}
      </View>
      <Field label="Amount (₮)" hint="Up to 1,000,000 ₮ per top-up" value={input} onChangeText={setInput} keyboardType="number-pad" />
      <Text className="rounded-xl bg-stone-100 p-3 text-xs text-stone-600">
        Demo mode: no card is charged. A real version would hand off to a payment provider here.
      </Text>
      <Button title="Add money" variant="accent" onPress={submit} loading={busy} />
    </ScrollView>
  );
}
