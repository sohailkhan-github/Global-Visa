import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';
import { ensureUploadDir, safeExtension, uploadRoot } from '../utils/files.js';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const FLYER_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const storage = multer.diskStorage({
  destination: async (_req, _file, cb) => {
    try {
      await ensureUploadDir();
      cb(null, uploadRoot);
    } catch (err) {
      cb(err);
    }
  },
  filename: (_req, file, cb) => {
    // Random names prevent collisions and path traversal via original names.
    cb(null, `${crypto.randomUUID()}${safeExtension(file.originalname)}`);
  },
});

/**
 * Single-file upload middleware (`file` field). The per-policy MIME type and
 * size rules are enforced again in the documents service.
 */
export const uploadSingle = multer({
  storage,
  limits: {
    fileSize: env.MAX_UPLOAD_MB * 1024 * 1024,
    files: 1,
    fields: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new BadRequestError('Only PDF, JPEG, PNG or WebP documents can be uploaded.'),
      );
    }
    cb(null, true);
  },
}).single('file');

/** Marketing flyers are images only and capped by MAX_FLYER_MB. */
export const uploadFlyer = multer({
  storage,
  limits: {
    fileSize: env.MAX_FLYER_MB * 1024 * 1024,
    files: 1,
    fields: 2,
  },
  fileFilter: (_req, file, cb) => {
    if (!FLYER_MIME_TYPES.has(file.mimetype)) {
      return cb(new BadRequestError('A flyer must be a JPEG, PNG or WebP image.'));
    }
    cb(null, true);
  },
}).single('file');
