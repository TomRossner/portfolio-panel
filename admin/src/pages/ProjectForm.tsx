import type { ReactNode } from 'react';
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Check, Code2, Globe, Search } from 'lucide-react';
import { api, errorMessage, type Project, type ProjectInput, type Technology } from '../api';
import Modal from '../components/Modal';

const EMPTY: ProjectInput = { name: '', shortDesc: '', description: '', repoLink: '', webPage: '', technologyIds: [] };

export default function ProjectForm({
  project,
  technologies,
  onClose,
}: {
  project: Project | null;
  technologies: Technology[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [form, setForm] = useState<ProjectInput>(() =>
    project
      ? {
          name: project.name,
          shortDesc: project.shortDesc,
          description: project.description,
          repoLink: project.repoLink,
          webPage: project.webPage ?? '',
          technologyIds: project.technologyIds,
        }
      : EMPTY,
  );
  const [techFilter, setTechFilter] = useState('');

  const save = useMutation({
    mutationFn: (input: ProjectInput) => (project ? api.updateProject(project.id, input) : api.createProject(input)),
    onSuccess: (saved) => {
      toast.success(project ? `Saved "${saved.name}"` : `Added "${saved.name}"`);
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['technologies'] }); // project counts
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const set = <K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const toggleTech = (id: string) =>
    set('technologyIds', form.technologyIds.includes(id) ? form.technologyIds.filter((x) => x !== id) : [...form.technologyIds, id]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(form);
  };

  const techById = new Map(technologies.map((t) => [t.id, t]));
  const selected = form.technologyIds.map((id) => techById.get(id)).filter((t) => t !== undefined);
  const visibleTechs = technologies.filter((t) => t.name.toLowerCase().includes(techFilter.toLowerCase()));

  return (
    <Modal
      wide
      title={project ? `Edit ${project.name}` : 'New project'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn-primary" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : project ? 'Save changes' : 'Add project'}
          </button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <form id="project-form" onSubmit={submit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name">
              <input className="input" required maxLength={80} value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
            </Field>
            <Field label="Short description">
              <input
                className="input"
                required
                maxLength={80}
                placeholder="e.g. Desktop streaming app"
                value={form.shortDesc}
                onChange={(e) => set('shortDesc', e.target.value)}
              />
            </Field>
          </div>
          <Field label="Description" hint={`${form.description.length}/1000 · a period is added automatically on the site`}>
            <textarea
              className="input min-h-24 resize-y"
              required
              maxLength={1000}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Source code URL">
              <input
                className="input"
                type="url"
                required
                placeholder="https://github.com/…"
                value={form.repoLink}
                onChange={(e) => set('repoLink', e.target.value)}
              />
            </Field>
            <Field label="Live app URL (optional)">
              <input className="input" type="url" placeholder="https://…" value={form.webPage ?? ''} onChange={(e) => set('webPage', e.target.value)} />
            </Field>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="label mb-0">Technologies ({form.technologyIds.length})</span>
              <div className="relative w-40">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-zinc-500" />
                <input className="input py-1 pl-8 text-xs" placeholder="Filter…" value={techFilter} onChange={(e) => setTechFilter(e.target.value)} />
              </div>
            </div>
            {technologies.length === 0 ? (
              <p className="text-sm text-zinc-500">No technologies yet. Add some on the Technologies page.</p>
            ) : (
              <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto rounded-lg border border-zinc-800 p-2 sm:grid-cols-3">
                {visibleTechs.map((t) => {
                  const on = form.technologyIds.includes(t.id);
                  return (
                    <button
                      type="button"
                      key={t.id}
                      onClick={() => toggleTech(t.id)}
                      aria-pressed={on}
                      className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-sm transition-colors ${
                        on ? 'border-accent bg-accent/15 text-white' : 'border-transparent text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      <img src={t.logo} alt="" className="size-5 shrink-0 object-contain" />
                      <span className="truncate">{t.name}</span>
                      {on && <Check className="ml-auto size-3.5 shrink-0 text-accent" />}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="mt-1 text-xs text-zinc-500">Technologies appear on the card in the order you select them.</p>
          </div>
        </form>

        <div>
          <span className="label">Preview</span>
          <ProjectPreview form={form} techs={selected} />
        </div>
      </div>
    </Modal>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

/** Approximates the portfolio's light-theme project card (src/components/common/Project.jsx). */
function ProjectPreview({ form, techs }: { form: ProjectInput; techs: Technology[] }) {
  return (
    <div className="flex flex-col items-center border-2 border-black bg-[#f2f2f2] pb-4 text-black">
      <h2 className="mt-2 text-[1.4rem] font-bold">{form.name || 'Project name'}</h2>
      <span className="mb-3 text-lg font-semibold text-black/30 italic">{form.shortDesc || 'Short description'}</span>
      <p className="mx-auto mb-6 w-[90%] text-center text-sm">{(form.description || 'Description') + '.'}</p>
      <div className="mb-4 flex w-full justify-center gap-3 px-3 text-sm">
        <span className={`flex items-center gap-1.5 ${form.webPage ? '' : 'text-gray-500'}`}>
          <Globe className="size-4" />
          {form.webPage ? 'Live app' : 'Not available'}
        </span>
        <span className="flex items-center gap-1.5">
          <Code2 className="size-4" /> Source code
        </span>
      </div>
      <hr className="mb-4 w-[90%] border-black/40" />
      <div className="flex flex-wrap justify-center gap-2 px-3">
        {techs.map((t) => (
          <div key={t.id} className="flex items-center gap-1.5 rounded bg-white px-2 py-1 text-xs shadow-sm">
            <img src={t.logo} alt="" className="size-4 object-contain" />
            {t.name}
          </div>
        ))}
      </div>
    </div>
  );
}
