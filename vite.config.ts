import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import stylex from '@stylexjs/unplugin';
import { dashboardResponse } from './server/domjudge';
import { readDOMjudgeEnv } from './server/environment';

const api = (env: ReturnType<typeof readDOMjudgeEnv>) => ({
  name: 'scoreline-api',
  configureServer(server) {
    server.middlewares.use('/api/live', dashboardMiddleware(env, 'live'));
    server.middlewares.use('/api/resolver', dashboardMiddleware(env, 'resolver'));
  },
  configurePreviewServer(server) {
    server.middlewares.use('/api/live', dashboardMiddleware(env, 'live'));
    server.middlewares.use('/api/resolver', dashboardMiddleware(env, 'resolver'));
  },
} satisfies import('vite').Plugin);

const stylexStylesheet = {
  name: 'scoreline-stylex-stylesheet',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: () => [{
      tag: 'link',
      attrs: { rel: 'stylesheet', href: '/assets/stylex.css' },
      injectTo: 'head',
    }],
  },
} satisfies import('vite').Plugin;

function dashboardMiddleware(env: ReturnType<typeof readDOMjudgeEnv>, view: 'live' | 'resolver') {
  return async (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => {
    const response = await dashboardResponse(env, req.method ?? 'GET', view);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(await response.text());
  };
}

export default defineConfig(({ command }) => ({
  plugins: [
    stylex.vite({ dev: command === 'serve', useCSSLayers: true, runtimeInjection: false }),
    svelte(),
    stylexStylesheet,
    api(readDOMjudgeEnv()),
  ],
}));
