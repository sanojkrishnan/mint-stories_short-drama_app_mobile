import { Pressable, Text, View } from 'react-native';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { MintCoinLoader } from '../loading/MintCoinLoader';
import type { Task } from '../services/rewards';

// Share touch feedback and sizing across sign-in, tasks and refresh.
export function RewardButton({ claim, title, onPress, disabled, secondary, pending, locked }: {
  claim?: boolean; title: string; onPress: () => void; disabled?: boolean; secondary?: boolean; pending?: boolean; locked?: boolean;
}) {
  const { text } = usePalette();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || locked, busy: pending }} disabled={disabled || locked}
    onPress={onPress} style={({ pressed }) => ({
      flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, minHeight: 54,
      borderRadius: 18, paddingHorizontal: 14, alignSelf: 'stretch', opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
      borderWidth: claim ? 1 : 0, borderColor: colors.primary + '55',
      backgroundColor: claim ? colors.background : secondary ? colors.primary + '14' : colors.primary,
    })}>
    {pending && <MintCoinLoader compact />}
    <Text style={{ color: claim ? colors.ink : secondary ? text : colors.background, fontSize: 16, fontWeight: '800',
      flexShrink: 1, textAlign: 'center' }}>{title}</Text>
    {!claim && !secondary && !pending && <Text style={{ color: colors.background, fontSize: 23 }}>{'\u2192'}</Text>}
  </Pressable>;
}

// Use one action per eligible task.
export function TaskCard({ cooldown, claim, task, busy, pending, submit }: {
  cooldown: number; claim: boolean; task: Task; busy: boolean; pending: boolean; submit: () => Promise<void>;
}) {
  const { text } = usePalette();
  return <View style={{ gap: 12, borderRadius: 16, backgroundColor: colors.primary + '18', padding: 16 }}>
    <Text style={{ color: text, fontWeight: '700', fontSize: 17 }}>{task.title}{task.limit ? ' (' + task.count + '/' + task.limit + ')' : ''}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <MintCoin /><Text style={{ color: text, fontWeight: '700' }}>+{mintAmount(task.coins)}</Text>
    </View>
    <RewardButton disabled={!claim && task.kind === 'ad' && cooldown > 0} claim={claim} pending={pending} locked={busy} title={claim ? 'Claim' : task.kind === 'ad' ? (cooldown ? 'Watch ad in ' + cooldown + 's' : 'Watch ad') :
      task.builtin === 'share' ? 'Share with friends' :
      task.queue === 'video' ? 'Open video' : task.queue === 'subscribe' ? 'Subscribe' : task.queue === 'follow' ? 'Open channel or profile' : 'Open task'}
      onPress={submit} />
  </View>;
}
