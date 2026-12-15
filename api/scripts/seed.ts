/**
 * One-time import of the content currently hardcoded in the portfolio-v2 repo:
 *   src/utils/techstack.js  -> technologies (showOnAbout: true)
 *   src/utils/projects.js   -> projects (techs matched to the library by logo file)
 *   src/assets/*.svg        -> uploads/logos/
 *   src/assets/Tom_Rossner.pdf -> uploads/resume.pdf
 *
 * Usage: npm run seed -- <path-to-portfolio-v2> [--force]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { ContentStore, EMPTY_DETAILS, projectSlug, type Content, type Project, type Technology } from '../src/store.js';
import { DEFAULT_PROJECT_DETAILS } from '../src/default-project-details.js';
import { saveLogo, saveResume } from '../src/uploads.js';

interface RawTech {
  name: string;
  logo: string; // asset filename after transform
}
interface RawProject {
  name: string;
  shortDesc: string;
  description: string;
  technologies: RawTech[];
  repoLink: string;
  webPage?: string;
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const repo = args.find((a) => !a.startsWith('--'));
if (!repo) {
  console.error('Usage: npm run seed -- <path-to-portfolio-v2> [--force]');
  process.exit(1);
}
const srcDir = path.resolve(repo, 'src');
const assetsDir = path.join(srcDir, 'assets');

/** Evaluate a CRA data module: `import X from "../assets/y.svg"` becomes `const X = "y.svg"`. */
async function loadModule(file: string, exportName: string): Promise<unknown> {
  let code = await fs.readFile(path.join(srcDir, file), 'utf8');
  code = code.replace(/^\s*import\s+(\w+)\s+from\s+["']\.\.\/assets\/([^"']+)["'];?\s*$/gm, (_m, id, asset) => `const ${id} = ${JSON.stringify(asset)};`);
  code = code.replace(/^\s*import\s.*$/gm, '');
  code = code.replace(/export\s+const\s+(\w+)\s*=/, 'globalThis.$1 =');
  const ctx: Record<string, unknown> = {};
  vm.runInNewContext(code, ctx, { filename: file });
  if (!(exportName in ctx)) throw new Error(`${file} did not define ${exportName}`);
  return ctx[exportName];
}

const dataDir = path.resolve(process.env.DATA_DIR ?? './data');
const store = new ContentStore(dataDir);
await store.init();

const existing = store.snapshot();
if ((existing.projects.length || existing.technologies.length) && !force) {
  console.error(`${store.file} already has content. Re-run with --force to overwrite it.`);
  process.exit(1);
}

const rawTechs = (await loadModule('utils/techstack.js', 'techs')) as RawTech[];
const rawProjects = (await loadModule('utils/projects.js', 'projects')) as RawProject[];

const technologies: Technology[] = [];
const byAsset = new Map<string, Technology>();
const byName = new Map<string, Technology>();
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function addTech(raw: RawTech, showOnAbout: boolean): Promise<Technology> {
  const buf = await fs.readFile(path.join(assetsDir, raw.logo));
  const tech: Technology = {
    id: randomUUID(),
    name: raw.name,
    logo: await saveLogo(store.logosDir, raw.name, buf),
    showOnAbout,
    order: technologies.length,
  };
  technologies.push(tech);
  byAsset.set(raw.logo, tech);
  byName.set(norm(raw.name), tech);
  return tech;
}

for (const t of rawTechs) await addTech(t, true);

const projects: Project[] = [];
for (const p of rawProjects) {
  const technologyIds: string[] = [];
  for (const t of p.technologies) {
    // Same logo file => same technology ("Express" vs "Express.js", "TailwindCSS" vs "Tailwind CSS").
    const tech = byAsset.get(t.logo) ?? byName.get(norm(t.name)) ?? (await addTech(t, false));
    if (!technologyIds.includes(tech.id)) technologyIds.push(tech.id);
  }
  projects.push({
    ...structuredClone(DEFAULT_PROJECT_DETAILS[projectSlug(p.name)] ?? EMPTY_DETAILS),
    id: randomUUID(),
    name: p.name,
    shortDesc: p.shortDesc,
    description: p.description,
    repoLink: p.repoLink,
    ...(p.webPage ? { webPage: p.webPage } : {}),
    technologyIds,
    order: projects.length,
  });
}

let resume: Content['resume'] = null;
const resumePath = path.join(assetsDir, 'Tom_Rossner.pdf');
try {
  const buf = await fs.readFile(resumePath);
  await saveResume(store.uploadsDir, buf);
  resume = { filename: 'Tom_Rossner.pdf', uploadedAt: new Date().toISOString(), size: buf.length };
} catch (err) {
  if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  console.warn('No Tom_Rossner.pdf found in src/assets; skipping resume.');
}

await store.replaceAll({ version: 1, projects, technologies, resume });

// With --force, drop logo files left over from the previous content.
const referenced = new Set(technologies.map((t) => path.basename(t.logo)));
for (const f of await fs.readdir(store.logosDir)) {
  if (!referenced.has(f)) await fs.rm(path.join(store.logosDir, f), { force: true });
}

console.log(`Seeded ${technologies.length} technologies, ${projects.length} projects${resume ? ', 1 resume' : ''} into ${dataDir}`);
