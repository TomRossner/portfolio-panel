import type { ReactNode } from 'react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Code2, Globe, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, type Project, type Technology } from '../api';
import { useProjects, useReorderProjects, useTechnologies } from '../hooks';
import { PageHeader, SITE_URL } from '../components/Layout';
import { ConfirmDialog } from '../components/Modal';
import { SortableList } from '../components/Sortable';
import Spinner from '../components/Spinner';
import ProjectForm from './ProjectForm';

export default function ProjectsPage() {
  const qc = useQueryClient();
  const projects = useProjects();
  const technologies = useTechnologies();
  const reorder = useReorderProjects();
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => api.deleteProject(id),
    onSuccess: () => {
      toast.success(`Deleted "${deleting?.name}"`);
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['technologies'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const techById = new Map((technologies.data ?? []).map((t) => [t.id, t]));

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle={`Shown on ${SITE_URL.replace('https://', '')}/projects. Drag to reorder.`}
        action={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add project
          </button>
        }
      />

      {projects.isPending || technologies.isPending ? (
        <Spinner className="mt-16" />
      ) : projects.isError ? (
        <p className="text-red-400">{errorMessage(projects.error)}</p>
      ) : projects.data.length === 0 ? (
        <div className="card p-10 text-center text-zinc-400">No projects yet. Add your first one.</div>
      ) : (
        <SortableList items={projects.data} onReorder={(items) => reorder.mutate(items)} className="space-y-3">
          {(project, handle) => (
            <ProjectRow
              project={project}
              techs={project.technologyIds.map((id) => techById.get(id)).filter((t) => t !== undefined)}
              handle={handle}
              onEdit={() => setEditing(project)}
              onDelete={() => setDeleting(project)}
            />
          )}
        </SortableList>
      )}

      {editing && (
        <ProjectForm
          project={editing === 'new' ? null : editing}
          technologies={technologies.data ?? []}
          onClose={() => setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete project"
          message={
            <>
              Delete <strong className="text-white">{deleting.name}</strong>? It will disappear from your portfolio immediately.
            </>
          }
          pending={del.isPending}
          onConfirm={() => del.mutate(deleting.id)}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function ProjectRow({
  project,
  techs,
  handle,
  onEdit,
  onDelete,
}: {
  project: Project;
  techs: Technology[];
  handle: ReactNode;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="card flex items-start gap-3 bg-zinc-900 p-4">
      <div className="pt-0.5">{handle}</div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h2 className="text-lg font-bold">{project.name}</h2>
          <span className="text-sm text-zinc-400">{project.shortDesc}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-zinc-300">{project.description}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
          <a href={project.repoLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-zinc-400 hover:text-accent">
            <Code2 className="size-3.5" /> Source
          </a>
          {project.webPage ? (
            <a href={project.webPage} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-zinc-400 hover:text-accent">
              <Globe className="size-3.5" /> Live
            </a>
          ) : (
            <span className="inline-flex items-center gap-1 text-zinc-600">
              <Globe className="size-3.5" /> No live link
            </span>
          )}
          <div className="flex flex-wrap gap-1.5">
            {techs.map((t) => (
              <img key={t.id} src={t.logo} alt={t.name} title={t.name} className="size-6 rounded bg-zinc-100 object-contain p-0.5" />
            ))}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 gap-1">
        <button className="btn-ghost p-2" onClick={onEdit} aria-label={`Edit ${project.name}`}>
          <Pencil className="size-4" />
        </button>
        <button className="btn-ghost p-2 hover:text-red-400" onClick={onDelete} aria-label={`Delete ${project.name}`}>
          <Trash2 className="size-4" />
        </button>
      </div>
    </div>
  );
}
