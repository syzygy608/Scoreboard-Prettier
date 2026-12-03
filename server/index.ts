import { resolve } from 'node:path';
import { createDashboardHandler, dashboardEndpoints, resolverPinHeader } from './domjudge';
import { readServerEnv } from './environment';

const dist = resolve(import.meta.dir, '../dist');
const index = Bun.file(resolve(dist, 'index.html'));
if (!(await index.exists())) throw new Error('請先執行 bun run build。');

const routes = new Set(['/', '/scoreboard', '/resolver']);
const readDashboard = createDashboardHandler(readServerEnv());
const server = Bun.serve({
  hostname: Bun.env.HOST || '127.0.0.1',
  port: Number(Bun.env.PORT || 4173),
  async fetch(request, server) {
    const { pathname } = new URL(request.url);
    const dashboardView = dashboardEndpoints.get(pathname);
    if (dashboardView) return readDashboard({
      method: request.method,
      view: dashboardView,
      pin: request.headers.get(resolverPinHeader) ?? undefined,
      clientAddress: server.requestIP(request)?.address,
    });
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    }
    const path = pathname.replace(/\/+$/, '') || '/';
    if (routes.has(path)) return new Response(request.method === 'HEAD' ? null : index, { headers: { 'content-type': index.type } });
    if (pathname.startsWith('/assets/')) {
      const asset = resolve(dist, '.' + pathname);
      if (asset.startsWith(resolve(dist, 'assets') + '/')) {
        const file = Bun.file(asset);
        if (await file.exists()) return new Response(request.method === 'HEAD' ? null : file, { headers: { 'content-type': file.type } });
      }
    }
    return new Response('Not found', { status: 404 });
  },
});
console.log('Scoreline listening on ' + server.url);
