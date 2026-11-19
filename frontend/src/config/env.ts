/**
 * Typed access to build-time environment variables.
 * Vite inlines `import.meta.env.*` at build time; parse once here so the rest of the
 * app never touches raw strings.
 */
export interface AppEnv {
  mode: string;
  isDev: boolean;
  engineDebug: boolean;
}

type RawEnv = Partial<Record<string, string | boolean | undefined>>;

const TRUE_VALUES = new Set(['true', '1', 'yes', 'on']);

export function parseBoolean(value: string | boolean | undefined, fallback = false): boolean {
  if (typeof value === 'boolean') return value;
  if (value === undefined || value.trim() === '') return fallback;
  return TRUE_VALUES.has(value.trim().toLowerCase());
}

export function parseEnv(raw: RawEnv): AppEnv {
  const mode = typeof raw.MODE === 'string' ? raw.MODE : 'production';
  return {
    mode,
    isDev: raw.DEV === true,
    engineDebug: parseBoolean(raw.VITE_ENGINE_DEBUG),
  };
}

export const env: AppEnv = parseEnv(import.meta.env);
