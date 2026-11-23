const crypto = require('crypto');
const prisma = require('../prisma');
const { sendEmployeeInviteEmail, INVITATION_DAYS } = require('./employeeInviteEmail');

const ALLOWED_ROLES = new Set(['admin', 'owner', 'instructor']);
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function validateCreateInput(body) {
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 120) : '';
  const email = typeof body?.email === 'string'
    ? body.email.trim().toLowerCase().slice(0, 254)
    : '';
  const role = typeof body?.role === 'string' ? body.role.trim().toLowerCase() : '';

  if (!name) {
    const error = new Error('Name is required');
    error.status = 400;
    throw error;
  }
  if (!EMAIL_PATTERN.test(email)) {
    const error = new Error('A valid email address is required');
    error.status = 400;
    throw error;
  }
  if (!ALLOWED_ROLES.has(role)) {
    const error = new Error('Role must be instructor, admin, or owner');
    error.status = 400;
    throw error;
  }
  return { name, email, role };
}

function inviteExpiry() {
  return new Date(Date.now() + INVITATION_DAYS * 24 * 60 * 60 * 1000);
}

function setupUrl(token) {
  const appUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
  if (!appUrl) throw new Error('APP_URL is required');
  return `${appUrl}/invite?token=${encodeURIComponent(token)}`;
}

async function invalidateActiveInvites(email, tx = prisma) {
  const now = new Date();
  await tx.employeeInvite.updateMany({
    where: {
      email,
      used_at: null,
      expires_at: { gt: now },
    },
    data: {
      expires_at: now,
    },
  });
}

async function createInvitationRecord({ name, email, role, actor }) {
  return prisma.$transaction(async (tx) => {
    await invalidateActiveInvites(email, tx);

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = inviteExpiry();
    const invite = await tx.employeeInvite.create({
      data: {
        id: crypto.randomUUID(),
        token,
        email,
        full_name: name,
        role,
        expires_at: expiresAt,
        used_at: null,
        username: null,
        invited_by_name: actor.name || actor.email,
        created_by_id: actor.id,
      },
    });

    return { invite, token };
  });
}

async function sendInvitationEmail({ invite, token }) {
  await sendEmployeeInviteEmail({
    to: invite.email,
    name: invite.full_name,
    role: invite.role,
    setupUrl: setupUrl(token),
  });
}

async function createInvitation({ body, actor }) {
  const input = validateCreateInput(body);
  const { invite, token } = await createInvitationRecord({
    ...input,
    actor,
  });

  let emailSent = true;
  try {
    await sendInvitationEmail({ invite, token });
  } catch (error) {
    console.error('EMPLOYEE INVITATION EMAIL ERROR', error.message || error);
    emailSent = false;
  }

  return {
    invite,
    email_sent: emailSent,
  };
}

async function resendInvitation(inviteId, actor) {
  const existing = await prisma.employeeInvite.findUnique({
    where: { id: inviteId },
  });
  if (!existing) {
    const error = new Error('Invitation not found');
    error.status = 404;
    throw error;
  }
  if (existing.used_at) {
    const error = new Error('A used invitation cannot be resent');
    error.status = 409;
    throw error;
  }

  const result = await prisma.$transaction(async (tx) => {
    await invalidateActiveInvites(existing.email, tx);
    const token = crypto.randomBytes(32).toString('hex');
    const invite = await tx.employeeInvite.create({
      data: {
        id: crypto.randomUUID(),
        token,
        email: existing.email,
        full_name: existing.full_name,
        role: existing.role,
        expires_at: inviteExpiry(),
        used_at: null,
        username: null,
        invited_by_name: actor.name || actor.email,
        created_by_id: actor.id,
      },
    });
    return { invite, token };
  });

  let emailSent = true;
  try {
    await sendInvitationEmail(result);
  } catch (error) {
    console.error('EMPLOYEE INVITATION RESEND EMAIL ERROR', error.message || error);
    emailSent = false;
  }

  return {
    invite: result.invite,
    email_sent: emailSent,
  };
}

async function revokeInvitation(inviteId) {
  const existing = await prisma.employeeInvite.findUnique({
    where: { id: inviteId },
  });
  if (!existing) {
    const error = new Error('Invitation not found');
    error.status = 404;
    throw error;
  }
  if (existing.used_at) {
    const error = new Error('A used invitation cannot be revoked');
    error.status = 409;
    throw error;
  }

  return prisma.employeeInvite.update({
    where: { id: inviteId },
    data: { expires_at: new Date() },
  });
}

function invitationLookupState(invite) {
  if (!invite) return 'invalid';
  if (invite.used_at) return 'used';
  if (invite.expires_at <= new Date()) return 'expired';
  return 'valid';
}

async function lookupInvitation(token) {
  if (typeof token !== 'string' || token.length < 32 || token.length > 128) {
    return { state: 'invalid' };
  }
  const invite = await prisma.employeeInvite.findUnique({
    where: { token },
  });
  const state = invitationLookupState(invite);
  if (state === 'valid') {
    return {
      state,
      email: invite.email,
      full_name: invite.full_name || '',
      role: invite.role,
    };
  }
  return {
    state,
  };
}

async function prepareInvitationClaim(body) {
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  const email = typeof body?.email === 'string'
    ? body.email.trim().toLowerCase()
    : '';

  if (!token || !EMAIL_PATTERN.test(email)) {
    return { state: 'invalid' };
  }

  const invite = await prisma.employeeInvite.findUnique({
    where: { token },
  });
  if (!invite) return { state: 'invalid' };

  const state = invitationLookupState(invite);
  if (state !== 'valid') return { state };
  if (invite.email.toLowerCase() !== email) return { state: 'invalid' };

  return {
    state: 'valid',
    email: invite.email,
    full_name: invite.full_name || '',
    role: invite.role,
  };
}

