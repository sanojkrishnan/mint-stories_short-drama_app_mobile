import { apiClient, type ApiResponse } from './apiClient';

export type ReleaseNotice = {
  id: string;
  dramaId: string;
  title: string;
  episodeNumber?: number;
  createdAt: string;
};

type Page = { items: ReleaseNotice[]; nextCursor: string | null };

// Fetch the inbox only after the viewer opens it or requests another page.
export async function getUnreadNotifications(before: string | undefined, signal: AbortSignal) {
  const result = await apiClient.get<ApiResponse<Page>>('/me/notifications', { params: { before }, signal });
  return result.data.data;
}

// Share read receipts between system notification taps and the Profile inbox.
export function openNotification(releaseId: string) {
  return apiClient.put('/me/notifications/open', { releaseId });
}

// Preserve releases published after the displayed list was loaded.
export function clearNotifications(releaseId: string) {
  return apiClient.put('/me/notifications/clear', { releaseId });
}
