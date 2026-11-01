import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { Download, Maximize2, Upload, X, ZoomIn, ZoomOut } from 'lucide-react';
import { api, errorMessage } from '../api';
import { PageHeader } from '../components/Layout';
import FileDrop from '../components/FileDrop';
import Spinner from '../components/Spinner';

// Must be configured in the same module that renders <Document>/<Page> (see react-pdf README).
pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const ZOOM_STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2];

const formatSize = (bytes: number) => (bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(0)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);
const formatDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function ResumePage() {
  const qc = useQueryClient();
  const resume = useQuery({ queryKey: ['resume'], queryFn: api.resume });
  /** A file chosen locally but not yet uploaded: previewed first so you can check it. */
  const [pending, setPending] = useState<File | null>(null);

  const upload = useMutation({
    mutationFn: (file: File) => api.uploadResume(file),
    onSuccess: (info) => {
      qc.setQueryData(['resume'], info);
      setPending(null);
      toast.success('Resume updated. It is now live on your portfolio.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const pick = (f: File) => {
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) return toast.error('Please choose a PDF file');
    if (f.size > MAX_RESUME_BYTES) return toast.error('PDF must be smaller than 10 MB');
    setPending(f);
  };

  const liveUrl = resume.data ? `/api/resume?inline=1&v=${encodeURIComponent(resume.data.uploadedAt)}` : null;

  return (
    <>
      <PageHeader title="Resume" subtitle="Visitors download this file from the “Download Resume” buttons on your portfolio." />

      {resume.isPending ? (
        <Spinner className="mt-16" />
      ) : resume.isError ? (
        <p className="text-red-400">{errorMessage(resume.error)}</p>
      ) : (
        <div className="space-y-4">
          {pending ? (
            <div className="card flex flex-wrap items-center gap-3 border-accent/50 bg-accent/10 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Previewing: {pending.name}</p>
                <p className="text-sm text-zinc-400">{formatSize(pending.size)}. Not uploaded yet. Check it below, then confirm.</p>
              </div>
              <button className="btn-ghost" onClick={() => setPending(null)} disabled={upload.isPending}>
                <X className="size-4" /> Cancel
              </button>
              <button className="btn-primary" onClick={() => upload.mutate(pending)} disabled={upload.isPending}>
                <Upload className="size-4" /> {upload.isPending ? 'Uploading…' : 'Publish this resume'}
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
              <div className="card p-4">
                <p className="label">Current resume</p>
                {resume.data ? (
                  <>
                    <p className="truncate font-semibold">{resume.data.filename}</p>
                    <p className="text-sm text-zinc-400">
                      {formatSize(resume.data.size)} · uploaded {formatDate(resume.data.uploadedAt)}
                    </p>
                    <a className="btn-ghost mt-3 -ml-3" href="/api/resume" download>
                      <Download className="size-4" /> Download
                    </a>
                  </>
                ) : (
                  <p className="text-sm text-zinc-400">No resume uploaded yet.</p>
                )}
              </div>
              <FileDrop accept="application/pdf,.pdf" onFile={pick} label="Replace resume: click or drop a PDF here" hint="PDF · max 10 MB · you'll preview it before publishing" />
            </div>
          )}

          {pending ? (
            <PdfViewer file={pending} />
          ) : liveUrl ? (
            <PdfViewer file={liveUrl} />
          ) : null}
        </div>
      )}
    </>
  );
}

function PdfViewer({ file }: { file: string | File }) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [numPages, setNumPages] = useState(0);

  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Reset page count when the document changes.
  useEffect(() => setNumPages(0), [file]);

  const zoomIdx = ZOOM_STEPS.indexOf(zoom);
  // Fit width at 100%, but cap so a single page doesn't get absurdly large on wide screens.
  const pageWidth = Math.max(200, Math.min(width - 32, 900) * zoom);

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2 text-sm">
        <span className="text-zinc-400">{numPages ? `${numPages} page${numPages > 1 ? 's' : ''}` : 'Loading…'}</span>
        <div className="flex items-center gap-1">
          <button className="btn-ghost p-1.5" onClick={() => setZoom(ZOOM_STEPS[zoomIdx - 1])} disabled={zoomIdx <= 0} aria-label="Zoom out">
            <ZoomOut className="size-4" />
          </button>
          <span className="w-12 text-center text-zinc-300 tabular-nums">{Math.round(zoom * 100)}%</span>
          <button
            className="btn-ghost p-1.5"
            onClick={() => setZoom(ZOOM_STEPS[zoomIdx + 1])}
            disabled={zoomIdx >= ZOOM_STEPS.length - 1}
            aria-label="Zoom in"
          >
            <ZoomIn className="size-4" />
          </button>
          <button className="btn-ghost p-1.5" onClick={() => setZoom(1)} aria-label="Fit width" title="Fit width">
            <Maximize2 className="size-4" />
          </button>
        </div>
      </div>
      <div ref={container} className="max-h-[80vh] overflow-auto bg-zinc-800/60 px-4 pt-6">
        {width > 0 && (
          <Document
            file={file}
            onLoadSuccess={({ numPages }) => setNumPages(numPages)}
            loading={<Spinner className="my-20" />}
            error={<p className="py-20 text-center text-red-400">Couldn't render this PDF.</p>}
          >
            {Array.from({ length: numPages }, (_, i) => (
              <Page key={i} pageNumber={i + 1} width={pageWidth} loading={<div style={{ height: pageWidth * 1.414 }} />} />
            ))}
          </Document>
        )}
      </div>
    </div>
  );
}
