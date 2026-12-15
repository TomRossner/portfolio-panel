import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import type { ContentStore } from '../store.js';
import { RESUME_FILE } from '../uploads.js';

export function publicRouter(store: ContentStore): Router {
  const r = Router();

  r.use((_req, res, next) => {
    // Short cache so edits appear on the site within a minute even through proxies.
    res.set('Cache-Control', 'public, max-age=60');
    next();
  });

  r.get('/projects', (_req, res) => {
    const techs = new Map(store.listTechnologies().map((t) => [t.id, t]));
    const projects = store.listProjects().map((p) => ({
      id: p.id,
      name: p.name,
      shortDesc: p.shortDesc,
      description: p.description,
      repoLink: p.repoLink,
      webPage: p.webPage,
      // Project page details ('' = not set, omitted)
      overview: p.overview ? p.overview.split('\n\n') : [],
      platform: p.platform || undefined,
      type: p.type || undefined,
      highlights: p.highlights,
      features: p.features,
      cover: p.cover || undefined,
      video: p.video || undefined,
      technologies: p.technologyIds
        .map((id) => techs.get(id))
        .filter((t) => t !== undefined)
        .map((t) => ({ name: t.name, logo: t.logo })),
    }));
    res.json(projects);
  });

  r.get('/technologies', (_req, res) => {
    res.json(
      store
        .listTechnologies()
        .filter((t) => t.showOnAbout)
        .map((t) => ({ id: t.id, name: t.name, logo: t.logo })),
    );
  });

  r.get('/about', (_req, res) => {
    res.json({ text: store.getAbout().text });
  });

  return r;
}

export function resumeRouter(store: ContentStore): Router {
  const r = Router();
  r.get('/', (req, res) => {
    const file = path.join(store.uploadsDir, RESUME_FILE);
    if (!store.getResume() || !fs.existsSync(file)) {
      res.status(404).json({ error: 'No resume uploaded yet' });
      return;
    }
    const inline = req.query.inline === '1';
    res.set('Cache-Control', 'no-cache');
    res.set('Content-Type', 'application/pdf');
    res.set('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="Tom_Rossner.pdf"`);
    res.sendFile(file);
  });
  return r;
}
