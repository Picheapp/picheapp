import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import { LocaleProvider,T } from '@/components/I18n';
import '@/components/discovery.css';
import BottomNav from '@/components/BottomNav';
import MobileHeader from '@/components/MobileHeader';
import WebsiteDownloadRibbon from '@/components/WebsiteDownloadRibbon';
import DeskFooter from '@/components/DeskFooter';
import DeskHeader from '@/components/DeskHeader';
import SiteBanner from '@/components/SiteBanner';
import { VisitHit } from '@/components/Hit';
import PageBannerAds from '@/components/PageBannerAds';
import { SiteAdBar, SiteAdFull } from '@/components/SiteAds';
import SiteLegalFooter from '@/components/SiteLegalFooter';
import { DEFAULT_DESCRIPTION, DEFAULT_OG_IMAGE, SITE_NAME, SITE_ORIGIN } from '@/lib/seo';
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
import '@/components/theme.css';
import '@/components/mobile-navigation.css';
import '@/components/business-light-shell.css';
import '@/components/a11y.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_ORIGIN),
  title: 'Pichea — Encuentra todo en la isla',
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: { capable: true, title: 'Pichea', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/logo.png',
  },
  openGraph: {
    type: 'website',
    locale: 'es_PR',
    siteName: SITE_NAME,
    title: 'Pichea — Encuentra todo en la isla',
    description: DEFAULT_DESCRIPTION,
    images: [{ url: DEFAULT_OG_IMAGE, alt: 'Pichea' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pichea — Encuentra todo en la isla',
    description: DEFAULT_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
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
      <body><LocaleProvider>
        <VisitHit />
        <WebsiteDownloadRibbon />
        <DeskHeader />
        <div className="desk-bg">
          <aside className="desk-side">
            <div className="logo">
              <img src="/logo-192.png" alt="Pichea" width={40} height={40} style={{ borderRadius: 11, background: "#000", objectFit: "cover" }} />
              <span className="logo-word">PICHEA</span>
            </div>
            <h2><T es="Encuentra todo en la isla." en="Find everything on the island."/></h2>
            <p>
              <T es="Negocios verificados, servicios, alquileres, eventos y marketplace de Puerto Rico. Instala Pichea desde el menú de tu teléfono." en="Verified businesses, services, rentals, events and marketplace in Puerto Rico. Install Pichea from your phone’s menu."/>
            </p>
            <a className="pill" href="/publicar">
              <T es="Publica tu negocio" en="List your business"/>
            </a>
            <a className="to-desk" href="/?app=0">
              <T es="Ver la versión de computadora" en="View desktop version"/>
            </a>
          </aside>
          <div className="app">
            <MobileHeader />
            <main className="app-content">
              <SiteAdBar />
              <SiteBanner />
              <PageBannerAds />
              {children}
            </main>
            <SiteLegalFooter />
            <BottomNav />
          </div>
          <SiteAdFull />
        </div>
        <DeskFooter />
      </LocaleProvider></body>
    </html>
  );
}
