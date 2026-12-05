import path from 'node:path';
import fs from 'node:fs/promises';
import { env } from '../config/env.js';
import { BadRequestError } from './errors.js';

/** Absolute upload directory (created on demand). */
export const uploadRoot = path.resolve(process.cwd(), env.UPLOAD_DIR);

export async function ensureUploadDir() {
  await fs.mkdir(uploadRoot, { recursive: true });
  return uploadRoot;
}

/**
 * Resolve a stored relative path, refusing anything that escapes the upload
 * directory (defence against path traversal).
 */
export function resolveStoragePath(storagePath) {
  const absolute = path.resolve(uploadRoot, storagePath);
  const relative = path.relative(uploadRoot, absolute);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new BadRequestError('Invalid file path');
  }
  return absolute;
}

/** Only allow a small set of document extensions on disk. */
export function safeExtension(originalName) {
  const ext = path.extname(originalName || '').toLowerCase();
  return ['.pdf', '.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '';
}

/** Remove a file without failing the request if it is already gone. */
export async function removeFileQuietly(storagePath) {
  try {
    await fs.unlink(resolveStoragePath(storagePath));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('[files] Could not remove file:', err.message);
    }
  }
}
