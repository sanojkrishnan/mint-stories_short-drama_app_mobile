import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import Constants from 'expo-constants';

type Ads = typeof import('react-native-google-mobile-ads');
const unit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_IOS_BANNER_UNIT : process.env.EXPO_PUBLIC_ANDROID_BANNER_UNIT;

// Keep optional native ads out of Expo Go and unconfigured builds.
export function PauseBanner({ setBanner }: { setBanner: (visible: boolean) => void }) {
  const [sdk, setSdk] = useState<Ads>();
  const [failed, setFailed] = useState(false);
  // Ignore initialization after the user resumes.
  useEffect(() => {
    if ((!unit && !__DEV__) || Constants.appOwnership === 'expo') return;
    let mounted = true;
    import('react-native-google-mobile-ads').then(async ads => {
      await ads.default().initialize();
      if (mounted) setSdk(ads);
    }).catch(() => { if (mounted) setFailed(true); });
    return () => { mounted = false; setBanner(false); };
  }, [setBanner]);

  if (!sdk || failed) return null;
  return <View style={{ position: 'absolute', alignSelf: 'center', top: '50%', marginTop: 48 }}>
    <sdk.BannerAd unitId={unit || sdk.TestIds.BANNER} size={sdk.BannerAdSize.BANNER}
      requestOptions={{ requestNonPersonalizedAdsOnly: true }} onAdLoaded={() => setBanner(true)}
      onAdFailedToLoad={() => { setFailed(true); setBanner(false); }} />
  </View>;
}
