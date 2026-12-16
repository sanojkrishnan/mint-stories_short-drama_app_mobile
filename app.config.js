// Enable native plugins when the corresponding provider is configured.
module.exports = function configure({ config }) {
  const plugins = [...config.plugins];
  const androidAppId = process.env.ADMOB_ANDROID_APP_ID || 'ca-app-pub-3940256099942544~3347511713';
  const iosAppId = process.env.ADMOB_IOS_APP_ID || 'ca-app-pub-3940256099942544~1458002511';
  const iosUrlScheme = process.env.GOOGLE_IOS_URL_SCHEME;
  plugins.push(['react-native-google-mobile-ads', { androidAppId, iosAppId }]);
  if (iosUrlScheme) plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  return { ...config, plugins };
};
