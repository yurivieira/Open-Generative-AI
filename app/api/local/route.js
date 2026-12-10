import { catalog, probe, startJob } from '@/lib/wan2gpServer';
import { isAllowedLocalOrigin } from '@/lib/localRequestOrigin.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET() {
  try { return Response.json({ models: catalog(), connected: true, server: await probe() }); }
  catch (error) { return Response.json({ models: catalog(), connected: false, error: error.message }); }
}

export async function POST(request) {
  // Reject browser submissions from another origin. The service is designed
  // for a trusted local deployment, not as an unauthenticated public API.
  if (!isAllowedLocalOrigin(request)) return Response.json({ error: 'Origin rejected' }, { status: 403 });
  try {
    if (Number(request.headers.get('content-length') || 0) > 13 * 1024 * 1024) throw new Error('Upload too large');
    const data = await request.formData();
    const image = data.get('image');
    const params = Object.fromEntries(['model', 'prompt', 'negative_prompt', 'aspect_ratio', 'seed', 'steps', 'video_length'].map(key => [key, String(data.get(key) || '')]));
    const job = await startJob(params, image && typeof image !== 'string' && image.size ? image : null);
    return Response.json(job, { status: 202 });
  } catch (error) { return Response.json({ error: error.message }, { status: 400 }); }
}
