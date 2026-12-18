import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import BottomNav from '@/components/BottomNav';
import DeskFooter from '@/components/DeskFooter';
import DeskHeader from '@/components/DeskHeader';
import SiteBanner from '@/components/SiteBanner';
import { VisitHit } from '@/components/Hit';
import PageBannerAds from '@/components/PageBannerAds';
import { SiteAdBar, SiteAdFull } from '@/components/SiteAds';
import '@/components/dash.css';
import './globals.css';
import '@/components/v3.css';
import '@/components/desktop.css';
import '@/components/v4.css';
import '@/components/v5.css';
import '@/components/v6.css';
import '@/components/admock.css';
import '@/components/wizard.css';
import '@/components/shine.css';
import '@/components/aied.css';
import '@/components/operations.css';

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
  themeColor: '#000000',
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
        {/* Modo app: la versión móvil siempre, aunque la pantalla sea grande (app instalada, App Store o ?app=1). ?app=0 vuelve a la versión de computadora. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var p=new URLSearchParams(location.search).get('app');if(p==='1')localStorage.setItem('pichea:app','1');if(p==='0')localStorage.removeItem('pichea:app');if(p!=='0'&&(p==='1'||localStorage.getItem('pichea:app')==='1'||matchMedia('(display-mode: standalone)').matches||navigator.standalone||/PicheaApp/i.test(navigator.userAgent)))document.documentElement.classList.add('app-mode')}catch(e){}",
          }}
        />
      </head>
      <body>
        <VisitHit />
        <DeskHeader />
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
            <a className="to-desk" href="/?app=0">
              Ver la versión de computadora
            </a>
          </aside>
          <div className="app">
            <main className="app-content">
              <SiteAdBar />
              <SiteBanner />
              <PageBannerAds />
              {children}
            </main>
            <BottomNav />
          </div>
          <SiteAdFull />
        </div>
        <DeskFooter />
      </body>
    </html>
  );
}
