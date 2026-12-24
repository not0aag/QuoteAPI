import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError, errorBody, type ErrorCode } from '../lib/errors.js';

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send(errorBody(error.code, error.message, error.details));
    }

    const status = error.statusCode ?? 500;
    if (error.validation) {
      return reply
        .code(400)
        .send(errorBody('VALIDATION_ERROR', 'Request validation failed.', error.validation));
    }

    if (status === 429) {
      return reply.code(429).send(errorBody('RATE_LIMITED', error.message));
    }

    const code: ErrorCode =
      status === 401
        ? 'UNAUTHORIZED'
        : status === 403
          ? 'FORBIDDEN'
          : status === 404
            ? 'NOT_FOUND'
            : status === 409
              ? 'CONFLICT'
              : status === 413
                ? 'PAYLOAD_TOO_LARGE'
                : 'INTERNAL_ERROR';

    if (status >= 500) {
      request.log.error({ err: error }, 'Unhandled error');
      return reply.code(500).send(errorBody('INTERNAL_ERROR', 'An unexpected error occurred.'));
    }

    return reply.code(status).send(errorBody(code, error.message));
  });
}
