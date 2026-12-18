import type { Metadata, Viewport } from 'next';
import { PwaServiceWorker } from '@/components/pwa/PwaServiceWorker';
import './globals.css';

export const metadata: Metadata = {
  title: 'Jadwal Belajar Fleksibel — UTBK 2027',
  description:
    'Aplikasi jadwal belajar fleksibel untuk persiapan UTBK-SNBT 2027, koding, lomba, dan olahraga.',
  icons: {
    icon: '/icons/icon-192.png',
    apple: '/icons/apple-touch-icon.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#090d16',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className="dark">
      <body className="min-h-dvh bg-[#090d16] text-gray-100 antialiased">
        <div className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-24 pt-4">
          {children}
        </div>
        <PwaServiceWorker />
      </body>
    </html>
  );
}
