import { readMedia } from '@/lib/wan2gpServer';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' };
export async function GET(_request, { params }) {
  try {
    const id = (await params).id;
    const media = await readMedia(id);
    return new Response(media.bytes, { headers: { 'Content-Type': mime[media.extension], 'Content-Disposition': `inline; filename="${id}${media.extension}"`, 'Cache-Control': 'private, max-age=31536000, immutable' } });
  } catch { return new Response('Not found', { status: 404 }); }
}
