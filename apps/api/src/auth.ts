import { betterAuth } from 'better-auth';
import type { Context, Next } from 'hono';
import { z } from 'zod';
import type { OrgRole } from './db/schema';

export const AuthEnvSchema = z.object({
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 characters.'),
  APP_URL: z.string().url('APP_URL must be a valid URL.'),
  GITHUB_CLIENT_ID: z.string().min(1, 'GITHUB_CLIENT_ID is required.'),
  GITHUB_CLIENT_SECRET: z.string().min(1, 'GITHUB_CLIENT_SECRET is required.'),
  GOOGLE_CLIENT_ID: z.string().min(1, 'GOOGLE_CLIENT_ID is required.'),
  GOOGLE_CLIENT_SECRET: z.string().min(1, 'GOOGLE_CLIENT_SECRET is required.'),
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
        .map((o) => o.trim())
        .filter((o) => o.length > 0 && o !== '*')
    : [new URL(env.APP_URL).origin];

  return {
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.APP_URL,
    trustedOrigins,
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
 * Checks request Origin against an explicit allow-list (never wildcard `*` on auth routes).
 */
export function resolveAllowedCorsOrigin(
  requestOrigin: string | null,
  allowedOrigins: readonly string[],
): string | null {
  if (!requestOrigin) return null;
  const trimmed = requestOrigin.trim();
  if (!trimmed || trimmed === '*') return null;
  return allowedOrigins.includes(trimmed) ? trimmed : null;
}

export interface SessionMiddlewareOptions {
  resolveSession: SessionResolver;
  allowedRoles?: readonly OrgRole[];
  allowedOrigins?: readonly string[];
}

export function getSessionOrgContext(options: SessionMiddlewareOptions) {
  return async (c: Context, next: Next) => {
    const allowedOrigin = resolveAllowedCorsOrigin(
      c.req.header('origin') ?? null,
      options.allowedOrigins ?? [],
    );
    if (allowedOrigin) {
      c.header('access-control-allow-origin', allowedOrigin);
      c.header('access-control-allow-credentials', 'true');
      c.header('vary', 'Origin');
    }

    const session = await options.resolveSession(c.req.raw);
    if (!session || !session.userId || !session.orgId) {
      return c.json({ error: 'Authentication required.', code: 'unauthorized' }, 401);
    }

    if (options.allowedRoles && !options.allowedRoles.includes(session.role)) {
      return c.json(
        { error: 'Insufficient organization role for this action.', code: 'forbidden' },
        403,
      );
    }

    c.set('sessionOrg', session);
    await next();
  };
}
