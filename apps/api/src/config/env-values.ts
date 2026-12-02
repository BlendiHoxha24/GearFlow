/**
 * Cleans up environment values pasted into hosting dashboards. Common slips:
 *  - surrounding quotes:          "postgresql://…"  or  'postgresql://…'
 *  - the key pasted with the value:  DATABASE_URL=postgresql://…
 *  - surrounding whitespace or a trailing newline
 *  - Neon's "psql" snippet instead of the URL:  psql 'postgresql://…'
 * Values are only trimmed and unwrapped, never otherwise changed, and never logged.
 */
export function cleanEnvValue(key: string, raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  let value = raw.trim();

  const prefix = `${key}=`;
  if (value.startsWith(prefix)) value = value.slice(prefix.length).trim();

  if (key === 'DATABASE_URL' && /^psql\s/i.test(value)) {
    const url = /postgres(?:ql)?:\/\/[^\s'"]+/.exec(value);
    if (url) value = url[0];
  }

  while (value.length >= 2 && /^(['"]).*\1$/s.test(value)) value = value.slice(1, -1).trim();
  return value;
}

/** Applies cleanEnvValue to every entry. */
export function cleanEnv(env: Record<string, string | undefined>): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(env).map(([key, value]) => [key, cleanEnvValue(key, value)]));
}

/**
 * Render sets RENDER=true on its services but doesn't set NODE_ENV. Without this,
 * a missing NODE_ENV would quietly run the API in development mode there.
 */
export function defaultNodeEnv(env: Record<string, string | undefined>): string | undefined {
  if (env.NODE_ENV) return env.NODE_ENV;
  return env.RENDER === 'true' ? 'production' : undefined;
}
