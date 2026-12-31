// Limit cleartext access to the configured LAN backend in the preview package.
const fs = require('node:fs');
require('@expo/env').load(process.cwd(), { silent: true });
const api = new URL(process.env.EXPO_PUBLIC_API_BASE_URL);
const lan = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(api.hostname);
if (api.protocol !== 'https:' && !(api.protocol === 'http:' && lan && require('net').isIPv4(api.hostname))) {
  throw new Error('Preview requires a LAN IP or HTTPS API.');
}
const dir = 'android/app/src/mintPreview/';
const exception = api.protocol === 'http:' ?
  '<domain-config cleartextTrafficPermitted="true"><domain includeSubdomains="false">' + api.hostname + '</domain></domain-config>' : '';
fs.mkdirSync(dir + 'res/xml', { recursive: true });
fs.writeFileSync(dir + 'res/xml/mint_preview.xml',
  '<network-security-config><base-config cleartextTrafficPermitted="false"/>' + exception + '</network-security-config>');
fs.writeFileSync(dir + 'AndroidManifest.xml',
  '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:networkSecurityConfig="@xml/mint_preview"/></manifest>');
