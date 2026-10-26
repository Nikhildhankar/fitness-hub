import pino from 'pino';
import pinoHttp from 'pino-http';
import { config } from '../config/env.js';

const SENSITIVE_FIELDS = [
  'password',
  'token',
  'secret',
  'dob',
  'dateOfBirth',
  'injury',
  'injuryNotes',
  'diagnosis',
  'symptoms',
  'photo',
  'photoData',
  'prompt'
];

export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'req.body',
  ...SENSITIVE_FIELDS,
  ...SENSITIVE_FIELDS.map((f) => `*.${f}`)
];

export const createLogger = (destination) => {
  return pino(
    {
      level: config.LOG_LEVEL || 'info',
      redact: {
        paths: REDACT_PATHS,
        censor: '[REDACTED]'
      },
      serializers: {
        err: pino.stdSerializers.err,
        req: (req) => ({
          id: req.id,
          method: req.method,
          url: req.url,
          query: req.query,
          params: req.params,
          headers: req.headers,
          body: req.body,
          remoteAddress: req.remoteAddress
        }),
        res: pino.stdSerializers.res
      }
    },
    destination
  );
};

export const logger = createLogger();

export const httpLogger = pinoHttp({
  logger,
  genReqId: (req) => req.headers['x-request-id'] || crypto.randomUUID(),
  customLogLevel: (_req, res, err) => {
    if (res.statusCode >= 500 || err) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  }
});
