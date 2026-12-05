import { Router } from 'express';
import { adminOnly, authenticate, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/errors.js';
import { countryCodeParamSchema } from '../countries/countries.schemas.js';
import * as countriesService from '../countries/countries.service.js';
import {
  adminListApplicationsQuerySchema,
  applicationIdParamSchema,
  assignAgentSchema,
  documentIdParamSchema,
  documentVerifySchema,
  updateStatusSchema,
} from '../applications/applications.schemas.js';
import * as applicationsService from '../applications/applications.service.js';
import { notificationsRouter } from '../notifications/notifications.routes.js';
import {
  createCountrySchema,
  listUsersQuerySchema,
  updateCountrySchema,
} from './admin.schemas.js';

/** Mounted at /api/admin — every route requires authentication. */
export const adminRouter = Router();

adminRouter.use(authenticate);

adminRouter.use('/email-notifications', notificationsRouter);

adminRouter.get(
  '/stats',
  staffOnly,
  asyncHandler(async (_req, res) => {
    const stats = await applicationsService.getStaffStats();
    res.json({ stats });
  }),
);

adminRouter.get(
  '/applications',
  staffOnly,
  validate(adminListApplicationsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await applicationsService.listApplicationsForStaff(
      req.user,
      req.validatedQuery,
    );
    res.json(result);
  }),
);

adminRouter.get(
  '/applications/:id',
  staffOnly,
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.getApplicationDetail(
      req.user,
      req.validatedParams.id,
    );
    res.json({ application });
  }),
);

adminRouter.patch(
  '/applications/:id/status',
  staffOnly,
  validate(applicationIdParamSchema, 'params'),
  validate(updateStatusSchema),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.updateApplicationStatus(
      req.user,
      req.validatedParams.id,
      req.body,
    );
    res.json({ application });
  }),
);

adminRouter.patch(
  '/applications/:id/assign',
  adminOnly,
  validate(applicationIdParamSchema, 'params'),
  validate(assignAgentSchema),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.assignApplication(
      req.user,
      req.validatedParams.id,
      req.body.agentId,
    );
    res.json({ application });
  }),
);

adminRouter.patch(
  '/documents/:id/verify',
  staffOnly,
  validate(documentIdParamSchema, 'params'),
  validate(documentVerifySchema),
  asyncHandler(async (req, res) => {
    const result = await applicationsService.verifyDocument(
      req.user,
      req.validatedParams.id,
      req.body,
    );
    res.json(result);
  }),
);

adminRouter.get(
  '/users',
  adminOnly,
  validate(listUsersQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const users = await applicationsService.listStaffUsers(req.validatedQuery);
    res.json({ users });
  }),
);

adminRouter.get(
  '/countries',
  adminOnly,
  asyncHandler(async (_req, res) => {
    const countries = await countriesService.listCountries({});
    res.json({ countries });
  }),
);

adminRouter.post(
  '/countries',
  adminOnly,
  validate(createCountrySchema),
  asyncHandler(async (req, res) => {
    const country = await countriesService.createCountry(req.body);
    res.status(201).json({ country });
  }),
);

adminRouter.patch(
  '/countries/:code',
  adminOnly,
  validate(countryCodeParamSchema, 'params'),
  validate(updateCountrySchema),
  asyncHandler(async (req, res) => {
    const country = await countriesService.updateCountry(
      req.validatedParams.code,
      req.body,
    );
    if (!country) throw new NotFoundError('Country not found.');
    res.json({ country });
  }),
);
