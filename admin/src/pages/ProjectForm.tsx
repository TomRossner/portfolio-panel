import type { ReactNode } from 'react';
import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDown, ArrowRight, ArrowUp, Check, Code2, Download, Globe, ImageIcon, Play, Plus, Search, Trash2, Video, X } from 'lucide-react';
import { api, errorMessage, type Project, type ProjectInput, type Technology } from '../api';
import { mediaSrc } from '../media';
import FileDrop from '../components/FileDrop';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';

/** Feature groups are edited with one item per line. */
type FeatureDraft = { title: string; items: string };
type Draft = Omit<ProjectInput, 'highlights' | 'features'> & { highlights: string; features: FeatureDraft[] };

const MAX_HIGHLIGHTS = 6;
const MAX_FEATURE_GROUPS = 8;
const TYPES = ['Web app', 'Desktop app', 'Mobile app', 'CLI tool', 'Library'];
const PLATFORMS = ['Web', 'Windows', 'macOS', 'Linux', 'Windows · macOS · Linux', 'Android · iOS'];

const toDraft = (p: Project | null): Draft => ({
  name: p?.name ?? '',
  shortDesc: p?.shortDesc ?? '',
  description: p?.description ?? '',
  repoLink: p?.repoLink ?? '',
  webPage: p?.webPage ?? '',
  technologyIds: p?.technologyIds ?? [],
  overview: p?.overview ?? '',
  platform: p?.platform ?? '',
  type: p?.type ?? '',
  highlights: (p?.highlights ?? []).join('\n'),
  features: (p?.features ?? []).map((f) => ({ title: f.title, items: f.items.join('\n') })),
  cover: p?.cover ?? '',
  video: p?.video ?? '',
});

const lines = (text: string) =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

const toInput = (d: Draft): ProjectInput => ({
  ...d,
  highlights: lines(d.highlights),
  features: d.features.map((f) => ({ title: f.title.trim(), items: lines(f.items) })),
});

/** Same rule as the portfolio: a GitHub releases page is a download, anything else a live app. */
const isDownloadLink = (url: string) => /\/releases(\/|$)/.test(url);

