import { Router } from 'express';
import { authenticate, requirePermission, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError, UnprocessableError } from '../../utils/errors.js';
import {
  createTransitionSchema,
  updateStageSchema,
  workflowStatusParamSchema,
  workflowTransitionParamSchema,
} from './workflow.schemas.js';
import * as workflowService from '../../services/workflow.js';

/** Mounted at /api/admin/workflow. */
export const workflowRouter = Router();

workflowRouter.use(authenticate);
workflowRouter.use(staffOnly);

workflowRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json(await workflowService.getWorkflowConfig());
  }),
);

workflowRouter.get(
  '/next/:status',
  validate(workflowStatusParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const statuses = await workflowService.staffNextStatusesFor(req.validatedParams.status);
    res.json({ statuses });
  }),
);

workflowRouter.patch(
  '/stages/:status',
  requirePermission('workflow.manage'),
  validate(workflowStatusParamSchema, 'params'),
  validate(updateStageSchema),
  asyncHandler(async (req, res) => {
    const stage = await workflowService.updateWorkflowStage(
      req.validatedParams.status,
      req.body,
    );
    if (!stage) throw new NotFoundError('Workflow stage not found.');
    res.json({ stage });
  }),
);

workflowRouter.post(
  '/transitions',
  requirePermission('workflow.manage'),
  validate(createTransitionSchema),
  asyncHandler(async (req, res) => {
    if (req.body.fromStatus === req.body.toStatus) {
      throw new UnprocessableError('A transition must move to a different status.');
    }
    const transition = await workflowService.upsertWorkflowTransition(req.body);
    res.status(201).json({ transition });
  }),
);

workflowRouter.delete(
  '/transitions/:fromStatus/:toStatus',
  requirePermission('workflow.manage'),
  validate(workflowTransitionParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const transition = await workflowService.deleteWorkflowTransition(
      req.validatedParams.fromStatus,
      req.validatedParams.toStatus,
    );
    if (!transition) throw new NotFoundError('Transition not found.');
    res.json({ transition });
  }),
);
