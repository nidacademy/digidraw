import type {Metadata} from 'next';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css'; // Global styles

// Brand typeface: heavy grotesk for headings, same family for body text.
const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap' });
// Monospace for the technical details (labels, stats, commands) on the home screen.
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: 'DigiDraw · Think it. Prompt it. Draw it.',
  applicationName: 'DigiDraw AI Whiteboard',
  description: 'An AI-powered whiteboard that transforms ideas into diagrams, workflows, mind maps, and editable visual content.',
  openGraph: {
    title: 'DigiDraw · Think it. Prompt it. Draw it.',
    description: 'An AI-powered whiteboard that transforms ideas into diagrams, workflows, mind maps, and editable visual content.',
    siteName: 'DigiDraw',
    url: 'https://digidraw.si',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DigiDraw · Think it. Prompt it. Draw it.',
    description: 'An AI-powered whiteboard that transforms ideas into diagrams, workflows, mind maps, and editable visual content.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
