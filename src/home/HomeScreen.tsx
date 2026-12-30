import { SectionBoundary } from '../loading/SectionBoundary';
import { ResumeCatalogue } from './ResumeCard';
import { useOpenSeries } from '../player/useOpenSeries';
import { VideoLoader } from '../loading/VideoLoader';
import { waitForViews } from '../services/progress';
import Svg, { Path } from 'react-native-svg';
import { useReleaseAlerts } from './useReleaseAlerts';
import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { ScreenHeader } from '../screens/ScreenHeader';
import { type ComponentRef, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getHome, type Channel, type HomeData } from '../services/home';
import { colors } from '../theme/colors';
import { HomeSkeleton } from '../loading/HomeSkeleton';
import { HomeNotice } from './HomeStates';
import { StoryStrip } from './StoryStrip';
import type { HomeProps } from '../navigation/HomeStack';

/** Load the catalogue and keep the previous results visible during refresh. */
export function HomeScreen({ navigation }: HomeProps) {
  useReleaseAlerts(navigation);
  const styles = useStyles();
  const palette = usePalette();
  const shareCatalogue = useContext(ResumeCatalogue);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<HomeData>();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offsets = useRef(new Map<string, number>());

  // Unmount the complete feed so a retry starts with fresh rows and offsets.
  function showFailure() {
    offsets.current.clear();
    setData(undefined);
    setFailed(true);
  }

  /** Cancel superseded requests so an old response cannot replace newer rows. */
  async function reload() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      await waitForViews();
      if (controller.signal.aborted) return;
      const home = await getHome(controller.signal);
      if (!controller.signal.aborted) {
        setData(home);
        shareCatalogue(home);
        // Discard appended pages when a new preview arrives.
        setRevision(previous => previous + 1);
      }
    } catch {
      if (!controller.signal.aborted) showFailure();
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  // Retain the catalogue until the viewer pulls to refresh.
  useEffect(() => {
    void reload();
    // Cancel the pending catalogue request.
    return () => request.current?.abort();
  }, []);

  const { opening, openDrama } = useOpenSeries(navigation);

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
        // Recalculate after layout changes.
        onLayout={({ nativeEvent }) => { offsets.current.set(channel.id, nativeEvent.layout.y); }}>
        <SectionBoundary label={channel.title} key={revision}><StoryStrip key={revision} rowId={channel.id} stories={channel.dramas} title={channel.title} open={openDrama} onFailure={showFailure} /></SectionBoundary>
      </View>
    );
  }

  if (failed) return (
    <SafeAreaView edges={['left', 'right']} style={styles.screen}>
      <ScreenHeader title={<>Mint <Text style={styles.highlight}>Stories</Text></>} />
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <HomeNotice message="Could not load stories. Check your connection and try again." retry={reload} />
      </View>
    </SafeAreaView>
  );

  const hasCatalogue = data && (data.banners.length > 0 || data.channels.some(
    // A category may exist before any titles are published.
    (channel) => channel.dramas.length > 0,
  ));

  return (
    <SafeAreaView edges={['left', 'right']} style={styles.screen}>
      <ScreenHeader title={<>Mint <Text style={styles.highlight}>Stories</Text></>} />
      <ScrollView ref={scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={loading && !!data} onRefresh={reload}
          colors={[colors.primary]} tintColor={colors.primary} progressBackgroundColor={palette.surface} />}>
        {!data && loading && <HomeSkeleton />}
        {!!data?.banners.length && <SectionBoundary label="Featured" key={revision}><StoryStrip key={'featured-' + revision} rowId="featured" stories={data.banners} open={openDrama} onFailure={showFailure} /></SectionBoundary>}
        {data && <Pressable accessibilityRole="button" accessibilityLabel="Search series" style={styles.search}
          onPress={() => navigation.navigate('Search')}>
          <Svg width={21} height={21} viewBox="0 0 24 24">
            <Path d="M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6"
              fill="none" stroke={palette.text} strokeWidth={2} strokeLinecap="round" />
          </Svg>
          <Text style={styles.placeholder}>Search series</Text>
        </Pressable>}
        {hasCatalogue && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {data.channels.map(renderChip)}
          </ScrollView>
        )}
        {hasCatalogue && data.channels.map(renderChannel)}
        {data && !hasCatalogue && (
          <HomeNotice empty message="No stories yet. Check back soon." retry={reload} />
        )}
      </ScrollView>
      {opening && <VideoLoader />}
    </SafeAreaView>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  content: { gap: 16, paddingTop: 12, paddingBottom: 36, flexGrow: 1 },
  highlight: { color: colors.primary },
  search: { flexDirection: 'row', gap: 10, alignItems: 'center', minHeight: 46, borderRadius: 23,
    marginHorizontal: 16, paddingHorizontal: 16, backgroundColor: palette.text + '10',
    borderWidth: 1, borderColor: palette.text + '26' },
  placeholder: { fontSize: 16, color: palette.text, opacity: 0.75 },
  chips: { paddingHorizontal: 16, gap: 8 },
  chip: {
    minHeight: 44, paddingHorizontal: 18, justifyContent: 'center', borderRadius: 24,
    borderWidth: 1, borderColor: colors.primary,
  },
  chipText: { fontWeight: '700', fontSize: 15, color: palette.text },
}));
