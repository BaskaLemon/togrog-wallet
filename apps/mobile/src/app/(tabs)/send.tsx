import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Banner, Button, Display, Field } from '@/components/ui';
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
  const [errors, setErrors] = useState<{ recipient?: string; amount?: string; form?: string; notice?: string }>({});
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
        // Being asked for the password is a normal step, not a failure; a wrong one is an error.
        setErrors(e.code === 'STEP_UP_REQUIRED' ? { notice: e.message } : { form: e.message });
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
        <View className="size-16 items-center justify-center rounded-full bg-saffron" importantForAccessibility="no-hide-descendants">
          <Text className="text-3xl font-bold text-ink">✓</Text>
        </View>
        <Display className="text-center text-2xl text-stone-900">
          Sent {formatMNT(result.amount)} to {name}
        </Display>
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
        {errors.notice && <Banner tone="success">{errors.notice}</Banner>}
        {step === 'form' ? (
          <>
            <Field label="Recipient" hint="Their email or 8-digit phone number" value={recipientInput} onChangeText={setRecipientInput} autoCapitalize="none" error={errors.recipient} />
            <Field label="Amount (₮)" value={amountInput} onChangeText={setAmountInput} keyboardType="number-pad" error={errors.amount} />
            <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={140} />
            <Button title="Review" variant="accent" onPress={review} loading={busy} />
          </>
        ) : (
          <>
            <View className="gap-3 rounded-3xl border border-stone-200 bg-white p-5">
              <Text className="text-xs font-semibold tracking-widest text-stone-500">YOU ARE SENDING TO</Text>
              <View className="flex-row items-center gap-3.5">
                <View className="size-12 items-center justify-center rounded-full bg-sky" importantForAccessibility="no-hide-descendants">
                  <Text className="font-bold text-white">{(name ?? '?').slice(0, 1).toUpperCase()}</Text>
                </View>
                <Display testID="recipient-name" className="flex-1 text-xl text-stone-900">
                  {name}
                </Display>
              </View>
              <Text className="rounded-xl bg-stone-50 px-3.5 py-3 text-[13px] leading-5 text-stone-800">
                Check the name. Money sent to the wrong person can&apos;t be pulled back.
              </Text>
            </View>
            <View className="gap-2 rounded-3xl bg-ink p-5">
              <Text className="text-[13px] text-ink-muted">Amount</Text>
              <Display className="text-4xl text-paper">{formatMNT(amount ?? 0)}</Display>
              {note.trim() ? <Text className="mt-1 text-[13px] text-ink-muted">Note: {note.trim()}</Text> : null}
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
            <Button title="Send" variant="accent" onPress={send} loading={busy} disabled={needsPassword && !password} />
            <Button title="Edit" variant="secondary" onPress={() => setStep('form')} disabled={busy} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
