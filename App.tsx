import { ErrorStrip } from './src/loading/ErrorStrip';
import { useErrorAlert } from './src/loading/useErrorAlert';
import { useCallback, useEffect, useState } from 'react';
import { ThemeProvider } from './src/theme/ThemeProvider';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { VipMembership } from './src/services/VipMembership';
import { MainTabs } from './src/navigation/MainTabs';
import { CompanyIntro } from './src/screens/CompanyIntro';
import { SplashScreen } from './src/loading/SplashScreen';
import { onSessionExpired } from './src/services/apiClient';
import { launchSession } from './src/services/launch';

/** Mount a fresh Home navigation tree only after secure session setup. */
export default function App() {
  const [intro, setIntro] = useState<'company' | 'mint' | 'done'>('company');

  // Advance the presentation independently of session setup.
  const finishCompanyIntro = useCallback(() => setIntro('mint'), []);

  // Give Mint Stories a visible turn even when the session is already ready.
  useEffect(() => {
    if (intro !== 'mint') return;
    // Release the splash once the minimum display interval passes.
    const timer = setTimeout(() => setIntro('done'), 900);
    // Cancel the timer on unmount.
    return () => clearTimeout(timer);
  }, [intro]);

  const [phase, setPhase] = useState<'starting' | 'ready' | 'failed'>('starting');
  useErrorAlert(intro === 'done' && phase === 'failed' && 'Could not start Mint Stories. Check your connection and try again.', restart);

  /** Unmount all user screens before establishing a new session. */
  function restart() {
    setPhase('starting');
  }

  // Listen for refresh failures while a session is active.
  useEffect(() => onSessionExpired(restart), []);

  // Keep the splash visible until credentials have been saved.
  useEffect(() => {
    if (phase !== 'starting') return;
    let active = true;

    /** Ignore results after the launch screen has unmounted. */
    async function start() {
      try {
        await launchSession();
        if (active) setPhase('ready');
      } catch {
        if (active) setPhase('failed');
      }
    }

    void start();
    // Prevent stale completion callbacks from changing the screen.
    return () => { active = false; };
  }, [phase]);

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {intro === 'done' && phase === 'ready' ? <VipMembership><MainTabs /></VipMembership>
          : <SplashScreen retry={phase === 'failed' ? restart : undefined} />}
        {intro === 'company' && <CompanyIntro onFinish={finishCompanyIntro} />}
        <ErrorStrip />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
