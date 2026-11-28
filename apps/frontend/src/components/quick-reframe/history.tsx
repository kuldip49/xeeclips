'use client';
import Link from 'next/link';
import { Download, Pencil, Play, Share2, Trash2 } from 'lucide-react';
import { editorUrl, mediaUrl, QUICK_STYLE_LABEL, quickReframeUrl, type ReframeSession } from '@/lib/quick-reframe-api';
import { PostCopyButtons } from './post-copy-panel';

const action = 'inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-xs hover:bg-tint';
/** Completed previews and exports are saved results, even when the editor has never been opened. */
export function QuickReframeHistory({ items, loading, error, onRetry, onDelete, selection }: {
  items: ReframeSession[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onDelete: (id: string) => void;
  selection?: { checked: (id: string) => boolean; toggle: (id: string) => void };
}) {
  return <section className='grid min-w-0 gap-4' aria-label='Quick Reframe history'>
    <h2 className='font-display text-lg font-semibold'>Quick Reframe</h2>
    {error && <p role='alert' className='text-sm text-warning-soft'>{error} <button className='underline' onClick={onRetry}>Retry</button></p>}
    {loading && <p role='status' className='text-sm text-muted-foreground'>Loading Quick Reframe videos…</p>}
    {!items.length && !error && !loading && <p className='text-sm text-muted-foreground'>Your completed Quick Reframe videos will appear here.</p>}
    <div className='grid min-w-0 gap-4 lg:grid-cols-2'>{items.map(s=>{const latest=s.exports[0];const reedit=s.editPath&&s.cropConfirmed?editorUrl(s):quickReframeUrl(s.id);
      return <article key={s.id} className='grid min-w-0 gap-4 overflow-hidden rounded-2xl border border-border bg-surface p-4 sm:grid-cols-[150px_minmax(0,1fr)]' data-testid='quick-reframe-history-item'>
      <video aria-label={`Quick Reframe preview ${s.name}`} playsInline controls preload='none' src={mediaUrl(latest?.current ? latest.url : s.previewUrl ?? latest?.url ?? s.exportUrl)} className='mx-auto max-h-80 w-full rounded-xl bg-black object-contain'/>
      <div className='grid min-w-0 content-start gap-3'>
        {selection && <label className='flex items-center gap-2 text-sm'>
          <input type='checkbox' checked={selection.checked(s.id)} onChange={() => selection.toggle(s.id)} aria-label={`Select ${s.name}`} />
          Select video
        </label>}
        <div className='flex flex-wrap gap-1.5 text-[11px] font-semibold'><span className='rounded-md bg-primary/15 px-2 py-0.5 text-primary-soft'>Quick Reframe</span>
          <span className='rounded-md bg-tint-strong px-2 py-0.5 text-soft'>{s.mode === 'XEEPRO' ? 'XeePro' : 'XeeFree'}</span>
          {s.editPath&&<span className='rounded-md bg-tint-strong px-2 py-0.5 text-soft'>{QUICK_STYLE_LABEL[s.editPath]}</span>}
          {latest&&!latest.current&&<span className='rounded-md bg-warning/15 px-2 py-0.5 text-warning-soft'>Edited since export</span>}</div>
        <h3 className='break-all text-sm font-semibold'>{s.name}</h3>
        <p className='text-xs text-muted-foreground'>{s.duration.toFixed(1)}s{latest?.width?` · ${latest.width} × ${latest.height}`:''} · {new Date(latest?.createdAt??s.createdAt).toLocaleString()}</p>
        <div className='flex flex-wrap gap-2'>
          <Link className={action} href={quickReframeUrl(s.id,'result')} prefetch={false}><Play size={14}/>View result</Link>
          <Link className={action} href={reedit} prefetch={false}><Pencil size={14}/>Edit Video</Link>
          <Link className={action} href={quickReframeUrl(s.id,s.cropConfirmed&&s.editPath?'export':undefined)}><Share2 size={14}/>Export</Link>
          {latest&&<a className={action} href={`${mediaUrl(latest.url)}?download=1`} download><Download size={14}/>Download</a>}
          <button className={action} onClick={() => onDelete(s.id)}><Trash2 size={14}/>Delete</button>
        </div>
        <PostCopyButtons caption={s.postCopy?.selectedCaption ?? ''} hashtags={s.postCopy?.selectedHashtags ?? []} />
        </div>
    </article>;})}</div>
  </section>;
}
