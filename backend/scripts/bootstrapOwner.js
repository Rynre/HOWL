const crypto = require('crypto');
const prisma = require('../prisma');

const BOOTSTRAP_NAME = 'Bootstrap Owner';
const BOOTSTRAP_EMAIL = 'owner@local.test';
const BOOTSTRAP_USERNAME = 'bootstrap.owner';

function readPassword() {
  const password = String(process.env.BOOTSTRAP_PASSWORD || '');
  if (password.length < 8) {
    throw new Error('BOOTSTRAP_PASSWORD must contain at least 8 characters');
  }
  if (password.length > 128) {
    throw new Error('BOOTSTRAP_PASSWORD must contain at most 128 characters');
  }
  return password;
}

function requireEnvironment() {
  const required = [
    'DATABASE_URL',
    'BETTER_AUTH_SECRET',
    'BETTER_AUTH_URL',
    'APP_URL',
    'RESEND_API_KEY',
    'EMAIL_FROM',
  ];
  const missing = required.filter((name) => !String(process.env[name] || '').trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (!String(process.env.TRUSTED_ORIGINS || '').trim()) {
    process.env.TRUSTED_ORIGINS = process.env.APP_URL;
  }
}

function cookiePairSetCookie(cookieHeaders) {
  const pairs = [];
  for (const header of cookieHeaders) {
    const pair = String(header).split(';')[0];
    if (!pair.includes('=')) continue;
    pairs.push(pair);
  }
  return pairs;
}

async function revokeBootstrapSession(auth, signUpResponse) {
  let cookieHeaders = [];
  if (typeof signUpResponse.headers.getSetCookie === 'function') {
    cookieHeaders = signUpResponse.headers.getSetCookie();
  } else {
    const header = signUpResponse.headers.get('set-cookie');
    if (header) cookieHeaders = [header];
  }

  const pairs = cookiePairSetCookie(cookieHeaders);
  if (!pairs.length) return false;

  const betterAuthUrl = String(process.env.BETTER_AUTH_URL).replace(/\/$/, '');
  const origin = String(process.env.APP_URL).replace(/\/$/, '');
  const signOutRequest = new Request(`${betterAuthUrl}/api/auth/sign-out`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      origin,
      host: new URL(betterAuthUrl).host,
      cookie: pairs.join('; '),
    },
    body: '{}',
  });

  const signOutResponse = await auth.handler(signOutRequest);
  return signOutResponse.status >= 200 && signOutResponse.status < 300;
}

async function ensureOwnerAlias(userId, email) {
  const existingByUsername = await prisma.loginAlias.findUnique({
    where: { username: BOOTSTRAP_USERNAME },
  });

  if (existingByUsername && existingByUsername.email !== email) {
    throw new Error(
      `LoginAlias "${BOOTSTRAP_USERNAME}" is assigned to another email`
    );
  }

  if (existingByUsername) {
    return prisma.loginAlias.update({
      where: { id: existingByUsername.id },
      data: {
        email,
        display_name: BOOTSTRAP_NAME,
        active: true,
      },
    });
  }

  const existingByEmail = await prisma.loginAlias.findFirst({
    where: { email },
  });

  if (existingByEmail) {
    return prisma.loginAlias.update({
      where: { id: existingByEmail.id },
      data: {
        username: BOOTSTRAP_USERNAME,
        display_name: BOOTSTRAP_NAME,
        active: true,
      },
    });
  }

  return prisma.loginAlias.create({
    data: {
      id: crypto.randomUUID(),
      username: BOOTSTRAP_USERNAME,
      email,
      display_name: BOOTSTRAP_NAME,
      active: true,
    },
  });
}

