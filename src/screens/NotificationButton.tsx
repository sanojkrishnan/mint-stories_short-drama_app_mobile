import { useRef, useState } from 'react';
import { Alert, FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { usePagedList } from '../catalogue/usePagedList';
import { Spinner } from '../loading/Spinner';
import { clearNotifications, getUnreadNotifications, openNotification, type ReleaseNotice } from '../services/notifications';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

type Tabs = { Home: { screen: 'Drama'; params: { dramaId: string }; initial: false } };

// Mount the unread list only while the viewer is using it.
export function NotificationButton() {
  const { text } = usePalette();
  const [visible, setVisible] = useState(false);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel="Unread notifications"
      onPress={() => setVisible(true)} style={styles.button}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path d="M5 10a7 7 0 0 1 14 0v4l2 4H3l2-4ZM10 21q2 2 4 0M12 2v1"
          fill="none" stroke={text} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
    {visible && <NotificationPanel close={() => setVisible(false)} />}
  </>;
}

// Leave receipts unchanged when someone just looks through the list.
function NotificationPanel({ close }: { close: () => void }) {
  const navigation = useNavigation<NavigationProp<Tabs>>();
  const { surface, text } = usePalette();
  const insets = useSafeAreaInsets();
  const cursor = useRef<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [cleared, setCleared] = useState(false);

  // Adapt the release cursor to the shared paged list.
  async function load(_page: number, signal: AbortSignal) {
    const page = await getUnreadNotifications(cursor.current, signal);
    cursor.current = page.nextCursor ?? undefined;
    return { items: page.items.map(item => ({ ...item, _id: item.id })), hasMore: !!page.nextCursor };
  }

  const list = usePagedList(load);

  // Only change the panel after the server confirms the action.
  async function submit(item?: ReleaseNotice) {
    if (busy || !list.items.length) return;
    setBusy(true);
    try {
      if (item) {
        await openNotification(item.id);
        close();
        navigation.navigate('Home', { screen: 'Drama', params: { dramaId: item.dramaId }, initial: false });
      } else {
        await clearNotifications(list.items[0].id);
        setCleared(true);
      }
    } catch {
      Alert.alert('Could not update notifications', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Clarify that clearing includes unread pages beyond the visible items.
  function confirmClear() {
    Alert.alert('Clear all unread notifications?', 'This clears the entire list for your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', onPress: () => void submit() },
    ]);
  }

  // Open the public series page without granting or spending an episode unlock.
  function renderNotice({ item }: { item: ReleaseNotice }) {
    return <Pressable disabled={busy} accessibilityRole="button" onPress={() => void submit(item)}
      style={({ pressed }) => [styles.row, { borderColor: text + '22', opacity: pressed ? 0.6 : 1 }]}>
      <View style={styles.dot} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: text, fontSize: 16, fontWeight: '700' }}>{item.title}</Text>
        <Text style={{ color: text, opacity: 0.75 }}>
          {item.episodeNumber ? 'New episode ' + item.episodeNumber : 'New series'}
          {'  /  '}{new Date(item.createdAt).toLocaleDateString()}
        </Text>
      </View>
      <Text style={{ color: text, fontSize: 22 }}>{'\u203a'}</Text>
    </Pressable>;
  }

  return <Modal visible transparent animationType="slide" onRequestClose={() => { if (!busy) close(); }}>
    <Pressable disabled={busy} style={{ flex: 1 }} onPress={close} accessibilityLabel="Dismiss notifications" />
    <View style={[styles.sheet, { backgroundColor: surface, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.title, { color: text }]}>Notifications</Text>
        {!cleared && !!list.items.length && <Pressable accessibilityRole="button" onPress={confirmClear}
          disabled={busy} style={styles.button}><Text style={styles.action}>Clear</Text></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Close notifications" style={styles.button}
          disabled={busy} onPress={close}><Text style={{ color: text, fontSize: 26 }}>{'\u00d7'}</Text></Pressable>
      </View>
      {busy && <Spinner color={colors.primary} />}
      <FlatList data={cleared ? [] : list.items} renderItem={renderNotice} keyExtractor={item => item.id}
        ListEmptyComponent={cleared || list.phase === 'idle' && !list.hasMore
          ? <Text style={[styles.empty, { color: text }]}>No unread notifications</Text> : undefined}
        ListFooterComponent={cleared ? undefined : list.phase === 'loading' ? <Spinner color={colors.primary} />
          : list.phase === 'failed' || list.hasMore ? <Pressable accessibilityRole="button" disabled={busy}
            style={styles.button} onPress={list.phase === 'failed' ? list.retry : list.loadMore}>
            <Text style={styles.action}>{list.phase === 'failed' ? 'Could not load notifications. Retry' : 'Load more'}</Text>
          </Pressable> : undefined} />
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  button: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: { height: '72%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 21, fontWeight: '800' },
  action: { color: colors.primary, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 17, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  empty: { textAlign: 'center', paddingVertical: 48 },
});
