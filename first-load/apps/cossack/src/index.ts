import { createApp } from '@cossackframework/framework/router';
import { createNodeAdapter, nodeApplication } from '@cossackframework/node-adapter';
import { App } from './App';
import { template } from './root';

export const runtime = createNodeAdapter();
const frameworkApp = createApp({ AppComponent: App, htmlTemplate: template, runtimeAdapter: runtime });

// The Node server: static files, the bindings (production and the Node Vite plugin share
// createEnv) and a clean shutdown. It starts when Node runs this module.
export const { app, createEnv, env } = await nodeApplication({
  runtime,
  fetch: frameworkApp.fetch,
  entry: import.meta.url,
  dev: import.meta.env?.DEV,
});
