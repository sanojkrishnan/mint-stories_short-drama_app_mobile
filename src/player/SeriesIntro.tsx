import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { colors } from '../theme/colors';

// Keep the new title visible through buffering and the opening frames.
export function SeriesIntro({ title, loading }: { title: string; loading: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [done, setDone] = useState(false);

  // Start the reading interval only once the viewer can see episode one.
  useEffect(() => {
    if (loading || done) return;
    const fade = Animated.timing(opacity, { toValue: 0, delay: 2400, duration: 350, useNativeDriver: true });
    fade.start(({ finished }) => { if (finished) setDone(true); });
    return () => fade.stop();
  }, [loading, done, opacity]);

  if (done) return null;
  return <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.notice, { opacity }]}>
    <Text style={styles.caption}>SERIES COMPLETE</Text>
    <Text style={styles.title} numberOfLines={2}>{title}</Text>
    <Text style={styles.line}>{loading ? 'Loading new series...' : 'New series'}{'  \u00b7  Episode 1'}</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  notice: { position: 'absolute', top: '19%', alignSelf: 'center', maxWidth: '86%', borderRadius: 18,
    backgroundColor: colors.playerBlack + 'B8', paddingHorizontal: 22, paddingVertical: 15, gap: 5 },
  caption: { color: colors.background + 'C9', fontWeight: '700', fontSize: 11, letterSpacing: 1.6, textAlign: 'center' },
  title: { color: colors.background, fontWeight: '800', fontSize: 22, textAlign: 'center' },
  line: { color: colors.background, fontSize: 14, textAlign: 'center' },
});
