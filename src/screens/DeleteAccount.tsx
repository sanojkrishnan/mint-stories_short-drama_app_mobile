import { useErrorAlert } from '../loading/useErrorAlert';
import { useState } from 'react';
import { Alert, Keyboard, Pressable, Text, View } from 'react-native';
import axios from 'axios';
import { deleteAccount } from '../services/apiClient';
import { usePalette } from '../theme/ThemeProvider';
import { PasswordField } from './ProfileFields';
import { ProfileAction } from './ProfileAction';

// Require a fresh password and a separate confirmation before erasing an account.
export function DeleteAccount() {
  const { text } = usePalette();
  const [expanded, setExpanded] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  useErrorAlert(error);
  const [busy, setBusy] = useState(false);

  // Discard private input when closing the panel.
  function cancel() {
    setPassword('');
    setError('');
    setExpanded(false);
  }

  // A successful deletion resets navigation through the root session boundary.
  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteAccount(password);
      Alert.alert('Account deleted', 'Your Mint Stories account has been removed.');
    } catch (failure) {
      setPassword('');
      setError(axios.isAxiosError(failure) && failure.response?.status === 400
        ? 'Check your current password and try again.'
        : 'Could not confirm deletion. Please check your connection and try again.');
    } finally { setBusy(false); }
  }

  // Make it safe to back out even after typing a valid password.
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
    <Text style={{ color: text, lineHeight: 21 }}>Your profile, watch history, saved shows, likes and comments will be deleted. You will lose your balance, unlocked episodes and remaining VIP access.</Text>
    <Text style={{ color: text, lineHeight: 21 }}>We retain coded records of your verified sign-in details and app installation to prevent repeat welcome offers. Support messages and existing viewing reports remain separate.</Text>
    <PasswordField label="Current password" existing busy={busy} value={password} update={setPassword} error={error} />
    <ProfileAction primary title="Keep account" onPress={cancel} disabled={busy} />
    <ProfileAction title={busy ? 'Deleting...' : 'Delete account'} onPress={confirm} disabled={busy || !password} />
  </View>;
}
