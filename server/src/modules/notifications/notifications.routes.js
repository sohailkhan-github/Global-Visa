import { Router } from 'express';
import { adminOnly, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  emailNotificationIdParamSchema,
  listEmailNotificationsQuerySchema,
} from './notifications.schemas.js';
import * as notificationsService from './notifications.service.js';

/** Mounted at /api/admin/email-notifications (authenticate runs upstream). */
export const notificationsRouter = Router();

notificationsRouter.get(
  '/',
  staffOnly,
  validate(listEmailNotificationsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await notificationsService.listEmailNotifications(req.validatedQuery);
    res.json(result);
  }),
);

notificationsRouter.get(
  '/settings',
  adminOnly,
  asyncHandler(async (_req, res) => {
    res.json({ settings: notificationsService.getEmailSettings() });
  }),
);

notificationsRouter.post(
  '/:id/resend',
  adminOnly,
  validate(emailNotificationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const notification = await notificationsService.resendEmailNotification(
      req.validatedParams.id,
    );
    res.json({ notification });
  }),
);
