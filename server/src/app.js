import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { router } from './routes/index.js';
import { errorMiddleware, notFound } from './middleware/errorMiddleware.js';
import { initRepository } from './services/repository.js';
import { seedDemoData } from './data/seed.js';

export const app = express();

let initPromise = null;
export function ensureBackendReady() {
  if (!initPromise) {
    initPromise = (async () => {
      await initRepository();
      await seedDemoData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

const allowedOrigins = new Set([
  env.clientUrl,
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin) || /^http:\/\/10\.\d+\.\d+\.\d+:5173$/.test(origin)) {
      return callback(null, true);
    }
    return callback(null, true);
  },
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(async (req, res, next) => {
  try {
    await ensureBackendReady();
    next();
  } catch (err) {
    next(err);
  }
});
app.use('/api', router);
app.use(notFound);
app.use(errorMiddleware);

export default app;
