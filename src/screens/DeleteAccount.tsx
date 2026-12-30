import { useErrorAlert } from '../loading/useErrorAlert';
import { useState } from 'react';
import { Alert, Keyboard, Pressable, Text, View } from 'react-native';
import { deleteAccount } from '../services/apiClient';
import { usePalette } from '../theme/ThemeProvider';
import { ProfileAction } from './ProfileAction';

import { providerCredential, type Provider } from '../services/socialSignIn';

// Require a matching credential and a separate confirmation before erasing an account.
export function DeleteAccount({ provider, client }: { provider?: Provider; client?: string | null }) {
  const { text } = usePalette();
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState('');
  useErrorAlert(error);
  const [busy, setBusy] = useState(false);

  // Discard private input when closing the panel.
  function cancel() {
    setError('');
    setExpanded(false);
  }

  // A successful deletion resets navigation through the root session boundary.
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (!provider) throw new Error('Contact support to verify your account.');
      const token = await providerCredential(provider, client);
      if (!token) return;
      await deleteAccount(token);
      Alert.alert('Account deleted', 'Your Mint Stories account has been removed.');
    } catch {
      setError(provider ? 'Verify the same account and try again.' : 'Contact support to verify your account.');
    } finally { setBusy(false); }
  }

  // Make it safe to back out before provider verification.
  function confirm() {
    Keyboard.dismiss();
    Alert.alert('Permanently delete your account?', 'This cannot be undone. You will be signed out on all devices.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete permanently', style: 'destructive', onPress: () => void remove() },
    ]);
  }

  if (!expanded) return <Pressable accessibilityRole="button" onPress={() => setExpanded(true)}
    style={{ alignItems: 'center', padding: 16 }}>
    <Text style={{ color: text, fontWeight: '700', textDecorationLine: 'underline' }}>Delete account</Text>
  </Pressable>;

  return <View style={{ gap: 14, borderWidth: 1, borderColor: text + '44', borderRadius: 16, padding: 16 }}>
    <Text accessibilityRole="header" style={{ color: text, fontSize: 19, fontWeight: '800' }}>Delete account</Text>
    <Text style={{ color: text, lineHeight: 21 }}>Your profile, watch history, saved shows and likes will be deleted. You will lose your balance, unlocked episodes and remaining VIP access.</Text>
    <Text style={{ color: text, lineHeight: 21 }}>We retain coded records of your verified sign-in details and app installation to prevent repeat welcome offers. Support messages and existing viewing reports remain separate.</Text>
    <ProfileAction primary title="Keep account" onPress={cancel} disabled={busy} />
    <ProfileAction title={busy ? 'Deleting...' : 'Delete account'} onPress={confirm} disabled={busy} />
  </View>;
}
