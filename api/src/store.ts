import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export interface Technology {
  id: string;
  name: string;
  /** Public URL path, e.g. "/uploads/logos/react-1a2b3c.svg" */
  logo: string;
  showOnAbout: boolean;
  order: number;
}

export interface Project {
  id: string;
  name: string;
  shortDesc: string;
  description: string;
  repoLink: string;
  webPage?: string;
  technologyIds: string[];
  order: number;
}

export interface ResumeInfo {
  filename: string;
  uploadedAt: string;
  size: number;
}

export interface Content {
  version: 1;
  projects: Project[];
  technologies: Technology[];
  resume: ResumeInfo | null;
}

export type ProjectInput = Omit<Project, 'id' | 'order'>;
export type TechnologyInput = Omit<Technology, 'id' | 'order'>;

const EMPTY: Content = { version: 1, projects: [], technologies: [], resume: null };
const MAX_BACKUPS = 10;

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
  }
}

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

/**
 * JSON-file backed content store.
 * - Writes are atomic (write temp file, then rename) so a crash never leaves a half-written file.
 * - Every write first snapshots the previous file into backups/ (last MAX_BACKUPS kept).
 * - Mutations are serialized through a promise queue so concurrent requests can't clobber each other.
 */
export class ContentStore {
  readonly file: string;
  readonly backupDir: string;
  readonly uploadsDir: string;
  readonly logosDir: string;
  private data: Content = structuredClone(EMPTY);
  private queue: Promise<unknown> = Promise.resolve();

  constructor(readonly dataDir: string) {
    this.file = path.join(dataDir, 'content.json');
    this.backupDir = path.join(dataDir, 'backups');
    this.uploadsDir = path.join(dataDir, 'uploads');
    this.logosDir = path.join(this.uploadsDir, 'logos');
  }

