import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('web provider submits an MCP job and persists its downloaded result', async () => {
  const server = http.createServer(async (req, res) => {
    if (req.url === '/download') { res.end(Buffer.from('fake image')); return; }
    let body = '';
    for await (const chunk of req) body += chunk;
    const request = JSON.parse(body);
    if (!request.id) { res.writeHead(202).end(); return; }
    let result;
    if (request.method === 'initialize') result = { serverInfo: { name: 'WanGP', version: 'test' } };
    else if (request.method === 'tools/list') result = { tools: [{ name: 'wangp_generate' }, { name: 'wangp_get_job' }] };
    else {
      const { name, arguments: args } = request.params;
      if (name === 'wangp_generate') {
        assert.equal(args.source.model_type, 'flux');
        assert.equal(args.source.prompt, 'A test image');
        result = { structuredContent: { job_id: 'remote-job', done: true, result: { success: true, gallery_items: [{ media_id: 'image-1' }] } } };
      } else if (name === 'wangp_create_gallery_download') result = { structuredContent: { filename: 'image.png', download_url: '/download' } };
      else throw new Error(`Unexpected tool ${name}`);
    }
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const dir = await mkdtemp(path.join(os.tmpdir(), 'wan2gp-web-'));
  process.env.WAN2GP_OUTPUT_DIR = dir;
  process.env.WAN2GP_MCP_URL = `http://127.0.0.1:${server.address().port}/mcp`;
  try {
    const provider = await import('../lib/wan2gpServer.js');
    assert.equal((await provider.probe()).server, 'WanGP');
    await assert.rejects(provider.startJob({ model: 'bad', prompt: 'test' }), /Unknown local model/);
    const job = await provider.startJob({ model: 'wan2gp:flux-dev', prompt: 'A test image', aspect_ratio: '1:1', seed: '42' });
    await assert.rejects(provider.startJob({ model: 'wan2gp:flux-dev', prompt: 'second' }), /already running/);
    for (let i = 0; i < 100 && !['done', 'error'].includes(job.status); i++) await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(job.status, 'done', job.error);
    assert.equal(job.seed, 42);
    assert.equal((await provider.readMedia(job.id)).bytes.toString(), 'fake image');
    await assert.rejects(provider.readMedia('../secret'));
  } finally {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  }
});
