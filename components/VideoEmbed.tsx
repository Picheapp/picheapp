/** Inserta un video o reel de YouTube, Instagram, TikTok o Facebook a partir del enlace. */
export function embedOf(url: string): { src: string; tall: boolean } | null {
  try {
    const u = new URL(url);
    const h = u.hostname.replace(/^www\.|^m\./, '');
    if (h === 'youtu.be') return { src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`, tall: false };
    if (h === 'youtube.com') {
      const shorts = u.pathname.match(/^\/shorts\/([\w-]+)/);
      if (shorts) return { src: `https://www.youtube-nocookie.com/embed/${shorts[1]}`, tall: true };
      const v = u.searchParams.get('v');
      if (v) return { src: `https://www.youtube-nocookie.com/embed/${v}`, tall: false };
    }
    if (h === 'instagram.com') {
      const m = u.pathname.match(/^\/(?:reel|reels|p|tv)\/([\w-]+)/);
      if (m) return { src: `https://www.instagram.com/reel/${m[1]}/embed`, tall: true };
    }
    if (h === 'tiktok.com') {
      const m = u.pathname.match(/\/video\/(\d+)/);
      if (m) return { src: `https://www.tiktok.com/embed/v2/${m[1]}`, tall: true };
    }
    if (h === 'facebook.com' || h === 'fb.watch') return { src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`, tall: /reel/.test(u.pathname) };
  } catch {
    /* enlace roto */
  }
  return null;
}

export default function VideoEmbeds({ urls }: { urls: string[] }) {
  const list = urls.map((u) => ({ u, e: embedOf(u) })).filter((x) => x.e);
  if (!list.length) return null;
  return (
    <div className="hscroll" style={{ gap: 12 }}>
      {list.map(({ u, e }) => (
        <div key={u} style={{ width: e!.tall ? 240 : 320, aspectRatio: e!.tall ? '9/16' : '16/9', borderRadius: 16, overflow: 'hidden', background: '#000', flexShrink: 0 }}>
          <iframe src={e!.src} title="Video" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen style={{ width: '100%', height: '100%', border: 0 }} />
        </div>
      ))}
    </div>
  );
}
