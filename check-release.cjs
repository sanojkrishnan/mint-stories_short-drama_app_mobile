// Refuse local API addresses and test advertising identifiers in Play builds.
process.env.NODE_ENV = 'production';
require('@expo/env').load(process.cwd(), { silent: true });
const env = process.env;
const failures = [];
try {
  const api = new URL(env.EXPO_PUBLIC_API_BASE_URL);
  if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash ||
      !api.hostname.includes('.') || /(?:\.local|\.localhost|\.test|\.invalid|\.example|\.internal|\.\d+)$/.test(api.hostname) ||
      !/^\/api\/v1\/?$/.test(api.pathname)) throw new Error();
} catch {
  failures.push('EXPO_PUBLIC_API_BASE_URL');
}
for (const key of ['ADMOB_ANDROID_APP_ID', 'EXPO_PUBLIC_ANDROID_REWARDED_UNIT']) {
  if (!env[key] || env[key].startsWith('ca-app-pub-3940256099942544')) failures.push(key);
}
for (const key of ['EXPO_PUBLIC_REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_EAS_PROJECT_ID',
  'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', 'EXPO_PUBLIC_FACEBOOK_APP_ID', 'EXPO_PUBLIC_FACEBOOK_CLIENT_TOKEN']) {
  if (!env[key]?.trim()) failures.push(key);
}
if (failures.length) {
  console.error('Play release configuration incomplete: ' + failures.join(', '));
  process.exitCode = 1;
}
