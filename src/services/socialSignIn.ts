import { Platform, TurboModuleRegistry } from 'react-native';
import { startGoogleSignIn } from './googleSignIn';
import { waitForHistory, waitForViews } from './progress';
import { waitForAutoSaves } from './social';
import { apiClient, baseURL, storeSession, type ApiResponse } from './apiClient';

export type Provider = 'google' | 'facebook';

// Request only the public profile and use Limited Login on iOS.
async function facebookCredential() {
  if (!process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim() || !process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN?.trim()) {
    throw new Error('Facebook sign-in is not configured yet.');
  }
  if (!TurboModuleRegistry.get('FBLoginManager')) throw new Error('Facebook sign-in requires a native Mint Stories build.');
  const { AccessToken, AuthenticationToken, LoginManager, Settings } = await import('react-native-fbsdk-next');
  Settings.initializeSDK();
  LoginManager.logOut();
  const result = await LoginManager.logInWithPermissions(['public_profile'], 'limited');
  if (result.isCancelled) return;
  const token = Platform.OS === 'ios'
    ? (await AuthenticationToken.getAuthenticationTokenIOS())?.authenticationToken
    : (await AccessToken.getCurrentAccessToken())?.accessToken;
  if (!token) throw new Error('Facebook did not return a sign-in token.');
  return token;
}

// Never store the provider credential in local account storage.
export async function providerCredential(provider: Provider, client?: string | null) {
  if (!__DEV__ && !baseURL?.startsWith('https://')) throw new Error('Sign-in requires a secure connection.');
  return provider === 'google' ? startGoogleSignIn(client || '') : facebookCredential();
}

// Finish guest writes before the backend transfers guest ownership.
export async function signIn(provider: Provider, client?: string | null) {
  const token = await providerCredential(provider, client);
  if (!token) return false;
  await Promise.all([waitForHistory(), waitForViews(), waitForAutoSaves()]);
  const result = await apiClient.post<ApiResponse<Parameters<typeof storeSession>[0]>>('/auth/social', { provider, token });
  await storeSession(result.data.data);
  return true;
}
