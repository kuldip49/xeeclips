'use client';

import { CheckWithAi } from "@/components/ai-video-review";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bot, Download, Loader2, Pencil, Trash2 } from 'lucide-react';
import { deleteHistoryClip, getPublicApiBaseUrl, listHistory, type HistoryClip } from '@/lib/api';
import { materializeGeneratedClipForEditing } from '@/lib/edit-mode-api';
import { OfflineNotice } from '@/components/offline-notice';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { clipDuration } from '@/lib/format';
import { isServerUnavailable } from '@/lib/use-backend-status';
import { QuickReframeHistory } from '@/components/quick-reframe/history';
import { AdminVideoInventory } from '@/components/admin-video-library';
import { useAuth } from '@/components/auth-provider';
import { reframeRequest, type ReframeSession } from '@/lib/quick-reframe-api';

type HistoryVideo = { kind: 'clip' | 'reframe'; id: string };
const videoKey = ({ kind, id }: HistoryVideo) => `${kind}:${id}`;

function groupFor(date: string) {
  const created = new Date(date);
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const yesterday = new Date(start.getTime() - 86_400_000);
  return created >= start ? 'Today' : created >= yesterday ? 'Yesterday' : 'Earlier';
}

function HistoryCard({ clip, onDelete, selection }: {
  clip: HistoryClip;
  onDelete?: () => void;
  selection?: { checked: boolean; toggle: () => void };
}) {
  const router = useRouter();
  const [opening, setOpening] = useState<'edit' | 'ai' | null>(null);
  const [error, setError] = useState('');
  const playback = clip.playbackUrl ? `${getPublicApiBaseUrl()}${clip.playbackUrl}` : null;
  const poster = clip.thumbnailUrl ? `${getPublicApiBaseUrl()}${clip.thumbnailUrl}` : undefined;
  const open = async (panel: 'edit' | 'ai') => {
    setOpening(panel); setError('');
    try {
      const url = clip.editUrl ?? (await materializeGeneratedClipForEditing(clip.id)).editUrl;
      router.push(panel === 'ai' ? `${url}${url.includes('?') ? '&' : '?'}panel=ai` : url);
    } catch { setError('This clip could not be opened. Try again.'); setOpening(null); }
  };
  return <article className='grid min-w-0 gap-4 overflow-hidden rounded-[20px] border border-border bg-surface p-3 shadow-card transition-colors hover:border-border-strong sm:grid-cols-[180px_minmax(0,1fr)] sm:p-4'>
    {playback ? <video controls playsInline preload='none' poster={poster} src={playback} aria-label={`Preview ${clip.title}`}
      className='mx-auto aspect-[9/16] max-h-[360px] w-full max-w-[202px] rounded-xl bg-black object-contain sm:max-h-[320px]' />
      : <div role='status' className='mx-auto grid aspect-[9/16] max-h-[360px] w-full max-w-[202px] place-items-center rounded-xl bg-black p-4 text-center text-sm text-muted-foreground'>{clip.status}</div>}
    <div className='flex min-w-0 flex-col gap-3'>
      {selection && <label className='flex items-center gap-2 text-sm'>
        <input type='checkbox' checked={selection.checked} onChange={selection.toggle} aria-label={`Select ${clip.title}`} />
        Select video
      </label>}
      <div>
        <h3 className='line-clamp-2 text-base font-semibold leading-snug'>{clip.title}</h3>
        <p className='mt-1 truncate text-xs text-muted-foreground'>{clip.sourceLabel}</p>
        <p className='mt-2 text-xs text-muted-foreground'>{new Date(clip.createdAt).toLocaleString()} · {clipDuration(clip.duration)}</p>
      </div>
      <div className='flex flex-wrap gap-1.5 text-xs'>
        {[clip.style, clip.mode, clip.status].map((item) => <span key={item} className='rounded-full border border-border bg-tint px-2.5 py-1 text-soft'>{item}</span>)}
      </div>
      {(clip.synopsis || clip.caption) && <details className='rounded-xl border border-border p-3 text-sm'>
        <summary className='cursor-pointer font-medium'>Post copy</summary>
        {clip.synopsis && <p className='mt-3 text-xs text-muted-foreground'>{clip.synopsis}</p>}
        {clip.caption && <p className='mt-3 whitespace-pre-wrap'>{clip.caption}</p>}
        {!!clip.hashtags?.length && <p className='mt-2 break-words text-xs text-muted-foreground'>{clip.hashtags.join(' ')}</p>}
        {clip.caption && <button type='button' className='mt-3 min-h-10 underline' onClick={()=>void navigator.clipboard.writeText([clip.caption,clip.hashtags?.join(' ')].filter(Boolean).join('\n\n')).catch(()=>setError('Copy is unavailable. Select the text above.'))}>Copy caption and hashtags</button>}
      </details>}
      <div className='mt-auto grid grid-cols-2 gap-2 sm:flex sm:flex-wrap'>
        <button type='button' onClick={() => void open('edit')} disabled={!clip.editable || !!opening}
          className='inline-flex h-11 items-center justify-center gap-1.5 rounded-xl sm:h-10 border border-border px-3 text-sm font-medium text-soft transition-colors hover:border-border-strong hover:bg-tint hover:text-foreground disabled:opacity-50'>
          {opening === 'edit' ? <Loader2 size={15} className='animate-spin' /> : <Pencil size={15} />}Edit</button>
        <button type='button' onClick={() => void open('ai')} disabled={!clip.editable || !!opening}
          className='inline-flex h-11 items-center justify-center gap-1.5 rounded-xl sm:h-10 border border-border px-3 text-sm font-medium text-soft transition-colors hover:border-border-strong hover:bg-tint hover:text-foreground disabled:opacity-50'>
          {opening === 'ai' ? <Loader2 size={15} className='animate-spin' /> : <Bot size={15} />}Ask AI</button>
        {onDelete ? <>
          <a href={playback ? `${playback}${playback.includes('?') ? '&' : '?'}download=1` : '#'} download aria-disabled={!clip.exportable} className={`btn-primary inline-flex h-11 items-center justify-center gap-1.5 rounded-xl sm:h-10 px-3 text-sm ${!clip.exportable ? 'pointer-events-none opacity-50' : ''}`}><Download size={15} />Export</a>
          <button type='button' onClick={onDelete} className='inline-flex h-11 items-center justify-center gap-1.5 rounded-xl sm:h-10 border border-danger/25 px-3 text-sm font-medium text-danger transition-colors hover:bg-danger/10'><Trash2 size={15} />Delete</button>
        </> : null}
      </div>
      {clip.exportable && <CheckWithAi clipId={clip.id} />}
      {error ? <p role='alert' className='text-xs text-danger-soft'>{error}</p> : null}
    </div>
  </article>;
}

