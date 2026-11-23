const crypto = require('crypto');
const prisma = require('../prisma');
const { getCurrentUser, toClientUser } = require('./currentUser');

const USER_FIELDS = ['preferred_name', 'pronouns', 'bio', 'avatar_url'];
const PROFILE_STRING_FIELDS = ['phone', 'emergency_contact'];
const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

class ProfileValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function readString(body, field, maxLength) {
  const value = body[field];
  if (typeof value !== 'string' && value !== null) {
    throw new ProfileValidationError(`${field} must be a string.`);
  }
  const normalized = String(value || '');
  if (normalized.length > maxLength) {
    throw new ProfileValidationError(`${field} must be ${maxLength} characters or fewer.`);
  }
  return normalized;
}

function parseDate(value, field) {
  if (value === '' || value === null) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ProfileValidationError(`${field} must be a valid YYYY-MM-DD date.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ProfileValidationError(`${field} must be a valid YYYY-MM-DD date.`);
  }
  return date;
}

function serializeProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    birthday: profile.birthday?.toISOString().slice(0, 10) || '',
    hire_date: profile.hire_date?.toISOString().slice(0, 10) || '',
    pay_rate: Number(profile.pay_rate) || 0
  };
}

async function ensureStaffProfile(user) {
  if (!['instructor', 'user'].includes(user.role)) return null;

  const linked = await prisma.staffProfile.findFirst({
    where: { user_id: user.id },
    orderBy: { created_date: 'asc' }
  });
  if (linked) return linked;

  const byEmail = await prisma.staffProfile.findFirst({
    where: { email: user.email, user_id: null },
    orderBy: { created_date: 'asc' }
  });
  if (byEmail) {
    return prisma.staffProfile.update({
      where: { id: byEmail.id },
      data: {
        user_id: user.id,
        preferred_name: user.preferred_name || byEmail.preferred_name,
        pronouns: user.pronouns || byEmail.pronouns,
        avatar_url: user.avatar_url || byEmail.avatar_url,
        about: user.bio || byEmail.about
      }
    });
  }

  return prisma.staffProfile.create({
    data: {
      id: crypto.randomUUID(),
      full_name: user.name || user.email.split('@')[0],
      email: user.email,
      user_id: user.id,
      preferred_name: user.preferred_name || null,
      pronouns: user.pronouns || null,
      avatar_url: user.avatar_url || null,
      about: user.bio || null
    }
  });
}

async function getMyProfile(req) {
  const user = await getCurrentUser(req);
  const [profile, alias] = await Promise.all([
    ensureStaffProfile(user),
    prisma.loginAlias.findFirst({
      where: { email: user.email, active: true },
      orderBy: { created_date: 'asc' }
    })
  ]);
  return {
    data: {
      user: toClientUser(user),
      profile: serializeProfile(profile),
      username: alias?.username || ''
    }
  };
}

async function updateMyProfile(req, body) {
  const user = await getCurrentUser(req);
  const userUpdate = {};
  const profileUpdate = {};

  for (const field of USER_FIELDS) {
    if (body[field] !== undefined) {
      userUpdate[field] = readString(body, field, 2000);
    }
  }
  if (body.bio !== undefined) profileUpdate.about = userUpdate.bio;
  if (body.preferred_name !== undefined) profileUpdate.preferred_name = userUpdate.preferred_name;
  if (body.pronouns !== undefined) profileUpdate.pronouns = userUpdate.pronouns;
  if (body.avatar_url !== undefined) profileUpdate.avatar_url = userUpdate.avatar_url;

  for (const field of PROFILE_STRING_FIELDS) {
    if (body[field] !== undefined) profileUpdate[field] = readString(body, field, 500);
  }
  if (body.birthday !== undefined) profileUpdate.birthday = parseDate(body.birthday, 'birthday');
  for (const field of ['hobbies', 'interests']) {
    if (body[field] !== undefined) {
      if (!Array.isArray(body[field]) || body[field].some((item) => typeof item !== 'string')) {
        throw new ProfileValidationError(`${field} must be an array of strings.`);
      }
      profileUpdate[field] = body[field];
    }
  }

  const requestedName = typeof body.name_change_request === 'string'
    ? body.name_change_request.trim().slice(0, 200)
    : '';
  if (body.name_change_request !== undefined && !requestedName) {
    throw new ProfileValidationError('Enter a requested name.');
  }
  if (body.username !== undefined) {
    const username = String(body.username || '').trim().toLowerCase();
    if (!USERNAME_PATTERN.test(username)) {
      throw new ProfileValidationError('Username must be 3–32 characters and use letters, numbers, dots, underscores, or hyphens.');
    }
    body.username = username;
  }

  const updatedUser = await prisma.$transaction(async (tx) => {
    const freshUser = Object.keys(userUpdate).length
      ? await tx.user.update({ where: { id: user.id }, data: userUpdate })
      : user;
    const profiles = await tx.staffProfile.findMany({
      where: { user_id: user.id },
      orderBy: { created_date: 'asc' }
    });

    if ((requestedName || body.clear_name_request) && profiles.length === 0) {
      throw new ProfileValidationError('A linked staff profile is required for name-change requests.', 409);
    }
    for (const profile of profiles) {
      const update = { ...profileUpdate };
      if (body.clear_name_request) {
        update.name_change_request = null;
        update.name_change_requested_at = null;
      } else if (requestedName) {
        update.name_change_request = requestedName;
        update.name_change_requested_at = new Date();
      }
      if (Object.keys(update).length) {
        await tx.staffProfile.update({ where: { id: profile.id }, data: update });
      }
      if (body.preferred_name !== undefined) {
        const staffName = userUpdate.preferred_name.trim() || profile.full_name;
        await Promise.all([
          tx.shift.updateMany({ where: { staff_id: profile.id }, data: { staff_name: staffName } }),
          tx.availability.updateMany({ where: { staff_id: profile.id }, data: { staff_name: staffName } })
        ]);
      }
    }

    if (body.username !== undefined) {
      const [existingAlias, aliasWithUsername] = await Promise.all([
        tx.loginAlias.findFirst({
          where: { email: user.email },
          orderBy: { created_date: 'asc' }
        }),
        tx.loginAlias.findUnique({ where: { username: body.username } })
      ]);
      if (aliasWithUsername && aliasWithUsername.email.toLowerCase() !== user.email.toLowerCase()) {
        throw new ProfileValidationError('That username is already in use.', 409);
      }
      if (aliasWithUsername) {
        await tx.loginAlias.update({
          where: { id: aliasWithUsername.id },
          data: { active: true }
        });
      } else if (existingAlias) {
        await tx.loginAlias.update({
          where: { id: existingAlias.id },
          data: { username: body.username, active: true }
        });
      } else {
        await tx.loginAlias.create({
          data: {
            id: crypto.randomUUID(),
            username: body.username,
            email: user.email,
            display_name: user.preferred_name || user.name,
            active: true
          }
        });
      }
    }

    return freshUser;
  });

  return getMyProfile({ ...req, user: updatedUser });
}

async function getPendingSetup(req) {
  const user = await getCurrentUser(req);
  const alias = await prisma.loginAlias.findFirst({
    where: { email: user.email, active: true },
    orderBy: { created_date: 'asc' }
  });
  const needsSetup =
    ['instructor', 'user'].includes(user.role) && !alias;
  return {
    data: {
      needs_setup: needsSetup,
      username: alias?.username || '',
      role: user.role,
      full_name: user.name
    }
  };
}

async function ensureMyProfile(req) {
  const user = await getCurrentUser(req);
  const profile = await ensureStaffProfile(user);
  return { data: { user: toClientUser(user), profile: serializeProfile(profile) } };
}

module.exports = {
  ProfileValidationError,
  ensureMyProfile,
  getMyProfile,
  getPendingSetup,
  updateMyProfile
};
