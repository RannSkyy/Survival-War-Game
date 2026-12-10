import type { Metadata, Viewport } from 'next';
import { Cinzel, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const cinzel = Cinzel({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-cinzel',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Survival War',
  description:
    'A dark medieval roguelike survival action game. Battle endless waves of monsters, evolve your weapons, choose tactical buffs, and survive deadly bosses.',
  openGraph: {
    title: 'Survival War',
    description:
      'A dark medieval roguelike survival action game. Battle endless waves of monsters, evolve your weapons, choose tactical buffs, and survive deadly bosses.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Survival War',
    description:
      'A dark medieval roguelike survival action game. Battle endless waves of monsters, evolve your weapons, choose tactical buffs, and survive deadly bosses.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body data-state="title" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
