import { defineConfig, type Plugin, type ViteDevServer } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import stylex from '@stylexjs/unplugin';
import { createDashboardHandler, dashboardEndpoints, resolverPinHeader } from './server/domjudge';
import { readServerEnv } from './server/environment';

function dashboardApi(): Plugin {
  const readDashboard = createDashboardHandler(readServerEnv());
  function register(server: Pick<ViteDevServer, 'middlewares'>) {
    for (const [path, view] of dashboardEndpoints) {
      server.middlewares.use(path, async (req, res) => {
        const pin = req.headers[resolverPinHeader];
        const response = await readDashboard({
          method: req.method, view, pin: typeof pin === 'string' ? pin : undefined,
          clientAddress: req.socket.remoteAddress,
        });
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(await response.text());
      });
    }
  }
  return {
    name: 'scoreline-api',
    configureServer: register,
    configurePreviewServer: register,
  };
}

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
} satisfies Plugin;

export default defineConfig(({ command }) => ({
  plugins: [
    stylex.vite({ dev: command === 'serve', useCSSLayers: true, runtimeInjection: false }),
    svelte(),
    stylexStylesheet,
    dashboardApi(),
  ],
}));
