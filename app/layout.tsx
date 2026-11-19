import type {Metadata} from 'next';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css'; // Global styles

// Brand typeface: heavy grotesk for headings, same family for body text.
const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap' });
// Monospace for the technical details (labels, stats, commands) on the home screen.
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: 'ArchDraw Studio - Professional Virtual Whiteboard',
  description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with a community shape library.',
  openGraph: {
    title: 'ArchDraw Studio - Professional Virtual Whiteboard',
    description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with a community shape library.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ArchDraw Studio - Professional Virtual Whiteboard',
    description: 'Excalidraw-inspired professional virtual whiteboard for system architecture, software diagrams, and team presentations with a community shape library.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
