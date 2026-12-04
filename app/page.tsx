'use client';

import dynamic from 'next/dynamic';

const WhiteboardApp = dynamic(() => import('@/components/WhiteboardApp'), {
  ssr: false,
  loading: () => (
    <div className="w-screen h-screen bg-cream flex items-center justify-center text-ink-soft font-sans">
      Loading DigiDraw…
    </div>
  ),
});

export default function Page() {
  return <WhiteboardApp />;
}
