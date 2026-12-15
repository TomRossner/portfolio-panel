import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import type { Express } from 'express';
import { ContentStore, DEFAULT_ABOUT_TEXT } from '../src/store.js';
import { createApp } from '../src/app.js';
import type { Config } from '../src/config.js';

const PASSWORD = 'correct horse battery staple';
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>');
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF');

let dir: string;
let store: ContentStore;
let app: Express;
let cookie: string;

async function login(): Promise<string> {
  const res = await request(app).post('/api/auth/login').send({ password: PASSWORD });
  expect(res.status).toBe(200);
  return (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
}

async function addTech(name: string, showOnAbout = true) {
  const res = await request(app)
    .post('/api/admin/technologies')
    .set('Cookie', cookie)
    .field('name', name)
    .field('showOnAbout', String(showOnAbout))
    .attach('logo', SVG, 'logo.svg');
  expect(res.status).toBe(201);
  return res.body as { id: string; logo: string };
}

const projectBody = (technologyIds: string[] = []) => ({
  name: 'Strimz',
  shortDesc: 'Desktop streaming app',
  description: 'Streams video',
  repoLink: 'https://github.com/TomRossner/strimz.git',
  webPage: '',
  technologyIds,
});

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pp-test-'));
  store = new ContentStore(dir);
  await store.init();
  const config: Config = {
    port: 0,
    dataDir: dir,
    adminPasswordHash: await bcrypt.hash(PASSWORD, 4),
    jwtSecret: 'x'.repeat(40),
    isProduction: false,
    devCorsOrigins: [],
  };
  app = createApp(config, store);
  cookie = await login();
});

afterEach(async () => {
  await fs.rm(dir, { recursive: true, force: true });
});

describe('auth', () => {
  it('rejects admin routes without a session', async () => {
    expect((await request(app).get('/api/admin/projects')).status).toBe(401);
    expect((await request(app).get('/api/admin/projects').set('Cookie', 'pp_session=forged')).status).toBe(401);
  });

  it('rejects a wrong password and rate-limits after 5 failures', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await request(app).post('/api/auth/login').send({ password: 'nope' })).status).toBe(401);
    }
    expect((await request(app).post('/api/auth/login').send({ password: 'nope' })).status).toBe(429);
  });

  it('reports session state', async () => {
    expect((await request(app).get('/api/auth/me')).body.authenticated).toBe(false);
    expect((await request(app).get('/api/auth/me').set('Cookie', cookie)).body.authenticated).toBe(true);
  });
});

