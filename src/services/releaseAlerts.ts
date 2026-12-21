import { openNotification } from './notifications';
import { isRunningInExpoGo } from 'expo';
import { deviceKey, lastRead } from './accountStorage';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { apiClient } from './apiClient';
import type { NotificationResponse } from 'expo-notifications';

const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.easConfig?.projectId || Constants.expoConfig?.extra?.eas?.projectId;
export const supported = !isRunningInExpoGo() && Platform.OS !== 'web';
export const localAlerts = !projectId;

type Release = { id: string; title: string; dramaId: string; episodeNumber?: number };

// Use the newest visible release as the first baseline, without notifying about old uploads.
async function checkReleases(notifications: typeof import('expo-notifications')) {
  const response = await apiClient.get<{ data: Release[] }>('/releases');
  const [latest] = response.data.data;
  const previous = await SecureStore.getItemAsync(lastRead);
  if (previous !== null && latest && latest.id > previous) {
    await notifications.scheduleNotificationAsync({
      content: {
        title: latest.episodeNumber ? 'New episode' : 'New series',
        body: latest.title + (latest.episodeNumber ? ' - Episode ' + latest.episodeNumber : ''),
        data: { dramaId: latest.dramaId, releaseId: latest.id },
      },
      trigger: Platform.OS === 'android' ? { channelId: 'releases' } : null,
    });
  }
  if (previous === null || (latest && latest.id > previous)) {
    await SecureStore.setItemAsync(lastRead, latest?.id ?? '');
  }
}

// Register only after the viewer explicitly opts into release alerts.
export async function syncAlerts(prompt: boolean) {
  const previous = await SecureStore.getItemAsync(deviceKey);
  const notifications = await import('expo-notifications');
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync('releases', {
      name: 'New series and episodes', importance: notifications.AndroidImportance.DEFAULT,
    });
  }
  let permission = await notifications.getPermissionsAsync();
  if (prompt && permission.status === 'undetermined' && permission.canAskAgain) {
    permission = await notifications.requestPermissionsAsync();
  }
  if (localAlerts && permission.granted) return checkReleases(notifications);
  const token = permission.granted ? (await notifications.getExpoPushTokenAsync({ projectId })).data : null;
  if (previous && previous !== token) {
    await apiClient.put('/me/push', { token: previous, enabled: false });
    await SecureStore.deleteItemAsync(deviceKey);
  }
  if (token && (prompt || token !== previous)) {
    await apiClient.put('/me/push', { token, enabled: true });
    await SecureStore.setItemAsync(deviceKey, token);
  }
}

// Handle both a cold start and a tap while another tab is active.
export async function listenForAlerts(open: (dramaId: string) => void) {
  const notifications = await import('expo-notifications');
  notifications.setNotificationHandler({
    // Display foreground releases without interrupting playback audio.
    async handleNotification() {
      return { shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false };
    },
  });
  // Follow only a validated public series ID.
  function respond(response: NotificationResponse | null) {
    const id = response?.notification.request.content.data?.dramaId;
    if (typeof id === 'string' && /^[a-f0-9]{24}$/.test(id)) {
      const releaseId = response?.notification.request.content.data?.releaseId;
      if (typeof releaseId === 'string' && /^[a-f0-9]{24}$/.test(releaseId)) {
        void openNotification(releaseId).catch(() => {
          if (__DEV__) console.warn('Could not mark notification as opened.');
        });
      }
      notifications.clearLastNotificationResponse();
      open(id);
    }
  }
  const taps = notifications.addNotificationResponseReceivedListener(respond);
  respond(notifications.getLastNotificationResponse());
  return () => taps.remove();
}
