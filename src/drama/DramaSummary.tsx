import { useVip } from '../services/VipMembership';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { StoryCard } from '../home/StoryCard';
import { setFavorite, type DramaDetail } from '../services/drama';
import { colors } from '../theme/colors';

/** Show the cover, metadata and account-specific favorite control. */
export function DramaSummary({ detail }: { detail: DramaDetail }) {
  const styles = useStyles();
  const { drama, status, total } = detail;
  const { profile } = useVip();
  const [selected, setSelected] = useState(detail.favorite);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  /** Prompt guests before attempting to change any account data. */
  async function toggleFavorite() {
    if (profile?.type !== 'registered') {
      Alert.alert('Sign in required', 'Sign in to save stories to your favorites.');
      return;
    }
    if (saving) return;
    setSaving(true);
    setFailed(false);
    try {
      setSelected(await setFavorite(drama._id, !selected));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  /** Display each catalogue tag as a non-interactive label. */
  function renderTag(tag: string) {
    return <Text key={tag} style={styles.tag}>{tag}</Text>;
  }

  return (
    <View style={styles.summary}>
      <View style={styles.hero}>
        <StoryCard story={drama} index={0} />
        <View style={styles.info}>
          <Text style={styles.badge}>{status}</Text>
          <Text accessibilityRole="header" style={styles.title}>{drama.title}</Text>
          <Text style={styles.copy}>{total} {total === 1 ? 'episode' : 'episodes'}</Text>
          <Pressable accessibilityRole="button" accessibilityState={{ selected, busy: saving }}
            accessibilityLabel={selected ? 'Remove from favorites' : 'Add to favorites'}
            disabled={saving} onPress={toggleFavorite} style={styles.favorite}>
            {saving ? <Spinner color={colors.primary} /> : (
              <Text style={styles.heart}>{selected ? '♥' : '♡'}</Text>
            )}
            <Text style={styles.action}>{selected ? 'Saved' : 'Favorite'}</Text>
          </Pressable>
        </View>
      </View>
      {failed && (
        <Pressable accessibilityRole="button" onPress={toggleFavorite}>
          <Text style={styles.action}>Couldn’t update favorites. Retry</Text>
        </Pressable>
      )}
      {!!drama.tags?.length && <View style={styles.tags}>{drama.tags.map(renderTag)}</View>}
      <Text style={styles.copy}>{drama.synopsis?.trim() || 'No synopsis available yet.'}</Text>
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  summary: { gap: 16 },
  hero: { flexDirection: 'row', gap: 18, alignItems: 'center' },
  info: { flex: 1, alignItems: 'flex-start', gap: 10 },
  badge: {
    backgroundColor: palette.text, color: palette.surface, fontWeight: '700', fontSize: 12,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16,
  },
  title: { fontWeight: '800', color: palette.text, fontSize: 23, letterSpacing: -0.6 },
  copy: { fontSize: 15, lineHeight: 23, color: palette.text },
  favorite: { flexDirection: 'row', gap: 7, minHeight: 44, alignItems: 'center' },
  action: { fontWeight: '700', color: palette.text },
  heart: { color: colors.primary, fontSize: 28 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { borderWidth: 1, borderColor: colors.primary, borderRadius: 18, paddingHorizontal: 12,
    paddingVertical: 6, color: palette.text, fontSize: 13 },
}));
