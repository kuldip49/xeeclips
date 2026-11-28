import { apiFetch } from './api';

export type AdminMediaKind = 'SOURCE' | 'GENERATED' | 'EDITOR' | 'REFERENCE' | 'CAMPAIGN';
export type AdminMediaItem = {
  id: string;
  kind: AdminMediaKind;
  category: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  duration: number | null;
  createdAt: string;
  owner: string;
  project: string;
  detail: string;
  playbackUrl: string;
};
export type AdminMediaInventory = {
  items: AdminMediaItem[];
  summary: { count: number; sizeBytes: number; categories: Array<{
    kind: AdminMediaKind; label: string; count: number; sizeBytes: number;
  }> };
};

export function listAdminMedia() {
  return apiFetch<AdminMediaInventory>('/admin/media', { cache: 'no-store' });
}

export function deleteAdminMedia(items: Array<{ kind: AdminMediaKind; id: string }>) {
  return apiFetch<{ deleted: Array<{ kind: AdminMediaKind; id: string }>;
    failed: Array<{ kind: AdminMediaKind; id: string; error: string }> }>('/admin/media', {
    method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items })
  });
}

export function deleteAllAdminMedia() {
  return apiFetch<{ deleted: Array<{ kind: AdminMediaKind; id: string }>;
    failed: Array<{ kind: AdminMediaKind; id: string; error: string }> }>('/admin/media', {
    method: 'DELETE', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ all: true, confirm: 'DELETE ALL VIDEOS' })
  });
}
