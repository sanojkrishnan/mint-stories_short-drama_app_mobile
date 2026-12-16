// Resolve uploaded paths from the API origin and preserve external HTTP covers.
export function resolveCoverUrl(value?: string, apiBase?: string) {
  const path = value?.trim();
  if (!path || path.startsWith('/placeholders/')) return;
  try {
    const url = new URL(path, apiBase);
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch {
    return;
  }
}
