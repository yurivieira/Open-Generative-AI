// Server-side WanGP provider. The MCP URL is controlled by the deployment,
// never by a browser request.
import { randomUUID } from 'crypto';
import { mkdir, writeFile, readFile } from 'fs/promises';
import path from 'path';

import mcpModule from '../electron/lib/wan2gpMcp.js';
import catalogModule from '../electron/lib/wan2gpCatalog.js';
const { createMcpClient } = mcpModule;
const { WAN2GP_CATALOG, getModelById, buildWan2gpSettings } = catalogModule;
const state = globalThis.__wan2gpWebState || (globalThis.__wan2gpWebState = { jobs: new Map(), active: null });
const outputDir = () => process.env.WAN2GP_OUTPUT_DIR || path.join(process.cwd(), 'local-output');
const endpoint = () => process.env.WAN2GP_MCP_URL;
const client = () => {
  if (!endpoint()) throw new Error('Wan2GP is not configured on this server.');
  return createMcpClient(endpoint());
};

export function catalog() { return WAN2GP_CATALOG; }
export async function probe() { return client().probe(); }
export function getJob(id) { return state.jobs.get(id) || null; }

export async function startJob(params, image) {
  if (state.active) throw new Error('A local generation is already running.');
  const model = getModelById(params.model);
  if (!model) throw new Error('Unknown local model.');
  if (!params.prompt?.trim() || params.prompt.length > 4000) throw new Error('A prompt of up to 4000 characters is required.');
  if ((params.negative_prompt || '').length > 4000) throw new Error('Negative prompt is too long.');
  if (params.aspect_ratio && !model.aspectRatios.includes(params.aspect_ratio)) throw new Error('Unsupported aspect ratio for this model.');
  for (const [name, max] of [['steps', 150], ['video_length', 241]]) {
    if (params[name] && (!/^\d+$/.test(String(params[name])) || Number(params[name]) < 1 || Number(params[name]) > max)) throw new Error(`Invalid ${name}.`);
  }
  if (image && (image.size > 12 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(image.type))) {
    throw new Error('Reference image must be PNG, JPEG or WebP and at most 12 MB.');
  }
  if (model.needsImage && !image) throw new Error('This model requires a reference image.');
  const id = randomUUID();
  const job = { id, status: 'starting', progress: 0, model: model.id };
  const run = { id, cancelled: false, remoteId: null, client: client() };
  state.jobs.set(id, job);
  state.active = run;
  (async () => {
    try {
      const imageStart = image ? await run.client.uploadImage({ name: image.name, mime: image.type, bytes: Buffer.from(await image.arrayBuffer()) }) : undefined;
      if (run.cancelled) throw new Error('Generation cancelled');
      const settings = buildWan2gpSettings(model, params, { imageStart });
      const item = await run.client.generate(settings, {
        onJobId: remoteId => { run.remoteId = remoteId; if (run.cancelled) void run.client.cancel(remoteId); },
        onProgress: event => Object.assign(job, event),
      });
      if (run.cancelled) throw new Error('Generation cancelled');
      const result = await run.client.download(item.media_id);
      const extension = path.extname(result.filename || '').toLowerCase();
      if (!['.png', '.jpg', '.jpeg', '.webp', '.mp4', '.webm', '.mov'].includes(extension)) throw new Error('Unsupported output format from Wan2GP.');
      await mkdir(outputDir(), { recursive: true });
      await writeFile(path.join(outputDir(), id + extension), result.bytes);
      await writeFile(path.join(outputDir(), id + '.json'), JSON.stringify({ extension, mediaType: model.type }));
      Object.assign(job, { status: 'done', progress: 1, url: `/api/local/media/${id}`, mediaType: model.type, seed: settings.seed });
    } catch (error) {
      Object.assign(job, { status: run.cancelled ? 'cancelled' : 'error', error: error.message });
    } finally {
      if (state.active === run) state.active = null;
    }
  })();
  return job;
}

export async function cancelJob(id) {
  const run = state.active;
  if (!run || run.id !== id) return false;
  run.cancelled = true;
  if (run.remoteId) await run.client.cancel(run.remoteId);
  return true;
}

export async function readMedia(id) {
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(id)) throw new Error('Invalid media id');
  const metadata = JSON.parse(await readFile(path.join(outputDir(), id + '.json'), 'utf8'));
  if (!['.png', '.jpg', '.jpeg', '.webp', '.mp4', '.webm', '.mov'].includes(metadata.extension)) throw new Error('Invalid media format');
  return { bytes: await readFile(path.join(outputDir(), id + metadata.extension)), extension: metadata.extension };
}
