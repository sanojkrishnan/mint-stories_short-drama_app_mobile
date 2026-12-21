import { apiClient, type ApiResponse } from './apiClient';

export type SocialState = {
  title: string;
  guest: boolean;
  favorite: boolean;
  saveCount: number;
  shareCount: number;
  liked: boolean;
  likeCount: number;
  commentCount: number;
};
export type EpisodeComment = { _id: string; author: string; text: string; createdAt: string };
type CommentPage = { items: EpisodeComment[]; next: string | null };

const pendingStarts = new Set<Promise<unknown>>();

// Let immediate library and detail reads see the last first-frame save.
export function waitForAutoSaves() {
  return Promise.allSettled([...pendingStarts]);
}

// Keep the write alive when navigation unmounts the episode controls.
export async function startEpisodeSocial(id: string) {
  const request = apiClient.post<ApiResponse<SocialState>>('/episodes/' + id + '/social/start', {});
  pendingStarts.add(request);
  try {
    return (await request).data.data;
  } finally {
    pendingStarts.delete(request);
  }
}

// Read counts without changing the viewer's bookmark.
export async function getSocialState(id: string) {
  const response = await apiClient.get<ApiResponse<SocialState>>('/episodes/' + id + '/social');
  return response.data.data;
}

// Count a successful native handoff without delaying the player on network errors.
export async function recordEpisodeShare(id: string) {
  await apiClient.post('/episodes/' + id + '/share').catch(() => undefined);
}

// Ask for an explicit state so retries cannot reverse the selection.
export async function setEpisodeLike(id: string, liked: boolean) {
  const response = await apiClient.request<ApiResponse<Pick<SocialState, 'liked' | 'likeCount'>>>({
    url: '/episodes/' + id + '/like', method: liked ? 'PUT' : 'DELETE',
  });
  return response.data.data;
}

// Request the next batch of older comments.
export async function getComments(id: string, before?: string, signal?: AbortSignal) {
  const response = await apiClient.get<ApiResponse<CommentPage>>('/episodes/' + id + '/comments', {
    params: { before }, signal,
  });
  return response.data.data;
}

// Return the server-confirmed author and comment.
export async function postComment(id: string, text: string) {
  const response = await apiClient.post<ApiResponse<EpisodeComment>>('/episodes/' + id + '/comments', { text });
  return response.data.data;
}
