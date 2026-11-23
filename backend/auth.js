const prisma = require('./prisma');
const { sendPasswordResetEmail } = require('./services/passwordResetEmail');

let authPromise;
let authHandlerPromise;

function requireEnvironment() {
  const required = [
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_URL',
    'APP_URL',
    'TRUSTED_ORIGINS',
    'RESEND_API_KEY',
    'EMAIL_FROM',
  ];

  const missing = required.filter((name) => !String(process.env[name] || '').trim());
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (String(process.env.BETTER_AUTH_SECRET).length < 32) {
    throw new Error('BETTER_AUTH_SECRET must contain at least 32 characters');
  }

  const parseUrl = (name) => {
    try {
      return new URL(process.env[name]).origin;
    } catch {
      throw new Error(`${name} must be an absolute HTTP(S) URL`);
    }
  };

  const appUrl = parseUrl('APP_URL');
  const betterAuthUrl = parseUrl('BETTER_AUTH_URL');

  const trustedOrigins = String(process.env.TRUSTED_ORIGINS)
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map((origin) => {
      try {
        return new URL(origin).origin;
      } catch {
        throw new Error(`TRUSTED_ORIGINS contains an invalid URL: ${origin}`);
      }
    });

  if (!trustedOrigins.length) {
    throw new Error('TRUSTED_ORIGINS must contain at least one origin');
  }

  const sameSite = String(process.env.AUTH_COOKIE_SAME_SITE || 'lax').toLowerCase();
  if (!['lax', 'strict', 'none'].includes(sameSite)) {
    throw new Error('AUTH_COOKIE_SAME_SITE must be lax, strict, or none');
  }

  if (sameSite === 'none' && process.env.NODE_ENV !== 'production') {
    throw new Error('AUTH_COOKIE_SAME_SITE=none requires NODE_ENV=production');
  }

  return {
    appUrl,
    betterAuthUrl,
    trustedOrigins,
    sameSite,
  };
}

async function createAuth() {
  if (authPromise) return authPromise;

  authPromise = (async () => {
    const env = requireEnvironment();
    const [{ betterAuth }, { prismaAdapter }, { toNodeHandler, fromNodeHeaders }] =
      await Promise.all([
        import('better-auth'),
        import('better-auth/adapters/prisma'),
        import('better-auth/node'),
      ]);

    const isProduction = process.env.NODE_ENV === 'production';
    const secureCookie = process.env.AUTH_COOKIE_SECURE
      ? process.env.AUTH_COOKIE_SECURE.toLowerCase() === 'true'
      : isProduction;

    if (env.sameSite === 'none' && !secureCookie) {
      throw new Error('Cross-site session cookies require secure cookies');
    }

    const auth = betterAuth({
      appName: 'HOWL',
      baseURL: env.betterAuthUrl,
      basePath: '/api/auth',
      secret: process.env.BETTER_AUTH_SECRET,
      trustedOrigins: env.trustedOrigins,
      database: prismaAdapter(prisma, {
        provider: 'postgresql',
        transaction: true,
      }),
      emailAndPassword: {
        enabled: true,
        disableSignUp: process.env.BOOTSTRAP_AUTH_ENABLED !== 'true',
        requireEmailVerification: false,
        minPasswordLength: 8,
        maxPasswordLength: 128,
        resetPasswordTokenExpiresIn: 60 * 60,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: async ({ user, url }) => {
          await sendPasswordResetEmail({
            to: user.email,
            name: user.name,
            url,
          });
        },
        onPasswordReset: async () => {},
      },
      session: {
        expiresIn: 60 * 60 * 24 * 7,
        updateAge: 60 * 60 * 24,
        disableSessionRefresh: false,
      },
      advanced: {
        useSecureCookies: secureCookie,
        cookiePrefix: 'howl',
        defaultCookieAttributes: {
          httpOnly: true,
          secure: secureCookie,
          sameSite: env.sameSite,
          path: '/',
        },
        ...(process.env.AUTH_COOKIE_DOMAIN
          ? {
              crossSubDomainCookies: {
                enabled: true,
                domain: process.env.AUTH_COOKIE_DOMAIN,
              },
            }
          : {}),
      },
      rateLimit: {
        enabled: true,
        storage: 'memory',
      },
      plugins: [],
    });

    authHandlerPromise = Promise.resolve(toNodeHandler(auth));
    auth.__howlFromNodeHeaders = fromNodeHeaders;
    return auth;
  })();

  return authPromise;
}

async function getAuth() {
  return createAuth();
}

async function getAuthHandler() {
  await createAuth();
  return authHandlerPromise;
}

async function getSession(req) {
  const auth = await getAuth();
  const { fromNodeHeaders } = await import('better-auth/node');

  return auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
    query: {
      disableCookieCache: true,
    },
  });
}

module.exports = {
  getAuth,
  getAuthHandler,
  getSession,
  requireEnvironment,
};