  async init(): Promise<void> {
    await fs.mkdir(this.backupDir, { recursive: true });
    await fs.mkdir(this.logosDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.file, 'utf8');
      this.data = { ...structuredClone(EMPTY), ...JSON.parse(raw) };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
      this.data = structuredClone(EMPTY);
      await this.persist();
    }
  }

  // ---------- reads ----------

  snapshot(): Content {
    return structuredClone(this.data);
  }

  listProjects(): Project[] {
    return structuredClone([...this.data.projects].sort(byOrder));
  }

  listTechnologies(): Technology[] {
    return structuredClone([...this.data.technologies].sort(byOrder));
  }

  getTechnology(id: string): Technology | undefined {
    const t = this.data.technologies.find((x) => x.id === id);
    return t && structuredClone(t);
  }

  getResume(): ResumeInfo | null {
    return structuredClone(this.data.resume);
  }

  // ---------- writes ----------

  /** Run a mutation on a draft copy; commit + persist only if it succeeds. */
  private mutate<T>(fn: (draft: Content) => T): Promise<T> {
    const run = async () => {
      const draft = structuredClone(this.data);
      const result = fn(draft);
      const previous = this.data;
      this.data = draft;
      try {
        await this.persist();
      } catch (err) {
        this.data = previous;
        throw err;
      }
      return structuredClone(result);
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  private async persist(): Promise<void> {
    // Snapshot the current file before overwriting it.
    try {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      await fs.copyFile(this.file, path.join(this.backupDir, `content-${stamp}.json`));
      await this.pruneBackups();
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    const tmp = `${this.file}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(this.data, null, 2), 'utf8');
    await fs.rename(tmp, this.file);
  }

  private async pruneBackups(): Promise<void> {
    const files = (await fs.readdir(this.backupDir)).filter((f) => f.startsWith('content-')).sort();
    const excess = files.slice(0, Math.max(0, files.length - MAX_BACKUPS));
    await Promise.all(excess.map((f) => fs.rm(path.join(this.backupDir, f), { force: true })));
  }

  private assertTechIds(draft: Content, ids: string[]) {
    const known = new Set(draft.technologies.map((t) => t.id));
    const unknown = ids.filter((id) => !known.has(id));
    if (unknown.length) throw new NotFoundError(`Technology ${unknown.join(', ')}`);
  }

  createProject(input: ProjectInput): Promise<Project> {
    return this.mutate((d) => {
      this.assertTechIds(d, input.technologyIds);
      const order = d.projects.reduce((m, p) => Math.max(m, p.order + 1), 0);
      const project: Project = { ...input, technologyIds: [...new Set(input.technologyIds)], id: randomUUID(), order };
      d.projects.push(project);
      return project;
    });
  }

  updateProject(id: string, input: ProjectInput): Promise<Project> {
    return this.mutate((d) => {
      const idx = d.projects.findIndex((p) => p.id === id);
      if (idx === -1) throw new NotFoundError('Project');
      this.assertTechIds(d, input.technologyIds);
      const updated: Project = {
        ...input,
        technologyIds: [...new Set(input.technologyIds)],
        id,
        order: d.projects[idx].order,
      };
      d.projects[idx] = updated;
      return updated;
    });
  }

  deleteProject(id: string): Promise<void> {
    return this.mutate((d) => {
      const before = d.projects.length;
      d.projects = d.projects.filter((p) => p.id !== id);
      if (d.projects.length === before) throw new NotFoundError('Project');
    });
  }

  reorderProjects(ids: string[]): Promise<Project[]> {
    return this.mutate((d) => {
      applyOrder(d.projects, ids);
      return [...d.projects].sort(byOrder);
    });
  }

  createTechnology(input: TechnologyInput): Promise<Technology> {
    return this.mutate((d) => {
      const order = d.technologies.reduce((m, t) => Math.max(m, t.order + 1), 0);
      const tech: Technology = { ...input, id: randomUUID(), order };
      d.technologies.push(tech);
      return tech;
    });
  }

  updateTechnology(id: string, patch: Partial<TechnologyInput>): Promise<{ tech: Technology; previousLogo: string }> {
    return this.mutate((d) => {
      const tech = d.technologies.find((t) => t.id === id);
      if (!tech) throw new NotFoundError('Technology');
      const previousLogo = tech.logo;
      Object.assign(tech, patch);
      return { tech, previousLogo };
    });
  }

  /** Deletes the technology and removes it from every project that referenced it. */
  deleteTechnology(id: string): Promise<{ tech: Technology; affectedProjects: number }> {
    return this.mutate((d) => {
      const tech = d.technologies.find((t) => t.id === id);
      if (!tech) throw new NotFoundError('Technology');
      d.technologies = d.technologies.filter((t) => t.id !== id);
      let affectedProjects = 0;
      for (const p of d.projects) {
        if (p.technologyIds.includes(id)) {
          p.technologyIds = p.technologyIds.filter((x) => x !== id);
          affectedProjects++;
        }
      }
      return { tech, affectedProjects };
    });
  }

  reorderTechnologies(ids: string[]): Promise<Technology[]> {
    return this.mutate((d) => {
      applyOrder(d.technologies, ids);
      return [...d.technologies].sort(byOrder);
    });
  }

  setResume(info: ResumeInfo): Promise<ResumeInfo> {
    return this.mutate((d) => {
      d.resume = info;
      return info;
    });
  }

  /** Replace everything (used by the seed script). */
  replaceAll(content: Content): Promise<void> {
    return this.mutate((d) => {
      Object.assign(d, content);
    });
  }
}

/** ids must be a permutation of the items' ids. */
function applyOrder<T extends { id: string; order: number }>(items: T[], ids: string[]) {
  const unique = new Set(ids);
  if (unique.size !== ids.length || ids.length !== items.length || !items.every((i) => unique.has(i.id))) {
    throw new OrderError();
  }
  const pos = new Map(ids.map((id, i) => [id, i]));
  for (const item of items) item.order = pos.get(item.id)!;
}

export class OrderError extends Error {
  constructor() {
    super('Order must list every item id exactly once');
  }
}
