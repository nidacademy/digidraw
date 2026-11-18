import type {Metadata} from 'next';
import './globals.css'; // Global styles

export const metadata: Metadata = {
  title: 'ArchDraw Studio - Professional Virtual Whiteboard',
  description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with AI diagram generation.',
  openGraph: {
    title: 'ArchDraw Studio - Professional Virtual Whiteboard',
    description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with AI diagram generation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ArchDraw Studio - Professional Virtual Whiteboard',
    description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with AI diagram generation.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
