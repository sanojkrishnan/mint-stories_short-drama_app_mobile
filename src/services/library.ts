import { getPage } from './catalogue';
import type { Story } from './home';
import { waitForAutoSaves } from './social';
import { waitForHistory } from './progress';

export type Segment = 'favorites' | 'history';

// Read the published cards in one request after pending viewer writes finish.
export async function getLibraryPage(segment: Segment, page: number, signal: AbortSignal) {
  if (segment === 'history') await waitForHistory();
  else await waitForAutoSaves();
  return getPage<Story>('/me/' + segment, page, signal, { includeStories: true });
}
