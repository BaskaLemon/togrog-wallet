import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Text, View } from 'react-native';
import { TransactionRow } from '@/components/transaction-row';
import { Banner } from '@/components/ui';
import { ApiError } from '@/lib/api';
import { useSession } from '@/lib/session';
import type { HistoryItem, Page } from '@/lib/types';

export default function HistoryScreen() {
  const { api } = useSession();
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (from: string | null) => {
      const page = await api.request<Page<HistoryItem>>('/wallet/transactions', {
        query: { limit: 20, cursor: from ?? undefined },
      });
      setItems((prev) => (from ? [...prev, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setError(null);
    },
    [api],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await load(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not reach the server');
    } finally {
      setRefreshing(false);
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const more = async () => {
    if (!cursor || loading) return;
    setLoading(true);
    try {
      await load(cursor);
    } finally {
      setLoading(false);
    }
  };

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <TransactionRow item={item} />}
      contentContainerClassName="px-4"
      ItemSeparatorComponent={() => <View className="h-px bg-stone-100" />}
      onRefresh={refresh}
      refreshing={refreshing}
      onEndReached={more}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={error ? <View className="pt-4"><Banner tone="error">{error}</Banner></View> : undefined}
      ListEmptyComponent={!refreshing ? <Text className="py-10 text-center text-stone-500">No transactions yet</Text> : undefined}
      ListFooterComponent={loading ? <ActivityIndicator className="py-4" /> : undefined}
    />
  );
}
