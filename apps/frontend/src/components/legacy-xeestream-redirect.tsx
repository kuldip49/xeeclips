'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';

export function LegacyXeeStreamRedirect() {
  const router = useRouter();
  const query = useSearchParams().toString();
  const destination = query ? `/xeestream?${query}` : '/xeestream';

  useEffect(() => {
    router.replace(destination);
  }, [destination, router]);

  return <Link href={destination}>Open XeeStream</Link>;
}
