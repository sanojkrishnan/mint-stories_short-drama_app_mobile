type Size = { width: number; height: number };

// Use uniform scaling and limit how much of a portrait frame can be cropped.
export function videoFit(viewport: Size, source?: Size | null, picture = false) {
  if (picture || !(viewport.width > 0 && viewport.height > 0)) return 'contain';
  const ratio = source && source.width > 0 && source.height > 0
    ? source.width / source.height : 9 / 16;
  const relativeWidth = viewport.width / viewport.height / ratio;
  const visibleFraction = Math.min(relativeWidth, 1 / relativeWidth);
  return ratio < 1 && visibleFraction >= 0.85 ? 'cover' : 'contain';
}

// Recalculate the portrait window inside the actual player when the OS resizes it.
export function pictureFrame({ width, height }: Size, cover = false) {
  const frameWidth = (cover ? Math.max : Math.min)(width, height * 9 / 16);
  const frameHeight = frameWidth * 16 / 9;
  return {
    width: frameWidth, height: frameHeight,
    left: (width - frameWidth) / 2, top: (height - frameHeight) / 2,
  };
}

// Android samples the view size before PiP entry, including when HLS metadata is pending.
export function portraitSurface(viewport: Size, source?: Size | null) {
  if (source && source.width > 0 && source.height > 0 &&
      Math.abs(source.width / source.height - 9 / 16) > 0.01) return undefined;
  return pictureFrame(viewport, videoFit(viewport, source) === 'cover');
}
