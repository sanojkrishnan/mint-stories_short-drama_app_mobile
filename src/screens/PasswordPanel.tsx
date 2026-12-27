import { useErrorAlert } from '../loading/useErrorAlert';
import { waitForHistory, waitForViews } from '../services/progress';
import { waitForAutoSaves } from '../services/social';
import { FieldNotice, PasswordField } from './ProfileFields';
import { ProfileAction } from './ProfileAction';
import { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import axios from 'axios';
import { apiClient, passwordSession, signOut, type ApiResponse } from '../services/apiClient';
import { usePalette } from '../theme/ThemeProvider';

type Contact = { phone: string } | { email: string };
type Props = {
  account?: { email?: string; phone?: string; hasPassword?: boolean };
  challenge?: { phone?: string; email?: string; displayName?: string; idToken?: string };
  destination?: () => Contact | undefined;
  contactKey?: string;
  onSuccess: () => Promise<void>;
  cancel?: () => void;
  onDuplicate?: (message: string) => void;
};
type Mode = 'settings' | 'login' | 'change' | 'reset';

// Share password fields and verification steps across account settings and guest signup.
export function PasswordPanel({ account, challenge, destination, contactKey, onSuccess, cancel, onDuplicate }: Props) {
  const { text } = usePalette();
  const [mode, setMode] = useState<Mode>(account ? 'settings' : 'login');
  const [contact, setContact] = useState<Contact>();
  const [verificationToken, setVerificationToken] = useState('');
  const [code, setCode] = useState('');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [target, setTarget] = useState('');
  const [submittedContact, setSubmittedContact] = useState(contactKey);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);
  useErrorAlert(message);
  const [pending, setPending] = useState('');
  const busy = !!pending;
  const field = { minHeight: 52, backgroundColor: text + '06', borderColor: text + '26', borderWidth: 1, borderRadius: 12, color: text, padding: 14, fontSize: 16 };
  const login = !challenge && mode === 'login';
  const needsCode = (!!challenge || mode === 'reset') && !verificationToken;
  const changing = mode === 'change';

  // Clear sensitive input when switching actions or leaving the panel.
  function switchMode(next: Mode) {
    setCurrent('');
    setPassword('');
    setConfirm('');
    setCode('');
    setVerificationToken('');
    setTarget('');
    setSaved(false);
    setMessage('');
    setMode(next);
  }

  // Keep network feedback local and avoid exposing request data.
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setPending(action === signOut ? 'Sign out' : action === sendCode
      ? (account?.hasPassword ? 'Forgot password?' : 'Set password with a code')
      : action === confirmCode ? 'Verify code' : title);
    setTarget('');
    setSubmittedContact(contactKey);
    setSaved(false);
    setMessage('');
    try {
      await action();
    } catch (error) {
      if (onDuplicate && axios.isAxiosError(error) && error.response?.data?.code === 'CONTACT_ALREADY_REGISTERED') {
        onDuplicate(error.response.data.message);
        return;
      }
      const reason = axios.isAxiosError(error) && error.response?.data?.code;
      if (reason === 'INVALID_OTP' || (challenge && reason === 'INVALID_CREDENTIALS')) {
        setVerificationToken('');
        setPassword('');
        setConfirm('');
        setCode('');
        setTarget('code');
      }
      if (reason === 'INVALID_PASSWORD') setTarget('Current password');
      if (reason === 'SAME_PASSWORD') setTarget('New password');
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Check your connection and try again.'
        : error instanceof Error ? error.message : 'Please try again.');
    } finally { setPending(''); }
  }

  // Pin the destination for this challenge even if the contact field later changes.
  async function sendCode() {
    const address = account?.phone ? { phone: account.phone }
      : account?.email ? { email: account.email } : destination?.();
    if (!address) return;
    await apiClient.post('/auth/password/request', address);
    setContact(address);
    switchMode('reset');
  }

  // Advance only when the server exchanges the code for a one-time credential.
  async function confirmCode() {
    const address = challenge ? { phone: challenge.phone, email: challenge.email } : contact;
    const result = await apiClient.post<ApiResponse<{ verificationToken: string }>>('/auth/otp/confirm', {
      ...address, code, purpose: challenge ? 'signup' : 'reset',
    });
    setVerificationToken(result.data.data.verificationToken);
    setCode('');
  }

  // Exchange credentials for a new session and refresh the displayed profile.
  async function submit() {
    const address = login ? destination?.() : undefined;
    if (login && !address) return;
    if (login && !password) return invalid('Password', 'Enter your password to sign in.');
    if (!login && (password.length < 15 || !password.trim())) return invalid(passwordLabel, 'Use at least 15 characters.');
    if (!login && password !== confirm) return invalid('Confirm password', 'The passwords do not match.');
    // Finish the guest's outstanding writes before the backend transfers the account.
    if (!changing) await Promise.all([waitForHistory(), waitForViews(), waitForAutoSaves()]);
    if (challenge) {
      const { phone, email, displayName, idToken } = challenge;
      await passwordSession('verify', { phone, email, displayName, idToken, code: verificationToken, password });
    }
    else if (login) await passwordSession('login', { ...address, password });
    else if (changing) await passwordSession('change', { currentPassword: current, newPassword: password });
    else await passwordSession('reset', { ...contact, code: verificationToken, newPassword: password });
    switchMode(account ? 'settings' : 'login');
    await onSuccess();
    if (account) setSaved(true);
  }

  // Confirm before ending this device's session.
  function confirmSignOut() {
    Alert.alert('Sign out?', 'Your saved stories and account benefits will stay in your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: () => void run(signOut) },
    ]);
  }

  // Render a large touch target for the selected action.
  function button(title: string, action: () => void, primary = false, disabled = false) {
    return <ProfileAction title={pending === title ? 'Please wait...' : title}
      primary={primary} locked={busy} disabled={disabled} onPress={action} />;
  }

  const passwordLabel = challenge?.idToken ? 'Mint Stories password' : login ? 'Password' : 'New password';
  const feedback = saved && !message ? 'Password saved. Other sessions have been signed out.'
    : login && submittedContact !== contactKey ? '' : message;

  // Attach validation feedback to its input.
  function invalid(label: string, notice: string) {
    setTarget(label);
    setMessage(notice);
  }

  // Each field owns its visibility and resets when the form changes.
  function input(label: string, value: string, update: (value: string) => void, existing = false) {
    return <PasswordField key={mode + label} label={label} value={value} busy={busy} existing={existing}
      error={target === label ? feedback : ''} update={next => {
        update(next);
        if (!target || target === label || target === 'Confirm password') setMessage('');
      }} />;
  }

  const title = challenge ? (challenge.idToken ? 'Continue' : 'Create account') : login ? 'Sign in' : changing ? 'Change password'
    : account && !account.hasPassword ? 'Set password' : 'Reset password';
  return <View style={{ gap: 16 }}>
    {account && <Text style={{ color: text, fontSize: 20, fontWeight: '800' }}>Account security</Text>}
    {mode === 'settings' ? <>
      <FieldNotice message={feedback} />
      {account?.hasPassword ? button('Change password', () => switchMode('change'), true)
        : button('Set password with a code', () => run(sendCode), true)}
      {account?.hasPassword && button('Forgot password?', () => run(sendCode))}
      {button('Sign out', confirmSignOut)}
    </> : <>
      {needsCode ? <View style={{ gap: 12 }}>
        <Text style={{ color: text, fontSize: 22, fontWeight: '800' }}>Verify your {challenge?.phone || (contact && 'phone' in contact) ? 'phone' : 'email'}</Text>
        <Text style={{ color: text, lineHeight: 21 }}>Enter the six-digit code sent to {challenge?.phone || challenge?.email ||
          (contact && ('phone' in contact ? contact.phone : contact.email))}. It expires in five minutes.</Text>
        <TextInput autoFocus editable={!busy} style={[field, { textAlign: 'center', fontSize: 22, letterSpacing: code ? 6 : 0 }]} placeholder="000000" placeholderTextColor={text + '99'} value={code} accessibilityLabel="Password verification code" maxLength={6}
          textContentType="oneTimeCode" keyboardType="number-pad" onChangeText={value => { setCode(value.replace(/\D/g, '')); if (target === 'code') setMessage(''); }} />
        <FieldNotice message={feedback} />
        {button('Verify code', () => run(confirmCode), true, code.length !== 6)}
      </View> : <>
      {!!verificationToken && <Text style={{ color: text, fontSize: 22, fontWeight: '800' }}>
        {challenge?.idToken ? 'Mint Stories password' : challenge ? 'Create your password' : title}
      </Text>}
      {changing && input('Current password', current, setCurrent, true)}
      {!login && <Text style={{ color: text }}>{challenge?.idToken ? 'Use your Mint Stories password or create one for a new account (15 to 128 characters).' : 'Choose a new password of 15 to 128 characters.'}</Text>}
      {input(passwordLabel, password, setPassword, login)}
      {!login && input('Confirm password', confirm, setConfirm)}
      {!target && <FieldNotice message={feedback} />}
      {button(title, () => run(submit), true, (!login && !password) || (changing && !current))}
      </>}
      {button(login ? 'Create account' : 'Cancel', () => {
        if (login || challenge) cancel?.();
        else switchMode(account ? 'settings' : 'login');
      })}
    </>}
  </View>;
}
