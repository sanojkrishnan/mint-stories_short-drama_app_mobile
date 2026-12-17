import { useEffect, useState } from 'react';
import { CountrySelector, defaultCountry } from './CountrySelector';
import { googleAvailability, startGoogleSignIn } from '../services/googleSignIn';
import { MintCoin } from '../theme/MintCoin';
import { CoinBalance } from './CoinBalance';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js/min';
import { useIsFocused } from '@react-navigation/native';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { saveTokens } from '../services/tokenStorage';
import { ThemeToggle } from '../theme/ThemeToggle';
import { usePalette, useThemeControls } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

type Profile = { googleWebClientId?: string | null; type: 'guest' | 'registered'; email?: string; phone?: string; coins: number; remainingPreviews: number; displayName?: string };
type Session = { accessToken: string; refreshToken: string; expiresIn: number };

// Verify guest contact details and display the signed-in profile.
export function ProfileScreen() {
  const focused = useIsFocused();
  const { text, surface, dark } = usePalette();
  const theme = useThemeControls();
  const { top } = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile>();
  const [phoneMode, setPhoneMode] = useState(true);
  const [country, setCountry] = useState(defaultCountry);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [challenge, setChallenge] = useState<{ phone?: string; email?: string; idToken?: string; displayName?: string }>();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const field = { color: text, borderColor: text + '26', backgroundColor: text + '06', fontSize: 16, minHeight: 52, borderWidth: 1, padding: 14, borderRadius: 12 };

  // Keep the account and earnings up to date after playback.
  async function refresh() {
    const current = (await apiClient.get<ApiResponse<Profile>>('/me')).data.data;
    setProfile(current);
  }

  // Serialize actions and present delivery or verification errors inline.
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try { await action(); }
    catch (error) {
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally { setBusy(false); }
  }

  // Reload when the viewer switches tabs.
  useEffect(() => { if (focused) void run(refresh); }, [focused]);

  // Send a challenge to a normalized email or international phone.
  async function send() {
    const address = contact.trim();
    const number = phoneMode ? parsePhoneNumberFromString(address, country.iso as CountryCode) : undefined;
    if (phoneMode && (!number?.isPossible() || '+' + number.countryCallingCode !== country.dial)) {
      throw new Error('Check your phone number and country code.');
    }
    if (!phoneMode && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) throw new Error('Enter a valid email address.');
    const destination = number ? { phone: number.number } : { email: address };
    await apiClient.post('/auth/otp/request', destination);
    setChallenge({ ...destination, displayName: name.trim() });
  }

  // Ask the server to verify Google identity and deliver an email challenge.
  async function google() {
    if (!profile?.googleWebClientId) return;
    const verification = await startGoogleSignIn(profile.googleWebClientId);
    if (verification) setChallenge(verification);
  }

  // Replace guest credentials only after a successful OTP exchange.
  async function verify() {
    const result = await apiClient.post<ApiResponse<Session>>('/auth/otp/verify', { ...challenge, code });
    const { accessToken, refreshToken, expiresIn } = result.data.data;
    await saveTokens({ accessToken, refreshToken, expiresAt: Date.now() + expiresIn * 1000 });
    setChallenge(undefined);
    setCode('');
    setContact('');
    await refresh();
  }

  const label = { color: text, fontWeight: '600' as const, fontSize: 14 };
  const googleIssue = googleAvailability(profile?.googleWebClientId);
  const disabled = busy || (challenge ? code.length !== 6 : !name.trim() || !contact.trim());

  // Switch input methods without losing the public name.
  function method(phone: boolean) {
    const selected = phone === phoneMode;
    return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} disabled={busy}
      onPress={() => { if (!selected) { setPhoneMode(phone); setContact(''); setMessage(''); } }}
      style={{ flex: 1, alignItems: 'center', padding: 12, borderRadius: 12,
        backgroundColor: selected ? surface : 'transparent' }}>
      <Text style={[label, { color: selected ? colors.primary : text }]}>{phone ? 'Phone' : 'Email'}</Text>
    </Pressable>;
  }

  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: surface }}
    behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 22, paddingTop: top + 12, gap: 20 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, color: text, fontWeight: '800', fontSize: 26 }}>Profile</Text>
        {profile && <CoinBalance balance={profile.coins} />}<ThemeToggle />
      </View>
      {profile?.type === 'registered' && <View style={{ backgroundColor: colors.primary + '14', padding: 24,
        borderRadius: 24, gap: 8, alignItems: 'center' }}>
        <Text style={{ color: colors.background, backgroundColor: colors.primary, fontSize: 30,
          width: 70, lineHeight: 70, textAlign: 'center', borderRadius: 35, fontWeight: '800' }}>
          {(profile.displayName || profile.email || 'M').charAt(0).toUpperCase()}
        </Text>
        <Text style={{ color: text, fontSize: 22, fontWeight: '800' }}>{profile.displayName || 'Member'}</Text>
        <Text style={{ color: text }}>{profile.email || profile.phone}</Text>
      </View>}
      {profile?.type === 'guest' && <>
        <View style={{ gap: 8, backgroundColor: colors.primary + '16', borderRadius: 22, padding: 20 }}>
          <Text style={{ fontWeight: '700', color: colors.primary }}>Guest  /  {profile.remainingPreviews} free episodes left</Text>
          <Text style={{ fontSize: 24, fontWeight: '800', color: text }}>
            {challenge ? 'Check your ' + (challenge.phone ? 'messages' : 'email') : 'Sign in to Mint Stories'}
          </Text>
          <Text style={{ color: text, lineHeight: 21 }}>{challenge
            ? 'Enter the six-digit code sent to ' + (challenge.email || challenge.phone)
            : 'Like, comment and save your favorites.'}</Text>
          {!challenge && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MintCoin /><Text style={label}>100 Mint Coins for new members</Text>
          </View>}
        </View>
        {challenge ? <TextInput style={[field, { letterSpacing: 8, textAlign: 'center', fontSize: 24 }]}
          keyboardType="number-pad" textContentType="oneTimeCode" maxLength={6} autoFocus
          value={code} onChangeText={value => setCode(value.replace(/\D/g, ''))} accessibilityLabel="Verification code" />
          : <>
            <View style={{ flexDirection: 'row', backgroundColor: text + '0D', padding: 4, borderRadius: 16 }}>
              {method(true)}{method(false)}
            </View>
            <View style={{ gap: 8 }}>
              <Text style={label}>Display name</Text>
              <TextInput style={field} maxLength={80} autoCapitalize="words" autoComplete="name"
                placeholder="Your name on comments" placeholderTextColor={text + '80'} value={name} onChangeText={setName} />
            </View>
            <View style={{ gap: 8 }}>
              <Text style={label}>{phoneMode ? 'Phone number' : 'Email address'}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {phoneMode && <CountrySelector country={country} select={setCountry} />}
                <TextInput key={String(phoneMode)} style={[field, { flex: 1 }]} placeholderTextColor={text + '80'}
                  keyboardType={phoneMode ? 'phone-pad' : 'email-address'} autoCapitalize="none" autoCorrect={false}
                  placeholder={phoneMode ? 'Phone number' : 'you@example.com'} value={contact} onChangeText={setContact} />
              </View>
            </View>
          </>}
        {!!message && <Text accessibilityRole="alert" style={label}>{message}</Text>}
        <Pressable accessibilityRole="button" disabled={disabled} onPress={() => run(challenge ? verify : send)}
          style={{ backgroundColor: colors.primary, borderRadius: 16, padding: 17, opacity: disabled ? 0.55 : 1 }}>
          <Text style={{ textAlign: 'center', color: colors.background, fontSize: 16, fontWeight: '800' }}>
            {busy ? 'Please wait...' : challenge ? 'Verify and sign in' : 'Send verification code'}
          </Text>
        </Pressable>
        {challenge ? <Pressable disabled={busy} onPress={() => { setChallenge(undefined); setCode(''); setMessage(''); }}>
          <Text style={{ textAlign: 'center', color: colors.primary, fontWeight: '700', padding: 10 }}>Start again</Text>
        </Pressable> : <>
          <Text style={{ textAlign: 'center', color: text, opacity: 0.6 }}>or</Text>
          <Pressable accessibilityRole="button" disabled={busy || !!googleIssue} onPress={() => run(google)}
            style={[field, { opacity: googleIssue ? 0.55 : 1 }]}>
            <Text style={[label, { textAlign: 'center', fontSize: 16 }]}>Continue with Google</Text>
          </Pressable>
          {!!googleIssue && <Text style={{ color: text, textAlign: 'center' }}>{googleIssue}</Text>}
        </>}
      </>}
      {!profile && <Pressable disabled={busy} onPress={() => run(refresh)}>
        <Text style={label}>{busy ? 'Loading profile...' : message + ' Tap to retry.'}</Text>
      </Pressable>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16,
        borderTopWidth: 1, borderColor: text + '26' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[label, { fontSize: 16 }]}>Use device theme</Text>
          <Text style={{ color: text, opacity: 0.75 }}>
            {theme.automatic ? 'Following device' : 'Manual'} / {dark ? 'Dark' : 'Light'}
          </Text>
        </View>
        <Switch accessibilityLabel="Use device theme" value={theme.automatic} disabled={theme.busy}
          onValueChange={theme.setAutomatic} trackColor={{ true: colors.primary, false: text + '40' }} />
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}
