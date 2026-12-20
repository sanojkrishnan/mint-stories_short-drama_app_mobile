import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { useState } from 'react';
import { firstInWindow, useEpisodeWindow, windowSize } from './useEpisodeWindow';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Episode } from '../services/drama';
import { colors } from '../theme/colors';

type Props = {
  eligible: number[];
  total: number;
  dramaId: string;
  episodes: Episode[];
  current: number;
  setVisible: (visible: boolean) => void;
  selectEpisode: (number: number) => void;
};

// Open an episode grid over the paused player.
export function EpisodePicker({ eligible, total, dramaId, episodes, current, setVisible, selectEpisode }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const [first, setFirst] = useState(firstInWindow(current));
  const { available, loading, failed, retry } = useEpisodeWindow(dramaId, first, episodes);
  const last = Math.min(total, first + windowSize - 1);
  const numbers = [];
  for (let number = first; number <= last; number++) numbers.push(number);

  // Browse earlier episodes without moving the player.
  function previous() {
    setFirst(first - windowSize);
  }

  // Browse later episodes without moving the player.
  function next() {
    setFirst(first + windowSize);
  }

  // Return to the same episode.
  function close() {
    setVisible(false);
  }

  // Mark unavailable and locked episodes before selection.
  function renderTile(number: number) {
    const episode = available.get(number);
    const selected = number === current;
    const state = !episode ? 'Not ready' : !eligible.includes(number) ? 'Locked' : '';

    // Select this episode and close the sheet.
    function choose() {
      selectEpisode(number);
    }

    return (
      <Pressable key={number} accessibilityRole="button" disabled={!!state} accessibilityState={{ selected, disabled: !!state }}
        onPress={choose} style={[styles.tile, !!state && styles.disabled, selected && styles.selected]}>
        <Text style={[styles.text, selected && styles.light]}>{number}</Text>
        {!!state && <Text style={[styles.text, selected && styles.light]}>{state}</Text>}
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Dismiss episodes" />
      <View style={[styles.sheet, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.heading}>
          <Text style={styles.title}>Episodes</Text>
          <Pressable onPress={close} accessibilityRole="button" hitSlop={12}>
            <Text style={styles.text}>Close</Text>
          </Pressable>
        </View>
        {total > windowSize && <View style={styles.heading}>
          <Pressable disabled={first === 1} onPress={previous} accessibilityRole="button" hitSlop={10}>
            <Text style={[styles.text, first === 1 && styles.disabled]}>Previous</Text>
          </Pressable>
          <Text style={styles.text}>{first} - {last} / {total}</Text>
          <Pressable disabled={last === total} onPress={next} accessibilityRole="button" hitSlop={10}>
            <Text style={[styles.text, last === total && styles.disabled]}>Next</Text>
          </Pressable>
        </View>}
        {failed ? <Pressable onPress={retry} accessibilityRole="button">
          <Text style={styles.text}>Could not load episodes. Retry</Text>
        </Pressable> : loading ? <Spinner color={colors.primary} /> :
          <ScrollView contentContainerStyle={styles.grid}>{numbers.map(renderTile)}</ScrollView>}
      </View>
    </Modal>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  disabled: { opacity: 0.4 },
  backdrop: { flex: 1, backgroundColor: 'transparent' },
  sheet: { maxHeight: '70%', padding: 22, backgroundColor: palette.surface,
    borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  title: { color: palette.text, fontSize: 22, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { minWidth: 56, minHeight: 48, borderRadius: 12, alignItems: 'center',
    justifyContent: 'center', borderColor: colors.primary, borderWidth: 1, padding: 8 },
  selected: { backgroundColor: colors.primary },
  text: { color: palette.text, fontWeight: '700' },
  light: { color: colors.background },
}));
