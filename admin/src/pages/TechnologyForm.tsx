import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage, type Technology } from '../api';
import Modal from '../components/Modal';
import FileDrop from '../components/FileDrop';

const LOGO_TYPES = ['image/svg+xml', 'image/png', 'image/webp'];
const MAX_LOGO_BYTES = 1024 * 1024;

export default function TechnologyForm({ tech, onClose }: { tech: Technology | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(tech?.name ?? '');
  const [showOnAbout, setShowOnAbout] = useState(tech?.showOnAbout ?? true);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(tech?.logo ?? null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      fd.append('name', name.trim());
      fd.append('showOnAbout', String(showOnAbout));
      if (file) fd.append('logo', file);
      return tech ? api.updateTechnology(tech.id, fd) : api.createTechnology(fd);
    },
    onSuccess: (saved) => {
      toast.success(tech ? `Saved "${saved.name}"` : `Added "${saved.name}"`);
      qc.invalidateQueries({ queryKey: ['technologies'] });
      qc.invalidateQueries({ queryKey: ['projects'] });
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const pickFile = (f: File) => {
    if (!LOGO_TYPES.includes(f.type)) return toast.error('Logo must be an SVG, PNG or WebP image');
    if (f.size > MAX_LOGO_BYTES) return toast.error('Logo must be smaller than 1 MB');
    setFile(f);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!tech && !file) return toast.error('Please choose a logo');
    save.mutate();
  };

  return (
    <Modal
      title={tech ? `Edit ${tech.name}` : 'New technology'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="tech-form" className="btn-primary" disabled={save.isPending || !name.trim()}>
            {save.isPending ? 'Saving…' : tech ? 'Save changes' : 'Add technology'}
          </button>
        </>
      }
    >
      <form id="tech-form" onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className="label">Name</span>
          <input className="input" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>

        <div>
          <span className="label">Logo</span>
          <FileDrop accept={LOGO_TYPES.join(',')} onFile={pickFile} hint="SVG, PNG or WebP · max 1 MB">
            {preview ? (
              <div className="flex items-center gap-4">
                <div className="grid size-16 place-items-center rounded-lg bg-white p-2">
                  <img src={preview} alt="Logo preview" className="max-h-full max-w-full object-contain" />
                </div>
                <div className="text-left text-sm">
                  <p className="font-semibold text-zinc-200">{file ? file.name : 'Current logo'}</p>
                  <p className="text-zinc-500">Click or drop a file to replace</p>
                </div>
              </div>
            ) : undefined}
          </FileDrop>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-zinc-800 px-3 py-2.5">
          <span>
            <span className="block text-sm font-semibold">Show on About page</span>
            <span className="block text-xs text-zinc-500">Turn off to use it in projects only.</span>
          </span>
          <input type="checkbox" className="size-4 accent-[var(--color-accent)]" checked={showOnAbout} onChange={(e) => setShowOnAbout(e.target.checked)} />
        </label>
      </form>
    </Modal>
  );
}
