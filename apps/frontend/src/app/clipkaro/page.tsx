import { Suspense } from 'react';
import { LegacyXeeStreamRedirect } from '@/components/legacy-xeestream-redirect';

export const metadata = { title: 'XeeStream' };

export default function LegacyClipKaroPage() {
  return <Suspense fallback={<p role='status'>Opening XeeStream…</p>}>
    <LegacyXeeStreamRedirect />
  </Suspense>;
}
