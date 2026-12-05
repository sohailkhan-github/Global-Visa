import { Router } from 'express';
import { adminOnly, authenticate } from '../../middleware/auth.js';
import { uploadLimiter } from '../../middleware/rateLimit.js';
import { uploadFlyer } from '../../middleware/upload.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import {
  adminListPoliciesQuerySchema,
  createPolicySchema,
  policyIdParamSchema,
  updatePolicySchema,
} from './policies.schemas.js';
import * as policiesService from './policies.service.js';

/** Mounted at /api/admin/policies — admin role only. */
export const adminPoliciesRouter = Router();

adminPoliciesRouter.use(authenticate);
adminPoliciesRouter.use(adminOnly);

adminPoliciesRouter.get(
  '/',
  validate(adminListPoliciesQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { search, country, active, limit } = req.validatedQuery;
    const policies = await policiesService.adminListPolicies({
      search,
      country,
      active: active === undefined ? undefined : active === 'true',
      limit,
    });
    res.json({ policies });
  }),
);

adminPoliciesRouter.post(
  '/',
  validate(createPolicySchema),
  asyncHandler(async (req, res) => {
    const policy = await policiesService.createPolicy(req.body, req.user.id);
    res.status(201).json({ policy });
  }),
);

adminPoliciesRouter.get(
  '/:id',
  validate(policyIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const policy = await policiesService.adminGetPolicy(req.validatedParams.id);
    res.json({ policy });
  }),
);

adminPoliciesRouter.patch(
  '/:id',
  validate(policyIdParamSchema, 'params'),
  validate(updatePolicySchema),
  asyncHandler(async (req, res) => {
    const policy = await policiesService.updatePolicy(req.validatedParams.id, req.body);
    res.json({ policy });
  }),
);

adminPoliciesRouter.post(
  '/:id/flyer',
  validate(policyIdParamSchema, 'params'),
  uploadLimiter,
  uploadFlyer,
  asyncHandler(async (req, res) => {
    const policy = await policiesService.setPolicyFlyer(
      req.validatedParams.id,
      req.file,
    );
    res.status(201).json({ policy });
  }),
);

adminPoliciesRouter.delete(
  '/:id/flyer',
  validate(policyIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const policy = await policiesService.removePolicyFlyer(req.validatedParams.id);
    res.json({ policy });
  }),
);
