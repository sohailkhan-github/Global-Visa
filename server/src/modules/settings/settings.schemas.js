import { z } from 'zod';

export const settingsKeyParamSchema = z.object({
  key: z.enum(['general', 'content', 'notifications', 'security', 'fees']),
});

export const updateSettingsSchema = z
  .object({
    value: z.record(z.unknown()),
  })
  .strict();
