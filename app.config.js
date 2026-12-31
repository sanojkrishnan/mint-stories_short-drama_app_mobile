// Keep native identifiers in the build environment and private credentials off the device.
module.exports = function configure({ config }) {
  const plugins = [...config.plugins, 'expo-notifications', ['expo-video', { supportsPictureInPicture: true }]];
  plugins.push(['expo-audio', { microphonePermission: false, recordAudioAndroid: false, enableBackgroundPlayback: false }]);
  const androidAppId = process.env.ADMOB_ANDROID_APP_ID?.trim();
  const iosAppId = process.env.ADMOB_IOS_APP_ID?.trim();
  if (androidAppId || iosAppId) {
    const skAdNetworkItems = (process.env.META_SKADNETWORK_IDS || '').split(',').map(id => id.trim()).filter(Boolean);
    plugins.push(['react-native-google-mobile-ads', { androidAppId, iosAppId, delayAppMeasurementInit: true }]);
    plugins.push(['@react-native-google-mobile-ads/facebook', { skAdNetworkItems }]);
  }

  const appID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID?.trim();
  const clientToken = process.env.EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN?.trim();
  if (appID && clientToken) plugins.push(['react-native-fbsdk-next', {
    appID, clientToken, displayName: 'Mint Stories', scheme: 'fb' + appID,
    advertiserIDCollectionEnabled: false, autoLogAppEventsEnabled: false, isAutoInitEnabled: false,
  }]);

  const client = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME?.trim() || client?.split('.').reverse().join('.');
  if (iosUrlScheme) plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);

  plugins.push('./withMintRelease');
  const android = { ...config.android, versionCode: 1, allowBackup: false,
    blockedPermissions: ['android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW'],
    package: process.env.ANDROID_PACKAGE_NAME?.trim() || config.android?.package || 'com.voxmint.mintstories' };
  const ios = { ...config.ios };
  if (process.env.ANDROID_GOOGLE_SERVICES_FILE) android.googleServicesFile = process.env.ANDROID_GOOGLE_SERVICES_FILE;
  if (process.env.IOS_BUNDLE_IDENTIFIER) ios.bundleIdentifier = process.env.IOS_BUNDLE_IDENTIFIER.trim();
  return { ...config, android, ios, plugins };
};
