// Next.js can construct request.url using the internal container port. The
// Host header retains the address used by the browser on a published port.
export function isAllowedLocalOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return true; // Non-browser clients can use the local API.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false;
  const host = request.headers.get('host');
  if (!host || /[\s,\\/@]/.test(host)) return false;
  const protocol = new URL(request.url).protocol;
  try {
    return origin === new URL(`${protocol}//${host}`).origin;
  } catch {
    return false;
  }
}
