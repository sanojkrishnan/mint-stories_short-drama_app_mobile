// Keep a single inactivity deadline for the active episode.
export function createControlTimer(setHidden: (hidden: boolean) => void, initiallyHidden = false) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let playing = false;
  let hidden = initiallyHidden;

  // Preserve the current visibility while buffering or changing decoders.
  function suspend() {
    clearTimeout(timer);
    playing = false;
  }

  // Keep the next page unobstructed even for very short episodes.
  function advance() {
    suspend();
    hidden = true;
    setHidden(true);
  }

  // Show the controls until playback is eligible to hide them again.
  function stop() {
    suspend();
    hidden = false;
    setHidden(false);
  }

  // Extend the deadline on visible controls without consuming a video tap.
  function interact() {
    if (!playing || hidden) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      hidden = true;
      setHidden(true);
    }, 3000);
  }

  // Begin timing only after the decoder has started showing frames.
  function start() {
    playing = true;
    interact();
  }

  // Consume the first tap after the controls have disappeared.
  function reveal() {
    if (!hidden) return false;
    hidden = false;
    setHidden(false);
    interact();
    return true;
  }

  return { start, stop, suspend, advance, interact, reveal };
}
