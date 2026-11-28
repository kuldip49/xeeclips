'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, HardDrive, Loader2, Search, Trash2, Video } from 'lucide-react';
import { AppShell } from './app-shell';
import { ConfirmDialog } from './ui/confirm-dialog';
import { getPublicApiBaseUrl } from '@/lib/api';
import { deleteAdminMedia, deleteAllAdminMedia, listAdminMedia,
  type AdminMediaInventory, type AdminMediaItem, type AdminMediaKind } from '@/lib/admin-media-api';

const ALL = 'ALL' as const;
const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const unit = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / 1024 ** unit).toFixed(unit < 2 ? 0 : 2)} ${units[unit]}`;
};
const keyFor = (item: Pick<AdminMediaItem, 'kind' | 'id'>) => `${item.kind}:${item.id}`;

export function AdminVideoLibrary() {
  return <AppShell><AdminVideoInventory /></AppShell>;
}

export function AdminVideoInventory({ inHistory = false, onDeleted }: {
  inHistory?: boolean;
  onDeleted?: () => void;
}) {
  const [inventory, setInventory] = useState<AdminMediaInventory | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<AdminMediaKind | typeof ALL>(ALL);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirm, setConfirm] = useState<'selected' | 'all' | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    try { setInventory(await listAdminMedia()); setError(''); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Video storage could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const visible = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return (inventory?.items ?? []).filter((item) => (category === ALL || item.kind === category) &&
      (!normalized || [item.name, item.owner, item.project, item.category, item.detail]
        .some((value) => value.toLowerCase().includes(normalized))));
  }, [category, inventory, query]);
  const selectedItems = useMemo(() => (inventory?.items ?? []).filter((item) => selected.has(keyFor(item))),
    [inventory, selected]);
  const selectedBytes = selectedItems.reduce((sum, item) => sum + item.sizeBytes, 0);
  const allVisibleSelected = visible.length > 0 && visible.every((item) => selected.has(keyFor(item)));
  const toggle = (key: string) => setSelected((current) => {
    const next = new Set(current); if (next.has(key)) next.delete(key); else next.add(key); return next;
  });
  const toggleVisible = () => setSelected((current) => {
    const next = new Set(current);
    for (const item of visible) allVisibleSelected ? next.delete(keyFor(item)) : next.add(keyFor(item));
    return next;
  });
  const remove = async () => {
    if (!confirm) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = confirm === 'all' ? await deleteAllAdminMedia() : await deleteAdminMedia(
        selectedItems.map(({ kind, id }) => ({ kind, id })));
      setConfirm(null); setSelected(new Set(result.failed.map(keyFor)));
      setNotice(`${result.deleted.length} video${result.deleted.length === 1 ? '' : 's'} deleted${
        result.failed.length ? `; ${result.failed.length} could not be deleted` : ''}.`);
      if (result.deleted.length) onDeleted?.();
      await load();
      if (result.failed.length) {
        const reasons = [...new Set(result.failed.map((item) => item.error))];
        setError(reasons.join(' '));
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'Videos could not be deleted.'); }
    finally { setBusy(false); }
  };

  const Heading = inHistory ? 'h2' : 'h1';
  return <section className='pb-6'>
    <div className='flex flex-wrap items-end justify-between gap-4'>
      <div><Heading className='font-display text-2xl font-bold'>Stored videos</Heading>
        <p className='mt-2 max-w-2xl text-sm text-muted-foreground'>Admin storage across all accounts, including older uploads and videos outside personal History.</p></div>
      <div className='flex flex-wrap gap-2'>{!inHistory && <Link href='/admin' className='inline-flex h-11 items-center rounded-xl border border-border px-4 text-sm'>Back to admin</Link>}
        <button type='button' disabled={loading || busy} onClick={() => void load()}
          className='h-11 rounded-xl border border-border px-4 text-sm disabled:opacity-50'>Refresh</button>
        <button type='button' disabled={!inventory?.summary.count || busy} onClick={() => setConfirm('all')}
          className='inline-flex h-11 items-center gap-2 rounded-xl border border-danger/30 px-4 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50'><Trash2 size={16}/>Delete all videos</button></div>
    </div>

    {error ? <p role='alert' className='mt-5 rounded-xl border border-danger/20 bg-danger/10 p-3 text-sm text-danger-soft'>{error}</p> : null}
    {notice ? <p role='status' className='mt-5 rounded-xl border border-success/20 bg-success/10 p-3 text-sm text-success-soft'>{notice}</p> : null}
    {loading && !inventory ? <p className='mt-8 flex items-center gap-2 text-sm text-muted-foreground'><Loader2 className='animate-spin' size={17}/>Scanning tracked video storage…</p> : null}

    {inventory ? <>
      <div className='mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='rounded-2xl border border-border bg-surface p-4'><HardDrive size={18} className='text-primary-soft'/><p className='mt-3 text-xs text-muted-foreground'>Video storage</p><p className='mt-1 font-display text-2xl font-bold'>{formatBytes(inventory.summary.sizeBytes)}</p></div>
        <div className='rounded-2xl border border-border bg-surface p-4'><Video size={18} className='text-secondary-soft'/><p className='mt-3 text-xs text-muted-foreground'>Stored videos</p><p className='mt-1 font-display text-2xl font-bold'>{inventory.summary.count}</p></div>
        <div className='rounded-2xl border border-border bg-surface p-4'><CheckSquare size={18} className='text-accent-soft'/><p className='mt-3 text-xs text-muted-foreground'>Selected</p><p className='mt-1 font-display text-2xl font-bold'>{selected.size}</p><p className='text-xs text-muted-foreground'>{formatBytes(selectedBytes)}</p></div>
        <div className='rounded-2xl border border-border bg-surface p-4'><p className='text-xs text-muted-foreground'>Cleanup scope</p><p className='mt-2 text-sm font-medium'>Live video storage</p><p className='mt-1 text-xs leading-5 text-muted-foreground'>Includes stored versions and video-generated previews. Independent files and backups are kept.</p></div>
      </div>

      <div className='mt-5 flex flex-wrap gap-2'>{[{ kind: ALL, label: 'All videos', count: inventory.summary.count,
        sizeBytes: inventory.summary.sizeBytes }, ...inventory.summary.categories].map((item) =>
        <button type='button' key={item.kind} onClick={() => setCategory(item.kind as AdminMediaKind | typeof ALL)}
          className={`rounded-full border px-3 py-2 text-xs ${category === item.kind ? 'border-primary bg-primary/10 text-primary-soft' : 'border-border text-soft hover:border-border-strong'}`}>
          {item.label} · {item.count} · {formatBytes(item.sizeBytes)}</button>)}</div>

      <div className='mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-3'>
        <label className='relative min-w-[220px] flex-1'><Search size={16} className='pointer-events-none absolute left-3 top-3.5 text-muted-foreground'/><span className='sr-only'>Search videos</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder='Search name, owner, project or category' className='h-11 w-full rounded-xl border border-border bg-background pl-10 pr-3 text-sm outline-none focus:border-primary'/></label>
        <button type='button' onClick={toggleVisible} disabled={!visible.length} className='h-11 rounded-xl border border-border px-4 text-sm disabled:opacity-50'>{allVisibleSelected ? 'Clear visible' : 'Select visible'}</button>
        <button type='button' onClick={() => setConfirm('selected')} disabled={!selected.size || busy} className='inline-flex h-11 items-center gap-2 rounded-xl bg-danger px-4 text-sm font-semibold text-danger-foreground disabled:opacity-50'><Trash2 size={16}/>Delete selected</button>
      </div>

      <p className='mt-3 text-xs text-muted-foreground'>Select linked clips and references along with their source. Removing videos may make them unavailable in existing projects.</p>
      <div className='mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3'>{visible.map((item) => {
        const checked = selected.has(keyFor(item)); const src = `${getPublicApiBaseUrl()}${item.playbackUrl}`;
        return <article key={keyFor(item)} className={`overflow-hidden rounded-2xl border bg-surface shadow-card ${checked ? 'border-primary' : 'border-border'}`}>
          <div><div className='relative bg-black'><video src={src} preload='none' muted playsInline controls className='aspect-video w-full object-contain'/>
            <input type='checkbox' aria-label={`Select ${item.name}`} checked={checked} onChange={() => toggle(keyFor(item))} className='absolute left-3 top-3 h-5 w-5 accent-primary'/>
            <span className='absolute right-3 top-3 rounded-full bg-scrim px-2.5 py-1 text-xs text-foreground'>{formatBytes(item.sizeBytes)}</span></div>
            <div className='p-4'><div className='flex items-start justify-between gap-3'><div className='min-w-0'><h2 className='truncate font-semibold'>{item.name}</h2><p className='mt-1 truncate text-xs text-muted-foreground'>{item.project}</p></div><span className='shrink-0 rounded-full border border-border px-2 py-1 text-[11px] text-soft'>{item.category}</span></div>
              <p className='mt-3 truncate text-xs text-soft'>{item.owner}</p><p className='mt-1 text-xs text-muted-foreground'>{new Date(item.createdAt).toLocaleString()} · {item.detail}</p></div></div>
        </article>;
      })}</div>
      {!visible.length && !loading ? <div className='mt-8 rounded-2xl border border-border bg-surface p-8 text-center'><p className='font-semibold'>No videos match this view.</p><p className='mt-2 text-sm text-muted-foreground'>Try another category or clear the search.</p></div> : null}
    </> : null}
    <ConfirmDialog open={confirm === 'selected'} title={`Delete ${selected.size} selected video${selected.size === 1 ? '' : 's'}?`} busy={busy}
      description={`This permanently removes ${formatBytes(selectedBytes)} of selected video media from the website and its live storage, including saved versions and associated previews or extracted audio. Backups and independent files are kept.`}
      confirmLabel='Delete selected' busyLabel='Deleting…' onConfirm={() => void remove()} onCancel={() => setConfirm(null)}/>
    <ConfirmDialog open={confirm === 'all'} title='Delete every stored video?' busy={busy}
      description={`This attempts to permanently remove all ${inventory?.summary.count ?? 0} tracked videos (${formatBytes(inventory?.summary.sizeBytes ?? 0)}) from the website and its live storage. Backups and independent files are kept.`}
      confirmLabel='Delete all videos' busyLabel='Deleting all…' onConfirm={() => void remove()} onCancel={() => setConfirm(null)}/>
  </section>;
}
