export type ErrorNotice = { message: string; reload?: () => void };
type Host = (notice?: ErrorNotice) => void;
const hosts: Host[] = [];
let active: ErrorNotice | undefined;
let timeout: ReturnType<typeof setTimeout> | undefined;

// Expire only the current notice so old timers cannot clear a newer failure.
function dismiss(notice?: ErrorNotice) {
  if (!notice || active !== notice) return;
  clearTimeout(timeout);
  active = undefined;
  hosts.at(-1)?.();
}

// Display in the topmost native modal or the app shell, never behind a sheet.
export function registerNoticeHost(host: Host, modal: boolean) {
  if (modal) {
    dismiss(active);
    hosts.push(host);
  } else hosts.unshift(host);
  return () => {
    const current = hosts.at(-1) === host;
    hosts.splice(hosts.indexOf(host), 1);
    if (current) dismiss(active);
  };
}

// Replace the previous message rather than queuing a series of interruptions.
export function presentError(message: string, reload?: () => void) {
  const safe = typeof message === 'string' && message.length <= 300 && !/https?:\/\/|Bearer |stack trace/i.test(message)
    ? message : 'Something went wrong. Please try again.';
  const notice: ErrorNotice = { message: safe };
  if (reload) notice.reload = () => {
    if (active !== notice) return;
    dismiss(notice);
    reload();
  };
  clearTimeout(timeout);
  active = notice;
  hosts.at(-1)?.(notice);
  timeout = setTimeout(() => dismiss(notice), reload ? 6000 : 4000);
  return () => dismiss(notice);
}
