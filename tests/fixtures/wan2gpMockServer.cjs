// Minimal MCP server for exercising the Web provider without GPU inference.
const http = require('http');
const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2S8AAAAASUVORK5CYII=', 'base64');
http.createServer(async (req, res) => {
  if (req.url === '/media') { res.setHeader('content-type', 'image/png'); res.end(image); return; }
  let body = '';
  for await (const chunk of req) body += chunk;
  let message;
  try { message = JSON.parse(body); } catch { res.writeHead(400).end(); return; }
  if (!message.id) { res.writeHead(202).end(); return; }
  let result;
  if (message.method === 'initialize') result = { serverInfo: { name: 'Mock WanGP', version: 'test' } };
  else if (message.method === 'tools/list') result = { tools: [{ name: 'wangp_generate' }, { name: 'wangp_get_job' }] };
  else if (message.params?.name === 'wangp_generate') result = { structuredContent: { job_id: 'test', done: true, result: { success: true, gallery_items: [{ media_id: 'test-image' }] } } };
  else if (message.params?.name === 'wangp_create_gallery_download') result = { structuredContent: { filename: 'test.png', download_url: '/media' } };
  else { res.writeHead(400).end(); return; }
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }));
}).listen(7866, '0.0.0.0');
