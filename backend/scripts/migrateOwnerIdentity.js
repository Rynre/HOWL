const prisma = require('../prisma');

const OWNER_ID = 'C7cFBsx5dAlxs8l7k7golmVsHP4fdVjc';
const OLD_EMAIL = 'owner@local.test';
const OLD_USERNAME = 'bootstrap.owner';
const NEW_EMAIL = 'rainy.ryan.rai@gmail.com';
const NEW_USERNAME = 'rain';

async function main() {
  const result = await prisma.$transaction(async (tx) => {
    const owner = await tx.user.findUnique({
      where: { id: OWNER_ID },
      include: {
        accounts: {
          where: {
            providerId: 'credential',
            accountId: OWNER_ID,
          },
        },
        sessions: true,
        staffProfiles: true,
      },
    });

    if (!owner) {
      throw new Error('The existing bootstrap owner account was not found');
    }
    if (owner.role !== 'owner') {
      throw new Error('The existing account is not an owner');
    }
    if (owner.accounts.length !== 1) {
      throw new Error('The existing owner must have exactly one credential Account');
    }
    if (!owner.accounts[0].password) {
      throw new Error('The existing owner credential Account has no password hash');
    }

    const targetEmailOwner = await tx.user.findUnique({
      where: { email: NEW_EMAIL },
    });
    if (targetEmailOwner && targetEmailOwner.id !== OWNER_ID) {
      throw new Error('The target email already belongs to another app_user');
    }

    const targetAlias = await tx.loginAlias.findUnique({
      where: { username: NEW_USERNAME },
    });
    if (targetAlias && targetAlias.email !== NEW_EMAIL) {
      throw new Error('The target username belongs to another email');
    }

    const oldAlias = await tx.loginAlias.findFirst({
      where: {
        OR: [
          { username: OLD_USERNAME },
          { email: OLD_EMAIL },
        ],
      },
    });

    const updatedOwner = await tx.user.update({
      where: { id: OWNER_ID },
      data: {
        email: NEW_EMAIL,
        emailVerified: true,
        disabled: false,
        role: 'owner',
      },
    });

    let updatedAlias;
    if (oldAlias) {
      updatedAlias = await tx.loginAlias.update({
        where: { id: oldAlias.id },
        data: {
          username: NEW_USERNAME,
          email: NEW_EMAIL,
          active: true,
          display_name: oldAlias.display_name || updatedOwner.name,
        },
      });
    } else {
      updatedAlias = await tx.loginAlias.create({
        data: {
          id: crypto.randomUUID(),
          username: NEW_USERNAME,
          email: NEW_EMAIL,
          display_name: updatedOwner.name,
          active: true,
        },
      });
    }

    await tx.verification.deleteMany({
      where: {
        OR: [
          { identifier: { contains: OLD_EMAIL } },
          { value: OWNER_ID },
        ],
      },
    });

    const sessionCount = await tx.session.deleteMany({
      where: { userId: OWNER_ID },
    });

    return {
      owner: updatedOwner,
      credential: owner.accounts[0],
      alias: updatedAlias,
      sessionCount: sessionCount.count,
      staffProfileCount: owner.staffProfiles.length,
    };
  });

  console.log(JSON.stringify({
    status: 'ok',
    ownerId: result.owner.id,
    email: result.owner.email,
    username: result.alias.username,
    role: result.owner.role,
    emailVerified: result.owner.emailVerified,
    disabled: result.owner.disabled,
    credentialPreserved: Boolean(result.credential),
    passwordHashPreserved: Boolean(result.credential.password),
    sessionsRevoked: result.sessionCount,
    staffProfileCount: result.staffProfileCount,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error('OWNER IDENTITY MIGRATION FAILED');
    console.error(error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