describe('projects', () => {
  it('creates, updates, reorders and deletes, and exposes resolved techs publicly', async () => {
    const react = await addTech('React');
    const created = await request(app).post('/api/admin/projects').set('Cookie', cookie).send(projectBody([react.id]));
    expect(created.status).toBe(201);
    expect(created.body.webPage).toBeUndefined();

    const second = await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({ ...projectBody(), name: 'Wordle' });

    const updated = await request(app)
      .put(`/api/admin/projects/${created.body.id}`)
      .set('Cookie', cookie)
      .send({ ...projectBody([react.id]), webPage: 'https://example.com' });
    expect(updated.body.webPage).toBe('https://example.com');

    await request(app)
      .put('/api/admin/projects/order')
      .set('Cookie', cookie)
      .send({ ids: [second.body.id, created.body.id] })
      .expect(200);

    const pub = await request(app).get('/api/public/projects');
    expect(pub.body.map((p: { name: string }) => p.name)).toEqual(['Wordle', 'Strimz']);
    expect(pub.body[1].technologies).toEqual([{ name: 'React', logo: react.logo }]);

    await request(app).delete(`/api/admin/projects/${second.body.id}`).set('Cookie', cookie).expect(204);
    expect((await request(app).get('/api/public/projects')).body).toHaveLength(1);
  });

  it('validates input', async () => {
    const bad = await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({ ...projectBody(), repoLink: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    const unknownTech = await request(app).post('/api/admin/projects').set('Cookie', cookie).send(projectBody(['nope']));
    expect(unknownTech.status).toBe(404);

    for (const cover of ['//evil.example/x.jpg', '/uploads/../content.json', 'javascript:alert(1)', 'x.jpg']) {
      const res = await request(app).post('/api/admin/projects').set('Cookie', cookie).send({ ...projectBody(), cover });
      expect(res.status, cover).toBe(400);
    }
    const emptyFeature = await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({ ...projectBody(), features: [{ title: 'Empty', items: [] }] });
    expect(emptyFeature.status).toBe(400);
    const blankHighlight = await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({ ...projectBody(), highlights: ['ok', '  '] });
    expect(blankHighlight.status).toBe(400);
  });

  it('saves project page details and serves them publicly', async () => {
    const created = await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({
        ...projectBody(),
        overview: 'First paragraph.\r\n\r\n\r\nSecond paragraph.',
        platform: 'Windows',
        type: 'Desktop app',
        highlights: ['  Instant   playback '],
        features: [{ title: 'Streaming', items: ['Magnet links', 'Chromecast'] }],
        cover: '/projects/strimz/cover.jpg',
      });
    expect(created.status).toBe(201);
    expect(created.body.overview).toBe('First paragraph.\n\nSecond paragraph.');
    expect(created.body.highlights).toEqual(['Instant playback']);
    expect(created.body.video).toBe('');

    const [pub] = (await request(app).get('/api/public/projects')).body;
    expect(pub).toMatchObject({
      overview: ['First paragraph.', 'Second paragraph.'],
      platform: 'Windows',
      type: 'Desktop app',
      highlights: ['Instant playback'],
      features: [{ title: 'Streaming', items: ['Magnet links', 'Chromecast'] }],
      cover: '/projects/strimz/cover.jpg',
    });
    expect('video' in pub).toBe(false);

    // A project without details gets empty ones.
    await request(app).post('/api/admin/projects').set('Cookie', cookie).send({ ...projectBody(), name: 'Plain' }).expect(201);
    const plain = (await request(app).get('/api/public/projects')).body[1];
    expect(plain).toMatchObject({ overview: [], highlights: [], features: [] });
    expect('cover' in plain).toBe(false);
  });
});

describe('project media', () => {
  const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
  const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(2000)]);

  const upload = (buf: Buffer, filename: string) =>
    request(app).post('/api/admin/media').set('Cookie', cookie).field('name', 'Strimz').attach('file', buf, filename);
  const exists = (url: string) =>
    fs.access(path.join(store.mediaDir, path.basename(url))).then(
      () => true,
      () => false,
    );

  it('accepts images and videos, rejects anything else, and needs auth', async () => {
    const img = await upload(JPG, 'cover.jpg');
    expect(img.status).toBe(201);
    expect(img.body.url).toMatch(/^\/uploads\/media\/strimz-[0-9a-f]{8}\.jpg$/);
    const vid = await upload(MP4, 'demo.mp4');
    expect(vid.body.url).toMatch(/\.mp4$/);

    expect((await upload(Buffer.from('<html><script>alert(1)</script></html>'), 'x.jpg')).status).toBe(400);
    expect((await upload(SVG, 'x.svg')).status).toBe(400);
    expect((await request(app).post('/api/admin/media').attach('file', JPG, 'cover.jpg')).status).toBe(401);
  });

  it('serves media with a strict CSP and byte ranges', async () => {
    const { url } = (await upload(MP4, 'demo.mp4')).body;
    const full = await request(app).get(url);
    expect(full.status).toBe(200);
    expect(full.headers['content-type']).toBe('video/mp4');
    expect(full.headers['content-security-policy']).toContain("default-src 'none'");
    const part = await request(app).get(url).set('Range', 'bytes=0-99');
    expect(part.status).toBe(206);
    expect(part.headers['content-length']).toBe('100');
  });

  it('deletes uploads a project stops using, unless another project uses them', async () => {
    const first = (await upload(JPG, 'a.jpg')).body.url;
    const second = (await upload(JPG, 'b.jpg')).body.url;
    const p = (await request(app).post('/api/admin/projects').set('Cookie', cookie).send({ ...projectBody(), cover: first })).body;
    await request(app)
      .post('/api/admin/projects')
      .set('Cookie', cookie)
      .send({ ...projectBody(), name: 'Other', cover: second })
      .expect(201);

    // Switch to the image the other project also uses: the old one goes, the shared one stays.
    await request(app).put(`/api/admin/projects/${p.id}`).set('Cookie', cookie).send({ ...projectBody(), cover: second }).expect(200);
    expect(await exists(first)).toBe(false);
    await request(app).delete(`/api/admin/projects/${p.id}`).set('Cookie', cookie).expect(204);
    expect(await exists(second)).toBe(true);
  });

  it('sweeps old uploads no project uses', async () => {
    const used = (await upload(JPG, 'a.jpg')).body.url;
    const orphan = (await upload(JPG, 'b.jpg')).body.url;
    const fresh = (await upload(JPG, 'c.jpg')).body.url;
    await request(app).post('/api/admin/projects').set('Cookie', cookie).send({ ...projectBody(), cover: used }).expect(201);
    const old = new Date(Date.now() - 2 * 24 * 3600_000);
    for (const u of [used, orphan]) await fs.utimes(path.join(store.mediaDir, path.basename(u)), old, old);

    await upload(JPG, 'd.jpg'); // triggers the sweep
    expect(await exists(used)).toBe(true);
    expect(await exists(orphan)).toBe(false);
    expect(await exists(fresh)).toBe(true);
  });
});

