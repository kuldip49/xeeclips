import { Suspense } from 'react';
import { AppShell } from '@/components/app-shell';
import { XeeStreamWorkspace } from '@/components/xeestream-workspace';

export const metadata = { title: 'XeeStream' };

export default function XeeStreamPage() {
  return <AppShell>
    <Suspense fallback={<p role='status'>Loading XeeStream…</p>}>
      <XeeStreamWorkspace />
    </Suspense>
  </AppShell>;
}
