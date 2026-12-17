import { useEffect, useState } from 'react';
import { useIsFocused, useNavigation, type NavigationProp } from '@react-navigation/native';
import { ScrollView, Text, TextInput, View, Pressable, Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { getWallet, watchAd, type Task, type Wallet } from '../services/rewards';
import { ThemeToggle } from '../theme/ThemeToggle';
import { usePalette } from '../theme/ThemeProvider';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { colors } from '../theme/colors';

type Profile = { type: 'guest' | 'registered'; email?: string; phone?: string; remainingPreviews: number; displayName?: string };
// Refresh available rewards and pending proof whenever the Rewards tab opens.
export function RewardsScreen() {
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
      <Text style={{ color: text, fontWeight: '800', fontSize: 28 }}>Rewards</Text><ThemeToggle />
    </View>
    {guest && <View style={{ backgroundColor: colors.primary + '12', borderRadius: 26, padding: 24,
      alignItems: 'center', gap: 14, borderWidth: 1, borderColor: colors.primary + '32' }}>
      <View style={{ backgroundColor: colors.primary + '18', borderRadius: 70, padding: 14, marginTop: 8 }}>
        <MintCoin size={90} />
      </View>
      <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1.5, color: colors.primary }}>WELCOME BONUS</Text>
      <Text style={{ fontSize: 28, fontWeight: '900', color: text, textAlign: 'center' }}>100 Mint Coins</Text>
      <Text style={{ fontSize: 16, color: text, lineHeight: 23, textAlign: 'center', marginBottom: 8 }}>
        Join Mint Stories to collect your first reward. Earn more by completing tasks and spend them on episodes.
      </Text>
      <RewardButton title="Sign in to earn rewards" onPress={() => navigation.navigate('Profile')} />
      <Text style={{ color: text, opacity: 0.75, fontSize: 13 }}>Welcome bonus for new accounts only</Text>
    </View>}
    {wallet && <>
      <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 20, gap: 6 }}>
        <Text style={{ color: colors.background, fontWeight: '600' }}>Available balance</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MintCoin size={46} />
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ flex: 1, color: colors.background,
            fontSize: 26, fontWeight: '800' }}>{mintAmount(wallet.coins)}</Text>
        </View>
        <Text style={{ color: colors.background }}>{mintAmount(wallet.price)} per episode</Text>
      </View>
      <Text style={{ color: text, fontSize: 20, fontWeight: '700' }}>Earn Mint Coins</Text>
      {wallet.tasks.length ? wallet.tasks.map(task =>
        <TaskCard key={task._id} task={task} pending={wallet.pending.includes(task._id)} busy={busy}
          submit={proof => run(task, proof)} />) : <Text style={{ color: text }}>No new tasks right now.</Text>}
    </>}
    {!!message && <Text accessibilityRole="alert" style={{ color: text }}>{message}</Text>}
    {!guest && <RewardButton title={busy ? 'Please wait...' : 'Refresh rewards'} secondary
      disabled={busy} onPress={() => run()} />}
  </ScrollView>;
}

// Share touch feedback and sizing across sign-in, tasks and refresh.
function RewardButton({ title, onPress, disabled, secondary }: {
  title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  const { text } = usePalette();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => ({
      flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, minHeight: 54,
      borderRadius: 18, paddingHorizontal: 14, alignSelf: 'stretch', opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
      backgroundColor: secondary ? colors.primary + '14' : colors.primary,
    })}>
    <Text style={{ color: secondary ? text : colors.background, fontSize: 16, fontWeight: '800',
      flexShrink: 1, textAlign: 'center' }}>{title}</Text>
    {!secondary && <Text style={{ color: colors.background, fontSize: 23 }}>{'\u2192'}</Text>}
  </Pressable>;
}

// Keep each social proof draft separate.
function TaskCard({ task, pending, busy, submit }: {
  task: Task; pending: boolean; busy: boolean; submit: (proof: string) => Promise<void>;
}) {
  const [proof, setProof] = useState('');
  const { text } = usePalette();
  return <View style={{ gap: 12, borderRadius: 16, backgroundColor: colors.primary + '18', padding: 16 }}>
    <Text style={{ color: text, fontWeight: '700', fontSize: 17 }}>{task.title}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <MintCoin /><Text style={{ color: text, fontWeight: '700' }}>+{mintAmount(task.coins)}</Text>
    </View>
    {pending ? <Text style={{ color: text }}>Awaiting review</Text> : <>
      {task.kind === 'manual' && <>
        {task.url && <RewardButton title="Open task" secondary onPress={() => Linking.openURL(task.url!)} />}
        <TextInput placeholder="Your social handle or proof" maxLength={300} value={proof} onChangeText={setProof}
          style={{ color: text, padding: 10, borderBottomWidth: 1, borderColor: text }} placeholderTextColor={text + '99'} />
      </>}
      <RewardButton disabled={busy || (task.kind === 'manual' && !proof.trim())}
        title={task.kind === 'ad' ? 'Watch ad' : 'Submit for review'} onPress={() => submit(proof)} />
    </>}
  </View>;
}
