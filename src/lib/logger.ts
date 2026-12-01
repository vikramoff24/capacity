/**
 * Structured JSON logging: one object per line with level, msg, time, requestId, orgId and event fields.
 * The only module allowed to use `console`. Never log secrets: matching keys are redacted.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogFields = Record<string, unknown> & { requestId?: string; orgId?: string };

export interface Logger {
  debug: (msg: string, fields?: LogFields) => void;
  info: (msg: string, fields?: LogFields) => void;
  warn: (msg: string, fields?: LogFields) => void;
  error: (msg: string, fields?: LogFields) => void;
  child: (bound: LogFields) => Logger;
}

const SECRET_KEY = /token|password|secret|authorization/i;
export const REDACTED = '[redacted]';

const redactRecord = (record: object): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(record).map(([key, inner]) => [key, SECRET_KEY.test(key) ? REDACTED : redact(inner)]),
  );

/** Returns a copy of `value` with every secret-looking key replaced by "[redacted]". */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (value === null || typeof value !== 'object') return value;
  return redactRecord(value);
}

const write = (level: LogLevel, msg: string, fields: LogFields): void => {
  const line = JSON.stringify({ level, msg, time: new Date().toISOString(), ...redactRecord(fields) });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
};

const isProduction = (): boolean => process.env.NODE_ENV === 'production';

/** Creates a logger whose lines all carry the `bound` fields (e.g. requestId, orgId). */
export function createLogger(bound: LogFields = {}): Logger {
  const log =
    (level: LogLevel) =>
    (msg: string, fields: LogFields = {}) =>
      write(level, msg, { ...bound, ...fields });
  return {
    debug: (msg, fields) => {
      if (!isProduction()) log('debug')(msg, fields);
    },
    info: log('info'),
    warn: log('warn'),
    error: log('error'),
    child: (more) => createLogger({ ...bound, ...more }),
  };
}

export const logger = createLogger();
