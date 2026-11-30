import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import BottomNav from '@/components/BottomNav';
import SiteBanner from '@/components/SiteBanner';
import ThemeToggle from '@/components/ThemeToggle';
import '@/components/dash.css';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: 'Pichea — Encuentra todo en la isla',
  description:
    'El directorio de Puerto Rico: negocios verificados, servicios, alquileres, eventos y marketplace.',
  applicationName: 'Pichea',
  appleWebApp: { capable: true, title: 'Pichea', statusBarStyle: 'black-translucent' },
  icons: {
    icon: '/logo-192.png',
    apple: '/logo.png',
  },
};

export const viewport: Viewport = {
  themeColor: '#07182B',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{if(localStorage.getItem('pichea:theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}",
          }}
        />
      </head>
      <body>
        <ThemeToggle />
        <div className="desk-bg">
          <aside className="desk-side">
            <div className="logo">
              <img src="/logo-192.png" alt="Pichea" width={40} height={40} style={{ borderRadius: 11, background: "#000", objectFit: "cover" }} />
              <span className="logo-word">PICHEA</span>
            </div>
            <h2>Encuentra todo en la isla.</h2>
            <p>
              Negocios verificados, servicios, alquileres, eventos y marketplace de Puerto Rico. Instálala en tu
              teléfono: abre esta página y toca “Añadir a pantalla de inicio”.
            </p>
            <a className="pill" href="/publicar">
              Publica tu negocio
            </a>
          </aside>
          <div className="app">
            <main className="app-content">
              <SiteBanner />
              {children}
            </main>
            <BottomNav />
          </div>
        </div>
      </body>
    </html>
  );
}
