import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { getPost, topicOf, type Post } from '@/lib/news';
import { height, photoUrl, width } from '../share';

const maxBytes = 10 * 1024 * 1024;

async function readPhoto(value: string) {
  const inline = /^data:image\/(?:jpeg|png|webp);base64,/i.exec(value);
  if (inline && value.length < maxBytes * 1.4) return Buffer.from(value.slice(inline[0].length), 'base64');
  const photo = photoUrl(value);
  if (!photo?.localPreview) return null;
  const response = await fetch(photo.url, {
    redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(3500),
    headers: { 'User-Agent': 'PicheaNoticias/1.0 (+https://picheapp.com/noticias)' },
  });
  if (!response.ok || !response.body || !/^image\/(?:jpeg|png|webp)/i.test(response.headers.get('content-type') || '')) return null;
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value: chunk } = await reader.read();
    if (done) return Buffer.concat(chunks);
    size += chunk.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk);
  }
}

async function cover(post: Post) {
  if (post.image_url) {
    try {
      const photo = await readPhoto(post.image_url);
      if (photo) return await sharp(photo, { limitInputPixels: 40000000 }).rotate()
        .resize(width, height, { fit: 'cover' }).jpeg({ quality: 82 }).toBuffer();
    } catch {
      // Foto dañada o servidor de fotos no disponible. Se usa la portada editorial.
    }
  }

  const topic = topicOf(post.topic);
  const title = Array.from(post.title);
  const fallback = new ImageResponse(
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', padding: 64,
      background: 'linear-gradient(125deg, #060914, #192354 75%, #4c237b)', color: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 36, fontWeight: 700 }}>
        <span style={{ background: '#f52235', padding: '8px 18px', borderRadius: 10 }}>PICHEA</span>
        <span style={{ marginLeft: 14 }}>NOTICIAS</span>
      </div>
      <div style={{ display: 'flex', marginTop: 62, fontSize: 30, color: '#c4b5fd' }}>{topic.label}</div>
      <div style={{ display: 'flex', marginTop: 16, fontSize: title.length > 95 ? 48 : 62,
        lineHeight: 1.12, fontWeight: 700, wordBreak: 'break-word' }}>
        {title.length > 155 ? title.slice(0, 152).join('') + '…' : post.title}
      </div>
    </div>,
    { width, height },
  );
  return sharp(Buffer.from(await fallback.arrayBuffer())).jpeg({ quality: 85 }).toBuffer();
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const post = await getPost((await params).slug);
  if (post?.status !== 'approved') return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await cover(post)), {
    headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
