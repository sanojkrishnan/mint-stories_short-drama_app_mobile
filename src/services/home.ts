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

// Resolve a Library item and skip titles that are no longer published.
export async function resolveLibraryStory(entry: HistoryEntry, signal: AbortSignal) {
  try {
    const response = await apiClient.get<ApiResponse<Drama>>('/dramas/' + entry.dramaId, { signal });
    return { ...response.data.data, lastEpisodeNumber: entry.lastEpisodeNumber };
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

// Home needs only the catalogue. Watch history is loaded from Library.
export async function getHome(signal: AbortSignal): Promise<HomeData> {
  const response = await apiClient.get<ApiResponse<HomeResponse>>('/home', { signal });
  const home = response.data.data;
  return { banners: home.banners, channels: buildChannels(home) };
}
