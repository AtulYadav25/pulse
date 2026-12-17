import { badRequest } from '../utils/AppError.js';

const SOURCES = ['params', 'query', 'body'];

/**
 * Validates parts of the request with Zod schemas before the controller runs.
 *   router.post('/', validate({ body: createSchema }), controller)
 *
 * Every problem from every part is collected into one 400 response.
 * On success the parsed (cleaned, defaulted, coerced) values are stored:
 *   body   -> req.body
 *   query  -> req.validatedQuery   (Express 5 makes req.query read-only)
 *   params -> req.validatedParams
 */
export function validate(schemas) {
  return (req, res, next) => {
    const details = [];
    const parsed = {};

    for (const source of SOURCES) {
      const schema = schemas[source];
      if (!schema) continue;

      // req.body is undefined when a request has no JSON body.
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) {
        parsed[source] = result.data;
      } else {
        for (const issue of result.error.issues) {
          details.push({ path: [source, ...issue.path].join('.'), message: issue.message });
        }
      }
    }

    if (details.length > 0) {
      return next(badRequest('Request validation failed', details));
    }

    if ('body' in parsed) req.body = parsed.body;
    if ('query' in parsed) req.validatedQuery = parsed.query;
    if ('params' in parsed) req.validatedParams = parsed.params;
    next();
  };
}