describe('content written before project details existed', () => {
  it('prefills known projects with the portfolio defaults, once', async () => {
    const base = { shortDesc: 's', description: 'd', repoLink: 'https://github.com/x/y', technologyIds: [] };
    await fs.writeFile(
      store.file,
      JSON.stringify({
        version: 1,
        projects: [
          { ...base, id: 'a', name: 'KtivApp', order: 0 },
          { ...base, id: 'b', name: 'Something New', order: 1 },
        ],
        technologies: [],
        resume: null,
      }),
    );
    const reloaded = new ContentStore(dir);
    await reloaded.init();
    const [ktiv, other] = reloaded.listProjects();
    expect(ktiv.name).toBe('KtivApp');
    expect(ktiv.description).toBe('d'); // existing fields are kept
    expect(ktiv.highlights.length).toBeGreaterThan(0);
    expect(ktiv.features.length).toBeGreaterThan(0);
    expect(ktiv.cover).toBe('/projects/ktivapp/cover.jpg');
    expect(other).toMatchObject({ overview: '', highlights: [], features: [], cover: '', video: '' });

    // Emptied in the dashboard: stays empty after a restart.
    await reloaded.updateProject('a', { ...base, name: 'KtivApp', overview: '', platform: '', type: '', highlights: [], features: [], cover: '', video: '' });
    const again = new ContentStore(dir);
    await again.init();
    expect(again.listProjects()[0].highlights).toEqual([]);
  });
});

