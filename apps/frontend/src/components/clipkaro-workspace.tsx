'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CreationSession } from '@/components/creation-session';
import { UploadVideoForm } from '@/components/upload-video-form';
import { Button } from '@/components/ui/button';
import { createProject, getProject, listProjects, type Project } from '@/lib/api';
import { DEFAULT_ENTRY_SETTINGS } from '@/lib/entry-flow';

const INITIAL_SETTINGS = { ...DEFAULT_ENTRY_SETTINGS, aiMode: 'FALLBACK_ONLY' } as const;
const sessionUrl = (id: string) => `/xeestream?session=${encodeURIComponent(id)}`;

export function XeeStreamWorkspace() {
  const router = useRouter();
  const session = useSearchParams().get('session');
  const [view, setView] = useState<{ session: string | null; projects: Project[]; error: boolean }>();
  const [retry, setRetry] = useState(0);
  const [profile, setProfile] = useState<NonNullable<Project['xeeStreamProfile']>>('STANDARD');
  const [profileLocked, setProfileLocked] = useState(false);
  useEffect(() => {
    let active = true;
    const request = session ? getProject(session).then(project => [project]) : listProjects(undefined, 'CLIPKARO');
    void request.then(projects => {
      if (active) setView({ session, projects: projects.filter(project => project.workflow === 'CLIPKARO'), error: false });
    }).catch(() => {
      if (active) setView({ session, projects: [], error: true });
    });
    return () => { active = false; };
  }, [session, retry]);
  const create = useCallback(async (name: string) => {
    const project = await createProject({ name, workflow: 'CLIPKARO', xeeStreamProfile: profile });
    setProfileLocked(true);
    return project.id;
  }, [profile]);
  const current = view?.session === session ? view : undefined;
  const project = session ? current?.projects[0] : undefined;

  return <div className='mx-auto grid w-full max-w-[920px] min-w-0 gap-6'>
    <header>
      <h1 className='text-3xl font-bold sm:text-4xl'>{project?.name ?? 'XeeStream'}</h1>
      {project && <p className='mt-2 text-sm text-muted-foreground'>{project.xeeStreamProfile === 'QUICK' ? 'Quick' : 'Standard'} review</p>}
      {session ? <Link href='/xeestream' className='inline-flex min-h-11 items-center text-primary-soft underline'>XeeStream projects</Link>
        : <p className='mt-2 text-muted-foreground'>Analyze a video, review the suggested moments, and choose which ones to render.</p>}
    </header>
    {session ? project ? <CreationSession key={project.id} initialProject={project} />
      : !current ? <p role='status'>Loading project…</p>
      : current.error ? <p role='alert'>Could not load the project. <Button variant='outline' onClick={() => { setView(undefined); setRetry(value => value + 1); }}>Retry</Button></p>
      : <p role='alert'>This project is unavailable in XeeStream.</p>
      : <>
        <div className='grid gap-5 rounded-2xl border border-border bg-surface p-4 sm:p-6'>
          <fieldset className='grid gap-2' disabled={profileLocked}>
            <legend className='text-sm font-semibold'>Review depth</legend>
            <label className='flex min-h-11 items-center gap-2'>
              <input type='radio' name='xeeStreamProfile' checked={profile === 'QUICK'} onChange={() => setProfile('QUICK')} />
              Quick
            </label>
            <label className='flex min-h-11 items-center gap-2'>
              <input type='radio' name='xeeStreamProfile' checked={profile === 'STANDARD'} onChange={() => setProfile('STANDARD')} />
              Standard
            </label>
            <p className='text-sm text-muted-foreground'>Standard adds three independent reviews for the top moments with XeePro. XeeFree uses local review in both profiles.</p>
          </fieldset>
          <UploadVideoForm createProject={create} initialSource='file' initialSettings={INITIAL_SETTINGS}
            showHeading={false} analysisOnly onStarted={id => router.push(sessionUrl(id))} />
        </div>
        <section className='grid gap-3' aria-labelledby='xeestream-projects'>
          <h2 id='xeestream-projects' className='text-xl font-semibold'>Your XeeStream projects</h2>
          {!current ? <p role='status'>Loading projects…</p>
            : current.error ? <p role='alert'>Could not load your projects. <Button variant='outline' onClick={() => { setView(undefined); setRetry(value => value + 1); }}>Retry</Button></p>
            : current.projects.length ? <ul className='grid gap-2'>
              {current.projects.map(item => <li key={item.id}><Link href={sessionUrl(item.id)}
                className='flex min-h-11 items-center rounded-xl border border-border bg-surface p-3 font-medium hover:bg-tint'>{item.name}</Link></li>)}
            </ul> : <p className='text-muted-foreground'>Your projects will appear here after you add a video.</p>}
        </section>
      </>}
  </div>;
}
