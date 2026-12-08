import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View, type TextProps, type TextInputProps } from 'react-native';

/** Space Grotesk, for headings and amounts. Loaded in the root layout. */
export const DISPLAY_FONT = 'SpaceGrotesk_700Bold';

export function Display({ style, ...props }: TextProps) {
  return <Text {...props} style={[{ fontFamily: DISPLAY_FONT, letterSpacing: -0.5 }, style]} />;
}

const BUTTON = {
  primary: { box: 'bg-ink active:bg-ink-soft', text: 'text-paper', spinner: '#fbf8f3' },
  accent: { box: 'bg-saffron active:opacity-90', text: 'text-ink font-bold', spinner: '#101b33' },
  dark: { box: 'bg-ink-soft active:opacity-90', text: 'text-paper', spinner: '#fbf8f3' },
  secondary: { box: 'bg-white border border-stone-300 active:bg-stone-100', text: 'text-stone-800', spinner: '#101b33' },
  danger: { box: 'bg-red-700 active:bg-red-600', text: 'text-white', spinner: '#ffffff' },
} as const;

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
  variant?: keyof typeof BUTTON;
  loading?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  const inactive = disabled || loading;
  const style = BUTTON[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      onPress={onPress}
      disabled={inactive}
      testID={testID}
      className={`h-[52px] flex-row items-center justify-center rounded-2xl px-4 ${style.box} ${inactive ? 'opacity-50' : ''}`}
    >
      {loading ? (
        <ActivityIndicator color={style.spinner} />
      ) : (
        <Text className={`text-base font-semibold ${style.text}`}>{title}</Text>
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
      <Text className="text-sm font-semibold text-stone-800">{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor="#8f93a3"
        className={`h-[52px] rounded-2xl border bg-white px-4 text-base text-stone-900 ${error ? 'border-red-600' : 'border-stone-300'}`}
        {...input}
      />
      {error ? (
        <Text accessibilityRole="alert" className="text-sm text-red-700">
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-sm text-stone-600">{hint}</Text>
      ) : null}
    </View>
  );
}

export function Banner({ tone, children }: { tone: 'error' | 'success'; children: ReactNode }) {
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : 'summary'}
      className={`rounded-2xl px-4 py-3 ${tone === 'error' ? 'bg-red-50' : 'bg-sky-50'}`}
    >
      <Text className={`text-sm ${tone === 'error' ? 'text-red-800' : 'text-sky-700'}`}>{children}</Text>
    </View>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-3xl border border-stone-200 bg-white p-5 ${className}`}>{children}</View>;
}