async function completeInvitationClaim(body) {
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  const email = typeof body?.email === 'string'
    ? body.email.trim().toLowerCase()
    : '';
  const username = typeof body?.username === 'string'
    ? body.username.trim().toLowerCase()
    : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const confirmation = typeof body?.password_confirmation === 'string'
    ? body.password_confirmation
    : '';

  if (!token) {
    return { status: 'failed', message: 'Invitation token is required.' };
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { status: 'failed', message: 'Enter the invited email address.' };
  }
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    return { status: 'failed', message: 'Username must be 3–32 characters and use letters, numbers, dots, dashes, or underscores.' };
  }
  if (password.length < 8 || password.length > 128) {
    return { status: 'failed', message: 'Password must be between 8 and 128 characters.' };
  }
  if (password !== confirmation) {
    return { status: 'failed', message: 'Passwords do not match.' };
  }

  const invite = await prisma.employeeInvite.findUnique({
    where: { token },
  });
  if (!invite) {
    return { status: 'failed', message: 'This invitation is invalid.' };
  }

  const state = invitationLookupState(invite);
  if (state !== 'valid') {
    return { status: 'failed', message: `This invitation is ${state}.` };
  }
  if (invite.email.toLowerCase() !== email) {
    return { status: 'failed', message: 'The email does not match this invitation.' };
  }

  const [existingAlias, existingUser, existingInvite] = await Promise.all([
    prisma.loginAlias.findUnique({ where: { username } }),
    prisma.user.findUnique({ where: { email } }),
    prisma.employeeInvite.findFirst({
      where: {
        email,
        used_at: null,
        expires_at: { gt: new Date() },
      },
      orderBy: { created_date: 'desc' },
    }),
  ]);

  if (existingAlias) {
    return { status: 'failed', message: 'That username is already taken.' };
  }
  if (existingUser) {
    return { status: 'failed', message: 'An account already exists for this email.' };
  }
  if (!existingInvite || existingInvite.id !== invite.id) {
    return { status: 'failed', message: 'This invitation is no longer active.' };
  }

  const { getAuth } = require('../auth');
  const auth = await getAuth();
  const authContext = await auth.$context;
  const hashedPassword = await authContext.password.hash(password);
  const now = new Date();

  try {
    let user;

    await prisma.$transaction(async (tx) => {
      const claim = await tx.employeeInvite.findUnique({
        where: { id: invite.id },
      });
      if (!claim || claim.used_at || claim.expires_at <= now) {
        throw new Error('INVITE_NOT_CLAIMABLE');
      }

      const currentAlias = await tx.loginAlias.findUnique({
        where: { username },
      });
      if (currentAlias) throw new Error('USERNAME_TAKEN');

      const currentUser = await tx.user.findUnique({
        where: { email },
      });
      if (currentUser) throw new Error('ACCOUNT_EXISTS');

      user = await authContext.internalAdapter.createUser({
        id: crypto.randomUUID(),
        name: invite.full_name || email.split('@')[0],
        email,
        emailVerified: true,
        disabled: false,
      }, { method: 'email-password' });

      await tx.user.update({
        where: { id: user.id },
        data: {
          role: invite.role,
          disabled: false,
          emailVerified: true,
          name: invite.full_name || email.split('@')[0],
          display_role: null,
          custom_role_id: null,
        },
      });

      await authContext.internalAdapter.createAccount({
        id: crypto.randomUUID(),
        accountId: user.id,
        providerId: 'credential',
        userId: user.id,
        password: hashedPassword,
      });

      await tx.loginAlias.create({
        data: {
          id: crypto.randomUUID(),
          username,
          email,
          display_name: invite.full_name || user.name,
          active: true,
        },
      });

      if (['user', 'instructor'].includes(invite.role)) {
        await tx.staffProfile.create({
          data: {
            id: crypto.randomUUID(),
            full_name: invite.full_name || user.name,
            preferred_name: null,
            email,
            user_id: user.id,
            job_level: 'EmergencyMedicalResponseInstructor',
            employment_status: 'Full_Time',
            active: true,
          },
        });
      }

      await tx.employeeInvite.update({
        where: { id: invite.id },
        data: {
          used_at: now,
          username,
        },
      });
    });
  } catch (error) {
    if (user?.id) {
      await prisma.user.deleteMany({
        where: {
          id: user.id,
          email,
        },
      }).catch(() => {});
    }
    if (error.message === 'USERNAME_TAKEN') {
      return { status: 'failed', message: 'That username is already taken.' };
    }
    if (error.message === 'ACCOUNT_EXISTS') {
      return { status: 'failed', message: 'An account already exists for this email.' };
    }
    if (error.message === 'INVITE_NOT_CLAIMABLE') {
      return { status: 'failed', message: 'This invitation is no longer active.' };
    }
    console.error('INVITATION CLAIM ERROR', error);
    return { status: 'failed', message: 'Could not complete invitation setup.' };
  }

  return { status: 'ok' };
}

module.exports = {
  INVITATION_DAYS,
  validateCreateInput,
  createInvitation,
  resendInvitation,
  revokeInvitation,
  lookupInvitation,
  prepareInvitationClaim,
  completeInvitationClaim,
};
