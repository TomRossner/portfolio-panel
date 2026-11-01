import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { Config } from './config.js';

export const SESSION_COOKIE = 'pp_session';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export function issueSession(res: Response, config: Config) {
  const token = jwt.sign({ sub: 'admin' }, config.jwtSecret, { expiresIn: SESSION_TTL_SECONDS });
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'strict',
    path: '/api',
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearSession(res: Response, config: Config) {
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, secure: config.isProduction, sameSite: 'strict', path: '/api' });
}

export function isAuthenticated(req: Request, config: Config): boolean {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string') return false;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    return typeof payload === 'object' && payload.sub === 'admin';
  } catch {
    return false;
  }
}

export function requireAuth(config: Config) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!isAuthenticated(req, config)) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }
    next();
  };
}
