import type { ReactNode } from 'react';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { api, errorMessage, type Technology } from '../api';
import { useReorderTechnologies, useTechnologies } from '../hooks';
import { PageHeader } from '../components/Layout';
import { ConfirmDialog } from '../components/Modal';
import { SortableList } from '../components/Sortable';
import Spinner from '../components/Spinner';
import TechnologyForm from './TechnologyForm';

export default function TechnologiesPage() {
  const qc = useQueryClient();
  const technologies = useTechnologies();
  const reorder = useReorderTechnologies();
  const [editing, setEditing] = useState<Technology | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Technology | null>(null);

  const del = useMutation({
    mutationFn: (id: string) => api.deleteTechnology(id),
    onSuccess: ({ affectedProjects }) => {
      toast.success(
        `Deleted "${deleting?.name}"${affectedProjects ? ` and removed it from ${affectedProjects} project${affectedProjects > 1 ? 's' : ''}` : ''}`,
      );
      setDeleting(null);
      qc.invalidateQueries({ queryKey: ['technologies'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const toggleAbout = useMutation({
    mutationFn: (t: Technology) => {
      const fd = new FormData();
      fd.append('showOnAbout', String(!t.showOnAbout));
      return api.updateTechnology(t.id, fd);
    },
    onSuccess: (t) => {
      toast.success(`${t.name} is now ${t.showOnAbout ? 'shown on' : 'hidden from'} the About page`);
      qc.invalidateQueries({ queryKey: ['technologies'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const shown = technologies.data?.filter((t) => t.showOnAbout).length ?? 0;

  return (
    <>
      <PageHeader
        title="Technologies"
        subtitle={
          technologies.data
            ? `${shown} of ${technologies.data.length} shown on the About page. Hidden ones can still be used in projects. Drag to reorder.`
            : undefined
        }
        action={
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Plus className="size-4" /> Add technology
          </button>
        }
      />

      {technologies.isPending ? (
        <Spinner className="mt-16" />
      ) : technologies.isError ? (
        <p className="text-red-400">{errorMessage(technologies.error)}</p>
      ) : technologies.data.length === 0 ? (
        <div className="card p-10 text-center text-zinc-400">No technologies yet.</div>
      ) : (
        <SortableList
          items={technologies.data}
          onReorder={(items) => reorder.mutate(items)}
          layout="grid"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
        >
          {(tech, handle) => (
            <div className={`card group relative flex h-full flex-col items-center bg-zinc-900 p-4 pt-3 ${tech.showOnAbout ? '' : 'opacity-60'}`}>
              <div className="flex w-full items-center justify-between">
                {handle}
                <div className="flex gap-0.5">
                  <IconButton
                    label={tech.showOnAbout ? 'Hide from About page' : 'Show on About page'}
                    onClick={() => toggleAbout.mutate(tech)}
                    disabled={toggleAbout.isPending}
                  >
                    {tech.showOnAbout ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
                  </IconButton>
                  <IconButton label={`Edit ${tech.name}`} onClick={() => setEditing(tech)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton label={`Delete ${tech.name}`} onClick={() => setDeleting(tech)} danger>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </div>
              <img src={tech.logo} alt="" className="my-3 size-12 object-contain" />
              <p className="text-center font-semibold">{tech.name}</p>
              <p className="text-xs text-zinc-500">
                {tech.projectCount ? `Used in ${tech.projectCount} project${tech.projectCount > 1 ? 's' : ''}` : 'Not used in projects'}
              </p>
            </div>
          )}
        </SortableList>
      )}

      {editing && <TechnologyForm tech={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}

      {deleting && (
        <ConfirmDialog
          title="Delete technology"
          message={
            <>
              <p>
                Delete <strong className="text-white">{deleting.name}</strong> and its logo?
              </p>
              {deleting.projectCount > 0 && (
                <p className="mt-2 rounded-md bg-amber-500/10 p-2.5 text-amber-300">
                  It's used in {deleting.projectCount} project{deleting.projectCount > 1 ? 's' : ''} and will be removed from{' '}
                  {deleting.projectCount > 1 ? 'them' : 'it'}. To only remove it from the About page, hide it instead (eye icon).
                </p>
              )}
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

function IconButton({
  label,
  onClick,
  children,
  danger,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className={`rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 disabled:opacity-50 ${danger ? 'hover:text-red-400' : 'hover:text-white'}`}
      onClick={onClick}
      aria-label={label}
      title={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
