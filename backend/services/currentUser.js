const prisma = require('../prisma');

async function getCurrentUser(req) {
  const userId = typeof req.user?.id === 'string' ? req.user.id : '';
  if (!userId) {
    const error = new Error('Authentication is required.');
    error.status = 401;
    throw error;
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    const error = new Error('The signed-in account no longer exists.');
    error.status = 401;
    throw error;
  }
  if (user.disabled) {
    const error = new Error('This account is disabled.');
    error.status = 401;
    throw error;
  }
  return user;
}

function toClientUser(user) {
  return {
    id: user.id,
    full_name: user.name,
    email: user.email,
    role: user.role,
    preferred_name: user.preferred_name || '',
    pronouns: user.pronouns || '',
    avatar_url: user.avatar_url || '',
    bio: user.bio || '',
    created_date: user.created_date?.toISOString?.() || ''
  };
}

module.exports = { getCurrentUser, toClientUser };
