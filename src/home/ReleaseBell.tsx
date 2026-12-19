import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, FlatList, Modal, Pressable, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import * as SecureStore from 'expo-secure-store';
import Svg, { Path } from 'react-native-svg';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { deviceKey, lastRead } from '../services/accountStorage';
import { changeAlerts, listenForAlerts, supported } from '../services/releaseAlerts';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import type { HomeProps } from '../navigation/HomeStack';

type Release = { id: string; dramaId: string; title: string; episodeNumber?: number; createdAt: string };

// Keep an in-app release inbox available even without push permissions.
export function ReleaseBell({ navigation }: Pick<HomeProps, 'navigation'>) {
  const { text, surface } = usePalette();
  const focused = useIsFocused();
  const [items, setItems] = useState<Release[]>([]);
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);

  // Ignore out-of-order responses on foreground or manual refresh.
  const refresh = useCallback(async () => {
    const request = ++latest.current;
    try {
      const result = await apiClient.get<ApiResponse<Release[]>>('/releases');
      if (request === latest.current) {
        setItems(result.data.data);
        setFailed(false);
      }
    } catch {
      if (request === latest.current) setFailed(true);
    }
  }, []);

  // Show series detail without bypassing episode access checks.
  const showDrama = useCallback((dramaId: string) => {
    setOpen(false);
    navigation.getParent()?.navigate('Home');
    navigation.navigate('Drama', { dramaId });
  }, [navigation]);

  // Attach native listeners once and restore local alert preferences.
  useEffect(() => {
    let active = true;
    let remove: (() => void) | undefined;
    SecureStore.getItemAsync(lastRead).then(value => setSeen(value ?? '')).catch(() => setSeen(''));
    SecureStore.getItemAsync(deviceKey).then(value => setEnabled(!!value)).catch(() => setEnabled(false));
    if (supported) {
      listenForAlerts(showDrama, refresh).then(cleanup => {
        if (active) remove = cleanup;
        else cleanup();
      }).catch(() => setError('Device alerts are unavailable.'));
    }
    return () => { active = false; remove?.(); };
  }, [refresh, showDrama]);

  // Refresh on Home focus, app resume and periodically during browsing.
  useEffect(() => {
    if (!focused) return;
    void refresh();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 90000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { subscription.remove(); clearInterval(timer); };
  }, [focused, refresh]);

  // Clear the unread indicator only after the inbox is visible.
  useEffect(() => {
    if (open && items[0]) {
      setSeen(items[0].id);
      void SecureStore.setItemAsync(lastRead, items[0].id).catch(() => undefined);
    }
  }, [open, items]);

  // Commit the switch only after registration succeeds.
  async function toggle(value: boolean) {
    setSaving(true);
    setError('');
    try {
      await changeAlerts(value);
      setEnabled(value);
    } catch {
      setError('Check notification permission and your connection, then try again.');
    } finally { setSaving(false); }
  }

  const unread = items.length > 0 && seen !== undefined && items[0].id !== seen;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={unread ? 'New notifications' : 'Notifications'}
      onPress={() => { setOpen(true); void refresh(); }} style={{ padding: 11 }}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4ZM10 20q2 3 4 0" fill="none"
          stroke={text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      {unread && <View style={{ position: 'absolute', top: 8, right: 8, width: 10, height: 10,
        borderRadius: 5, backgroundColor: colors.primary }} />}
    </Pressable>
    <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
      <SafeAreaView style={{ flex: 1, backgroundColor: surface, paddingHorizontal: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: text, fontSize: 26, fontWeight: '800' }}>Notifications</Text>
          <Pressable onPress={() => setOpen(false)}><Text style={{ color: colors.primary, padding: 14 }}>Done</Text></Pressable>
        </View>
        {supported && <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 14 }}>
          <Text style={{ color: text, flex: 1 }}>New series and episode alerts</Text>
          <Switch accessibilityLabel="Device notifications" value={enabled} disabled={saving} onValueChange={toggle} />
        </View>}
        {!!error && <Text style={{ color: text }}>{error}</Text>}
        {failed && <Pressable onPress={refresh}><Text style={{ color: colors.primary, padding: 16 }}>Unable to refresh. Retry</Text></Pressable>}
        <FlatList data={items} keyExtractor={item => item.id}
          ListEmptyComponent={failed ? undefined : <Text style={{ color: text, marginTop: 24 }}>No new releases yet.</Text>}
          renderItem={({ item }) => <Pressable onPress={() => showDrama(item.dramaId)}
            style={{ paddingVertical: 18, gap: 6, borderBottomWidth: 1, borderColor: text + '22' }}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>
              {item.episodeNumber ? 'New episode ' + item.episodeNumber : 'New series'}
            </Text>
            <Text style={{ color: text, fontSize: 18, fontWeight: '700' }}>{item.title}</Text>
            <Text style={{ color: text }}>{new Date(item.createdAt).toLocaleDateString()}</Text>
          </Pressable>} />
      </SafeAreaView>
    </Modal>
  </>;
}
