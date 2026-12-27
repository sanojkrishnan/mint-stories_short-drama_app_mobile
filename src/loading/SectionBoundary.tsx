import { StoryPlaceholder } from '../loading/StoryPlaceholder';
import { useErrorAlert } from './useErrorAlert';
﻿import { Component, Suspense, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';
import { Spinner } from './Spinner';

type Props = { children: ReactNode; label?: string; screen?: boolean };

// Give each screen or section its own recovery action without resetting navigation.
export class SectionBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  // Keep raw exceptions and response bodies out of the UI.
  static getDerivedStateFromError() {
    return { failed: true };
  }

  // Preserve existing loaders unless a descendant actually suspends.
  render() {
    const { label, screen, children } = this.props;
    if (this.state.failed) return <SectionStatus screen={screen} label={label}
      retry={() => this.setState({ failed: false })} />;
    return <Suspense fallback={<SectionStatus screen={screen} label={label} />}>{children}</Suspense>;
  }
}

// Present a themed loading or retry state in the affected area.
export function SectionStatus({ label = 'this section', screen, retry }: {
  label?: string; screen?: boolean; retry?: () => void;
}) {
  const { surface, text } = usePalette();
  useErrorAlert(!!retry && 'Could not load ' + label + '.', retry);
  return <View style={{ flex: screen ? 1 : undefined, padding: 18, gap: 10, alignItems: 'center',
    justifyContent: 'center', backgroundColor: surface }}>
    {retry && screen && <StoryPlaceholder />}
    {!retry && <Spinner color={colors.primary} />}
    <Text accessibilityLiveRegion="polite" style={{ color: text, textAlign: 'center' }}>
      {retry ? 'Could not load ' + label + '.' : 'Loading ' + label + '…'}
    </Text>
    {retry && <Pressable accessibilityRole="button" onPress={retry}
      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 22, borderRadius: 12, backgroundColor: colors.primary }}>
      <Text style={{ color: colors.background, fontWeight: '700' }}>Retry</Text>
    </Pressable>}
  </View>;
}
