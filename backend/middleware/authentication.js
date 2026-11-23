const prisma = require('../prisma');
const { getAuth } = require('../auth');

function unauthorized(res, code = 'UNAUTHENTICATED', message = 'Authentication required.') {
  return res.status(401).json({
    error: {
      code,
      message,
    },
  });
}

async function authenticationMiddleware(req, res, next) {
  try {
    const auth = await getAuth();
    const { fromNodeHeaders } = await import('better-auth/node');

    const result = await auth.api.getSession({
      headers: fromNodeHeaders(req.headers),
      query: {
        disableCookieCache: true,
      },
    });

    if (!result?.session || !result?.user) {
      return unauthorized(res, 'UNAUTHENTICATED');
    }

    const user = await prisma.user.findUnique({
      where: { id: result.user.id },
      include: {
        customRole: {
          select: {
            id: true,
            name: true,
            template: true,
            active: true,
          },
        },
      },
    });

    if (!user) {
      return unauthorized(res, 'ACCOUNT_NOT_FOUND', 'The authenticated account is no longer available.');
    }

    if (user.disabled) {
      return unauthorized(res, 'ACCOUNT_DISABLED', 'This account is disabled.');
    }

    const staffProfile = await prisma.staffProfile.findFirst({
      where: { user_id: user.id },
      orderBy: { created_date: 'asc' },
      select: {
        id: true,
        full_name: true,
        preferred_name: true,
        job_level: true,
        employment_status: true,
        active: true,
        employee_id: true,
      },
    });

    req.session = {
      id: result.session.id,
      userId: result.session.userId,
      expiresAt: result.session.expiresAt,
      createdAt: result.session.createdAt,
      updatedAt: result.session.updatedAt,
      ipAddress: result.session.ipAddress || null,
      userAgent: result.session.userAgent || null,
    };

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      role: user.role,
      preferredName: user.preferred_name || '',
      pronouns: user.pronouns || '',
      avatarUrl: user.avatar_url || '',
      bio: user.bio || '',
      customRoleId: user.custom_role_id || '',
      displayRole: user.display_role || '',
      customRole: user.customRole
        ? {
            id: user.customRole.id,
            name: user.customRole.name,
            template: user.customRole.template,
            active: user.customRole.active,
          }
        : null,
      staffProfile: staffProfile
        ? {
            id: staffProfile.id,
            fullName: staffProfile.full_name,
            preferredName: staffProfile.preferred_name || '',
            jobLevel: staffProfile.job_level,
            employmentStatus: staffProfile.employment_status,
            active: staffProfile.active,
            employeeId: staffProfile.employee_id || '',
          }
        : null,
    };

    return next();
  } catch (error) {
    console.error('AUTHENTICATION MIDDLEWARE ERROR', error);
    return unauthorized(
      res,
      'AUTHENTICATION_UNAVAILABLE',
      'Authentication could not be verified.'
    );
  }
}

module.exports = authenticationMiddleware;
module.exports.unauthorized = unauthorized;
