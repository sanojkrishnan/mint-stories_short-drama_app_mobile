import Constants from 'expo-constants';
import { useVip } from '../services/VipMembership';
import { useState } from 'react';
import { Alert, Linking, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { ProfileAction } from './ProfileAction';

const options = {
  contact: { title: 'Contact us', path: 'M3 5H21V19H3ZM3 6L12 13L21 6' },
  feedback: { title: 'Send feedback', path: 'M3 4H21V17H10L5 21V17H3ZM7 9H17M7 13H13' },
};
type Kind = keyof typeof options;

// Keep both forms separate from account and password fields.
export function ProfileSupport({ reward, onSubmitted }: { reward?: number; onSubmitted?: () => void } = {}) {
  const { pass } = useVip();
  const { surface, text } = usePalette();
  const [kind, setKind] = useState<Kind>();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const contact = kind === 'contact';
  const field = { borderWidth: 1, borderColor: text + '44', color: text, padding: 14, borderRadius: 12, fontSize: 16 };

  // Clear drafts when the viewer explicitly closes a form.
  function close() {
    setKind(undefined);
    setEmail('');
    setMessage('');
    setError('');
  }

  // Retain the draft on failure and confirm only after the server saves it.
  async function submit() {
    if (busy || !kind) return;
    if (contact && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid reply email.');
    if (!message.trim()) return setError('Please write a message.');
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.post<ApiResponse<{ coinsAwarded: number }>>('/support', { kind, message: message.trim(), replyEmail: contact ? email.trim() : undefined });
      close();
      const earned = response.data.data?.coinsAwarded;
      onSubmitted?.();
      Alert.alert(contact ? 'Message sent' : 'Thank you for your feedback!',
        earned && !pass ? 'You earned ' + earned + ' Mint Coins.' : undefined);
    } catch {
      setError('Could not send your message. Check your details and try again.');
    } finally { setBusy(false); }
  }

  // The optional public review link never submits a reward claim.
  function rateApp() {
    const packageName = Constants.expoConfig?.android?.package ?? 'com.voxmint.mintstories';
    Linking.openURL('https://play.google.com/store/apps/details?id=' + encodeURIComponent(packageName))
      .catch(() => Alert.alert('Could not open Google Play.'));
  }

  // Give each support option a full-width touch target.
  function row(value: Kind) {
    return <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setKind(value); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12, opacity: pressed ? 0.6 : 1 })}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d={options[value].path} stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" fill="none" />
      </Svg>
      <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: text }}>{reward ? 'Send private feedback (+' + reward + ' Mint Coins)' : options[value].title}</Text>
      <Text style={{ color: text, fontSize: 22 }}>{'\u203a'}</Text>
    </Pressable>;
  }

  return <View style={{ borderRadius: 18, backgroundColor: colors.primary + '12' }}>
    {!reward && row('contact')}
    {row('feedback')}
    {!reward && Platform.OS === 'android' && <Pressable accessibilityRole="link" onPress={rateApp} style={{ padding: 16 }}>
      <Text style={{ color: text, fontSize: 16, fontWeight: '600' }}>Rate Mint Stories on Google Play</Text>
    </Pressable>}
    {kind && <Modal transparent animationType="fade" onRequestClose={() => { if (!busy) close(); }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.ink + 'AA' }}>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, maxHeight: '90%', backgroundColor: surface, borderRadius: 22 }}
          contentContainerStyle={{ padding: 20, gap: 14 }}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '800', color: text }}>{options[kind].title}</Text>
          {contact && <TextInput style={field} value={email} onChangeText={setEmail} editable={!busy}
            keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254}
            accessibilityLabel="Reply email" placeholder="Email for our reply" placeholderTextColor={text + '99'} />}
          <TextInput multiline maxLength={2000} textAlignVertical="top" style={[field, { minHeight: 120, maxHeight: 220 }]}
            value={message} onChangeText={setMessage} editable={!busy} accessibilityLabel="Message"
            placeholder={contact ? 'How can we help?' : 'What could we improve?'} placeholderTextColor={text + '99'} />
          <Text style={{ color: text }}>Please leave out passwords, OTPs and payment details.</Text>
          {!!error && <Text accessibilityRole="alert" style={{ color: text, fontWeight: '700' }}>{error}</Text>}
          <ProfileAction primary disabled={busy} title={busy ? 'Sending...' : 'Send'} onPress={submit} />
          <ProfileAction disabled={busy} title="Cancel" onPress={close} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>}
  </View>;
}
