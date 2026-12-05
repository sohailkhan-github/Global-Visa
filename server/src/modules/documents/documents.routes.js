import fs from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/errors.js';
import { resolveStoragePath } from '../../utils/files.js';
import { documentIdParamSchema } from '../applications/applications.schemas.js';
import { getDocumentForDownload } from '../applications/applications.service.js';

export const documentsRouter = Router();

documentsRouter.get(
  '/:id/download',
  authenticate,
  validate(documentIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const document = await getDocumentForDownload(req.user, req.validatedParams.id);
    const absolutePath = resolveStoragePath(document.storagePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundError('The stored file could not be found.');
    }

    const safeName =
      path.basename(document.originalName || 'document').replace(/["\r\n]/g, '') ||
      'document';

    res.setHeader('Cache-Control', 'private, no-store');
    res.download(absolutePath, safeName, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: { code: 'DOWNLOAD_FAILED', message: 'Download failed.' } });
      }
    });
  }),
);
