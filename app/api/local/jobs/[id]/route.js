import { cancelJob, getJob } from '@/lib/wan2gpServer';
import { isAllowedLocalOrigin } from '@/lib/localRequestOrigin.mjs';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function GET(_request, { params }) {
  const job = getJob((await params).id);
  return job ? Response.json(job) : Response.json({ error: 'Job not found' }, { status: 404 });
}
export async function DELETE(request, { params }) {
  if (!isAllowedLocalOrigin(request)) return Response.json({ error: 'Origin rejected' }, { status: 403 });
  const cancelled = await cancelJob((await params).id);
  return Response.json({ cancelled }, { status: cancelled ? 200 : 404 });
}
