import { StoryPlaceholder } from '../loading/StoryPlaceholder';
import { createThemeStyles } from '../theme/ThemeProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

/** Offer a retry for failures and a refresh when the catalogue is empty. */
export function HomeNotice({ message, retry, empty }: {
  message: string;
  retry: () => void;
  empty?: boolean;
}) {
  const styles = useStyles();
  return (
    <View style={styles.notice}>
      <StoryPlaceholder />
      <Text accessibilityRole="alert" style={styles.message}>{message}</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
        <Text style={styles.action}>{empty ? 'Refresh' : 'Retry'}</Text>
      </Pressable>
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  notice: { padding: 24, alignItems: 'center', gap: 16 },
  message: { fontSize: 16, color: palette.text, textAlign: 'center' },
  button: { paddingVertical: 13, paddingHorizontal: 24, backgroundColor: palette.text, borderRadius: 24 },
  action: { color: palette.surface, fontWeight: '700' },
}));
