import { Router } from 'express';
import { authenticate, requirePermission, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { reportsQuerySchema } from './reports.schemas.js';
import * as reportsService from './reports.service.js';

/** Mounted at /api/admin/reports. */
export const reportsRouter = Router();

reportsRouter.use(authenticate);
reportsRouter.use(staffOnly);

reportsRouter.get(
  '/',
  requirePermission('reports.view'),
  validate(reportsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ reports: await reportsService.getReports(req.validatedQuery) });
  }),
);
