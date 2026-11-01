// PM2 process file for the content API.
// Usage (on the VPS, from the repo root): pm2 start deploy/ecosystem.config.cjs && pm2 save
module.exports = {
  apps: [
    {
      name: 'portfolio-content-api',
      cwd: __dirname + '/../api',
      script: 'dist/src/index.js',
      node_args: '--env-file=.env',
      instances: 1, // single instance: the JSON store serializes writes in-process
      exec_mode: 'fork',
      max_memory_restart: '200M',
      env: { NODE_ENV: 'production' },
    },
  ],
};
