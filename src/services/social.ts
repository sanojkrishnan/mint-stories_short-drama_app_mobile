import { apiClient, type ApiResponse } from './apiClient';

export type SocialState = {
  title: string;
  guest: boolean;
  favorite: boolean;
  saveCount: number;
  shareCount: number;
  liked: boolean;
  likeCount: number;
};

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

// Read the confirmed total from the share acknowledgement.
export async function recordEpisodeShare(id: string) {
  const response = await apiClient.post('/episodes/' + id + '/share');
  const total = Number(response?.headers['x-series-shares']);
  return Number.isSafeInteger(total) && total >= 0 ? total : undefined;
}

// Ask for an explicit state so retries cannot reverse the selection.
export async function setEpisodeLike(id: string, liked: boolean) {
  const response = await apiClient.request<ApiResponse<Pick<SocialState, 'liked' | 'likeCount'>>>({
    url: '/episodes/' + id + '/like', method: liked ? 'PUT' : 'DELETE',
  });
  return response.data.data;
}
