import { useEffect, useState } from 'react';
import { FilmReel } from './FilmReel';

// Avoid flashing a loader when a cached episode starts promptly.
export function VideoLoader() {
  const [visible, setVisible] = useState(false);
  // Cancel the delayed indicator when playback wins the race.
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <FilmReel /> : null;
}
