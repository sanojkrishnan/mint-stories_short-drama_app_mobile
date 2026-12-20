import { Platform, TurboModuleRegistry } from 'react-native';

// Check the installed binary before the ad SDK tries to enforce its native dependencies.
export async function loadMobileAds() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
  if (!TurboModuleRegistry.get('RNGoogleMobileAdsModule')) return null;
  return import('react-native-google-mobile-ads');
}
