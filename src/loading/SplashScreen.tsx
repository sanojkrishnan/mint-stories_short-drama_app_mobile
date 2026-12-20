import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

/** Show startup progress or a recoverable connection failure. */
export function SplashScreen({ retry }: { retry?: () => void }) {
  const styles = useStyles();
  return (
    <View style={styles.screen}>
      <View style={styles.mark}><Text style={styles.initial}>M</Text></View>
      <Text style={styles.name}>Mint Stories</Text>
      {retry ? (
        <>
          <Text accessibilityRole="alert" style={styles.message}>
            Couldn’t start your session. Check your connection and try again.
          </Text>
          <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
            <Text style={styles.label}>Retry</Text>
          </Pressable>
        </>
      ) : <Spinner accessibilityLabel="Starting session" color={colors.primary} />}
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  screen: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32,
    backgroundColor: palette.surface, gap: 18,
  },
  mark: {
    width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  initial: { color: colors.background, fontSize: 46, fontWeight: '900' },
  name: { color: palette.text, fontSize: 32, fontWeight: '800', letterSpacing: -1 },
  message: { color: palette.text, fontSize: 16, textAlign: 'center', lineHeight: 24 },
  button: { backgroundColor: palette.text, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 24 },
  label: { color: palette.surface, fontWeight: '700' },
}));
