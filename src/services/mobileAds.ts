import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

// Keep environment settings inside reasonable limits even when a build variable is malformed.
function setting(value: string | undefined, fallback: number, minimum: number, maximum: number) {
  const number = Number(value);
  return Number.isInteger(number) && number >= minimum && number <= maximum ? number : fallback;
}

const unit = Platform.select({
  android: process.env.EXPO_PUBLIC_ANDROID_REWARDED_UNIT,
  ios: process.env.EXPO_PUBLIC_IOS_REWARDED_UNIT,
})?.trim();
const timeout = setting(process.env.EXPO_PUBLIC_AD_LOAD_TIMEOUT_MS, 20000, 3000, 60000);
export const confirmationAttempts = setting(process.env.EXPO_PUBLIC_AD_CONFIRM_ATTEMPTS, 5, 1, 10);
export const confirmationInterval = setting(process.env.EXPO_PUBLIC_AD_CONFIRM_INTERVAL_MS, 1200, 500, 5000);
let initialized = false;

// Check the installed binary before the ad SDK tries to enforce its native dependencies.
async function loadMobileAds() {
  if (!TurboModuleRegistry.get('RNGoogleMobileAdsModule') || !NativeModules.RNGoogleMobileAdsAdapterFacebook) {
    throw new Error('Rewarded ads require an updated native app build.');
  }
  const sdk = await import('react-native-google-mobile-ads');
  if (!initialized) {
    const consent = await sdk.AdsConsent.gatherConsent();
    if (!consent.canRequestAds) throw new Error('Ads are unavailable with the current consent settings.');
    const meta = await import('@react-native-google-mobile-ads/facebook');
    meta.setAdvertiserTrackingEnabled(false);
    meta.setDataProcessingOptions(['LDU']);
    await sdk.default().initialize();
    initialized = true;
  }
  return sdk;
}

// One opt-in request lets AdMob choose Google or a mapped Meta rewarded placement.
export async function showRewardedAd(userId: string, customData: string) {
  if (!unit) throw new Error('Rewarded ads are not configured for this device.');
  const { RewardedAd, RewardedAdEventType, AdEventType } = await loadMobileAds();
  const ad = RewardedAd.createForAdRequest(unit, {
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: { userId, customData },
  });
  await new Promise<void>((resolve, reject) => {
    let earned = false;
    // Always detach listeners before releasing the reward button.
    function finish(message?: string) {
      clearTimeout(timer);
      ad.removeAllListeners();
      if (message) reject(new Error(message));
      else resolve();
    }
    const unavailable = 'Ad unavailable. Please try again.';
    const timer = setTimeout(() => finish(unavailable), timeout);
    ad.addAdEventListener(AdEventType.ERROR, () => finish(unavailable));
    ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; });
    ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned ? undefined : 'Watch the full ad to earn the reward.'));
    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      clearTimeout(timer);
      ad.show().catch(() => finish(unavailable));
    });
    try { ad.load(); } catch { finish(unavailable); }
  });
}
