import { z } from 'zod';

const httpUrl = z
  .string()
  .trim()
  .url('Must be a valid URL')
  .refine((u) => /^https?:\/\//i.test(u), 'Must start with http:// or https://');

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
    // Normalize line endings and collapse runs of blank lines so paragraphs split cleanly.
    .transform((t) => t.replace(/\r\n?/g, '\n').replace(/\n\s*\n\s*/g, '\n\n').trim())
    .pipe(z.string().min(1, 'About text is required').max(5000, 'About text must be at most 5000 characters')),
});

export const loginSchema = z.object({ password: z.string().min(1).max(200) });
