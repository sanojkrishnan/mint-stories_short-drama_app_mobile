import { useEffect } from 'react';
import { AppState } from 'react-native';
import type { HomeProps } from '../navigation/HomeStack';
import { listenForAlerts, localAlerts, syncAlerts, supported } from '../services/releaseAlerts';

// Keep device alerts active across tabs without an in-app notification inbox.
export function useReleaseAlerts(navigation: HomeProps['navigation']) {
  useEffect(() => {
    if (!supported) return;
    let active = true;
    let syncing = false;
    let remove: (() => void) | undefined;

    // Recheck system settings after returning from the notification preferences.
    async function sync(prompt: boolean) {
      if (!active || syncing) return;
      syncing = true;
      try {
        await syncAlerts(prompt);
      } catch {
        if (__DEV__) console.warn('Could not register release notifications.');
      } finally {
        syncing = false;
      }
    }

    // Open the selected series without bypassing normal playback permissions.
    function open(dramaId: string) {
      if (!active) return;
      navigation.getParent()?.navigate('Home');
      navigation.navigate('Drama', { dramaId });
    }

    listenForAlerts(open).then(cleanup => {
      if (!active) return cleanup();
      remove = cleanup;
      void sync(true);
    }).catch(() => {
      if (__DEV__) console.warn('Device notifications unavailable in this build.');
    });
    const interval = localAlerts ? setInterval(() => {
      if (AppState.currentState === 'active') void sync(false);
    }, 90000) : undefined;
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void sync(false);
    });
    return () => { active = false; clearInterval(interval); subscription.remove(); remove?.(); };
  }, [navigation]);
}
