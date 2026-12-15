import { z } from 'zod';

const httpUrl = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .refine((u) => /^https?:\/\//i.test(u), 'Must start with http:// or https://');

/** Normalize line endings and collapse runs of blank lines so paragraphs split cleanly. */
const normalizeParagraphs = (t: string) => t.replace(/\r\n?/g, '\n').replace(/\n\s*\n\s*/g, '\n\n').trim();

/** A non-empty single line of text. */
const line = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(1, 'List entries cannot be empty').max(max, `List entries must be at most ${max} characters`));

/** An uploaded file (/uploads/media/...), a file of the portfolio site (/projects/...), an http(s) URL, or ''. */
const mediaUrl = z
  .string()
  .trim()
  .max(500)
  .default('')
  .refine(
    (u) => u === '' || /^https?:\/\/[^\s]+$/i.test(u) || (/^\/[^/\s]/.test(u) && !u.split('/').includes('..')),
    'Must be a path on the site (starting with /) or an http(s) URL',
  );

export const projectSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(80),
  shortDesc: z.string().trim().min(1, 'Short description is required').max(80),
  description: z.string().trim().min(1, 'Description is required').max(1000),
  repoLink: httpUrl,
  webPage: z
    .union([httpUrl, z.literal('')])
    .optional()
    .transform((v) => (v ? v : undefined)),
  technologyIds: z.array(z.string().min(1)).max(50).default([]),

  // Project page details; omitted ones are saved empty.
  overview: z
    .string()
    .default('')
    .transform(normalizeParagraphs)
    .pipe(z.string().max(5000, 'Overview must be at most 5000 characters')),
  platform: z.string().trim().max(60).default(''),
  type: z.string().trim().max(30).default(''),
  highlights: z.array(line(100)).max(6, 'At most 6 highlights').default([]),
  features: z
    .array(
      z.object({
        title: z.string().trim().min(1, 'Every feature group needs a title').max(60),
        items: z.array(line(200)).min(1, 'Every feature group needs at least one item').max(12),
      }),
    )
    .max(8, 'At most 8 feature groups')
    .default([]),
  cover: mediaUrl,
  video: mediaUrl,
});

export const orderSchema = z.object({ ids: z.array(z.string().min(1)).max(500) });

/** Technology fields arrive as multipart form fields (strings). */
const boolField = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((v) => v === true || v === 'true');

export const technologyCreateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40),
  showOnAbout: boolField.default('true'),
});

export const technologyUpdateSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(40).optional(),
  showOnAbout: boolField.optional(),
});

export const aboutSchema = z.object({
  text: z
    .string()
    .transform(normalizeParagraphs)
    .pipe(z.string().min(1, 'About text is required').max(5000, 'About text must be at most 5000 characters')),
});

export const loginSchema = z.object({ password: z.string().min(1).max(200) });
