import { apiClient, type ApiResponse } from './apiClient';
import { getPage } from './catalogue';
import type { Story } from './home';
import { getLibraryPage } from './library';

type TrendingPage = { items: Story[]; hasMore: boolean };

// Continue each Home row using the ordering of its initial preview.
export async function getHomeRow(id: string, page: number, signal: AbortSignal) {
  if (id === 'trending') {
    const response = await apiClient.get<ApiResponse<TrendingPage>>('/home/trending', {
      params: { page, limit: 20 }, signal,
    });
    return response.data.data;
  }
  const result = id === 'history'
    ? await getLibraryPage('history', page, signal)
    : await getPage<Story>('/dramas', page, signal, id === 'new' || id === 'featured' ? { section: id } : { category: id });
  return { items: result.items, hasMore: page < result.pages };
}
