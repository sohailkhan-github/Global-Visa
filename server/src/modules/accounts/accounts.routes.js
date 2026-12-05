import { Router } from 'express';
import { authenticate, requirePermission, staffOnly } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ForbiddenError } from '../../utils/errors.js';
import {
  accountIdParamSchema,
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from './accounts.schemas.js';
import * as accountsService from './accounts.service.js';

/** Mounted at /api/admin/accounts — user accounts & granular permissions. */
export const accountsRouter = Router();

accountsRouter.use(authenticate);
accountsRouter.use(staffOnly);

accountsRouter.get(
  '/permissions',
  asyncHandler(async (_req, res) => {
    res.json({ catalog: accountsService.PERMISSION_CATALOG });
  }),
);

accountsRouter.get(
  '/',
  requirePermission('users.manage'),
  validate(listAccountsQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const accounts = await accountsService.listAccounts(req.validatedQuery);
    res.json({ accounts });
  }),
);

accountsRouter.get(
  '/:id',
  requirePermission('users.manage'),
  validate(accountIdParamSchema, 'params'),
  asyncHandler(async (req, res) => {
    const account = await accountsService.getAccount(req.validatedParams.id);
    res.json({ account });
  }),
);

accountsRouter.post(
  '/',
  requirePermission('users.manage'),
  validate(createAccountSchema),
  asyncHandler(async (req, res) => {
    const account = await accountsService.createAccount(req.body);
    res.status(201).json({ account });
  }),
);

accountsRouter.patch(
  '/:id',
  requirePermission('users.manage'),
  validate(accountIdParamSchema, 'params'),
  validate(updateAccountSchema),
  asyncHandler(async (req, res) => {
    if (req.validatedParams.id === req.user.id && req.body.isActive === false) {
      throw new ForbiddenError('You cannot deactivate your own account.');
    }
    if (req.validatedParams.id === req.user.id && req.body.role && req.body.role !== 'admin') {
      throw new ForbiddenError('You cannot remove your own administrator role.');
    }
    const account = await accountsService.updateAccount(
      req.validatedParams.id,
      req.body,
    );
    res.json({ account });
  }),
);
