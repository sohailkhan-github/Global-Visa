import { Router } from 'express';
import {
  authenticate,
  hasPermission,
  requireAnyPermission,
  requirePermission,
  staffOnly,
} from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  contentActionSchema,
  contentIdParamSchema,
  createContentSchema,
  listContentQuerySchema,
  rollbackContentSchema,
  updateContentSchema,
} from './content.schemas.js';
import * as contentService from './content.service.js';

/** Mounted at /api/admin/content — staff only, granular permissions per action. */
export const contentAdminRouter = Router();

contentAdminRouter.use(authenticate);
contentAdminRouter.use(staffOnly);

const CONTENT_READ_PERMISSIONS = [
  'content.edit',
  'content.approve',
  'content.publish',
  'content.translate',
];

contentAdminRouter.get(
  '/stats',
  requireAnyPermission(...CONTENT_READ_PERMISSIONS),
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ stats: await contentService.getContentStats() });
  }),
);

contentAdminRouter.get(
  '/',
  requireAnyPermission(...CONTENT_READ_PERMISSIONS),
  validate(listContentQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const items = await contentService.listContent(req.validatedQuery);
    res.set('Cache-Control', 'no-store');
    res.json({ items });
  }),
);

contentAdminRouter.post(
  '/',
  requirePermission('content.edit'),
  validate(createContentSchema),
  asyncHandler(async (req, res) => {
    const content = await contentService.createContent(req.body, req.user.id);
    res.status(201).json({ content });
  }),
);

contentAdminRouter.get(
  '/:id',
  requireAnyPermission(...CONTENT_READ_PERMISSIONS),
  validate(contentIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const content = await contentService.getContent(req.validatedParams.id);
    res.set('Cache-Control', 'no-store');
    res.json({ content });
  }),
);

contentAdminRouter.patch(
  '/:id',
  requirePermission('content.edit'),
  validate(contentIdParamSchema, 'params'),
  validate(updateContentSchema),
  asyncHandler(async (req, res) => {
    const content = await contentService.updateContent(
      req.validatedParams.id,
      req.body,
      req.user.id,
    );
    res.json({ content });
  }),
);

contentAdminRouter.post(
  '/:id/actions',
  validate(contentIdParamSchema, 'params'),
  validate(contentActionSchema),
  asyncHandler(async (req, res) => {
    const { action } = req.body;
    const permission = {
      submit: 'content.edit',
      approve: 'content.approve',
      request_changes: 'content.approve',
      publish: 'content.publish',
      schedule: 'content.publish',
      unschedule: 'content.publish',
      unpublish: 'content.publish',
      archive: 'content.edit',
      restore: 'content.edit',
    }[action];

    if (!permission || !hasPermission(req.user, permission)) {
      throw new ForbiddenError(`This action requires the "${permission}" permission.`);
    }

    const content = await contentService.transitionContent(
      req.validatedParams.id,
      req.body,
      req.user.id,
    );
    res.json({ content });
  }),
);

contentAdminRouter.post(
  '/:id/rollback',
  requirePermission('content.edit'),
  validate(contentIdParamSchema, 'params'),
  validate(rollbackContentSchema),
  asyncHandler(async (req, res) => {
    const content = await contentService.rollbackContent(
      req.validatedParams.id,
      req.body,
      req.user.id,
    );
    res.json({ content });
  }),
);
