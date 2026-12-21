import { useEffect } from 'react';
import type { HomeProps } from '../navigation/HomeStack';
import { listenForAlerts, syncAlerts, supported } from '../services/releaseAlerts';

// Keep device alerts active across tabs.
export function useReleaseAlerts(navigation: HomeProps['navigation']) {
  useEffect(() => {
    if (!supported) return;
    let active = true;
    let remove: (() => void) | undefined;

    // Open the selected series without bypassing normal playback permissions.
    function open(dramaId: string) {
      if (!active) return;
      navigation.getParent()?.navigate('Home');
      navigation.navigate('Drama', { dramaId });
    }

    listenForAlerts(open).then(cleanup => {
      if (!active) return cleanup();
      remove = cleanup;
      return syncAlerts(true);
    }).catch(() => {
      if (__DEV__) console.warn('Device notifications unavailable in this build.');
    });
    return () => { active = false; remove?.(); };
  }, [navigation]);
}
