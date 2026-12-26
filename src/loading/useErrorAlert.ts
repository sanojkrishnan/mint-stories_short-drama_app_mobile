import { useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import { presentError } from './errorNotice';

// Use a brief nonblocking message for foreground action failures.
export function showErrorAlert(message: string) {
  if (AppState.currentState !== 'background') presentError(message);
}

// Keep the latest retry callback without restarting the timer on each render.
export function useErrorAlert(message: string | false | undefined, reload?: () => void) {
  const navigation = useContext(NavigationContext);
  const action = useRef(reload);
  useLayoutEffect(() => { action.current = reload; }, [reload]);
  const canReload = !!reload;
  useEffect(() => {
    if (!message || AppState.currentState === 'background' || (navigation && !navigation.isFocused())) return;
    const dismiss = presentError(message, canReload ? () => action.current?.() : undefined);
    const unsubscribe = navigation?.addListener('blur', dismiss);
    return () => {
      unsubscribe?.();
      dismiss();
    };
  }, [message, navigation, canReload]);
}
