import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`[Construction ERP API] Listening on port ${env.port} (${env.nodeEnv})`);
  console.log(`[Swagger UI] ${env.apiBaseUrl}/api-docs`);
});
