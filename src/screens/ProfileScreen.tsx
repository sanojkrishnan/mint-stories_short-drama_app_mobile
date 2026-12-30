import { useErrorAlert } from '../loading/useErrorAlert';
import { SectionBoundary } from '../loading/SectionBoundary';
import { useVip } from '../services/VipMembership';
import { VipCrown } from './VipPlans';
import { ProfileAction } from './ProfileAction';
import { ProfileShortcuts } from './ProfileShortcuts';
import { DeleteAccount } from './DeleteAccount';
import { ProfileSupport } from './ProfileSupport';
import { useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import { signIn, type Provider } from '../services/socialSignIn';
import { signOut } from '../services/apiClient';
import { ScreenHeader } from './ScreenHeader';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';


// Authenticate guests with a social provider and display the signed-in profile.
export function ProfileScreen() {
  const focused = useIsFocused();
  const { pass, profile, refresh, reloadAccount } = useVip();
  const { text, surface } = usePalette();
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState<Provider | 'refresh' | 'logout'>();
  const [message, setMessage] = useState('');
  const busy = !!pending;
  useErrorAlert(message || (!profile && pass === null && 'Could not load your profile.'), !profile ? pullProfile : undefined);

  // Keep the pending label on the action the viewer selected.
  async function run(action: NonNullable<typeof pending>) {
    if (busy) return;
    setPending(action);
    setMessage('');
    try {
      if (action === 'refresh') await refresh();
      else if (action === 'logout') await signOut();
      else if (await signIn(action, profile?.googleWebClientId)) await reloadAccount();
    } catch (error) {
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally { setPending(undefined); }
  }

  // Refresh only on a user request.
  async function pullProfile() {
    if (busy) return;
    setRefreshing(true);
    try { await run('refresh'); } finally { setRefreshing(false); }
  }

  return <View style={{ flex: 1, backgroundColor: surface }}>
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1 }}>
    <ScreenHeader title="Profile" balance={profile?.coins ?? null} />
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullProfile} />} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 16, gap: 16 }}>
      {profile && <View style={{ backgroundColor: colors.primary + '14', padding: 24,
        borderRadius: 24, gap: 8, alignItems: 'center' }}>
        <View>
        <Text style={{ color: colors.background, backgroundColor: colors.primary, fontSize: 30,
          width: 70, lineHeight: 70, textAlign: 'center', borderRadius: 35, fontWeight: '800' }}>
          {profile.type === 'guest' ? 'G' : (profile.displayName || profile.email || 'M').charAt(0).toUpperCase()}
        </Text>
        {pass && <View style={{ position: 'absolute', top: -3, right: -4 }}><VipCrown /></View>}
        </View>
        <Text style={{ color: text, textAlign: 'center', fontSize: 22, fontWeight: '800' }}>{profile.type === 'guest' ? 'Guest' : profile.displayName || 'Member'}</Text>
        <Text selectable style={{ color: text, textAlign: 'center' }}>{profile.type === 'guest' ? 'Guest ID ' + profile.id : profile.email || profile.phone || 'Facebook'}</Text>
      </View>}
      {pass === null && profile && <SectionBoundary label="account shortcuts"><ProfileShortcuts /></SectionBoundary>}
      {profile?.type === 'guest' && <View style={{ gap: 12 }}>
        <ProfileAction primary title={pending === 'google' ? 'Connecting...' : 'Sign in with Google'}
          locked={busy} onPress={() => run('google')} />
        <ProfileAction title={pending === 'facebook' ? 'Connecting...' : 'Sign in with Facebook'}
          locked={busy} onPress={() => run('facebook')} />
      </View>}
      {profile?.type === 'registered' && <ProfileAction title="Sign out" locked={busy}
        onPress={() => Alert.alert('Sign out?', 'You will continue as a guest.', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Sign out', onPress: () => void run('logout') },
        ])} />}
      {!profile && <Pressable disabled={busy || pass === undefined} onPress={() => run('refresh')}>
        <Text style={{ color: text }}>{busy || pass === undefined ? 'Loading profile...' : (message || 'Could not load profile.') + ' Tap to retry.'}</Text>
      </Pressable>}
      <SectionBoundary label="support"><ProfileSupport /></SectionBoundary>
      {focused && profile?.type === 'registered' && <SectionBoundary label="account deletion"><DeleteAccount provider={profile.provider} client={profile.googleWebClientId} /></SectionBoundary>}
    </ScrollView>
    </SafeAreaView>
  </View>;
}
