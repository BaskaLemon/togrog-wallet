import { router } from 'expo-router';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { TransactionRow } from '@/components/transaction-row';
import { Banner, Button, Card, Display } from '@/components/ui';
import { formatMNT } from '@/lib/money';
import { useSession } from '@/lib/session';
import type { HistoryItem, Page, Wallet } from '@/lib/types';
import { useApiQuery } from '@/lib/use-api-query';

const number = new Intl.NumberFormat('en-US');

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
      contentContainerClassName="gap-5 p-4 pb-8"
      refreshControl={<RefreshControl refreshing={wallet.loading && !!wallet.data} onRefresh={refresh} />}
    >
      {wallet.error && <Banner tone="error">{wallet.error}</Banner>}

      <View className="gap-5 rounded-[28px] bg-ink p-5">
        <View className="flex-row items-center justify-between">
          <View>
            <Text className="text-xs text-ink-muted">Good to see you</Text>
            <Text className="font-semibold text-paper">{user?.fullName.split(' ')[0]}</Text>
          </View>
          <Text className="text-[11px] font-semibold tracking-widest text-saffron">MNT WALLET</Text>
        </View>

        <View>
          <Text className="text-[13px] text-ink-muted">Available balance</Text>
          <Display testID="balance" accessibilityLabel={wallet.data ? formatMNT(wallet.data.balance) : 'Loading'} className="mt-1 text-[40px] text-paper">
            {wallet.data ? number.format(wallet.data.balance) : '—'}
            {wallet.data ? <Text className="text-2xl font-semibold text-saffron"> ₮</Text> : null}
          </Display>
        </View>

        {wallet.data && (
          <View className="gap-2">
            <View
              className="h-1.5 overflow-hidden rounded-full bg-ink-soft"
              accessibilityRole="progressbar"
              accessibilityLabel="Daily limit used"
              accessibilityValue={{ min: 0, max: 100, now: Math.round(used) }}
            >
              <View className="h-full rounded-full bg-saffron" style={{ width: `${used}%` }} />
            </View>
            <Text className="text-xs text-ink-muted">
              {formatMNT(wallet.data.sentToday)} of {formatMNT(wallet.data.dailyLimit)} sent today
            </Text>
          </View>
        )}

        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <Button title="Send" variant="accent" onPress={() => router.push('/send')} />
          </View>
          <View className="flex-1">
            <Button title="Top up" variant="dark" onPress={() => router.push('/top-up')} />
          </View>
        </View>
      </View>

      <View className="flex-row items-baseline justify-between px-1">
        <Display className="text-lg text-stone-900">Recent</Display>
        <Text accessibilityRole="link" onPress={() => router.push('/history')} className="text-[13px] font-semibold text-ink">
          See all
        </Text>
      </View>
      <Card className="py-1">
        {recent.data?.items.length === 0 && (
          <Text className="py-6 text-center text-sm text-stone-500">No transactions yet. Top up to get started.</Text>
        )}
        {recent.data?.items.map((item) => <TransactionRow key={item.id} item={item} />)}
      </Card>
    </ScrollView>
  );
}
