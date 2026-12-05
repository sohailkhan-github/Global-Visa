import { Router } from 'express';
import { authenticate } from '../../middleware/auth.js';
import { paymentLimiter, uploadLimiter } from '../../middleware/rateLimit.js';
import { uploadSingle } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  applicationIdParamSchema,
  createApplicationSchema,
  documentParamSchema,
  listMyApplicationsQuerySchema,
  updateApplicationSchema,
} from './applications.schemas.js';
import { paymentSchema } from '../payments/payments.schemas.js';
import * as applicationsService from './applications.service.js';
import * as paymentsService from '../payments/payments.service.js';

export const applicationsRouter = Router();

applicationsRouter.use(authenticate);

applicationsRouter.get(
  '/',
  validate(listMyApplicationsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const result = await applicationsService.listMyApplications(
      req.user.id,
      req.validatedQuery,
    );
    res.json(result);
  }),
);

applicationsRouter.post(
  '/',
  validate(createApplicationSchema),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.createApplication(
      req.user,
      req.body.policyId,
    );
    res.status(201).json({ application });
  }),
);

applicationsRouter.get(
  '/:id',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.getApplicationDetail(
      req.user,
      req.validatedParams.id,
    );
    res.json({ application });
  }),
);

applicationsRouter.patch(
  '/:id',
  validate(applicationIdParamSchema, 'params'),
  validate(updateApplicationSchema),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.updateApplication(
      req.user,
      req.validatedParams.id,
      req.body,
    );
    res.json({ application });
  }),
);

applicationsRouter.post(
  '/:id/documents',
  validate(applicationIdParamSchema, 'params'),
  uploadLimiter,
  uploadSingle,
  asyncHandler(async (req, res) => {
    const document = await applicationsService.uploadDocument(
      req.user,
      req.validatedParams.id,
      req.file,
      req.body.slotKey,
    );
    res.status(201).json({ document });
  }),
);

applicationsRouter.delete(
  '/:id/documents/:documentId',
  validate(documentParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await applicationsService.deleteDocument(
      req.user,
      req.validatedParams.id,
      req.validatedParams.documentId,
    );
    res.status(204).end();
  }),
);

applicationsRouter.get(
  '/:id/payment-options',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await paymentsService.getPaymentOptions(
      req.user,
      req.validatedParams.id,
    );
    res.json(result);
  }),
);

applicationsRouter.get(
  '/:id/payments',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const result = await paymentsService.listPayments(req.user, req.validatedParams.id);
    res.json(result);
  }),
);

applicationsRouter.post(
  '/:id/pay',
  paymentLimiter,
  validate(applicationIdParamSchema, 'params'),
  validate(paymentSchema),
  asyncHandler(async (req, res) => {
    const result = await paymentsService.payApplication(
      req.user,
      req.validatedParams.id,
      req.body,
    );
    res.status(201).json(result);
  }),
);

applicationsRouter.post(
  '/:id/submit',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.submitApplication(
      req.user,
      req.validatedParams.id,
    );
    res.json({ application });
  }),
);

applicationsRouter.post(
  '/:id/resubmit',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.resubmitApplication(
      req.user,
      req.validatedParams.id,
    );
    res.json({ application });
  }),
);

applicationsRouter.post(
  '/:id/cancel',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const application = await applicationsService.cancelApplication(
      req.user,
      req.validatedParams.id,
    );
    res.json({ application });
  }),
);

applicationsRouter.delete(
  '/:id',
  validate(applicationIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    await applicationsService.deleteDraft(req.user, req.validatedParams.id);
    res.status(204).end();
  }),
);
