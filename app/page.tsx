'use client';

import dynamic from 'next/dynamic';

const WhiteboardApp = dynamic(() => import('@/components/WhiteboardApp'), {
  ssr: false,
  loading: () => (
    <div className="w-screen h-screen bg-zinc-950 flex items-center justify-center text-zinc-400 font-sans">
      Loading ArchDraw Studio...
    </div>
  ),
});

export default function Page() {
  return <WhiteboardApp />;
}
