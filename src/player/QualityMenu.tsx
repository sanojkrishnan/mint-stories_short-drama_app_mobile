import { Spinner } from '../loading/Spinner';
﻿import { useLayoutEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setSeriesQuality, type Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

export type QualityControl = { open: () => void };

// Keep the hit area above the swipe list and clear of system insets.
export function QualityButton({ control }: { control: QualityControl }) {
  const insets = useSafeAreaInsets();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Playback speed and video quality" onPress={control.open}
      hitSlop={8} style={[styles.trigger, { top: insets.top, right: insets.right }]}>
      <View pointerEvents="none" style={styles.dots}>
        <View style={styles.dot} />
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>
    </Pressable>
  );
}

type Props = {
  speed: number;
  setSpeed: (speed: number) => void;
  setControl: (control?: QualityControl) => void;
  episodeId: string;
  source: Playback;
  visible: boolean;
  setVisible: (visible: boolean) => void;
  reload: () => void;
};

// Offer only the renditions encoded for this episode.
export function QualityMenu({ speed, setSpeed, episodeId, source, visible, setVisible, reload, setControl }: Props) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const fallback = source.preferred !== source.quality;

  // Attach only the active episode's menu to the fixed player button.
  useLayoutEffect(() => {
    // Discard any previous save error before opening.
    function open() {
      setFailed(false);
      setVisible(true);
    }
    setControl({ open });
    // Release the old menu when swiping or replacing the signed URL.
    return () => setControl(undefined);
  }, [setControl, setVisible]);

  // Prevent a swipe to the next episode before the server confirms the setting.
  function close() {
    if (!pending.current) setVisible(false);
  }

  // Refresh the signed playlist only after a successful preference update.
  async function choose(quality: string) {
    if (pending.current) return;
    if (quality === source.preferred) return close();
    pending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await setSeriesQuality(episodeId, quality);
      setVisible(false);
      reload();
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  // Show the effective mode and explain temporary automatic playback.
  function renderOption(quality: string) {
    const selected = source.quality === quality;
    // Submit only the tapped rendition.
    function select() {
      void choose(quality);
    }
    return (
      <Pressable key={quality} accessibilityRole="radio" accessibilityState={{ checked: selected }}
        disabled={saving} onPress={select} style={styles.option}>
        <Text style={[styles.label, { color: palette.text }]}>
          {quality === 'auto' ? 'Auto · Adjust to connection' : quality}
        </Text>
        {selected && <Text style={styles.check}>✓</Text>}
      </Pressable>
    );
  }

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel="Dismiss playback settings" style={styles.backdrop} onPress={close} />
        <View style={[styles.panel, { backgroundColor: palette.surface, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.option}>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>Playback speed</Text>
            {saving ? <Spinner color={colors.primary} /> :
              <Pressable accessibilityRole="button" hitSlop={10} onPress={close}>
                <Text style={[styles.label, { color: palette.text }]}>Close</Text>
              </Pressable>}
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(rate =>
              <Pressable key={rate} accessibilityRole="radio" accessibilityState={{ checked: speed === rate }}
                disabled={saving} onPress={() => { setSpeed(rate); close(); }}
                style={{ minWidth: 58, minHeight: 44, paddingHorizontal: 9, borderRadius: 14,
                  alignItems: 'center', justifyContent: 'center',
                  backgroundColor: speed === rate ? colors.primary : colors.primary + '18' }}>
                <Text style={{ fontWeight: '700', color: speed === rate ? colors.background : palette.text }}>
                  {rate === 1 ? 'Normal' : rate + '\u00d7'}
                </Text>
              </Pressable>)}
          </View>
          <Text accessibilityRole="header" style={[styles.heading, { color: palette.text, marginTop: 12 }]}>Video quality</Text>
          <Text style={{ color: palette.text }}>Applies to all episodes of this series for your account.</Text>
          {fallback && <Text style={{ color: palette.text }}>
            {source.preferred} is unavailable here. Auto is active for this episode.
          </Text>}
          {failed && <Text accessibilityRole="alert" style={{ color: palette.text }}>
            Could not save quality. Select an option to retry.
          </Text>}
          {['auto', ...source.qualities].map(renderOption)}
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { position: 'absolute', width: 68, height: 56, zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.background,
    borderColor: colors.ink, borderWidth: StyleSheet.hairlineWidth },
  backdrop: { flex: 1 },
  panel: { maxHeight: '80%', padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 10 },
  option: { minHeight: 52, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heading: { fontSize: 20, fontWeight: '800' },
  label: { fontSize: 16, fontWeight: '600' },
  check: { color: colors.primary, fontSize: 22, fontWeight: '800' },
});
