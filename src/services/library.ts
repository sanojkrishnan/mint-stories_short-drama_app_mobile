import { getPage } from './catalogue';
import { resolveLibraryStory, type Story } from './home';
import { waitForAutoSaves } from './social';
import { waitForHistory } from './progress';

export type Segment = 'favorites' | 'history';
type Entry = { dramaId: string; lastEpisodeNumber?: number };

// Resolve saved IDs in small batches while retaining the server's newest-first order.
export async function getLibraryPage(segment: Segment, page: number, signal: AbortSignal) {
  if (segment === 'history') await waitForHistory();
  else await waitForAutoSaves();
  const result = await getPage<Entry>('/me/' + segment, page, signal);
  const items: Story[] = [];
  for (let index = 0; index < result.items.length; index += 4) {
    const entries = result.items.slice(index, index + 4);
    // Share Home's handling of published and unavailable dramas.
    const lookups = entries.map((entry) => resolveLibraryStory(entry, signal));
    const stories = await Promise.all(lookups);
    for (const story of stories) {
      if (story) items.push(story);
    }
  }
  return { items, pages: result.pages };
}
