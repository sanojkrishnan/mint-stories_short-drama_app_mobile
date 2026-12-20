import axios from 'axios';
import { apiClient, type ApiResponse } from './apiClient';

export type Drama = {
  _id: string;
  title: string;
  coverUrl?: string;
  featuredCoverUrl?: string;
  synopsis?: string;
  totalEpisodes?: number;
  viewCount?: number;
};

type HomeResponse = {
  banners: Drama[];
  trending: Drama[];
  newReleases: Drama[];
  byCategory: { category: { _id: string; name: string }; dramas: Drama[] }[];
};

type HistoryEntry = { dramaId: string; lastEpisodeNumber?: number };
export type Story = Drama & { lastEpisodeNumber?: number };
export type Channel = { id: string; title: string; dramas: Story[] };
export type HomeData = {
  banners: Drama[];
  channels: Channel[];
  history: Story[];
  historyFailed: boolean;
  moreHistory: boolean;
};

/** Convert ordered API sections into chip targets and matching rows. */
function buildChannels(home: HomeResponse): Channel[] {
  const channels = [
    { id: 'trending', title: 'Trending', dramas: home.trending },
    { id: 'new', title: 'New', dramas: home.newReleases },
  ];
  for (const { category, dramas } of home.byCategory) {
    channels.push({ id: category._id, title: category.name, dramas });
  }
  return channels;
}

/** Resolve a saved title, reusing Home data when available and skipping unpublished dramas. */
export async function resolveLibraryStory(entry: HistoryEntry, signal: AbortSignal, known?: Map<string, Drama>) {
  let drama = known?.get(entry.dramaId);
  if (!drama) {
    try {
      const response = await apiClient.get<ApiResponse<Drama>>('/dramas/' + entry.dramaId, { signal });
      drama = response.data.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) return null;
      throw error;
    }
  }
  return { ...drama, lastEpisodeNumber: entry.lastEpisodeNumber };
}

/** Load the catalogue and recent history together without making history a prerequisite. */
export async function getHome(signal: AbortSignal): Promise<HomeData> {
  const [catalogue, recent] = await Promise.allSettled([
    apiClient.get<ApiResponse<HomeResponse>>('/home', { signal }),
    apiClient.get<ApiResponse<{ items: HistoryEntry[]; pages: number }>>('/me/history', { signal }),
  ]);
  if (catalogue.status === 'rejected') throw catalogue.reason;
  const home = catalogue.value.data.data;
  const channels = buildChannels(home);
  const data: HomeData = {
    banners: home.banners, channels, history: [], moreHistory: false, historyFailed: recent.status === 'rejected',
  };
  if (recent.status === 'fulfilled') {
    data.moreHistory = recent.value.data.data.pages > 1;
    const known = new Map<string, Drama>();
    for (const drama of home.banners) known.set(drama._id, drama);
    for (const channel of channels) {
      for (const drama of channel.dramas) known.set(drama._id, drama);
    }
    const lookups = recent.value.data.data.items.map(
      // Preserve most recently watched order when requests finish out of order.
      (entry) => resolveLibraryStory(entry, signal, known),
    );
    for (const result of await Promise.allSettled(lookups)) {
      if (result.status === 'rejected') data.historyFailed = true;
      else if (result.value) data.history.push(result.value);
    }
  }
  return data;
}
