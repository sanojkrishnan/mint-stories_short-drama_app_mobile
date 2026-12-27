import { showErrorAlert } from '../loading/useErrorAlert';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';
import Constants from 'expo-constants';
import { Linking, Platform, Pressable, Text } from 'react-native';
import { usePalette } from '../theme/ThemeProvider';

// Keep store ratings separate from coin tasks.
export function GooglePlayRating() {
  const { text } = usePalette();
  if (Platform.OS !== 'android') return null;

  // The optional public review link never submits a reward claim.
  function rateApp() {
    const packageName = Constants.expoConfig?.android?.package ?? 'com.voxmint.mintstories';
    Linking.openURL('https://play.google.com/store/apps/details?id=' + encodeURIComponent(packageName))
      .catch(() => showErrorAlert('Could not open Google Play.'));
  }

  return <Pressable accessibilityRole="link" onPress={rateApp}
    style={({ pressed }) => ({ padding: 16, flexDirection: 'row', gap: 10, justifyContent: 'center', alignItems: 'center', opacity: pressed ? 0.6 : 1 })}>
    <Svg width={24} height={24} viewBox="0 0 24 24" accessible={false}>
      <Path fill={colors.primary} d="M3 3.2 11.8 12 3 20.8Z" />
      <Path fill={text} d="M4 2 16.4 9 12.7 11.2Z M4 22 12.7 12.8 16.4 15Z" />
      <Path fill={colors.primary} d="M14 12 17.5 9.7 21.6 12 17.5 14.3Z" />
    </Svg>
    <Text style={{ color: text, fontSize: 16, fontWeight: '600' }}>Rate on Google Play</Text>
  </Pressable>;
}
