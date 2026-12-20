import { ActivityIndicator, type ActivityIndicatorProps } from 'react-native';
import { colors } from '../theme/colors';

// Provide one accessible inline indicator for list pagination and small actions.
export function Spinner(props: ActivityIndicatorProps) {
  return <ActivityIndicator accessibilityRole="progressbar" accessibilityLabel="Loading" color={colors.primary} {...props} />;
}
