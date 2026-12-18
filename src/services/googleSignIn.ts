import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { apiClient, type ApiResponse } from './apiClient';

const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const mobileClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();

// Check the public token audience before launching the native account chooser.
export function googleAvailability(serverClientId?: string | null) {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
    return 'Google sign-in requires a native Mint Stories build. Use email or phone in Expo Go.';
  }
  if (!serverClientId || (mobileClientId && mobileClientId !== serverClientId)) {
    return 'Google sign-in is not configured. Use phone or email.';
  }
  if (Platform.OS === 'ios' && !iosClientId) return 'Google sign-in is unavailable on this iOS build.';
  return '';
}

// Authenticate with Google and then start the mandatory email verification challenge.
export async function startGoogleSignIn(webClientId: string) {
  const sdk = await import('@react-native-google-signin/google-signin').catch(() => {
    throw new Error('Install a native build with Google sign-in enabled.');
  });
  const { GoogleSignin, statusCodes, isErrorWithCode } = sdk;
  let idToken: string | null;
  try {
    GoogleSignin.configure({ webClientId, ...(iosClientId ? { iosClientId } : {}) });
    if (Platform.OS === 'android') await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    if (result.type === 'cancelled') return;
    idToken = result.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error) && error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Update Google Play services and try again.');
    }
    if (isErrorWithCode(error) && error.code === '10') {
      throw new Error('Google sign-in is unavailable for this Android signing certificate or package.');
    }
    throw new Error('Google could not sign in on this build. Try phone or email.');
  }
  if (!idToken) throw new Error('Google did not return a sign-in token. Please try again.');
  const response = await apiClient.post<ApiResponse<{ email: string }>>('/auth/google', { idToken });
  return { email: response.data.data.email, idToken };
}