export function HistoryView({ mode = 'history' }: { mode?: 'history' | 'edit' }) {
  const { user } = useAuth();
  const [clips, setClips] = useState<HistoryClip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [reframes, setReframes] = useState<ReframeSession[]>([]);
  const [reframesLoading, setReframesLoading] = useState(mode === 'history');
  const [reframeError, setReframeError] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<{ videos: HistoryVideo[]; all: boolean } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteResult, setDeleteResult] = useState<{ deleted: number; failed: number } | null>(null);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const items = await listHistory();
      setClips(items);
      setError('');
      setOffline(false);
    } catch (caught) {
      const unavailable = isServerUnavailable(caught);
      setOffline(unavailable);
      setError(unavailable ? '' : 'History could not be loaded. Try again.');
    } finally { setLoading(false); }
  }, []);
  const refreshReframes = useCallback(async () => {
    setReframesLoading(true);
    try {
      setReframes(await reframeRequest<ReframeSession[]>('/history'));
      setReframeError('');
    } catch {
      setReframeError('Quick Reframe history could not be loaded.');
    } finally {
      setReframesLoading(false);
    }
  }, []);
  const refreshAll = () => { void refresh(); void refreshReframes(); };
  useEffect(() => {
    void refresh();
    if (mode === 'history') void refreshReframes();
  }, [mode, refresh, refreshReframes]);

  const videos: HistoryVideo[] = [
    ...clips.map(({ id }) => ({ kind: 'clip' as const, id })),
    ...reframes.map(({ id }) => ({ kind: 'reframe' as const, id }))
  ];
  const selection = videos.filter(video => selected.has(videoKey(video)));
  const toggleSelection = (video: HistoryVideo) => {
    const key = videoKey(video);
    setSelected(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };
  const confirmOne = (video: HistoryVideo) => setPending({ videos: [video], all: false });
  const remove = async () => {
    if (!pending || deleting) return;
    setDeleting(true);
    setDeleteResult(null);
    const removed = new Set<string>();
    try {
      for (const video of pending.videos) {
        try {
          if (video.kind === 'clip') await deleteHistoryClip(video.id);
          else await reframeRequest(`/${encodeURIComponent(video.id)}`, 'DELETE');
          removed.add(videoKey(video));
        } catch {
          // Keep unsuccessful entries available for another attempt.
        }
      }
      setClips(current => current.filter(({ id }) => !removed.has(videoKey({ kind: 'clip', id }))));
      setReframes(current => current.filter(({ id }) => !removed.has(videoKey({ kind: 'reframe', id }))));
      setSelected(current => new Set([...current].filter(key => !removed.has(key))));
      setDeleteResult({ deleted: removed.size, failed: pending.videos.length - removed.size });
      setPending(null);
    } finally {
      setDeleting(false);
    }
  };
  const groups = ['Today', 'Yesterday', 'Earlier'] as const;
  const visibleClips = mode === 'edit' ? clips.filter((clip) => clip.editable) : clips;
  return <div className='grid gap-7'>
    <header><p className='eyebrow'>Your clips</p><h1 className='mt-2 text-3xl font-bold tracking-tight sm:text-4xl'>{mode === 'edit' ? 'Edit clips' : 'History'}</h1>
      <p className='mt-2 text-sm text-muted-foreground'>{mode === 'edit' ? 'Choose a clip to edit or open it in Ask AI.' : 'Every clip you create, newest first.'}</p></header>
    {mode === 'history' && user?.role === 'ADMIN'
      ? <AdminVideoInventory inHistory key={user.id} onDeleted={refreshAll} /> : null}
    {mode === 'history' && videos.length > 0 && <section aria-label='Your History video actions' className='grid gap-3 rounded-xl border border-border p-3'>
      <h2 className='text-sm font-semibold'>Your History videos</h2>
      <div className='flex flex-wrap items-center gap-3 text-sm'>
        <button type='button' disabled={deleting} onClick={() => { setSelecting(!selecting); setSelected(new Set()); }} className='min-h-11 rounded-xl border border-border px-4 hover:bg-tint'>
          {selecting ? 'Cancel selection' : 'Select videos'}
        </button>
        {selecting && <>
          <button type='button' disabled={deleting} className='min-h-11 px-2 underline' onClick={() => setSelected(
            selection.length === videos.length ? new Set() : new Set(videos.map(videoKey))
          )}>{selection.length === videos.length ? 'Clear selection' : 'Select all'}</button>
          <button type='button' disabled={!selection.length || deleting} className='min-h-11 px-2 text-danger disabled:opacity-50' onClick={() => setPending({ videos: selection, all: false })}>
            Delete selected ({selection.length})
          </button>
        </>}
        <button type='button' disabled={deleting || loading || reframesLoading || !!error || offline || !!reframeError}
          className='min-h-11 px-2 text-danger disabled:opacity-50' onClick={() => setPending({ videos, all: true })}>Delete all my History videos</button>
      </div>
    </section>}
    {deleteResult && <p role='status' className='text-sm text-soft'>
      {deleteResult.deleted} {deleteResult.deleted === 1 ? 'video' : 'videos'} deleted.
      {deleteResult.failed > 0 && ` ${deleteResult.failed} could not be deleted. Try again.`}
    </p>}
    {offline ? <OfflineNotice onRetry={refresh} detail='Your clips are safe. They appear here again when it is back.' /> : null}
    {error ? <p role='alert' className='rounded-xl border border-warning/20 bg-warning/10 p-3 text-sm text-warning-soft'>{error} <button className='ml-2 underline' onClick={() => void refresh()}>Retry</button></p> : null}
    {loading ? <p role='status' className='flex items-center gap-2 text-sm text-muted-foreground'><Loader2 size={17} className='animate-spin text-secondary' />Loading clips…</p>
      : visibleClips.length ? groups.map((group) => {
        const items = visibleClips.filter((clip) => groupFor(clip.createdAt) === group);
        return items.length ? <section key={group} className='grid gap-3'><h2 className='text-sm font-semibold text-soft'>{group}</h2>
          <div className='grid gap-4 lg:grid-cols-2'>{items.map((clip) => {
            const video = { kind: 'clip' as const, id: clip.id };
            return <HistoryCard key={clip.id} clip={clip}
              onDelete={mode === 'history' ? () => confirmOne(video) : undefined}
              selection={mode === 'history' && selecting ? { checked: selected.has(videoKey(video)), toggle: () => toggleSelection(video) } : undefined} />;
          })}</div></section> : null;
      }) : !error && !offline ? <div className='empty-state'><h2 className='text-lg font-semibold'>{mode === 'edit' ? 'No clips to edit yet.' : 'No clips yet.'}</h2>
        <p className='mt-2 text-sm text-muted-foreground'>{mode === 'edit' ? 'Create clips first, then return here to edit them.' : 'Create your first clips and they\'ll appear here.'}</p>
        <Link href='/' className='btn-primary mt-5 inline-flex min-h-[44px] items-center rounded-xl px-5 text-sm'>Create clips</Link></div> : null}
    {mode === 'history' && <QuickReframeHistory items={reframes} loading={reframesLoading} error={reframeError}
      onRetry={() => void refreshReframes()} onDelete={id => confirmOne({ kind: 'reframe', id })}
      selection={selecting ? {
        checked: id => selected.has(videoKey({ kind: 'reframe', id })),
        toggle: id => toggleSelection({ kind: 'reframe', id })
      } : undefined} />}
    <ConfirmDialog open={!!pending} title={pending?.all ? 'Delete all your History videos?' :
      `Delete ${pending?.videos.length ?? 0} ${pending?.videos.length === 1 ? 'video' : 'videos'}?`} busy={deleting}
      description={`This permanently deletes the selected History videos and their associated saved edits.${
        pending?.videos.some(video => video.kind === 'reframe') ? ' For Quick Reframe, this also removes the uploaded original, previews and exports.' : ''
      }`}
      confirmLabel='Delete' busyLabel='Deleting…' onConfirm={() => void remove()} onCancel={() => setPending(null)} />
  </div>;
}
