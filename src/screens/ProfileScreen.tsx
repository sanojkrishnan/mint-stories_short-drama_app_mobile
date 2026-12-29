import { useErrorAlert } from '../loading/useErrorAlert';
import { SectionBoundary } from '../loading/SectionBoundary';
import { useVip } from '../services/VipMembership';
import { VipCrown } from './VipPlans';
import { FieldNotice } from './ProfileFields';
import { ProfileAction } from './ProfileAction';
import { ProfileShortcuts } from './ProfileShortcuts';
import { DeleteAccount } from './DeleteAccount';
import { ProfileSupport } from './ProfileSupport';
import { useState } from 'react';
import { CountrySelector, defaultCountry } from './CountrySelector';
import { googleAvailability, startGoogleSignIn } from '../services/googleSignIn';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { useIsFocused } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient } from '../services/apiClient';
import { PasswordPanel } from './PasswordPanel';
import { ScreenHeader } from './ScreenHeader';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';


// Verify guest contact details and display the signed-in profile.
export function ProfileScreen() {
  const focused = useIsFocused();
  const { pass, profile, refresh, reloadAccount } = useVip();
  const { text, surface } = usePalette();
  const [refreshing, setRefreshing] = useState(false);
  const [passwordMode, setPasswordMode] = useState(true);
  const [phoneMode, setPhoneMode] = useState(true);
  const [country, setCountry] = useState(defaultCountry);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [challenge, setChallenge] = useState<{ phone?: string; email?: string; idToken?: string; displayName?: string }>();
  const [pending, setPending] = useState<'send' | 'google' | 'refresh'>();
  const busy = !!pending;
  const [googleError, setGoogleError] = useState('');
  const [message, setMessage] = useState('');
  useErrorAlert(googleError || message || (!profile && pass === null && 'Could not load your profile.'), !profile ? () => run(refresh) : undefined);
  const field = { color: text, borderColor: text + '26', backgroundColor: text + '06', fontSize: 16, minHeight: 52, borderWidth: 1, padding: 14, borderRadius: 12 };

  // Serialize actions and present delivery or verification errors inline.
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setPending(action === google ? 'google' : action === send ? 'send' : 'refresh');
    setGoogleError('');
    setMessage('');
    try { await action(); }
    catch (error) {
      const showError = action === google ? setGoogleError : setMessage;
      showError(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally { setPending(undefined); }
  }

  // Only pull to refresh or account actions should request a new snapshot.
  async function pullProfile() {
    if (busy) return;
    setRefreshing(true);
    try { await run(refresh); } finally { setRefreshing(false); }
  }

  // Normalize identifiers consistently for code and password sign-in.
  function destination() {
    setMessage('');
    const address = contact.trim();
    const number = phoneMode ? parsePhoneNumberFromString(address, country.iso as CountryCode) : undefined;
    if (phoneMode && (!number?.isPossible() || '+' + number.countryCallingCode !== country.dial)) {
      setMessage('Check your phone number and country code.');
      return undefined;
    }
    if (!phoneMode && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      setMessage('Enter a valid email address.');
      return undefined;
    }
    return number ? { phone: number.number } : { email: address };
  }

  // Send a challenge for signup.
  async function send() {
    const contact = destination();
    if (!contact) return;
    await apiClient.post('/auth/otp/request', contact);
    setChallenge({ ...contact, displayName: name.trim() });
  }

  // Ask the server to verify Google identity and deliver an email challenge.
  async function google() {
    if (!profile?.googleWebClientId) return;
    const verification = await startGoogleSignIn(profile.googleWebClientId);
    if (verification) setChallenge(verification);
  }

  // Remove previous guest form data before displaying the member account.
  async function finishSignIn() {
    setName('');
    setChallenge(undefined);
    setContact('');
    await reloadAccount();
    setPasswordMode(true);
  }

  const label = { color: text, fontWeight: '600' as const, fontSize: 14 };
  const googleIssue = googleAvailability(profile?.googleWebClientId);
  const disabled = !name.trim() || !contact.trim();

  // Switch input methods without losing the public name.
  function method(phone: boolean) {
    const selected = phone === phoneMode;
    return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} disabled={busy}
      onPress={() => { if (!selected) { setPhoneMode(phone); setGoogleError(''); setContact(''); setMessage(''); } }}
      style={{ flex: 1, alignItems: 'center', padding: 12, borderRadius: 12,
        minHeight: 46, justifyContent: 'center', backgroundColor: selected ? text : 'transparent' }}>
      <Text style={[label, { color: selected ? surface : text }]}>{phone ? 'Phone' : 'Email'}</Text>
    </Pressable>;
  }

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: surface }}
    behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <SafeAreaView edges={['left', 'right']} style={{ flex: 1 }}>
    <ScreenHeader title="Profile" balance={profile?.coins ?? null} />
    <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={pullProfile} />} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, paddingTop: 16, gap: 16 }}>
      {!!profile && !!message && (profile.type === 'registered' || !!challenge) && <FieldNotice message={message} />}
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
        <Text selectable style={{ color: text, textAlign: 'center' }}>{profile.type === 'guest' ? 'Guest ID ' + profile.id : profile.email || profile.phone}</Text>
      </View>}
      {pass === null && profile && !challenge && <SectionBoundary label="account shortcuts"><ProfileShortcuts /></SectionBoundary>}
      {profile?.type === 'registered' && <PasswordPanel account={profile} onSuccess={refresh} />}
      {profile?.type === 'guest' && <>
        {challenge ? <PasswordPanel challenge={challenge} onSuccess={finishSignIn}
          onDuplicate={notice => { setChallenge(undefined); setPasswordMode(true); setMessage(notice); }}
          cancel={() => { setChallenge(undefined); setPasswordMode(true); setMessage(''); }} />
          : <>
            {!passwordMode && <ProfileAction title="Sign in with password" locked={busy}
              onPress={() => { setPasswordMode(true); setMessage(''); }} />}
            <View style={{ flexDirection: 'row', backgroundColor: text + '0D', padding: 4, borderRadius: 16 }}>
              {method(true)}{method(false)}
            </View>
            {!passwordMode && <View style={{ gap: 8 }}>
              <Text style={label}>Display name</Text>
              <TextInput style={field} maxLength={80} autoCapitalize="words" autoComplete="name"
                placeholder="Display name" placeholderTextColor={text + '80'} value={name} onChangeText={setName} />
            </View>}
            <View style={{ gap: 8 }}>
              <Text style={label}>{phoneMode ? 'Phone number' : 'Email address'}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {phoneMode && <CountrySelector country={country} select={next => { setCountry(next); setMessage(''); }} />}
                <TextInput key={String(phoneMode)} style={[field, { flex: 1, minWidth: 0 }]} placeholderTextColor={text + '80'}
                  keyboardType={phoneMode ? 'phone-pad' : 'email-address'} autoCapitalize="none" autoCorrect={false}
                  placeholder={phoneMode ? 'Phone number' : 'you@example.com'} value={contact} onChangeText={value => { setContact(value); setMessage(''); }} />
              </View>
              <FieldNotice message={message} />
            </View>
        {passwordMode ? <PasswordPanel key={phoneMode ? 'phone' : 'email'} destination={destination} contactKey={country.iso + contact} onSuccess={finishSignIn}
          cancel={() => { setMessage(''); setGoogleError(''); setPasswordMode(false); }} /> : <>
        <ProfileAction primary disabled={disabled} locked={busy} onPress={() => run(send)}
          title={pending === 'send' ? 'Please wait...' : phoneMode ? 'Send SMS code' : 'Send email code'} />
        </>}
          <Text style={{ textAlign: 'center', color: text, opacity: 0.6 }}>or</Text>
          <ProfileAction title={pending === 'google' ? 'Please wait...' : 'Continue with Google'} locked={busy} disabled={!!googleIssue} onPress={() => run(google)} />
          <FieldNotice message={googleError} />
          {!!googleIssue && <Text style={{ color: text, textAlign: 'center' }}>{googleIssue}</Text>}
        </>}
      </>}
      {!profile && <Pressable disabled={busy || pass === undefined} onPress={() => run(refresh)}>
        <Text style={label}>{busy || pass === undefined ? 'Loading profile...' : (message || 'Could not load profile.') + ' Tap to retry.'}</Text>
      </Pressable>}
      <SectionBoundary label="support"><ProfileSupport /></SectionBoundary>
      {focused && profile?.type === 'registered' && <SectionBoundary label="account deletion"><DeleteAccount /></SectionBoundary>}
    </ScrollView>
    </SafeAreaView>
  </KeyboardAvoidingView>;
}
