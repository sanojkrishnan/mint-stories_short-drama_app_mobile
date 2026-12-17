import { ReleaseBell } from './ReleaseBell';
import { CoinBalance } from '../screens/CoinBalance';
import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { ThemeToggle } from '../theme/ThemeToggle';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getHome, type Channel, type HomeData, type Story } from '../services/home';
import { colors } from '../theme/colors';
import { HomeNotice, HomeSkeleton } from './HomeStates';
import { StoryStrip } from './StoryStrip';
import type { HomeProps } from '../navigation/HomeStack';

/** Load the catalogue and keep the previous results visible during refresh. */
export function HomeScreen({ navigation }: HomeProps) {
  const styles = useStyles();
  const palette = usePalette();
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<HomeData>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<string, number>());

  /** Cancel superseded requests so an old response cannot replace newer rows. */
  async function reload() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const home = await getHome(controller.signal);
      if (!controller.signal.aborted) {
        setData(home);
        // Discard appended pages when a new preview arrives.
        setRevision(previous => previous + 1);
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  // Fetch on mount and cancel requests when the session ends.
  useEffect(() => {
    void reload();
    // Stop all catalogue and history lookups.
    return () => request.current?.abort();
  }, []);

  /** Navigate with the selected title, regardless of its source row. */
  function openDrama(story: Story) {
    navigation.navigate('Drama', { dramaId: story._id });
  }

  /** Jump to the measured section without fetching another page. */
  function renderChip(channel: Channel) {
    /** Scroll to the heading of this channel. */
    function jumpToSection() {
      const y = offsets.current.get(channel.id);
      if (y !== undefined) scroll.current?.scrollTo({ y, animated: true });
    }

    return (
      <Pressable key={channel.id} accessibilityRole="button" onPress={jumpToSection} style={styles.chip}>
        <Text style={styles.chipText}>{channel.title}</Text>
      </Pressable>
    );
  }

  /** Measure each row directly inside the vertical scroll container. */
  function renderChannel(channel: Channel) {
    return (
      <View key={channel.id}
        // Recalculate after layout changes, including history appearing or disappearing.
        onLayout={({ nativeEvent }) => { offsets.current.set(channel.id, nativeEvent.layout.y); }}>
        <StoryStrip key={revision} rowId={channel.id} stories={channel.dramas} title={channel.title} open={openDrama} />
      </View>
    );
  }

  const hasCatalogue = data && (data.banners.length > 0 || data.channels.some(
    // A category may exist before any titles are published.
    (channel) => channel.dramas.length > 0,
  ));

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScrollView ref={scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload}
          colors={[colors.primary]} tintColor={colors.primary} progressBackgroundColor={palette.surface} />}>
        <View style={styles.header}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.heading}>Mint <Text style={styles.highlight}>Stories</Text></Text>
          <CoinBalance />
          <ReleaseBell navigation={navigation} />
          <ThemeToggle />
        </View>
        {!data && loading && <HomeSkeleton />}
        {failed && <HomeNotice message="Couldn’t load stories. Check your connection." retry={reload} />}
        {!!data?.banners.length && <StoryStrip stories={data.banners} open={openDrama} />}
        {hasCatalogue && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {data.channels.map(renderChip)}
          </ScrollView>
        )}
        {data && (data.history.length > 0 || data.moreHistory) && <StoryStrip key={revision} rowId="history"
          more={data.moreHistory} stories={data.history} title="Continue watching" open={openDrama} />}
        {data?.historyFailed && !failed && !loading && (
          <HomeNotice message="Some watch history couldn’t load." retry={reload} />
        )}
        {hasCatalogue && data.channels.map(renderChannel)}
        {data && !hasCatalogue && !data.history.length && !data.historyFailed && !failed && (
          <HomeNotice empty message="No stories yet. Check back soon." retry={reload} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  content: { gap: 22, paddingTop: 14, paddingBottom: 36, flexGrow: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 10 },
  heading: { flex: 1, fontSize: 28, fontWeight: '900', color: palette.text, letterSpacing: -1 },
  highlight: { color: colors.primary },
  chips: { paddingHorizontal: 20, gap: 10 },
  chip: {
    minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', borderRadius: 24,
    borderWidth: 1, borderColor: colors.primary,
  },
  chipText: { fontWeight: '700', fontSize: 15, color: palette.text },
}));
