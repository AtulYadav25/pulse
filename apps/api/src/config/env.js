import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// An empty value in .env (e.g. "ALERT_WEBHOOK_URL=") should count as "not set".
const emptyToUndefined = (value) => (value === '' ? undefined : value);

const envSchema = z.object({
  // Defaults to production so a deployment that forgets NODE_ENV never shows stack traces.
  // Local development sets NODE_ENV=development in .env.
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGODB_URI: z.string().min(1, 'is required'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('1d'),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  EVAL_INTERVAL_MS: z.coerce.number().int().min(1000).default(10000),
  STALE_AFTER_SECONDS: z.coerce.number().int().min(1).default(60),
  ALERT_WEBHOOK_URL: z.preprocess(emptyToUndefined, z.url().optional()),
  // Register and login requests allowed per IP per minute.
  AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(10),
  // How many reverse proxies (e.g. Nginx) sit in front of the API. 0 = none: the client IP is
  // the connection's address. Behind one Nginx, set 1 so Express reads the real client IP
  // from X-Forwarded-For; otherwise every visitor looks like 127.0.0.1 and shares one
  // rate-limit budget. Never set it higher than the real number of proxies: the extra
  // X-Forwarded-For entries would come from the client and could be faked.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
});

/**
 * Validates environment variables and returns a typed config object.
 * Throws an Error listing every problem. Messages name the variable, never its value.
 */
export function parseEnv(env) {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
  }
  return result.data;
}

// apps/api/.env, found relative to this file so it works from any working directory.
const envFilePath = fileURLToPath(new URL('../../.env', import.meta.url));

// Tests set their own variables (vitest.config.js) and must not read a developer's .env.
if (process.env.NODE_ENV !== 'test' && existsSync(envFilePath)) {
  process.loadEnvFile(envFilePath);
}

function loadConfig() {
  try {
    return parseEnv(process.env);
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

export const config = loadConfig();
