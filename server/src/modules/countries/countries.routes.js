import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { listCountriesQuerySchema } from './countries.schemas.js';
import * as countriesService from './countries.service.js';

export const countriesRouter = Router();

countriesRouter.get(
  '/',
  validate(listCountriesQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const { active, hasPolicies, search, region } = req.validatedQuery;
    const countries = await countriesService.listCountries({
      active: active === undefined ? true : active === 'true',
      hasPolicies: hasPolicies === 'true',
      search,
      region,
    });
    res.json({ countries });
  }),
);
