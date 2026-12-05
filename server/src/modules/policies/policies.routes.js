import fs from 'node:fs/promises';
import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/errors.js';
import { resolveStoragePath } from '../../utils/files.js';
import {
  listPoliciesQuerySchema,
  policyDetailQuerySchema,
  policyIdParamSchema,
} from './policies.schemas.js';
import * as policiesService from './policies.service.js';

export const policiesRouter = Router();

policiesRouter.get(
  '/types',
  asyncHandler(async (_req, res) => {
    const types = await policiesService.listVisaTypes();
    res.json({ types });
  }),
);

policiesRouter.get(
  '/',
  validate(listPoliciesQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const policies = await policiesService.listPolicies(req.validatedQuery);
    res.json({ policies });
  }),
);

policiesRouter.get(
  '/:id',
  validate(policyIdParamSchema, 'params'),
  validate(policyDetailQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const policy = await policiesService.getPolicyById(req.validatedParams.id, {
      nationality: req.validatedQuery.nationality,
    });
    res.json({ policy });
  }),
);

policiesRouter.get(
  '/:id/flyer',
  validate(policyIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const flyer = await policiesService.getPolicyFlyer(req.validatedParams.id);
    const absolutePath = resolveStoragePath(flyer.storagePath);

    try {
      await fs.access(absolutePath);
    } catch {
      throw new NotFoundError('The stored flyer could not be found.');
    }

    res.setHeader('Content-Type', flyer.mimeType || 'application/octet-stream');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.sendFile(absolutePath);
  }),
);
