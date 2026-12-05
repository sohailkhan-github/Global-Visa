import { z } from 'zod';
import { NOTIFICATION_STATUSES } from './notifications.repository.js';

export const emailNotificationIdParamSchema = z.object({
  id: z.string().uuid('Invalid notification identifier'),
});

export const listEmailNotificationsQuerySchema = z.object({
  applicationId: z.string().uuid('Invalid application identifier').optional(),
  status: z.enum(NOTIFICATION_STATUSES).optional(),
  search: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
