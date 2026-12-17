import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const n = Number(raw);
  const size = [180, 192, 512].includes(n) ? n : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#000000',
        }}
      >
        <div
          style={{
            width: size * 0.62,
            height: size * 0.62,
            borderRadius: size * 0.16,
            background: '#F52235',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#FFFFFF',
            fontSize: size * 0.42,
            fontWeight: 900,
          }}
        >
          P
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
