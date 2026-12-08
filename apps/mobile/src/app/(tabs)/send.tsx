import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Banner, Button, Field } from '@/components/ui';
import { useIdempotencyKey } from '@/components/use-idempotency-key';
import { ApiError } from '@/lib/api';
import { formatMNT, parseAmount, parseRecipient } from '@/lib/money';
import { useSession } from '@/lib/session';
import type { MoveResult } from '@/lib/types';

type Step = 'form' | 'confirm' | 'done';

export default function SendScreen() {
  const { api } = useSession();
  const [key, renewKey] = useIdempotencyKey();
  const [step, setStep] = useState<Step>('form');
  const [recipientInput, setRecipientInput] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ recipient?: string; amount?: string; form?: string }>({});
  // Large transfers need the password again. The API says so (STEP_UP_REQUIRED) and we ask for it here.
  const [needsPassword, setNeedsPassword] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MoveResult | null>(null);

  const recipient = parseRecipient(recipientInput);
  const amount = parseAmount(amountInput);

  const review = async () => {
    const next = {
      recipient: recipient ? undefined : 'Enter an email or an 8-digit phone number',
      amount: amount ? undefined : 'Enter a whole amount above zero',
    };
    setErrors(next);
    if (!recipient || !amount) return;
    setBusy(true);
    try {
      const query = 'toEmail' in recipient ? { email: recipient.toEmail } : { phone: recipient.toPhone };
      const found = await api.request<{ name: string }>('/wallet/recipient', { query });
      setName(found.name);
      setStep('confirm');
    } catch (e) {
      setErrors({
        recipient: e instanceof ApiError && e.status === 404 ? 'No Tögrög wallet uses that email or phone' : undefined,
        form: e instanceof ApiError && e.status !== 404 ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const send = async () => {
    if (!recipient || !amount) return;
    setBusy(true);
    try {
      const res = await api.request<MoveResult>('/wallet/transfers', {
        method: 'POST',
        body: { ...recipient, amount, note: note.trim() || undefined, ...(password ? { password } : {}), idempotencyKey: key },
      });
      setPassword('');
      setResult(res);
      setStep('done');
    } catch (e) {
      if (e instanceof ApiError && (e.code === 'STEP_UP_REQUIRED' || e.code === 'STEP_UP_FAILED')) {
        setNeedsPassword(true);
        setPassword('');
        setErrors({ form: e.message });
        return;
      }
      // Keep the same key: if the request actually went through, retrying returns it instead of paying twice.
      setErrors({ form: e instanceof ApiError ? e.message : 'Connection lost. Tap Send again; you will not be charged twice.' });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    renewKey();
    setStep('form');
    setRecipientInput('');
    setAmountInput('');
    setNote('');
    setName(null);
    setErrors({});
    setResult(null);
    setNeedsPassword(false);
    setPassword('');
  };

  if (step === 'done' && result) {
    return (
      <View className="flex-1 items-center justify-center gap-4 p-6">
        <View className="size-16 items-center justify-center rounded-full bg-brand-50">
          <Text className="text-3xl text-brand-700">✓</Text>
        </View>
        <Text className="text-xl font-semibold text-stone-900">
          Sent {formatMNT(result.amount)} to {name}
        </Text>
        {result.balance !== null && <Text className="text-stone-600">New balance {formatMNT(result.balance)}</Text>}
        <View className="w-full">
          <Button title="Send another payment" variant="secondary" onPress={reset} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1">
      <ScrollView contentContainerClassName="gap-5 p-4" keyboardShouldPersistTaps="handled">
        {errors.form && <Banner tone="error">{errors.form}</Banner>}
        {step === 'form' ? (
          <>
            <Field label="Recipient" hint="Their email or 8-digit phone number" value={recipientInput} onChangeText={setRecipientInput} autoCapitalize="none" error={errors.recipient} />
            <Field label="Amount (₮)" value={amountInput} onChangeText={setAmountInput} keyboardType="number-pad" error={errors.amount} />
            <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={140} />
            <Button title="Review" onPress={review} loading={busy} />
          </>
        ) : (
          <>
            <View className="gap-1 rounded-2xl bg-white p-5">
              <Text className="text-sm text-stone-500">You are sending</Text>
              <Text className="text-3xl font-bold text-stone-900">{formatMNT(amount ?? 0)}</Text>
              <Text className="mt-2 text-sm text-stone-500">to</Text>
              <Text testID="recipient-name" className="text-lg font-semibold text-stone-900">
                {name}
              </Text>
              {note.trim() ? <Text className="mt-2 text-stone-600">“{note.trim()}”</Text> : null}
            </View>
            {needsPassword && (
              <Field
                label="Your password"
                hint="Needed for large payments, so nobody else can empty your wallet"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
              />
            )}
            <Button title="Send" onPress={send} loading={busy} disabled={needsPassword && !password} />
            <Button title="Edit" variant="secondary" onPress={() => setStep('form')} disabled={busy} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
