import { apiClient, type ApiResponse } from './apiClient';
import type { Story } from './home';

export type Category = { _id: string; name: string };
export type Page<T> = { items: T[]; pages: number };
export type LoadStories = (page: number, signal: AbortSignal) => Promise<Page<Story>>;

// Request one ordered page with the same page size across catalogue screens.
export async function getPage<T>(path: string, page: number, signal: AbortSignal, filters = {}) {
  const params = { ...filters, page, limit: 20 };
  const response = await apiClient.get<ApiResponse<Page<T>>>(path, { params, signal });
  return response.data.data;
}

// Fetch the next horizontal page of Discover filters.
export async function getCategories(page: number, signal: AbortSignal) {
  const result = await getPage<Category>('/categories', page, signal);
  return { items: result.items, hasMore: page < result.pages };
}
