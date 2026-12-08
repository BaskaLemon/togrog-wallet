import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  testID,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const inactive = disabled || loading;
  const bg =
    variant === 'primary'
      ? 'bg-brand-700 active:bg-brand-600'
      : variant === 'danger'
        ? 'bg-red-600 active:bg-red-500'
        : 'bg-white border border-stone-300 active:bg-stone-100';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      testID={testID}
      className={`h-12 flex-row items-center justify-center rounded-xl px-4 ${bg} ${inactive ? 'opacity-50' : ''}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' ? '#065f46' : '#fff'} />
      ) : (
        <Text className={`text-base font-semibold ${variant === 'secondary' ? 'text-stone-800' : 'text-white'}`}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  ...input
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  return (
    <View className="gap-1.5">
      <Text className="text-sm font-medium text-stone-700">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#a8a29e"
        className={`h-12 rounded-xl border bg-white px-3.5 text-base text-stone-900 ${error ? 'border-red-500' : 'border-stone-300'}`}
        {...input}
      />
      {error ? (
        <Text accessibilityRole="alert" className="text-sm text-red-600">
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-sm text-stone-500">{hint}</Text>
      ) : null}
    </View>
  );
}

export function Banner({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      className={`rounded-xl px-4 py-3 ${tone === 'error' ? 'bg-red-50' : 'bg-brand-50'}`}
    >
      <Text className={`text-sm ${tone === 'error' ? 'text-red-700' : 'text-brand-700'}`}>{children}</Text>
    </View>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-2xl border border-stone-200 bg-white p-5 ${className}`}>{children}</View>;
}
