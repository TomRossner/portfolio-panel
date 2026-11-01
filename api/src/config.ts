import path from 'node:path';

export interface Config {
  port: number;
  dataDir: string;
  adminPasswordHash: string;
  jwtSecret: string;
  isProduction: boolean;
  devCorsOrigins: string[];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const adminPasswordHash = env.ADMIN_PASSWORD_HASH ?? '';
  const jwtSecret = env.JWT_SECRET ?? '';
  if (!adminPasswordHash) throw new Error('ADMIN_PASSWORD_HASH is not set (run: npm run hash-password -- "<password>")');
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET must be set and at least 32 characters long');

  return {
    port: Number(env.PORT ?? 5006),
    dataDir: path.resolve(env.DATA_DIR ?? './data'),
    adminPasswordHash,
    jwtSecret,
    isProduction: env.NODE_ENV === 'production',
    devCorsOrigins: (env.DEV_CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
