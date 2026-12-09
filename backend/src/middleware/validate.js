import { badRequest } from '../utils/errors.js';

export function validateBody(schema) {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => ({
        field: i.path.join('.'),
        issue: i.message,
      }));
      return next(badRequest('Request validation failed', details));
    }
    req.body = parsed.data;
    return next();
  };
}
