import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/errors.js';
import {
  publicContentQuerySchema,
  publicContentSlugQuerySchema,
} from './content.schemas.js';
import * as contentService from './content.service.js';

/** Mounted at /api/content — public, published content only. */
export const contentRouter = Router();

contentRouter.get(
  '/',
  validate(publicContentQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const items = await contentService.listPublicContent(req.validatedQuery);
    res.set('Cache-Control', 'no-store');
    res.json({ items });
  }),
);

contentRouter.get(
  '/:slug',
  validate(publicContentSlugQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const content = await contentService.getPublicContent(
      req.params.slug,
      req.validatedQuery,
    );
    if (!content) throw new NotFoundError('Content not found.');
    res.set('Cache-Control', 'no-store');
    res.json({ content });
  }),
);
