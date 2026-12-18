// Keep the Play Store link and invitation outside the synopsis length limit.
export function shareCaption(title: string, episode: number, packageName: string, synopsis?: string) {
  const description = synopsis?.trim().replace(/\s+/g, ' ') ?? '';
  const teaser = description.length > 280 ? description.slice(0, 277).replace(/\s+\S*$/, '') + '...' : description;
  return [
    title.trim() + ' \u00b7 Episode ' + episode,
    teaser,
    'Tiny episodes. HUGE twists. Mint Stories packs a whole roller coaster into your coffee break. Think you can stop at one?',
    'Watch on Mint Stories\nhttps://play.google.com/store/apps/details?id=' + encodeURIComponent(packageName),
  ].filter(Boolean).join('\n\n');
}
