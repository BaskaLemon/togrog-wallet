import { Text, View } from 'react-native';
import { formatDateTime, formatMNT } from '@/lib/money';
import type { HistoryItem } from '@/lib/types';

export function TransactionRow({ item }: { item: HistoryItem }) {
  const incoming = item.direction === 'in';
  const title = item.type === 'TOP_UP' ? 'Top-up' : incoming ? `From ${item.counterparty}` : `To ${item.counterparty}`;
  return (
    <View className="flex-row items-center justify-between gap-4 py-3">
      <View className="flex-1">
        <Text numberOfLines={1} className="font-medium text-stone-900">
          {title}
        </Text>
        <Text numberOfLines={1} className="text-sm text-stone-500">
          {formatDateTime(item.createdAt)}
          {item.note ? ` · ${item.note}` : ''}
        </Text>
      </View>
      <Text className={`font-semibold ${incoming ? 'text-brand-700' : 'text-stone-900'}`}>
        {incoming ? '+' : '−'}
        {formatMNT(item.amount)}
      </Text>
    </View>
  );
}
