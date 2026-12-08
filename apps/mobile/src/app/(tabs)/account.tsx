import { Text, View } from 'react-native';
import { Button, Card } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function AccountScreen() {
  const { user, signOut, signOutEverywhere } = useSession();
  return (
    <View className="gap-4 p-4">
      <Card>
        <Text className="text-lg font-semibold text-stone-900">{user?.fullName}</Text>
        <Text className="text-stone-600">{user?.email}</Text>
        {user?.status === 'FROZEN' && (
          <Text className="mt-2 text-sm text-red-600">Your account is frozen. Contact support to unfreeze it.</Text>
        )}
      </Card>
      <Button title="Sign out" variant="secondary" onPress={signOut} />
      <Button title="Sign out on all devices" variant="secondary" onPress={signOutEverywhere} />
      <Text className="px-1 text-sm text-stone-600">Lost a phone or signed in somewhere public? This ends every session.</Text>
    </View>
  );
}
