import { loadConfig } from './config.js';
import { ContentStore } from './store.js';
import { createApp } from './app.js';

const config = loadConfig();
const store = new ContentStore(config.dataDir);
await store.init();

const app = createApp(config, store);
app.listen(config.port, '127.0.0.1', () => {
  console.log(`Content API listening on http://127.0.0.1:${config.port} (data: ${config.dataDir})`);
});
