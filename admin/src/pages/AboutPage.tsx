import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RotateCcw, Save } from 'lucide-react';
import { api, errorMessage } from '../api';
import { PageHeader } from '../components/Layout';
import Spinner from '../components/Spinner';

const MAX_LENGTH = 5000;

/**
 * Same rules the portfolio uses to render this text: a blank line starts a new
 * paragraph and **double asterisks** make text bold.
 */
function renderAbout(text: string) {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => (
      <p key={i}>
        {p.split('**').map((part, j) =>
          j % 2 === 1 ? (
            <strong key={j} className="font-bold text-zinc-100">
              {part}
            </strong>
          ) : (
            part
          ),
        )}
      </p>
    ));
}

const formatDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function AboutPage() {
  const qc = useQueryClient();
  const about = useQuery({ queryKey: ['about'], queryFn: api.about });
  const [draft, setDraft] = useState<string | null>(null);

  const saved = about.data?.text ?? '';
  const text = draft ?? saved;
  const dirty = draft !== null && draft !== saved;

  // Warn before closing the tab with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const save = useMutation({
    mutationFn: () => api.updateAbout(text),
    onSuccess: (info) => {
      qc.setQueryData(['about'], info);
      setDraft(null);
      toast.success('About text saved. It is now live on your portfolio.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const unbalancedBold = (text.match(/\*\*/g)?.length ?? 0) % 2 === 1;

  return (
    <>
      <PageHeader
        title="About me"
        subtitle="The text shown on your portfolio's About page."
        action={
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => setDraft(null)} disabled={!dirty || save.isPending}>
              <RotateCcw className="size-4" /> Discard
            </button>
            <button className="btn-primary" onClick={() => save.mutate()} disabled={!dirty || !text.trim() || save.isPending}>
              <Save className="size-4" /> {save.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        }
      />

      {about.isPending ? (
        <Spinner className="mt-16" />
      ) : about.isError ? (
        <p className="text-red-400">{errorMessage(about.error)}</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="card flex flex-col p-4">
            <label className="label" htmlFor="about-text">
              Text
            </label>
            <textarea
              id="about-text"
              className="input min-h-96 flex-1 resize-y leading-relaxed"
              maxLength={MAX_LENGTH}
              value={text}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-zinc-500">
              <span>
                Leave a blank line between paragraphs. Wrap words in <code className="text-zinc-300">**double asterisks**</code> to make them bold.
              </span>
              <span className="tabular-nums">
                {text.length} / {MAX_LENGTH}
              </span>
            </div>
            {unbalancedBold && <p className="mt-2 text-xs text-amber-400">There's an unmatched ** in the text, so bold may not end where you expect.</p>}
          </div>

          <div className="card p-4">
            <p className="label">Preview</p>
            <div className="space-y-4 leading-relaxed text-zinc-400">{renderAbout(text)}</div>
            <p className="mt-6 border-t border-zinc-800 pt-3 text-xs text-zinc-500">
              {dirty
                ? 'Unsaved changes.'
                : about.data.updatedAt
                  ? `Last saved ${formatDate(about.data.updatedAt)}.`
                  : 'Showing the original text from your site. It has not been edited here yet.'}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