describe('technologies', () => {
  it('deleting a tech removes it from projects and deletes its logo', async () => {
    const react = await addTech('React');
    const ts = await addTech('TypeScript');
    const p = await request(app).post('/api/admin/projects').set('Cookie', cookie).send(projectBody([react.id, ts.id]));

    const del = await request(app).delete(`/api/admin/technologies/${react.id}`).set('Cookie', cookie);
    expect(del.body.affectedProjects).toBe(1);

    const projects = (await request(app).get('/api/admin/projects').set('Cookie', cookie)).body;
    expect(projects.find((x: { id: string }) => x.id === p.body.id).technologyIds).toEqual([ts.id]);
    await expect(fs.access(path.join(store.logosDir, path.basename(react.logo)))).rejects.toThrow();
  });

  it('only lists showOnAbout techs publicly', async () => {
    await addTech('React', true);
    await addTech('Electron', false);
    const pub = await request(app).get('/api/public/technologies');
    expect(pub.body.map((t: { name: string }) => t.name)).toEqual(['React']);
  });

  it('rejects non-image logos and serves logos with a strict CSP', async () => {
    const bad = await request(app)
      .post('/api/admin/technologies')
      .set('Cookie', cookie)
      .field('name', 'Evil')
      .attach('logo', Buffer.from('<html><script>alert(1)</script></html>'), 'evil.svg');
    expect(bad.status).toBe(400);

    const ok = await addTech('React');
    const res = await request(app).get(ok.logo);
    expect(res.status).toBe(200);
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('replacing a logo deletes the old file', async () => {
    const t = await addTech('React');
    const res = await request(app)
      .put(`/api/admin/technologies/${t.id}`)
      .set('Cookie', cookie)
      .field('name', 'React.js')
      .attach('logo', SVG, 'new.svg');
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('React.js');
    expect(res.body.logo).not.toBe(t.logo);
    await expect(fs.access(path.join(store.logosDir, path.basename(t.logo)))).rejects.toThrow();
  });
});

describe('resume', () => {
  it('rejects non-PDF uploads', async () => {
    const res = await request(app).put('/api/admin/resume').set('Cookie', cookie).attach('resume', SVG, 'resume.pdf');
    expect(res.status).toBe(400);
  });

  it('uploads, keeps the previous version, and serves it', async () => {
    expect((await request(app).get('/api/resume')).status).toBe(404);
    await request(app).put('/api/admin/resume').set('Cookie', cookie).attach('resume', PDF, 'cv.pdf').expect(200);
    await request(app).put('/api/admin/resume').set('Cookie', cookie).attach('resume', PDF, 'cv2.pdf').expect(200);
    await fs.access(path.join(store.uploadsDir, 'resume.prev.pdf'));

    const dl = await request(app).get('/api/resume');
    expect(dl.status).toBe(200);
    expect(dl.headers['content-disposition']).toContain('attachment');
    const inline = await request(app).get('/api/resume?inline=1');
    expect(inline.headers['content-disposition']).toContain('inline');
  });
});

describe('about', () => {
  it('serves the default text until edited, then the saved text', async () => {
    const initial = await request(app).get('/api/public/about');
    expect(initial.status).toBe(200);
    expect(initial.body.text).toBe(DEFAULT_ABOUT_TEXT);
    expect((await request(app).get('/api/admin/about').set('Cookie', cookie)).body.updatedAt).toBeNull();

    const saved = await request(app)
      .put('/api/admin/about')
      .set('Cookie', cookie)
      .send({ text: '  First **bold**.\r\n\r\n\r\n\nSecond.  ' });
    expect(saved.status).toBe(200);
    expect(saved.body.text).toBe('First **bold**.\n\nSecond.');
    expect(saved.body.updatedAt).toEqual(expect.any(String));
    expect((await request(app).get('/api/public/about')).body).toEqual({ text: 'First **bold**.\n\nSecond.' });
  });

  it('requires auth and rejects empty text', async () => {
    expect((await request(app).put('/api/admin/about').send({ text: 'x' })).status).toBe(401);
    expect((await request(app).put('/api/admin/about').set('Cookie', cookie).send({ text: '  \n ' })).status).toBe(400);
  });

  it('fills in the default for content files written before About existed', async () => {
    await fs.writeFile(store.file, JSON.stringify({ version: 1, projects: [], technologies: [], resume: null }));
    const reloaded = new ContentStore(dir);
    await reloaded.init();
    expect(reloaded.getAbout().text).toBe(DEFAULT_ABOUT_TEXT);
  });
});

describe('store', () => {
  it('persists atomically and keeps backups', async () => {
    await addTech('React');
    await addTech('Node.js');
    const onDisk = JSON.parse(await fs.readFile(store.file, 'utf8'));
    expect(onDisk.technologies).toHaveLength(2);
    const backups = await fs.readdir(store.backupDir);
    expect(backups.length).toBeGreaterThan(0);
    expect((await fs.readdir(dir)).some((f) => f.endsWith('.tmp'))).toBe(false);

    const reloaded = new ContentStore(dir);
    await reloaded.init();
    expect(reloaded.listTechnologies().map((t) => t.name)).toEqual(['React', 'Node.js']);
  });

  it('serializes concurrent writes', async () => {
    await Promise.all(Array.from({ length: 10 }, (_, i) => store.createTechnology({ name: `T${i}`, logo: '', showOnAbout: true })));
    expect(store.listTechnologies()).toHaveLength(10);
    expect(new Set(store.listTechnologies().map((t) => t.order)).size).toBe(10);
  });
});
