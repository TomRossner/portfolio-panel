import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import type { Config } from '../config.js';
import { clearSession, isAuthenticated, issueSession } from '../auth.js';
import { loginSchema } from '../schemas.js';

export function authRouter(config: Config): Router {
  const r = Router();

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Try again in 15 minutes.' },
  });

  r.post('/login', loginLimiter, async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      const ok = parsed.success && (await bcrypt.compare(parsed.data.password, config.adminPasswordHash));
      if (!ok) {
        res.status(401).json({ error: 'Wrong password' });
        return;
      }
      issueSession(res, config);
      res.json({ authenticated: true });
    } catch (err) {
      next(err);
    }
  });

  r.post('/logout', (_req, res) => {
    clearSession(res, config);
    res.json({ authenticated: false });
  });

  r.get('/me', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ authenticated: isAuthenticated(req, config) });
  });

  return r;
}
