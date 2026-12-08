import { Text, View } from 'react-native';
import { formatDateTime, formatMNT } from '@/lib/money';
import type { HistoryItem } from '@/lib/types';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

export function TransactionRow({ item }: { item: HistoryItem }) {
  const topUp = item.type === 'TOP_UP';
  const incoming = item.direction === 'in';
  const title = topUp ? 'Top-up' : incoming ? `From ${item.counterparty}` : `To ${item.counterparty}`;
  const chip = topUp ? 'bg-saffron-50' : incoming ? 'bg-sky-50' : 'bg-stone-50';
  const chipText = topUp ? 'text-saffron-900' : incoming ? 'text-sky' : 'text-ink';
  return (
    <View className="flex-row items-center gap-3 py-3">
      <View className={`size-10 items-center justify-center rounded-xl ${chip}`} importantForAccessibility="no-hide-descendants">
        <Text className={`text-[13px] font-bold ${chipText}`}>{topUp ? '₮' : initials(item.counterparty)}</Text>
      </View>
      <View className="flex-1">
        <Text numberOfLines={1} className="font-semibold text-stone-900">
          {title}
        </Text>
        <Text numberOfLines={1} className="text-xs text-stone-500">
          {formatDateTime(item.createdAt)}
          {item.note ? ` · ${item.note}` : ''}
        </Text>
      </View>
      <Text className={`font-bold ${incoming ? 'text-sky' : 'text-ink'}`}>
        {incoming ? '+' : '−'}
        {formatMNT(item.amount)}
      </Text>
    </View>
  );
}
