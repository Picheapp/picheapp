export const STORE_LINKS = {
  apple: 'https://apps.apple.com/us/app/pichea/id1562496001',
  google: 'https://play.google.com/store/apps/details?id=com.app.pichea',
} as const;

type DownloadRibbonContext = {
  pathname: string;
  userAgent: string;
  nativePlatform?: string;
  nativeBridge?: boolean;
  standalone?: boolean;
  appMode?: boolean;
  embedded?: boolean;
  dismissed?: boolean;
};

const privateRoutes = /^\/(?:admin|sistema|panel|perfil|mensajes|vender|entrar|acceso|auth|pago|reserva|boleto|pedido|mi-oferta|cupon)(?:\/|$)/;

export function downloadRibbonVisible(ctx: DownloadRibbonContext) {
  const ua = ctx.userAgent;
  if (ctx.appMode || ctx.standalone || ctx.embedded || ctx.dismissed || ctx.nativeBridge ||
      /^(ios|android)$/i.test(ctx.nativePlatform || '') || privateRoutes.test(ctx.pathname) ||
      /PicheaApp|Capacitor/i.test(ua) || !ua) return false;
  // Apple's native WKWebView does not include Safari. iOS browsers do, or identify by their browser token.
  if (/iPhone|iPad|iPod|Macintosh/i.test(ua) && /AppleWebKit/i.test(ua) &&
      !/Safari\/|CriOS\/|FxiOS\/|EdgiOS\/|OPiOS\//i.test(ua)) return false;
  // Android WebView has a dedicated wv marker, or Version/4.0 in its default UA.
  if (/Android/i.test(ua) && /;\s*wv\)|Version\/4\.0\b/i.test(ua)) return false;
  return true;
}

export function scheduleDownloadRibbonDismissal(dismiss: () => void) {
  const timeout = setTimeout(dismiss, 5000);
  return () => clearTimeout(timeout);
}
