import { router } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { TransactionRow } from '@/components/transaction-row';
import { Banner, Button, Card } from '@/components/ui';
import { formatMNT } from '@/lib/money';
import { useSession } from '@/lib/session';
import type { HistoryItem, Page, Wallet } from '@/lib/types';
import { useApiQuery } from '@/lib/use-api-query';

export default function HomeScreen() {
  const { user } = useSession();
  const wallet = useApiQuery<Wallet>('/wallet');
  const recent = useApiQuery<Page<HistoryItem>>('/wallet/transactions', { limit: 5 });
  const refresh = async () => {
    await Promise.all([wallet.reload(), recent.reload()]);
  };
  const used = wallet.data ? Math.min(100, (wallet.data.sentToday / wallet.data.dailyLimit) * 100) : 0;

  return (
    <ScrollView
      contentContainerClassName="gap-4 p-4"
      refreshControl={<RefreshControl refreshing={wallet.loading && !!wallet.data} onRefresh={refresh} />}
    >
      <Text className="text-lg text-stone-600">Hi, {user?.fullName.split(' ')[0]}</Text>
      {wallet.error && <Banner tone="error">{wallet.error}</Banner>}

      <View className="gap-1 rounded-2xl bg-brand-900 p-6">
        <Text className="text-sm text-brand-100">Available balance</Text>
        <Text testID="balance" className="text-4xl font-bold text-white">
          {wallet.data ? formatMNT(wallet.data.balance) : '—'}
        </Text>
        {wallet.data && (
          <View className="mt-4 gap-1.5">
            <View className="flex-row justify-between">
              <Text className="text-xs text-brand-100">Sent today {formatMNT(wallet.data.sentToday)}</Text>
              <Text className="text-xs text-brand-100">Limit {formatMNT(wallet.data.dailyLimit)}</Text>
            </View>
            <View className="h-1.5 overflow-hidden rounded-full bg-white/15">
              <View className="h-full rounded-full bg-brand-300" style={{ width: `${used}%` }} />
            </View>
          </View>
        )}
      </View>

      <View className="flex-row gap-3">
        <View className="flex-1">
          <Button title="Send" onPress={() => router.push('/send')} />
        </View>
        <View className="flex-1">
          <Button title="Top up" variant="secondary" onPress={() => router.push('/top-up')} />
        </View>
      </View>

      <Card>
        <Text className="mb-1 font-semibold text-stone-900">Recent activity</Text>
        {recent.data?.items.length === 0 && (
          <Text className="py-6 text-center text-sm text-stone-500">No transactions yet. Top up to get started.</Text>
        )}
        {recent.data?.items.map((item) => <TransactionRow key={item.id} item={item} />)}
      </Card>
    </ScrollView>
  );
}
