export interface Technology {
  id: string;
  name: string;
  logo: string;
  showOnAbout: boolean;
  order: number;
  projectCount: number;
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

export type ProjectInput = Omit<Project, 'id' | 'order'>;

export interface ResumeInfo {
  filename: string;
  uploadedAt: string;
  size: number;
}

export interface AboutInfo {
  text: string;
  updatedAt: string | null;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Fired on any 401 so the app can drop back to the login screen. */
export const UNAUTHORIZED_EVENT = 'pp:unauthorized';

async function request<T>(method: string, url: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: 'same-origin', headers: {} };
  if (body instanceof FormData) {
    init.body = body;
  } else if (body !== undefined) {
    init.body = JSON.stringify(body);
    (init.headers as Record<string, string>)['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, init);
  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  me: () => request<{ authenticated: boolean }>('GET', '/api/auth/me'),
  login: (password: string) => request<{ authenticated: boolean }>('POST', '/api/auth/login', { password }),
  logout: () => request<{ authenticated: boolean }>('POST', '/api/auth/logout'),

  projects: () => request<Project[]>('GET', '/api/admin/projects'),
  createProject: (p: ProjectInput) => request<Project>('POST', '/api/admin/projects', p),
  updateProject: (id: string, p: ProjectInput) => request<Project>('PUT', `/api/admin/projects/${id}`, p),
  deleteProject: (id: string) => request<void>('DELETE', `/api/admin/projects/${id}`),
  reorderProjects: (ids: string[]) => request<Project[]>('PUT', '/api/admin/projects/order', { ids }),

  technologies: () => request<Technology[]>('GET', '/api/admin/technologies'),
  createTechnology: (fd: FormData) => request<Technology>('POST', '/api/admin/technologies', fd),
  updateTechnology: (id: string, fd: FormData) => request<Technology>('PUT', `/api/admin/technologies/${id}`, fd),
  deleteTechnology: (id: string) =>
    request<{ deleted: string; affectedProjects: number }>('DELETE', `/api/admin/technologies/${id}`),
  reorderTechnologies: (ids: string[]) => request<Technology[]>('PUT', '/api/admin/technologies/order', { ids }),

  resume: () => request<ResumeInfo | null>('GET', '/api/admin/resume'),
  uploadResume: (file: File) => {
    const fd = new FormData();
    fd.append('resume', file);
    return request<ResumeInfo>('PUT', '/api/admin/resume', fd);
  },

  about: () => request<AboutInfo>('GET', '/api/admin/about'),
  updateAbout: (text: string) => request<AboutInfo>('PUT', '/api/admin/about', { text }),
};

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong');
