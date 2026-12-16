import { useEffect, useState } from 'react';
import { useIsFocused, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ScrollView, Text, TextInput, View, Button, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { getWallet, watchAd, type Task, type Wallet } from '../services/rewards';
import { ThemeToggle } from '../theme/ThemeToggle';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

type Profile = { type: 'guest' | 'registered'; email?: string; phone?: string; remainingPreviews: number; displayName?: string };
// Refresh available rewards and pending proof whenever the Tasks tab opens.
export function TasksScreen() {
  const focused = useIsFocused();
  const navigation = useNavigation<NavigationProp<{ Profile: undefined }>>();
  const { text, surface } = usePalette();
  const { top } = useSafeAreaInsets();
  const [wallet, setWallet] = useState<Wallet>();
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  // Read confirmed task progress or invite a guest to sign in.
  async function run(task?: Task, proof?: string) {
    setBusy(true);
    setMessage('');
    try {
      if (!task) {
        const current = (await apiClient.get<ApiResponse<Profile>>('/me')).data.data;
        setGuest(current.type === 'guest');
        if (current.type === 'guest') return setWallet(undefined);
      } else if (task.kind === 'ad' && wallet) {
        return setWallet(await watchAd(wallet, 'task', task._id));
      } else {
        await apiClient.post('/rewards/claim', { taskId: task._id, proof });
      }
      setWallet(await getWallet());
    } catch (error) {
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally { setBusy(false); }
  }

  // Avoid replacing an active ad session when returning to the app.
  useEffect(() => { if (focused) void run(); }, [focused]);

  return <ScrollView style={{ backgroundColor: surface }} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ padding: 20, paddingTop: top + 12, gap: 16 }}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ color: text, fontWeight: '800', fontSize: 28 }}>Coin tasks</Text><ThemeToggle />
    </View>
    {guest && <>
      <Text style={{ color: text }}>Sign in to earn coins and unlock episodes.</Text>
      <Button title="Sign in" color={colors.primary} onPress={() => navigation.navigate('Profile')} />
    </>}
    {wallet && <>
      <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 20, gap: 6 }}>
        <Text style={{ color: colors.background, fontWeight: '600' }}>Available balance</Text>
        <Text style={{ color: colors.background, fontSize: 32, fontWeight: '800' }}>{wallet.coins} coins</Text>
        <Text style={{ color: colors.background }}>{wallet.price} coins per episode</Text>
      </View>
      <Text style={{ color: text, fontSize: 20, fontWeight: '700' }}>Earn coins</Text>
      {wallet.tasks.length ? wallet.tasks.map(task =>
        <TaskCard key={task._id} task={task} pending={wallet.pending.includes(task._id)} busy={busy}
          submit={proof => run(task, proof)} />) : <Text style={{ color: text }}>No new tasks right now.</Text>}
    </>}
    {!!message && <Text accessibilityRole="alert" style={{ color: text }}>{message}</Text>}
    {!guest && <Button title={busy ? 'Please wait...' : 'Refresh tasks'} color={colors.primary}
      disabled={busy} onPress={() => run()} />}
  </ScrollView>;
}

// Keep each social proof draft separate.
function TaskCard({ task, pending, busy, submit }: {
  task: Task; pending: boolean; busy: boolean; submit: (proof: string) => Promise<void>;
}) {
  const [proof, setProof] = useState('');
  const { text } = usePalette();
  return <View style={{ gap: 12, borderRadius: 16, backgroundColor: colors.primary + '18', padding: 16 }}>
    <Text style={{ color: text, fontWeight: '700' }}>{task.title} - +{task.coins} coins</Text>
    {pending ? <Text style={{ color: text }}>Awaiting review</Text> : <>
      {task.kind === 'manual' && <>
        {task.url && <Button title="Open task" color={colors.primary} onPress={() => Linking.openURL(task.url!)} />}
        <TextInput placeholder="Your social handle or proof" maxLength={300} value={proof} onChangeText={setProof}
          style={{ color: text, padding: 10, borderBottomWidth: 1, borderColor: text }} placeholderTextColor={text + '99'} />
      </>}
      <Button color={colors.primary} disabled={busy || (task.kind === 'manual' && !proof.trim())}
        title={task.kind === 'ad' ? 'Watch ad' : 'Submit for review'} onPress={() => submit(proof)} />
    </>}
  </View>;
}
