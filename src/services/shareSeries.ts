import axios from 'axios';
import { fromByteArray } from 'base64-js';
import Constants from 'expo-constants';
import { Platform, Share, TurboModuleRegistry } from 'react-native';
import { baseURL } from './apiClient';
import { resolveCoverUrl } from './coverUrl';
import { shareCaption } from './shareCaption';

// Fetch only public artwork without forwarding the viewer's authorization header.
async function loadArtwork(path: string) {
  const url = resolveCoverUrl(path, baseURL);
  if (!url) return;
  const response = await axios.get<ArrayBuffer>(url, {
    responseType: 'arraybuffer', timeout: 5000, withCredentials: false,
  });
  const type = String(response.headers['content-type']).split(';')[0].toLowerCase();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(type) ||
      !response.data.byteLength || response.data.byteLength > 8 * 1024 * 1024) return;
  return { type, url: 'data:' + type + ';base64,' + fromByteArray(new Uint8Array(response.data)) };
}

// Send a local image attachment so recipients never need access to the app's media server.
export async function shareSeries(title: string, episode: number, synopsis?: string,
  coverUrl?: string, thumbnailUrl?: string) {
  const packageName = Constants.expoConfig?.android?.package ?? 'com.voxmint.mintstories';
  const message = shareCaption(title, episode, packageName, synopsis);
  // Avoid evaluating the SDK's enforcing import or downloading an unusable image.
  if ((Platform.OS !== 'android' && Platform.OS !== 'ios') || !TurboModuleRegistry.get('RNShare')) {
    return shareText(title, message);
  }
  let artwork;
  for (const path of new Set([coverUrl, thumbnailUrl])) {
    if (!path) continue;
    artwork = await loadArtwork(path).catch(() => undefined);
    if (artwork) break;
  }
  try {
    const { default: nativeShare } = await import('react-native-share');
    const result = await nativeShare.open({ ...artwork, title, message, failOnCancel: false, useInternalStorage: true });
    return result.success && !result.dismissedAction;
  } catch {
    return shareText(title, message);
  }
}

// Android's built-in chooser reports opening even when the viewer cancels.
async function shareText(title: string, message: string) {
  const result = await Share.share({ title, message });
  return Platform.OS === 'ios' && result.action === Share.sharedAction;
}
