import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable } from 'react-native';
import { isPictureInPictureSupported, VideoView } from 'expo-video';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import { colors } from '../theme/colors';

// Keep the player alive only while a VIP video is in the native floating window.
export function usePictureInPicture(vipUntil?: string | null) {
  const view = useRef<VideoView>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [active, setActive] = useState(false);
  const [supported] = useState(() => isPictureInPictureSupported());
  const expires = vipUntil ? Date.parse(vipUntil) : 0;
  const allowed = supported && expires > Date.now();

  // Native Android calls can resolve even when the OS rejects the request.
  function clearRequest() {
    clearTimeout(pending.current);
    pending.current = undefined;
  }

  useEffect(() => clearRequest, []);

  // Trust the native callback before treating background playback as visible.
  function started() {
    clearRequest();
    setActive(true);
  }

  // Resume normal foreground rules after the floating window closes.
  function stopped() {
    clearRequest();
    setActive(false);
  }

  // Explain both permission failures and builds without native support.
  function unavailable() {
    if (!pending.current) return;
    clearRequest();
    Alert.alert('Picture in picture unavailable',
      'Allow picture in picture for Mint Stories in device settings. Use a native build with picture in picture enabled.');
  }

  // Close an existing window when the pass runs out during an episode.
  useEffect(() => {
    if (active && !allowed) {
      void view.current?.stopPictureInPicture().catch(() => undefined);
      setActive(false);
    }
  }, [active, allowed]);

  // Also support manual entry on devices without automatic picture in picture.
  async function open() {
    if (pending.current || !view.current || !allowed || Date.now() >= expires) return;
    pending.current = setTimeout(unavailable, 3000);
    try {
      await view.current.startPictureInPicture();
    } catch {
      unavailable();
    }
  }

  return { view, active, allowed, open, started, stopped };
}

// Place the floating-window control below the player header.
export function PictureButton({ open }: { open: () => void }) {
  const insets = useSafeAreaInsets();
  return <Pressable accessibilityRole="button" accessibilityLabel="Start picture in picture" onPress={open}
    style={{ position: 'absolute', top: insets.top + 60, right: insets.right + 12, width: 44, height: 44,
      alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: colors.ink + '99' }}>
    <Svg width={26} height={26} viewBox="0 0 24 24">
      <Rect x={2} y={4} width={20} height={16} rx={3} fill="none" stroke={colors.coinGold} strokeWidth={2} />
      <Rect x={11} y={11} width={8} height={6} rx={1} fill={colors.coinGold} />
    </Svg>
  </Pressable>;
}
