import { Router } from 'express';
import { authenticate, requirePermission, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { settingsKeyParamSchema, updateSettingsSchema } from './settings.schemas.js';
import * as settingsService from './settings.service.js';

/** Mounted at /api/admin/settings. */
export const settingsRouter = Router();

settingsRouter.use(authenticate);
settingsRouter.use(staffOnly);

settingsRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await settingsService.getSettings());
  }),
);

settingsRouter.patch(
  '/:key',
  requirePermission('settings.manage'),
  validate(settingsKeyParamSchema, 'params'),
  validate(updateSettingsSchema),
  asyncHandler(async (req, res) => {
    const setting = await settingsService.updateSettings(
      req.validatedParams.key,
      req.body.value,
      req.user.id,
    );
    res.json({ setting });
  }),
);
