import { useVip } from '../services/VipMembership';
import { useOpenSeries } from '../player/useOpenSeries';
import { VideoLoader } from '../loading/VideoLoader';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { ScreenHeader } from '../screens/ScreenHeader';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StoryGrid } from '../catalogue/StoryGrid';
import type { LibraryProps } from '../navigation/HomeStack';
import { setFavorite } from '../services/drama';
import type { Story } from '../services/home';
import { getLibraryPage, type Segment } from '../services/library';
import { colors } from '../theme/colors';

const segments: Record<Segment, string> = { favorites: 'Favorites', history: 'Watch history' };

// Keep the saved list mounted until an explicit refresh or account change.
export function LibraryScreen({ navigation }: LibraryProps) {
  const styles = useStyles();
  const { profile } = useVip();
  const [segment, setSegment] = useState<Segment>('favorites');
  const [historyOpened, setHistoryOpened] = useState(false);
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(false);

  const { opening, openDrama } = useOpenSeries(navigation);

  // Render one of the two mutually exclusive library sections.
  function renderSegment(value: Segment) {
    const selected = segment === value;

    // Mount history only after the first explicit request.
    function selectSegment() {
      if (value === 'history') setHistoryOpened(true);
      setSegment(value);
      setError('');
    }

    return (
      <Pressable accessibilityRole="tab" accessibilityState={{ selected }} onPress={selectSegment}
        style={[styles.tab, selected && styles.selected]}>
        <Text style={[styles.label, selected && styles.light]}>{segments[value]}</Text>
      </Pressable>
    );
  }

  // Keep removal separate from opening the cover.
  function renderRemove(story: Story, remove: () => void) {
    const busy = removing === story._id;

    // Remove the confirmed favorite from the current grid.
    async function removeFavorite() {
      if (pending.current) return;
      pending.current = true;
      setRemoving(story._id);
      setError('');
      try {
        await setFavorite(story._id, false);
        remove();
      } catch {
        setError('Could not remove this favorite. Please try again.');
      } finally {
        pending.current = false;
        setRemoving('');
      }
    }

    return (
      <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + story.title + ' from favorites'}
        accessibilityState={{ busy }} style={styles.remove} onPress={removeFavorite} disabled={!!removing}>
        {busy ? <Spinner color={colors.primary} /> : <Text style={styles.removeLabel}>Remove</Text>}
      </Pressable>
    );
  }

  const favorites = segment === 'favorites';
  return (
    <SafeAreaView edges={['left', 'right']} style={styles.screen}>
      <ScreenHeader title="Library" />
      <View style={styles.segments}>
        {renderSegment('favorites')}
        {renderSegment('history')}
      </View>
      {favorites && !!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
      <View style={{ flex: 1, display: favorites ? 'flex' : 'none' }}>
        <StoryGrid key={profile?.type ?? 'guest'} load={(page, signal) => getLibraryPage('favorites', page, signal)}
          open={openDrama} empty="Your favorite stories will appear here." renderAction={renderRemove} />
      </View>
      {historyOpened && <View style={{ flex: 1, display: favorites ? 'none' : 'flex' }}>
        <StoryGrid key={profile?.type ?? 'guest'} load={(page, signal) => getLibraryPage('history', page, signal)}
          open={openDrama} empty="Start an episode to see it here." />
      </View>}
      {opening && <VideoLoader />}
    </SafeAreaView>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  segments: { flexDirection: 'row', marginHorizontal: 20, marginVertical: 18, borderWidth: 1,
    borderColor: colors.primary, borderRadius: 24, padding: 3 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 22 },
  selected: { backgroundColor: colors.primary },
  label: { color: palette.text, fontWeight: '700', fontSize: 15 },
  light: { color: colors.background },
  remove: { paddingVertical: 12, alignItems: 'center', minHeight: 44 },
  removeLabel: { color: colors.primary, fontSize: 12, fontWeight: '700' },
  error: { marginHorizontal: 20, marginBottom: 12, color: palette.text, fontWeight: '600' },
}));
