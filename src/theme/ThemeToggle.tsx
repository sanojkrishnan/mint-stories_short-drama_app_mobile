import { type ComponentRef, useRef } from 'react';
import { Pressable, View } from 'react-native';
import { ThemeIcon } from './ThemeIcon';
import { useThemeControls } from './ThemeProvider';

// Measure the live button position so the circle follows scrolling and safe areas.
export function ThemeToggle() {
  const button = useRef<ComponentRef<typeof View>>(null);
  const { target, busy, toggle } = useThemeControls();
  // Use the center of the control even when the user taps its edge.
  function switchTheme() {
    // Translate the measured bounds into a window-space origin.
    button.current?.measureInWindow((x, y, width, height) => {
      if (width && height) toggle(x + width / 2, y + height / 2);
    });
  }

  return (
    <Pressable ref={button} disabled={busy} onPress={switchTheme} style={{ width: 46, height: 46 }}
      accessibilityRole="switch" accessibilityLabel="Dark mode" accessibilityState={{ checked: target, busy }}>
      {/* Keep the button mounted while the reveal draws its icon at this same center. */}
      <View style={{ flex: 1, opacity: busy ? 0 : 1 }}>
        <ThemeIcon target={target} />
      </View>
    </Pressable>
  );
}
