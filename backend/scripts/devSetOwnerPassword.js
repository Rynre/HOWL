// Development-only maintenance script.
// This script bypasses the public signup and reset-email flows.

const prisma = require('../prisma');
const { getAuth, requireEnvironment } = require('../auth');

const OWNER_ID = 'C7cFBsx5dAlxs8l7k7golmVsHP4fdVjc';
const OWNER_EMAIL = 'rainy.ryan.rai@gmail.com';
const OWNER_USERNAME = 'rain';
const DEVELOPMENT_PASSWORD = 'TempOwnerPassword123!';

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('This development-only script cannot run in production');
  }

  if (!process.env.BETTER_AUTH_SECRET) {
    throw new Error('BETTER_AUTH_SECRET is required to update the owner password');
  }
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3001';
  process.env.APP_URL ||= 'http://localhost:5173';
  process.env.TRUSTED_ORIGINS ||= process.env.APP_URL;
  process.env.RESEND_API_KEY ||= 're_test_local_development';
  process.env.EMAIL_FROM ||= 'HOWL Development <noreply@example.com>';

  const auth = await getAuth();
  const authContext = await auth.$context;

  const owner = await prisma.user.findUnique({
    where: { id: OWNER_ID },
  });
  if (!owner) {
    throw new Error('The existing owner account was not found');
  }
  if (owner.role !== 'owner') {
    throw new Error('The existing account is not an owner');
  }
  if (owner.email !== OWNER_EMAIL) {
    throw new Error('The owner email does not match the development target');
  }
  if (owner.disabled) {
    throw new Error('The owner account is disabled');
  }

  const alias = await prisma.loginAlias.findUnique({
    where: { username: OWNER_USERNAME },
  });
  if (!alias || alias.email !== OWNER_EMAIL || alias.active !== true) {
    throw new Error('The owner LoginAlias is missing or inconsistent');
  }

  const credential = await prisma.account.findFirst({
    where: {
      userId: OWNER_ID,
      providerId: 'credential',
      accountId: OWNER_ID,
    },
  });
  if (!credential) {
    throw new Error('The existing owner credential Account was not found');
  }

  const passwordHash = await authContext.password.hash(DEVELOPMENT_PASSWORD);

  await authContext.internalAdapter.updateAccount(credential.id, {
    password: passwordHash,
  });
  await authContext.internalAdapter.deleteUserSessions(OWNER_ID);

  console.log(JSON.stringify({
    status: 'ok',
    developmentOnly: true,
    ownerId: owner.id,
    email: owner.email,
    username: alias.username,
    role: owner.role,
    credentialAccountPreserved: true,
    userAccountPreserved: true,
    loginAliasPreserved: true,
    passwordHashUpdatedByBetterAuth: true,
    sessionsRevoked: true,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error('DEVELOPMENT OWNER PASSWORD UPDATE FAILED');
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
