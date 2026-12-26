import { betterAuth } from 'better-auth';
import type { Context, Next } from 'hono';
import { z } from 'zod';
import type { OrgRole } from './db/schema';
import { TenantIsolationError, assertValidOrgId } from './db/tenant-repo';

const VALID_ORG_ROLES: ReadonlySet<string> = new Set<OrgRole>([
  'owner',
  'admin',
  'member',
  'viewer',
]);

const MUTATING_METHODS: ReadonlySet<string> = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function parseStrictOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('*')) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.username || parsed.password) return null;
    if (trimmed !== parsed.origin) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

export const AuthEnvSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string()
    .trim()
    .min(32, 'BETTER_AUTH_SECRET must be at least 32 non-whitespace characters.'),
  APP_URL: z
    .string()
    .trim()
    .url('APP_URL must be a valid URL.')
    .refine((value) => {
      try {
        const protocol = new URL(value).protocol;
        return protocol === 'https:' || protocol === 'http:';
      } catch {
        return false;
      }
    }, 'APP_URL must use https:// or http://.'),
  GITHUB_CLIENT_ID: z.string().trim().min(1, 'GITHUB_CLIENT_ID is required.'),
  GITHUB_CLIENT_SECRET: z.string().trim().min(1, 'GITHUB_CLIENT_SECRET is required.'),
  GOOGLE_CLIENT_ID: z.string().trim().min(1, 'GOOGLE_CLIENT_ID is required.'),
  GOOGLE_CLIENT_SECRET: z.string().trim().min(1, 'GOOGLE_CLIENT_SECRET is required.'),
  ALLOWED_ORIGINS: z.string().optional(),
});

export type ValidatedAuthEnv = z.infer<typeof AuthEnvSchema>;

export function validateAuthEnv(rawEnv: Record<string, string | undefined>): ValidatedAuthEnv {
  return AuthEnvSchema.parse(rawEnv);
}

/**
 * Configures Better Auth with GitHub & Google OAuth as primary 1-click sign-in
 * (email/password disabled so launch traffic stays off Resend's 100/day free cap).
 */
export function createAuthConfig(rawEnv: Record<string, string | undefined>) {
  const env = validateAuthEnv(rawEnv);
  const trustedOrigins = env.ALLOWED_ORIGINS
    ? env.ALLOWED_ORIGINS.split(',')
        .map((o) => parseStrictOrigin(o))
        .filter((o): o is string => o !== null)
    : [new URL(env.APP_URL).origin];

  if (trustedOrigins.length === 0) {
    throw new Error('ALLOWED_ORIGINS must contain at least one explicit valid http(s) origin.');
  }

  return {
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.APP_URL,
    trustedOrigins: [...new Set(trustedOrigins)],
    emailAndPassword: { enabled: false },
    socialProviders: {
      github: {
        clientId: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
      },
      google: {
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
      },
    },
    advanced: {
      useSecureCookies: env.APP_URL.startsWith('https://'),
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 300 },
    },
  };
}

export function createBetterAuthInstance(rawEnv: Record<string, string | undefined>) {
  return betterAuth(createAuthConfig(rawEnv));
}

export interface SessionOrgContext {
  userId: string;
  orgId: string;
  role: OrgRole;
  email: string;
}

export type SessionResolver = (request: Request) => Promise<SessionOrgContext | null>;

/**
 * Checks request Origin against an explicit normalized origin allow-list
 * (never wildcard `*` or substring matching on auth routes).
 */
export function resolveAllowedCorsOrigin(
  requestOrigin: string | null,
  allowedOrigins: readonly string[],
): string | null {
  if (!requestOrigin) return null;
  const normalized = parseStrictOrigin(requestOrigin);
  if (!normalized) return null;
  const normalizedAllowList = allowedOrigins
    .map((entry) => parseStrictOrigin(entry))
    .filter((entry): entry is string => entry !== null);
  return normalizedAllowList.includes(normalized) ? normalized : null;
}

export interface SessionMiddlewareOptions {
  resolveSession: SessionResolver;
  allowedRoles?: readonly OrgRole[];
  allowedOrigins?: readonly string[];
}

export function getSessionOrgContext(options: SessionMiddlewareOptions) {
  return async (c: Context, next: Next) => {
    const rawOrigin = c.req.header('origin') ?? null;
    const allowedOrigin = resolveAllowedCorsOrigin(rawOrigin, options.allowedOrigins ?? []);
    if (allowedOrigin) {
      c.header('access-control-allow-origin', allowedOrigin);
      c.header('access-control-allow-credentials', 'true');
      c.header('vary', 'Origin');
    } else if (rawOrigin) {
      c.header('vary', 'Origin');
    }

    if (c.req.method === 'OPTIONS') {
      if (rawOrigin && !allowedOrigin) {
        return c.json({ error: 'Origin is not allowed.', code: 'forbidden_origin' }, 403);
      }
      if (allowedOrigin) {
        c.header('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        c.header(
          'access-control-allow-headers',
          'Content-Type, Authorization, X-Requested-With',
        );
        c.header('access-control-max-age', '600');
      }
      return c.body(null, 204);
    }

    if (MUTATING_METHODS.has(c.req.method.toUpperCase()) && rawOrigin && !allowedOrigin) {
      return c.json(
        { error: 'Cross-origin state-changing request denied.', code: 'forbidden_origin' },
        403,
      );
    }

    const session = await options.resolveSession(c.req.raw);
    if (!session || typeof session.userId !== 'string' || !session.userId.trim()) {
      return c.json({ error: 'Authentication required.', code: 'unauthorized' }, 401);
    }

    let validOrgId: string;
    try {
      validOrgId = assertValidOrgId(session.orgId);
    } catch (err) {
      if (err instanceof TenantIsolationError) {
        return c.json({ error: 'Authentication required.', code: 'unauthorized' }, 401);
      }
      throw err;
    }

    if (typeof session.role !== 'string' || !VALID_ORG_ROLES.has(session.role)) {
      return c.json({ error: 'Authentication required.', code: 'unauthorized' }, 401);
    }

    if (options.allowedRoles && !options.allowedRoles.includes(session.role)) {
      return c.json(
        { error: 'Insufficient organization role for this action.', code: 'forbidden' },
        403,
      );
    }

    c.set('sessionOrg', {
      ...session,
      orgId: validOrgId,
    });
    await next();
  };
}
