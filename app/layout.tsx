import type {Metadata} from 'next';
import { Archivo, JetBrains_Mono } from 'next/font/google';
import './globals.css'; // Global styles

// Brand typeface: heavy grotesk for headings, same family for body text.
const archivo = Archivo({ subsets: ['latin'], variable: '--font-archivo', display: 'swap' });
// Monospace for the technical details (labels, stats, commands) on the home screen.
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains', display: 'swap' });

export const metadata: Metadata = {
  title: 'Skairo · Ideas deserve a canvas.',
  description: 'An intelligent visual workspace to sketch, think, design and create.',
  openGraph: {
    title: 'Skairo · Ideas deserve a canvas.',
    description: 'An intelligent visual workspace to sketch, think, design and create.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Skairo · Ideas deserve a canvas.',
    description: 'An intelligent visual workspace to sketch, think, design and create.',
  },
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" className={`${archivo.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
