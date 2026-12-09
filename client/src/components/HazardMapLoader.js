'use client';

import dynamic from 'next/dynamic';

const HazardMap = dynamic(() => import('./HazardMap'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[560px] items-center justify-center rounded-xl bg-slate-100 text-slate-500">
      Loading map...
    </div>
  ),
});

export default HazardMap;