async function provisionExistingOwner(existing) {
  const owner = await prisma.user.update({
    where: { id: existing.id },
    data: {
      name: BOOTSTRAP_NAME,
      emailVerified: true,
      disabled: false,
      role: 'owner',
      display_role: null,
      custom_role_id: null,
    },
  });

  const credential = await prisma.account.findFirst({
    where: {
      userId: owner.id,
      providerId: 'credential',
      accountId: owner.id,
    },
  });

  if (!credential?.password) {
    throw new Error(
      'Existing owner has no Better Auth credential account. Run the one-time bootstrap sign-up before rerunning this script.'
    );
  }

  await ensureOwnerAlias(owner.id, owner.email);

  return {
    owner,
    credentialCreated: false,
    sessionCreated: false,
  };
}

async function provisionNewOwner(auth) {
  const password = readPassword();
  const betterAuthUrl = String(process.env.BETTER_AUTH_URL).replace(/\/$/, '');
  const origin = String(process.env.APP_URL).replace(/\/$/, '');

  const signUpRequest = new Request(
    `${betterAuthUrl}/api/auth/sign-up/email`,
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        origin,
        host: new URL(betterAuthUrl).host,
      },
      body: JSON.stringify({
        name: BOOTSTRAP_NAME,
        email: BOOTSTRAP_EMAIL,
        password,
      }),
    }
  );

  const signUpResponse = await auth.handler(signUpRequest);
  const body = await signUpResponse.json().catch(() => ({}));

  if (signUpResponse.status < 200 || signUpResponse.status >= 300) {
    throw new Error(
      body.message ||
      body.error?.message ||
      `Better Auth sign-up failed with status ${signUpResponse.status}`
    );
  }

  const owner = await prisma.user.findUnique({
    where: { email: BOOTSTRAP_EMAIL },
  });

  if (!owner) {
    throw new Error('Better Auth sign-up succeeded but app_user was not created');
  }

  const updatedOwner = await prisma.user.update({
    where: { id: owner.id },
    data: {
      name: BOOTSTRAP_NAME,
      emailVerified: true,
      disabled: false,
      role: 'owner',
      display_role: null,
      custom_role_id: null,
    },
  });

  const credential = await prisma.account.findFirst({
    where: {
      userId: updatedOwner.id,
      providerId: 'credential',
      accountId: updatedOwner.id,
    },
  });

  if (!credential?.password) {
    throw new Error('Better Auth did not create the expected credential account');
  }

  await ensureOwnerAlias(updatedOwner.id, updatedOwner.email);

  const sessionRevoked = await revokeBootstrapSession(auth, signUpResponse);

  return {
    owner: updatedOwner,
    credentialCreated: true,
    sessionCreated: true,
    sessionRevoked,
  };
}

async function main() {
  requireEnvironment();

  process.env.BOOTSTRAP_AUTH_ENABLED = 'true';
  const { getAuth } = require('../auth');
  const auth = await getAuth();

  const existing = await prisma.user.findUnique({
    where: { email: BOOTSTRAP_EMAIL },
  });

  const result = existing
    ? await provisionExistingOwner(existing)
    : await provisionNewOwner(auth);

  const [staffProfile, loginGuard] = await Promise.all([
    prisma.staffProfile.findFirst({
      where: { user_id: result.owner.id },
    }),
    prisma.loginGuard.findFirst({
      where: { username: BOOTSTRAP_USERNAME },
    }),
  ]);

  console.log(JSON.stringify({
    status: 'ok',
    name: result.owner.name,
    email: result.owner.email,
    username: BOOTSTRAP_USERNAME,
    role: result.owner.role,
    disabled: result.owner.disabled,
    emailVerified: result.owner.emailVerified,
    credentialCreated: result.credentialCreated,
    sessionCreated: Boolean(result.sessionCreated),
    sessionRevoked: Boolean(result.sessionRevoked),
    staffProfileCreated: Boolean(staffProfile),
    loginGuardCreated: Boolean(loginGuard),
  }, null, 2));
}

main()
  .catch((error) => {
    console.error('BOOTSTRAP OWNER FAILED');
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
