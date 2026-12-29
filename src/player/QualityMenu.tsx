import { ErrorStrip } from '../loading/ErrorStrip';
import { useErrorAlert } from '../loading/useErrorAlert';
import { GoldPill } from '../theme/GoldPill';
import { MintCoin } from '../theme/MintCoin';
import Svg, { Path } from 'react-native-svg';
import { Spinner } from '../loading/Spinner';
import { useLayoutEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setSeriesQuality, type Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

type Setting = 'speed' | 'quality';
export type QualityControl = { open: (setting: Setting) => void; quality: string };

const playbackBarHeight = 64;

// Keep the controls at a stable height above the bottom safe area.
export function PlaybackBar({ speed, control, buyCoins, guest }: { guest: boolean; speed: number; control?: QualityControl; buyCoins?: () => void }) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const compact = (width - insets.left - insets.right) / fontScale < 350;
  const quality = control?.quality === 'auto' ? 'Auto' : control?.quality;
  return (
    <View style={{ paddingBottom: insets.bottom, paddingLeft: insets.left + 4, paddingRight: insets.right + 8, flexDirection: 'row',
      alignItems: 'center', backgroundColor: colors.playerBlack }}>
      <Pressable accessibilityRole="button" disabled={!control} style={styles.trigger}
        accessibilityLabel={'Playback speed ' + speed + 'x'} onPress={() => control?.open('speed')}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>{compact ? '' : 'Speed  '}{speed}×</Text>
      </Pressable>
      <View style={{ width: 1, height: 16, backgroundColor: colors.ink }} />
      <Pressable accessibilityRole="button" disabled={!control} style={styles.trigger}
        accessibilityLabel={'Video quality ' + (quality ?? 'unavailable')} onPress={() => control?.open('quality')}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.value}>{compact ? '' : 'Quality  '}{quality ?? '—'}</Text>
      </Pressable>
      {buyCoins && <Pressable accessibilityRole="button" accessibilityLabel="Buy Mint Coins" disabled={!control && !guest} onPress={buyCoins}
        style={{ marginLeft: 'auto', minHeight: playbackBarHeight, justifyContent: 'center' }}>
        <GoldPill>
          <MintCoin size={19} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.ink, fontWeight: '800', fontSize: 13, maxWidth: 88 }}>Buy Coins</Text>
        </GoldPill>
      </Pressable>}
    </View>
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
  const [setting, setSetting] = useState<Setting>('speed');
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useErrorAlert(failed && 'Could not save video quality. Select an option to retry.');
  const fallback = source.preferred !== source.quality;
  const vip = !!source.vipUntil && Date.parse(source.vipUntil) > Date.now();

  // Attach only the active episode's menu to the fixed player button.
  useLayoutEffect(() => {
    // Discard any previous save error before opening.
    function open(next: Setting) {
      setSetting(next);
      setFailed(false);
      setVisible(true);
    }
    setControl({ open, quality: source.quality });
    // Release the old menu when swiping or replacing the signed URL.
    return () => setControl(undefined);
  }, [setControl, setVisible, source.quality]);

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
    const premium = quality === '1080p';
    const missing = premium && !source.qualities.includes(quality);
    const locked = premium && !vip;
    const disabled = saving || locked || missing;
    // Submit only the tapped rendition.
    function select() {
      void choose(quality);
    }
    return (
      <Pressable key={quality} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
        disabled={disabled} onPress={select} style={[styles.option, premium && styles.premium]}>
        <Text style={[styles.label, { color: premium ? palette.goldText : palette.text }]}>
          {quality === 'auto' ? 'Auto · Adjust to connection' : quality}
        </Text>
        {premium && <View style={styles.tag}>
          {locked && <Svg width={15} height={15} viewBox="0 0 24 24">
            <Path d="M5 10H19V21H5Z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3" stroke={colors.ink}
              strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </Svg>}
          <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '900' }}>VIP ONLY</Text>
        </View>}
        {selected && <Text style={[styles.check, premium && { color: palette.goldText }]}>✓</Text>}
      </Pressable>
    );
  }

  return (
    <>
      <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel="Dismiss playback settings" style={styles.backdrop} onPress={close} />
        <View style={[styles.panel, { backgroundColor: palette.surface, paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.option}>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>{setting === 'speed' ? 'Playback speed' : 'Video quality'}</Text>
            {saving ? <Spinner color={colors.primary} /> :
              <Pressable accessibilityRole="button" hitSlop={10} onPress={close}>
                <Text style={[styles.label, { color: palette.text }]}>Close</Text>
              </Pressable>}
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 8 }}>
          {setting === 'speed' ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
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
          </View> : <>
          <Text style={{ color: palette.text }}>Applies to all episodes of this series for your account.</Text>
          {fallback && <Text style={{ color: palette.text }}>
            {source.preferred} is unavailable here. Auto is active for this episode.
          </Text>}
          {['auto', ...source.qualities.filter(name => name !== '1080p'), '1080p'].map(renderOption)}
          {!source.qualities.includes('1080p') && <Text style={{ color: palette.text }}>
            This episode has no 1080p version.
          </Text>}
          </>}
          </ScrollView>
        </View>
        <ErrorStrip modal />
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { minWidth: 44, minHeight: playbackBarHeight, paddingHorizontal: 9, flexShrink: 1, justifyContent: 'center' },
  value: { color: colors.background, fontSize: 14, fontWeight: '600' },
  backdrop: { flex: 1 },
  panel: { maxHeight: '80%', padding: 20, borderTopLeftRadius: 24, borderTopRightRadius: 24, gap: 10 },
  option: { minHeight: 52, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  premium: { borderWidth: 1, borderColor: colors.coinGold,
    paddingHorizontal: 14, borderRadius: 14, gap: 10 },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 'auto',
    backgroundColor: colors.coinGold, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5 },
  heading: { flexShrink: 1, fontSize: 20, fontWeight: '800' },
  label: { flexShrink: 1, fontSize: 16, fontWeight: '600' },
  check: { color: colors.primary, fontSize: 22, fontWeight: '800' },
});
