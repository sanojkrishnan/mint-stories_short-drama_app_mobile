import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { SearchProps } from '../navigation/HomeStack';
import { getPage } from '../services/catalogue';
import type { Story } from '../services/home';
import { readRecentSearches, saveRecentSearches } from '../services/recentSearches';
import { colors } from '../theme/colors';
import { StoryGrid } from './StoryGrid';

// Search titles and tags after a short pause, or immediately on submit.
export function SearchScreen({ navigation }: SearchProps) {
  const styles = useStyles();
  const palette = usePalette();
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [recent, setRecent] = useState<string[]>();
  const term = input.trim();

  // Load device history once before merging new searches.
  useEffect(() => {
    let mounted = true;
    // Ignore late reads after leaving Search.
    async function restore() {
      const terms = await readRecentSearches();
      if (mounted) setRecent(terms);
    }

    void restore();
    // Stop applying device reads on unmount.
    return () => { mounted = false; };
  }, []);

  // Delay requests until typing stops and cancel timers for obsolete terms.
  useEffect(() => {
    if (query === term) return;
    // Apply the latest normalized query.
    const timer = setTimeout(() => setQuery(term), 350);
    // Discard pending searches when input changes.
    return () => clearTimeout(timer);
  }, [term, query]);

  // Move each executed query to the front without storing duplicate casing.
  useEffect(() => {
    if (!query || !recent || recent[0] === query) return;
    const terms = [query];
    for (const value of recent) {
      if (value.toLowerCase() !== query.toLowerCase()) terms.push(value);
      if (terms.length === 8) break;
    }
    setRecent(terms);
    saveRecentSearches(terms);
  }, [query, recent]);

  // Submit the current text or an existing device history entry.
  function search(value: string) {
    Keyboard.dismiss();
    setInput(value);
    setQuery(value.trim());
  }

  // Skip the debounce on keyboard submission.
  function submit() {
    search(term);
  }

  // Show recent searches again without sending an empty query.
  function clearInput() {
    setInput('');
    setQuery('');
  }

  // Remove the device's recent search list.
  function clearRecent() {
    setRecent([]);
    saveRecentSearches([]);
  }

  // Delegate encoding and paging to the authenticated catalogue client.
  function loadResults(page: number, signal: AbortSignal) {
    return getPage<Story>('/search', page, signal, { q: query });
  }

  // Return to the current search when the viewer closes a drama.
  function openDrama(story: Story) {
    navigation.navigate('Drama', { dramaId: story._id });
  }

  // Display a saved search term as a tappable row.
  function renderTerm(value: string) {
    // Repeat a previous query immediately.
    function repeat() {
      search(value);
    }

    return (
      <Pressable key={value} accessibilityRole="button" onPress={repeat} style={styles.row}>
        <Text style={styles.term} numberOfLines={2}>{value}</Text>
        <Text style={styles.action}>↗</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.field}>
        <TextInput autoFocus value={input} onChangeText={setInput} maxLength={100}
          placeholder="Search titles or tags" placeholderTextColor={palette.text}
          accessibilityLabel="Search titles or tags" autoCapitalize="none" autoCorrect={false}
          returnKeyType="search" onSubmitEditing={submit} selectionColor={colors.primary} style={styles.input} />
        {!!input && (
          <Pressable accessibilityRole="button" onPress={clearInput} hitSlop={8}>
            <Text style={styles.action}>Clear</Text>
          </Pressable>
        )}
      </View>
      {!term && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.recent}>
          {recent?.length ? (
            <>
              <View style={styles.row}>
                <Text style={styles.heading}>Recent searches</Text>
                <Pressable accessibilityRole="button" onPress={clearRecent} hitSlop={8}>
                  <Text style={styles.action}>Clear all</Text>
                </Pressable>
              </View>
              {recent.map(renderTerm)}
            </>
          ) : <Text style={styles.term}>Search by drama title or tag.</Text>}
        </ScrollView>
      )}
      {!!term && term === query && (
        <StoryGrid key={query} load={loadResults} open={openDrama} empty="No results. Try another title or tag." />
      )}
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.surface },
  field: { marginHorizontal: 20, marginVertical: 14, paddingHorizontal: 16, borderRadius: 18,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.primary },
  input: { flex: 1, paddingVertical: 14, paddingRight: 10, fontSize: 17, color: palette.text },
  recent: { paddingHorizontal: 22, paddingTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, minHeight: 50 },
  heading: { fontSize: 18, fontWeight: '800', color: palette.text },
  action: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  term: { flex: 1, color: palette.text, fontSize: 16 },
}));
