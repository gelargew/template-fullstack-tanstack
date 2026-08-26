type Level = 'debug' | 'info' | 'warn' | 'error'
type Fields = Record<string, unknown>

const isProd = process.env.NODE_ENV === 'production'
const enabled: Record<Level, boolean> = {
  debug: !isProd,
  info: true,
  warn: true,
  error: true,
}

/**
 * Structured JSON in production (so log aggregators can parse it), readable
 * lines in dev. Deliberately dependency-free — swap in pino the day you need
 * transports or sampling.
 */
function log(level: Level, message: string, fields?: Fields) {
  if (!enabled[level]) return
  const sink = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log

  if (isProd) {
    sink(JSON.stringify({ level, message, ...fields, time: new Date().toISOString() }))
    return
  }

  const suffix = fields
    ? Object.entries(fields)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
        .join(' ')
    : ''
  sink(`[${level}] ${message}${suffix ? ` ${suffix}` : ''}`)
}

export const logger = {
  debug: (message: string, fields?: Fields) => log('debug', message, fields),
  info: (message: string, fields?: Fields) => log('info', message, fields),
  warn: (message: string, fields?: Fields) => log('warn', message, fields),
  error: (message: string, fields?: Fields) => log('error', message, fields),
}
