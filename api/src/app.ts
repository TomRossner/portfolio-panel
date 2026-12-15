import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import multer from 'multer';
import { ZodError } from 'zod';
import type { Config } from './config.js';
import { NotFoundError, OrderError, type ContentStore } from './store.js';
import { requireAuth } from './auth.js';
import { UploadError } from './uploads.js';
import { publicRouter, resumeRouter } from './routes/public.js';
import { adminRouter } from './routes/admin.js';
import { authRouter } from './routes/auth.js';

export function createApp(config: Config, store: ContentStore) {
  const app = express();

  // nginx runs on the same host; trust its X-Forwarded-For so rate limiting sees real client IPs.
  app.set('trust proxy', 'loopback');
  app.disable('x-powered-by');

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // In production everything is same-origin via nginx. In dev, let the CRA dev server read public data.
  if (!config.isProduction) {
    app.use(['/api/public', '/api/resume', '/uploads'], cors({ origin: config.devCorsOrigins }));
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/public', publicRouter(store));
  app.use('/api/resume', resumeRouter(store));
  app.use('/api/auth', authRouter(config));
  app.use('/api/admin', requireAuth(config), adminRouter(store));

  // Uploaded files. Strict CSP + nosniff so an uploaded SVG can never execute script.
  app.use(
    '/uploads/logos',
    express.static(store.logosDir, {
      immutable: true,
      maxAge: '365d', // filenames contain a random suffix, so they never change
      index: false,
      setHeaders(res) {
        res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
        res.set('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // Project covers and demo videos (byte ranges are supported, so videos can seek).
  app.use(
    '/uploads/media',
    express.static(store.mediaDir, {
      immutable: true,
      maxAge: '365d',
      index: false,
      setHeaders(res) {
        res.set('Content-Security-Policy', "default-src 'none'; sandbox");
        res.set('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({ error: err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ') });
    } else if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
    } else if (err instanceof OrderError || err instanceof UploadError) {
      res.status(400).json({ error: err.message });
    } else if (err instanceof multer.MulterError) {
      res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : err.message });
    } else if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON body' });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return app;
}
