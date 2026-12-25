'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { T, useLocale } from '@/components/I18n';
import { downloadRibbonVisible, scheduleDownloadRibbonDismissal, STORE_LINKS } from '@/lib/download-ribbon';
import styles from './WebsiteDownloadRibbon.module.css';

type NativeBridge = { isNativePlatform?: () => boolean; getPlatform?: () => string; platform?: string };
const dismissKey = 'pichea:hide-web-download';

export default function WebsiteDownloadRibbon() {
  const pathname = usePathname();
  const { locale } = useLocale();
  const [eligiblePath, setEligiblePath] = useState<string | null>(null);
  const [closed, setClosed] = useState(false);
  const [focused, setFocused] = useState(false);
  const dismiss = useCallback(() => {
    setClosed(true);
    try { sessionStorage.setItem(dismissKey, '1'); } catch { /* still close for this page */ }
  }, []);

  useEffect(() => {
    const standaloneMode = window.matchMedia('(display-mode: standalone)');
    const fullscreenMode = window.matchMedia('(display-mode: fullscreen)');
    const minimalMode = window.matchMedia('(display-mode: minimal-ui)');
    const modes = [standaloneMode, fullscreenMode, minimalMode];
    function check() {
      try {
        const cap = (window as Window & { Capacitor?: NativeBridge }).Capacitor;
        const nav = navigator as Navigator & { standalone?: boolean };
        let dismissed = false;
        try { dismissed = sessionStorage.getItem(dismissKey) === '1'; } catch { /* browser storage may be restricted */ }
        const visible = downloadRibbonVisible({
          pathname, userAgent: nav.userAgent, dismissed, nativeBridge: cap?.isNativePlatform?.(),
          nativePlatform: cap?.getPlatform?.() || cap?.platform,
          standalone: nav.standalone || modes.some(mode => mode.matches),
          appMode: document.documentElement.classList.contains('app-mode') || new URLSearchParams(location.search).get('app') === '1',
          embedded: window.self !== window.top,
        });
        setEligiblePath(visible ? pathname : null);
      } catch { setEligiblePath(null); /* fail closed if app signals cannot be inspected */ }
    }
    check();
    for (const mode of modes) mode.addEventListener?.('change', check);
    return () => { for (const mode of modes) mode.removeEventListener?.('change', check); };
  }, [pathname]);

  const visible = !closed && eligiblePath !== null && eligiblePath === pathname;
  useEffect(() => {
    if (visible && !focused) return scheduleDownloadRibbonDismissal(dismiss);
  }, [dismiss, focused, visible]);

  // Render nothing during SSR and hydration; otherwise WKWebView can flash a web-only CTA.
  if (!visible) return null;
  return (
    <aside
      className={styles.ribbon}
      data-pichea-download-ribbon
      aria-label="Pichea App"
      onFocus={() => setFocused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className={styles.inner}>
        <div className={styles.intro}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={styles.logo} src="/logo-192.png" alt="" width={26} height={26} />
          <strong><T es="Descarga Pichea" en="Download Pichea" /></strong>
        </div>
        <div className={styles.stores} data-locale={locale}>
          <a href={STORE_LINKS.apple}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.apple} src={`/store-badges/app-store-${locale}.svg`} alt={locale === 'es' ? 'Descargar en el App Store' : 'Download on the App Store'} />
          </a>
          <a href={STORE_LINKS.google}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.google} src={`/store-badges/google-play-${locale}.png`} alt={locale === 'es' ? 'Descargar en Google Play' : 'Get it on Google Play'} />
          </a>
        </div>
        <button type="button" className={styles.close} onClick={dismiss}>
          <span aria-hidden="true">×</span>
          <span className={styles.sr}><T es="Cerrar aviso de descarga" en="Dismiss app download banner" /></span>
        </button>
      </div>
    </aside>
  );
}
