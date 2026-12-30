import { ErrorStrip } from '../loading/ErrorStrip';
import { useErrorAlert } from '../loading/useErrorAlert';
import { NotificationPanel } from './NotificationPanel';
import { GooglePlayRating } from './GooglePlayRating';
import { useVip } from '../services/VipMembership';
import { useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { ProfileAction } from './ProfileAction';

const options = {
  notifications: { title: 'Notifications', path: 'M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4ZM10 21q2 2 4 0M12 2v1' },
  contact: { title: 'Contact us', path: 'M3 5H21V19H3ZM3 6L12 13L21 6' },
  feedback: { title: 'Send feedback', path: 'M3 4H21V17H10L5 21V17H3ZM7 9H17M7 13H13' },
};
type Kind = keyof typeof options;

// Keep both forms separate from account and password fields.
export function ProfileSupport() {
  const { pass, adjustCoins } = useVip();
  const { surface, text } = usePalette();
  const [kind, setKind] = useState<Kind>();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useErrorAlert(error);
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
    if (busy || !kind || kind === 'notifications') return;
    if (contact && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setError('Enter a valid reply email.');
    if (!message.trim()) return setError('Please write a message.');
    setBusy(true);
    setError('');
    try {
      const response = await apiClient.post<ApiResponse<{ coinsAwarded: number }>>('/support', { kind, message: message.trim(), replyEmail: contact ? email.trim() : undefined });
      close();
      const earned = response.data.data?.coinsAwarded;
      if (earned) adjustCoins(earned);
      Alert.alert(contact ? 'Message sent' : 'Thank you for your feedback!',
        earned && !pass ? 'You earned ' + earned + ' Mint Coins.' : undefined);
    } catch {
      setError('Could not send your message. Check your details and try again.');
    } finally { setBusy(false); }
  }

  // Give each support option a full-width touch target.
  function row(value: Kind) {
    return <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); setKind(value); }}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12, opacity: pressed ? 0.6 : 1 })}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d={options[value].path} stroke={colors.primary} strokeWidth={2} strokeLinejoin="round" fill="none" />
      </Svg>
      <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: text }}>{options[value].title}</Text>
      <Text style={{ color: text, fontSize: 22 }}>{'\u203a'}</Text>
    </Pressable>;
  }

  return <View style={{ borderRadius: 18, backgroundColor: colors.primary + '12' }}>
    {row('notifications')}
    {row('contact')}
    {row('feedback')}
    <GooglePlayRating />
    {kind === 'notifications' && <NotificationPanel close={close} />}
    {kind && kind !== 'notifications' && <Modal transparent animationType="fade" onRequestClose={() => { if (!busy) close(); }}>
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
          <Text style={{ color: text }}>Please leave out sign-in credentials and payment details.</Text>
          {!!error && <Text accessibilityRole="alert" style={{ color: text, fontWeight: '700' }}>{error}</Text>}
          <ProfileAction primary disabled={busy} title={busy ? 'Sending...' : 'Send'} onPress={submit} />
          <ProfileAction locked={busy} title="Cancel" onPress={close} />
        </ScrollView>
      </KeyboardAvoidingView>
      <ErrorStrip modal />
    </Modal>}
  </View>;
}
