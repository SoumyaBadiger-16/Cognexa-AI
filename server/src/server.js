import { app } from './app.js';
import { env } from './config/env.js';
import { initRepository } from './services/repository.js';
import { seedDemoData } from './data/seed.js';

const mode = await initRepository();
await seedDemoData();

app.listen(env.port, () => {
  console.log(`NeuroFlow API running on http://localhost:${env.port} using ${mode} repository`);
});
