import { Router, type NextFunction, type Request, type Response } from 'express';
import type { ContentStore } from '../store.js';
import { aboutSchema, orderSchema, projectSchema, technologyCreateSchema, technologyUpdateSchema } from '../schemas.js';
import {
  deleteLogo,
  deleteMedia,
  logoUpload,
  mediaUpload,
  resumeUpload,
  saveLogo,
  saveMedia,
  saveResume,
  sweepUnusedMedia,
  UploadError,
} from '../uploads.js';

type Handler = (req: Request, res: Response) => Promise<void>;
/** Express 4 doesn't forward rejected promises to the error handler; this does. */
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

export function adminRouter(store: ContentStore): Router {
  const r = Router();

  /** Deletes uploaded files a project dropped, unless another project still uses them. */
  const releaseMedia = async (paths: string[]) => {
    const used = store.referencedMedia();
    await Promise.all(paths.filter((p) => !used.has(p)).map((p) => deleteMedia(store.mediaDir, p)));
  };
  r.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // ---------- projects ----------
  r.get('/projects', (_req, res) => {
    res.json(store.listProjects());
  });

  r.post(
    '/projects',
    h(async (req, res) => {
      const project = await store.createProject(projectSchema.parse(req.body));
      res.status(201).json(project);
    }),
  );

  // Must be registered before "/projects/:id"
  r.put(
    '/projects/order',
    h(async (req, res) => {
      res.json(await store.reorderProjects(orderSchema.parse(req.body).ids));
    }),
  );

  r.put(
    '/projects/:id',
    h(async (req, res) => {
      const { project, droppedMedia } = await store.updateProject(req.params.id, projectSchema.parse(req.body));
      await releaseMedia(droppedMedia);
      res.json(project);
    }),
  );

  r.delete(
    '/projects/:id',
    h(async (req, res) => {
      const { droppedMedia } = await store.deleteProject(req.params.id);
      await releaseMedia(droppedMedia);
      res.status(204).end();
    }),
  );

  // Cover image or demo video for a project. Returns its URL, which the project form then saves.
  r.post(
    '/media',
    mediaUpload.single('file'),
    h(async (req, res) => {
      if (!req.file) throw new UploadError('A file is required');
      const name = typeof req.body?.name === 'string' && req.body.name.trim() ? req.body.name : 'project';
      const url = await saveMedia(store.mediaDir, name, req.file.buffer);
      // Housekeeping: drop uploads from project forms that were cancelled a day or more ago.
      await sweepUnusedMedia(store.mediaDir, store.referencedMedia()).catch((err) => console.error('media sweep failed', err));
      res.status(201).json({ url });
    }),
  );

  // ---------- technologies ----------
  r.get('/technologies', (_req, res) => {
    const usage = new Map<string, number>();
    for (const p of store.listProjects()) for (const id of p.technologyIds) usage.set(id, (usage.get(id) ?? 0) + 1);
    res.json(store.listTechnologies().map((t) => ({ ...t, projectCount: usage.get(t.id) ?? 0 })));
  });

  r.post(
    '/technologies',
    logoUpload.single('logo'),
    h(async (req, res) => {
      const fields = technologyCreateSchema.parse(req.body);
      if (!req.file) throw new UploadError('A logo image is required');
      const logo = await saveLogo(store.logosDir, fields.name, req.file.buffer);
      try {
        const tech = await store.createTechnology({ ...fields, logo });
        res.status(201).json({ ...tech, projectCount: 0 });
      } catch (err) {
        await deleteLogo(store.logosDir, logo);
        throw err;
      }
    }),
  );

  r.put(
    '/technologies/order',
    h(async (req, res) => {
      res.json(await store.reorderTechnologies(orderSchema.parse(req.body).ids));
    }),
  );

  r.put(
    '/technologies/:id',
    logoUpload.single('logo'),
    h(async (req, res) => {
      const fields = technologyUpdateSchema.parse(req.body);
      const existing = store.getTechnology(req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Technology not found' });
        return;
      }
      const newLogo = req.file ? await saveLogo(store.logosDir, fields.name ?? existing.name, req.file.buffer) : undefined;
      try {
        const { tech, previousLogo } = await store.updateTechnology(req.params.id, {
          ...fields,
          ...(newLogo ? { logo: newLogo } : {}),
        });
        if (newLogo && previousLogo !== newLogo) await deleteLogo(store.logosDir, previousLogo);
        res.json(tech);
      } catch (err) {
        if (newLogo) await deleteLogo(store.logosDir, newLogo);
        throw err;
      }
    }),
  );

  r.delete(
    '/technologies/:id',
    h(async (req, res) => {
      const { tech, affectedProjects } = await store.deleteTechnology(req.params.id);
      await deleteLogo(store.logosDir, tech.logo);
      res.json({ deleted: tech.id, affectedProjects });
    }),
  );

  // ---------- resume ----------
  r.get('/resume', (_req, res) => {
    res.json(store.getResume());
  });

  r.put(
    '/resume',
    resumeUpload.single('resume'),
    h(async (req, res) => {
      if (!req.file) throw new UploadError('A PDF file is required');
      await saveResume(store.uploadsDir, req.file.buffer);
      const info = await store.setResume({
        filename: req.file.originalname || 'resume.pdf',
        uploadedAt: new Date().toISOString(),
        size: req.file.size,
      });
      res.json(info);
    }),
  );

  // ---------- about ----------
  r.get('/about', (_req, res) => {
    res.json(store.getAbout());
  });

  r.put(
    '/about',
    h(async (req, res) => {
      res.json(await store.setAbout(aboutSchema.parse(req.body).text));
    }),
  );

  return r;
}
