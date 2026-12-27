import { ErrorStrip } from '../loading/ErrorStrip';
import { useErrorAlert } from '../loading/useErrorAlert';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable,
  StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getComments, postComment, type EpisodeComment } from '../services/social';
import { colors } from '../theme/colors';

type Props = { episodeId: string; close: () => void; added: () => void };

// Present the discussion above the paused episode.
export function CommentsSheet({ episodeId, close, added }: Props) {
  const styles = useStyles();
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const list = useRef<FlatList<EpisodeComment>>(null);
  const pending = useRef<AbortController | null>(null);
  const [items, setItems] = useState<EpisodeComment[]>([]);
  const [cursor, setCursor] = useState<string | null>();
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [postFailed, setPostFailed] = useState(false);
  useErrorAlert(postFailed ? 'Could not post your comment. Please try again.' : failed && 'Could not load comments.', failed && !postFailed ? loadMore : undefined);

  // Append older pages without changing the position of newer posts.
  const loadComments = useCallback(async (before?: string) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const page = await getComments(episodeId, before, controller.signal);
      if (controller.signal.aborted) return;
      // Replace the first page on initial load.
      setItems(previous => before ? [...previous, ...page.items] : page.items);
      setCursor(page.next);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setLoading(false);
      }
    }
  }, [episodeId]);

  // Fetch the discussion only when opened.
  useEffect(() => {
    void loadComments();
    // Cancel requests when the viewer closes the discussion.
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [loadComments]);

  // Fetch older comments automatically while scrolling.
  function reachEnd() {
    if (cursor && !failed && !loading) void loadComments(cursor);
  }

  // Keep comment rows stable when a post is prepended.
  function commentKey(item: EpisodeComment) {
    return item._id;
  }

  // Retry from the last successful cursor.
  function loadMore() {
    void loadComments(cursor ?? undefined);
  }

  // Keep the draft available if posting fails.
  async function submit() {
    if (!draft.trim() || sending) return;
    setSending(true);
    setPostFailed(false);
    try {
      const comment = await postComment(episodeId, draft.trim());
      // Place the confirmed comment first.
      setItems(previous => [comment, ...previous]);
      setDraft('');
      added();
      list.current?.scrollToOffset({ offset: 0 });
    } catch {
      setPostFailed(true);
    } finally {
      setSending(false);
    }
  }

  // Render plain text with the public author name.
  function renderComment({ item }: { item: EpisodeComment }) {
    return <View style={styles.row}>
      <Text style={styles.name}>{item.author}</Text>
      <Text style={styles.text}>{item.text}</Text>
    </View>;
  }

  const disabled = sending || !draft.trim() || cursor === undefined;
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.dismiss} onPress={close} accessibilityLabel="Dismiss comments" />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.bar}>
            <Text style={styles.title}>Comments</Text>
            <Pressable onPress={close} accessibilityRole="button"><Text style={styles.action}>Done</Text></Pressable>
          </View>
          <FlatList style={{ flex: 1 }} ref={list} data={items} renderItem={renderComment} keyboardShouldPersistTaps="handled"
            onEndReached={reachEnd} onEndReachedThreshold={0.5} keyExtractor={commentKey}
            ListEmptyComponent={!loading && !failed ? <Text style={styles.text}>Be the first to comment.</Text> : undefined}
            ListFooterComponent={loading ? <Spinner color={colors.primary} /> : failed || cursor ? (
              <Pressable onPress={loadMore} accessibilityRole="button">
                <Text style={styles.action}>{failed ? 'Retry loading comments' : 'Older comments'}</Text>
              </Pressable>
            ) : undefined} />
          <View style={styles.bar}>
            <TextInput style={styles.input} placeholder="Add a comment" placeholderTextColor={palette.text}
              accessibilityLabel="Add a comment" value={draft} onChangeText={setDraft}
              editable={!sending} maxLength={500} multiline />
            <Pressable accessibilityRole="button" disabled={disabled} onPress={submit}>
              <Text style={[styles.action, disabled && styles.disabled]}>{sending ? 'Posting…' : 'Post'}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
      <ErrorStrip modal />
    </Modal>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  container: { flex: 1 },
  dismiss: { flex: 1 },
  sheet: { height: '72%', backgroundColor: palette.surface, borderTopLeftRadius: 24,
    borderTopRightRadius: 24, paddingHorizontal: 20 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  title: { fontWeight: '800', color: palette.text, fontSize: 19 },
  row: { paddingVertical: 10, gap: 4 },
  name: { fontWeight: '700', color: palette.text },
  text: { color: palette.text, lineHeight: 21 },
  input: { flex: 1, minHeight: 44, maxHeight: 80, borderWidth: 1, borderRadius: 20,
    borderColor: palette.text, paddingHorizontal: 14, color: palette.text },
  action: { padding: 13, color: colors.primary, fontWeight: '700' },
  disabled: { opacity: 0.5 },
}));
