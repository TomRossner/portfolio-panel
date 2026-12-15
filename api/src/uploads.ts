import fs from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';

export class UploadError extends Error {}

export const LOGO_MAX_BYTES = 1 * 1024 * 1024;
export const RESUME_MAX_BYTES = 10 * 1024 * 1024;

export const logoUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: LOGO_MAX_BYTES, files: 1 } });
export const resumeUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: RESUME_MAX_BYTES, files: 1 } });

type LogoExt = 'svg' | 'png' | 'webp';

/** Identify a logo by its actual bytes, not by the client-supplied name/mimetype. */
export function detectLogoType(buf: Buffer): LogoExt | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  const head = buf.subarray(0, 2048).toString('utf8').replace(/^﻿/, '').trimStart();
  if ((head.startsWith('<?xml') || head.startsWith('<svg') || head.startsWith('<!--') || head.startsWith('<!DOCTYPE svg')) && /<svg[\s>]/i.test(buf.toString('utf8'))) {
    return 'svg';
  }
  return null;
}

export function isPdf(buf: Buffer): boolean {
  return buf.length > 5 && buf.toString('ascii', 0, 5) === '%PDF-';
}

export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'logo'
  );
}

/** Saves a logo into logosDir and returns its public URL path. */
export async function saveLogo(logosDir: string, techName: string, buf: Buffer): Promise<string> {
  const ext = detectLogoType(buf);
  if (!ext) throw new UploadError('Logo must be an SVG, PNG or WebP image');
  const filename = `${slugify(techName)}-${randomBytes(4).toString('hex')}.${ext}`;
  await fs.writeFile(path.join(logosDir, filename), buf);
  return `/uploads/logos/${filename}`;
}

/** Deletes a logo previously returned by saveLogo. Ignores anything outside logosDir. */
export async function deleteLogo(logosDir: string, publicPath: string): Promise<void> {
  const prefix = '/uploads/logos/';
  if (!publicPath.startsWith(prefix)) return;
  const filename = path.basename(publicPath);
  if (filename !== publicPath.slice(prefix.length)) return;
  await fs.rm(path.join(logosDir, filename), { force: true });
}

// ---------- project media (cover images, demo videos) ----------

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export const mediaUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: VIDEO_MAX_BYTES, files: 1 } });

type MediaExt = 'jpg' | 'png' | 'webp' | 'mp4' | 'webm';

/** Identify project media by its bytes. */
export function detectMediaType(buf: Buffer): { ext: MediaExt; kind: 'image' | 'video' } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', kind: 'image' };
  const logo = detectLogoType(buf);
  if (logo === 'png' || logo === 'webp') return { ext: logo, kind: 'image' };
  if (buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp') return { ext: 'mp4', kind: 'video' };
  if (buf.length >= 4 && buf.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return { ext: 'webm', kind: 'video' };
  return null;
}

/** Saves a cover image or demo video into mediaDir and returns its public URL path. */
export async function saveMedia(mediaDir: string, baseName: string, buf: Buffer): Promise<string> {
  const type = detectMediaType(buf);
  if (!type) throw new UploadError('Upload a JPG, PNG or WebP image, or an MP4 or WebM video');
  if (type.kind === 'image' && buf.length > IMAGE_MAX_BYTES) throw new UploadError('Images must be at most 5 MB');
  const filename = `${slugify(baseName)}-${randomBytes(4).toString('hex')}.${type.ext}`;
  await fs.writeFile(path.join(mediaDir, filename), buf);
  return `/uploads/media/${filename}`;
}

/** Deletes a file previously returned by saveMedia. Ignores anything else. */
export async function deleteMedia(mediaDir: string, publicPath: string): Promise<void> {
  const prefix = '/uploads/media/';
  if (!publicPath.startsWith(prefix)) return;
  const filename = path.basename(publicPath);
  if (filename !== publicPath.slice(prefix.length)) return;
  await fs.rm(path.join(mediaDir, filename), { force: true });
}

/**
 * Deletes media files no project uses that are older than `minAgeMs`: files uploaded
 * in the dashboard whose project form was then cancelled. The age check spares uploads
 * whose form is still open.
 */
export async function sweepUnusedMedia(mediaDir: string, used: Set<string>, minAgeMs = 24 * 3600_000): Promise<number> {
  let removed = 0;
  for (const name of await fs.readdir(mediaDir)) {
    if (used.has(`/uploads/media/${name}`)) continue;
    const file = path.join(mediaDir, name);
    const { mtimeMs } = await fs.stat(file);
    if (Date.now() - mtimeMs < minAgeMs) continue;
    await fs.rm(file, { force: true });
    removed++;
  }
  return removed;
}

export const RESUME_FILE = 'resume.pdf';
export const RESUME_PREV_FILE = 'resume.prev.pdf';

/** Atomically replaces uploads/resume.pdf, keeping the previous one as resume.prev.pdf. */
export async function saveResume(uploadsDir: string, buf: Buffer): Promise<void> {
  if (!isPdf(buf)) throw new UploadError('Resume must be a PDF file');
  const target = path.join(uploadsDir, RESUME_FILE);
  const tmp = `${target}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, buf);
  try {
    try {
      await fs.copyFile(target, path.join(uploadsDir, RESUME_PREV_FILE));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
    await renameWithRetry(tmp, target);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

/** On Windows, renaming over a file that is momentarily open (e.g. being downloaded) fails with EPERM/EBUSY. */
async function renameWithRetry(from: string, to: string, attempts = 5): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      return await fs.rename(from, to);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (i >= attempts || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err;
      await new Promise((r) => setTimeout(r, 100 * i));
    }
  }
}
