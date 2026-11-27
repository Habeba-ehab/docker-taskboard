const REQUIRED_VARS = [
  'NODE_ENV',
  'PORT',
  'LOG_LEVEL',
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
];

const VALID_NODE_ENVS = new Set(['development', 'test', 'production']);
const VALID_LOG_LEVELS = new Set(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']);

function parsePort(value, name) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 65535) {
    throw new Error(`Invalid ${name}: must be an integer between 1 and 65535`);
  }
  return num;
}

export function loadConfig(env = process.env) {
  const missing = REQUIRED_VARS.filter((key) => {
    const val = env[key];
    return val === undefined || val === '';
  });

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  const nodeEnv = env.NODE_ENV;
  if (!VALID_NODE_ENVS.has(nodeEnv)) {
    throw new Error(`Invalid NODE_ENV: must be one of ${Array.from(VALID_NODE_ENVS).join(', ')}`);
  }

  const logLevel = env.LOG_LEVEL;
  if (!VALID_LOG_LEVELS.has(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: must be one of ${Array.from(VALID_LOG_LEVELS).join(', ')}`);
  }

  return {
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: parsePort(env.PORT, 'PORT'),
    logLevel,
    db: {
      host: env.DB_HOST,
      port: parsePort(env.DB_PORT, 'DB_PORT'),
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
    },
  };
}

