import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { apiClient } from './apiClient';
import type { NotificationResponse } from 'expo-notifications';

const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.easConfig?.projectId;
export const supported = Boolean(projectId && Constants.appOwnership !== 'expo' && Platform.OS !== 'web');
export const deviceKey = 'mint-stories.release-device';

// Register only after the viewer explicitly opts into release alerts.
export async function changeAlerts(enabled: boolean) {
  let token = await SecureStore.getItemAsync(deviceKey);
  if (enabled) {
    const notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await notifications.setNotificationChannelAsync('releases', {
        name: 'New series and episodes', importance: notifications.AndroidImportance.DEFAULT,
      });
    }
    const permission = await notifications.requestPermissionsAsync();
    if (!permission.granted) throw new Error('Permission denied');
    token = (await notifications.getExpoPushTokenAsync({ projectId })).data;
  }
  if (!token) return;
  await apiClient.put('/me/push', { token, enabled });
  if (enabled) await SecureStore.setItemAsync(deviceKey, token);
  else await SecureStore.deleteItemAsync(deviceKey);
}

// Handle both a cold start and a tap while another tab is active.
export async function listenForAlerts(open: (dramaId: string) => void, refresh: () => void) {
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
      notifications.clearLastNotificationResponse();
      open(id);
    }
  }
  const taps = notifications.addNotificationResponseReceivedListener(respond);
  const received = notifications.addNotificationReceivedListener(refresh);
  respond(notifications.getLastNotificationResponse());
  return () => { taps.remove(); received.remove(); };
}