type Tab = 'card' | 'page';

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
  const [form, setForm] = useState<Draft>(() => toDraft(project));
  const [tab, setTab] = useState<Tab>('card');
  const [techFilter, setTechFilter] = useState('');
  const [uploading, setUploading] = useState(0);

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

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setForm((f) => ({ ...f, [key]: value }));
  const toggleTech = (id: string) =>
    set('technologyIds', form.technologyIds.includes(id) ? form.technologyIds.filter((x) => x !== id) : [...form.technologyIds, id]);

  const setFeature = (i: number, patch: Partial<FeatureDraft>) =>
    set(
      'features',
      form.features.map((f, j) => (j === i ? { ...f, ...patch } : f)),
    );
  const moveFeature = (i: number, by: -1 | 1) => {
    const next = [...form.features];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    set('features', next);
  };

  const input = toInput(form);
  const highlightCount = input.highlights.length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Required fields live on the Card tab; jump there so the browser can point at the empty one.
    const el = e.currentTarget as HTMLFormElement;
    if (!el.checkValidity()) {
      setTab('card');
      setTimeout(() => el.reportValidity()); // after the tab is visible again
      return;
    }
    if (highlightCount > MAX_HIGHLIGHTS) {
      setTab('card');
      toast.error(`Use at most ${MAX_HIGHLIGHTS} highlights`);
      return;
    }
    const emptyGroup = input.features.find((f) => !f.title || f.items.length === 0);
    if (emptyGroup) {
      setTab('page');
      toast.error('Every feature group needs a title and at least one item');
      return;
    }
    save.mutate(input);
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
          {uploading > 0 && <span className="mr-auto self-center text-xs text-zinc-400">Waiting for the upload to finish…</span>}
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="project-form" className="btn-primary" disabled={save.isPending || uploading > 0}>
            {save.isPending ? 'Saving…' : project ? 'Save changes' : 'Add project'}
          </button>
        </>
      }
    >
      <div role="tablist" className="mb-5 flex gap-1 border-b border-zinc-800">
        <TabButton active={tab === 'card'} onClick={() => setTab('card')}>
          Card & links
        </TabButton>
        <TabButton active={tab === 'page'} onClick={() => setTab('page')}>
          Project page
        </TabButton>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* noValidate: submit() checks validity itself so it can switch to the tab with the problem. */}
        <form id="project-form" onSubmit={submit} noValidate className="min-w-0">
          <div hidden={tab !== 'card'} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name">
                <input className="input" required maxLength={80} value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
              </Field>
              <Field label="Tagline">
                <input
                  className="input"
                  required
                  maxLength={80}
                  placeholder="e.g. Shared trip planner"
                  value={form.shortDesc}
                  onChange={(e) => set('shortDesc', e.target.value)}
                />
              </Field>
            </div>
            <Field label="Summary" hint={`${form.description.length}/1000 · one or two sentences for the card`}>
              <textarea
                className="input min-h-20 resize-y"
                required
                maxLength={1000}
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
              />
            </Field>
            <Field label={`Highlights (${highlightCount}/${MAX_HIGHLIGHTS})`} hint="One per line. Short selling points with a check mark on the card.">
              <textarea
                className={`input min-h-20 resize-y ${highlightCount > MAX_HIGHLIGHTS ? 'border-red-500' : ''}`}
                placeholder={'Real-time transcription as you type\nEditable dictionary'}
                value={form.highlights}
                onChange={(e) => set('highlights', e.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type (optional)">
                <input className="input" list="project-types" maxLength={30} placeholder="e.g. Web app" value={form.type} onChange={(e) => set('type', e.target.value)} />
              </Field>
              <Field label="Platform (optional)">
                <input
                  className="input"
                  list="project-platforms"
                  maxLength={60}
                  placeholder="e.g. Windows · macOS · Linux"
                  value={form.platform}
                  onChange={(e) => set('platform', e.target.value)}
                />
              </Field>
            </div>
            <datalist id="project-types">
              {TYPES.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <datalist id="project-platforms">
              {PLATFORMS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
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
              <Field
                label="Live app or download URL (optional)"
                hint={form.webPage && isDownloadLink(form.webPage) ? 'A releases page: shown as a Download button.' : 'A GitHub …/releases link shows as Download.'}
              >
                <input className="input" type="url" placeholder="https://…" value={form.webPage ?? ''} onChange={(e) => set('webPage', e.target.value)} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <MediaField
                label="Cover image"
                kind="image"
                value={form.cover}
                projectName={form.name}
                onChange={(url) => set('cover', url)}
                onUploading={(n) => setUploading((u) => u + n)}
              />
              <MediaField
                label="Demo video (optional)"
                kind="video"
                value={form.video}
                projectName={form.name}
                onChange={(url) => set('video', url)}
                onUploading={(n) => setUploading((u) => u + n)}
              />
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
              <p className="mt-1 text-xs text-zinc-500">Technologies appear in the order you select them.</p>
            </div>
          </div>

          <div hidden={tab !== 'page'} className="space-y-5">
            <Field
              label="Overview"
              hint={`${form.overview.length}/5000 · a blank line starts a new paragraph · empty: the summary is used`}
            >
              <textarea
                className="input min-h-40 resize-y"
                maxLength={5000}
                placeholder={form.description || 'What the project is, what it does and how it works.'}
                value={form.overview}
                onChange={(e) => set('overview', e.target.value)}
              />
            </Field>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="label mb-0">
                  Key features ({form.features.length}/{MAX_FEATURE_GROUPS})
                </span>
                <button
                  type="button"
                  className="btn-ghost px-2 py-1 text-xs"
                  disabled={form.features.length >= MAX_FEATURE_GROUPS}
                  onClick={() => set('features', [...form.features, { title: '', items: '' }])}
                >
                  <Plus className="size-3.5" /> Add group
                </button>
              </div>
              {form.features.length === 0 ? (
                <p className="rounded-lg border border-dashed border-zinc-800 p-4 text-center text-sm text-zinc-500">
                  No feature groups. The project page then shows only the overview.
                </p>
              ) : (
                <div className="space-y-3">
                  {form.features.map((f, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          className="input font-semibold"
                          placeholder="Group title, e.g. Streaming & casting"
                          aria-label={`Feature group ${i + 1} title`}
                          maxLength={60}
                          value={f.title}
                          onChange={(e) => setFeature(i, { title: e.target.value })}
                        />
                        <button type="button" className="btn-ghost p-2" disabled={i === 0} onClick={() => moveFeature(i, -1)} aria-label="Move group up">
                          <ArrowUp className="size-4" />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost p-2"
                          disabled={i === form.features.length - 1}
                          onClick={() => moveFeature(i, 1)}
                          aria-label="Move group down"
                        >
                          <ArrowDown className="size-4" />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost p-2 hover:text-red-400"
                          onClick={() => set('features', form.features.filter((_, j) => j !== i))}
                          aria-label="Remove group"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <textarea
                        className="input mt-2 min-h-24 resize-y"
                        placeholder="One feature per line"
                        aria-label={`Feature group ${i + 1} items`}
                        value={f.items}
                        onChange={(e) => setFeature(i, { items: e.target.value })}
                      />
                      <p className="mt-1 text-xs text-zinc-500">{lines(f.items).length}/12 items · one per line</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>

        <div>
          <span className="label">Preview</span>
          {tab === 'card' ? <CardPreview input={input} techs={selected} /> : <PagePreview input={input} />}
        </div>
      </div>
    </Modal>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`-mb-px cursor-pointer border-b-2 px-3 py-2 text-sm font-semibold transition-colors ${
        active ? 'border-accent text-white' : 'border-transparent text-zinc-400 hover:text-zinc-200'
      }`}
    >
      {children}
    </button>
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

/** Upload, replace or remove a cover image / demo video; a path or URL can also be typed in. */
function MediaField({
  label,
  kind,
  value,
  projectName,
  onChange,
  onUploading,
}: {
  label: string;
  kind: 'image' | 'video';
  value: string;
  projectName: string;
  onChange: (url: string) => void;
  onUploading: (delta: number) => void;
}) {
  const [pending, setPending] = useState(false);
  const [broken, setBroken] = useState(false);

  const upload = async (file: File) => {
    setPending(true);
    onUploading(1);
    try {
      const { url } = await api.uploadMedia(file, projectName || 'project');
      setBroken(false);
      onChange(url);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPending(false);
      onUploading(-1);
    }
  };

  const accept = kind === 'image' ? 'image/jpeg,image/png,image/webp' : 'video/mp4,video/webm';
  const hint = kind === 'image' ? 'JPG, PNG or WebP, up to 5 MB · 16:9 works best' : 'MP4 or WebM, up to 50 MB · muted, plays on hover';
  const Icon = kind === 'image' ? ImageIcon : Video;

  return (
    <div>
      <span className="label">{label}</span>
      <FileDrop accept={accept} onFile={upload} disabled={pending}>
        {pending ? (
          <div className="flex aspect-video w-full items-center justify-center">
            <Spinner />
          </div>
        ) : value ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-md bg-zinc-800">
            {broken ? (
              <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-xs text-zinc-400">
                <Icon className="size-5" />
                Can't preview this file here
              </div>
            ) : kind === 'image' ? (
              <img src={mediaSrc(value)} alt="" className="size-full object-cover object-top" onError={() => setBroken(true)} />
            ) : (
              <video src={mediaSrc(value)} muted loop autoPlay playsInline className="size-full object-cover object-top" onError={() => setBroken(true)} />
            )}
            <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-xs text-zinc-200">Click or drop to replace</span>
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-1">
            <Icon className="size-6 text-zinc-500" />
            <p className="text-sm font-semibold text-zinc-300">Click or drop a file</p>
            <p className="text-xs text-zinc-500">{hint}</p>
          </div>
        )}
      </FileDrop>
      <div className="mt-1.5 flex gap-1.5">
        <input
          className="input py-1 text-xs"
          placeholder="…or a path / URL"
          aria-label={`${label} path or URL`}
          value={value}
          onChange={(e) => {
            setBroken(false);
            onChange(e.target.value.trim());
          }}
        />
        {value && (
          <button type="button" className="btn-ghost p-1.5 hover:text-red-400" onClick={() => onChange('')} aria-label={`Remove ${label.toLowerCase()}`}>
            <X className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Approximates the portfolio's light-theme project card (portfolio-v2 src/components/projects/ProjectCard.tsx). */
function CardPreview({ input, techs }: { input: ProjectInput; techs: Technology[] }) {
  const download = !!input.webPage && isDownloadLink(input.webPage);
  return (
    <div className="flex flex-col overflow-hidden border-2 border-neutral-900 bg-white text-neutral-900">
      <div className="relative aspect-video w-full overflow-hidden bg-neutral-900">
        {input.cover ? (
          <img src={mediaSrc(input.cover)} alt="" className="absolute inset-0 size-full object-cover object-top" />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(ellipse_at_top_right,rgb(64_64_64),rgb(10_10_10)_70%)] p-4">
            <span className="text-3xl font-bold text-white/90">{input.name || 'Project'}</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold text-white">
          {[input.type, input.platform].filter(Boolean).map((l) => (
            <span key={l} className="rounded-full bg-white/15 px-2 py-0.5 backdrop-blur-sm">
              {l}
            </span>
          ))}
          {input.video && (
            <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 backdrop-blur-sm">
              <Play className="size-2.5" /> Demo
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 p-4">
        <div>
          <h2 className="text-xl font-bold">{input.name || 'Project name'}</h2>
          <p className="text-xs font-semibold tracking-wide text-neutral-500 uppercase">{input.shortDesc || 'Tagline'}</p>
        </div>
        <p className="text-sm text-neutral-700">{input.description || 'Summary'}</p>
        {input.highlights.length > 0 && (
          <ul className="space-y-1 text-xs text-neutral-700">
            {input.highlights.slice(0, MAX_HIGHLIGHTS).map((h, i) => (
              <li key={i} className="flex items-start gap-1.5">
                <Check className="mt-0.5 size-3 shrink-0" />
                {h}
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap gap-1">
          {techs.map((t) => (
            <span key={t.id} className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] font-semibold">
              <img src={t.logo} alt="" className="size-3 object-contain" />
              {t.name}
            </span>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-neutral-200 pt-3 text-[10px] font-semibold">
          <div className="flex gap-1.5">
            {input.webPage && (
              <span className="inline-flex items-center gap-1 bg-neutral-900 px-2 py-1 text-white">
                {download ? <Download className="size-3" /> : <Globe className="size-3" />}
                {download ? 'Download' : 'Live app'}
              </span>
            )}
            <span className="inline-flex items-center gap-1 border border-neutral-900 px-2 py-1">
              <Code2 className="size-3" /> Source code
            </span>
          </div>
          <span className="inline-flex items-center gap-1 tracking-wide uppercase">
            Details <ArrowRight className="size-3" />
          </span>
        </div>
      </div>
    </div>
  );
}

/** Approximates the main column of the portfolio's project page. */
function PagePreview({ input }: { input: ProjectInput }) {
  const paragraphs = (input.overview || input.description || 'Overview').split(/\n\s*\n/).filter(Boolean);
  return (
    <div className="max-h-[32rem] space-y-4 overflow-y-auto border-2 border-neutral-900 bg-white p-4 text-neutral-900">
      <div>
        <h2 className="text-2xl font-bold">{input.name || 'Project name'}</h2>
        <p className="text-sm text-neutral-600">{input.shortDesc || 'Tagline'}</p>
        {(input.type || input.platform) && (
          <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-semibold">
            {input.type && <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-white">{input.type}</span>}
            {input.platform && <span className="rounded-full border border-neutral-300 px-2 py-0.5">{input.platform}</span>}
          </div>
        )}
      </div>
      <div>
        <h3 className="text-[10px] font-bold tracking-widest text-neutral-500 uppercase">Overview</h3>
        <div className="mt-1.5 space-y-2 text-sm leading-relaxed text-neutral-700">
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </div>
      {input.features.length > 0 && (
        <div>
          <h3 className="text-[10px] font-bold tracking-widest text-neutral-500 uppercase">Key features</h3>
          <div className="mt-2 space-y-2">
            {input.features.map((g, i) => (
              <section key={i} className="border border-neutral-200 bg-neutral-50 p-3">
                <h4 className="text-sm font-bold">{g.title || 'Group title'}</h4>
                <ul className="mt-1.5 space-y-1 text-xs text-neutral-700">
                  {g.items.map((item, j) => (
                    <li key={j} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 size-3 shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
