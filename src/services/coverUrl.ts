// Resolve uploaded paths from the API origin and require secure artwork on HTTPS deployments.
export function resolveCoverUrl(value?: string, apiBase?: string) {
  const path = value?.trim();
  if (!path || path.startsWith('/placeholders/')) return;
  try {
    const url = new URL(path, apiBase);
    if (url.username || url.password) return;
    if (url.protocol === 'https:' || (url.protocol === 'http:' && apiBase?.startsWith('http://'))) return url.href;
  } catch {
    return;
  }
}
