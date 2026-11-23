const express = require('express');
const {
  createInvitation,
  resendInvitation,
  revokeInvitation,
  lookupInvitation,
  prepareInvitationClaim,
  completeInvitationClaim,
} = require('../services/employeeInvitations');

const router = express.Router();

function requireOwnerOrAdmin(req, res, next) {
  if (!req.user?.id || !req.session?.id) {
    return res.status(401).json({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' },
    });
  }
  if (!['owner', 'admin'].includes(req.user.role)) {
    return res.status(403).json({
      error: { code: 'FORBIDDEN', message: 'Owner or Admin access required.' },
    });
  }
  return next();
}

router.get('/', requireOwnerOrAdmin, async (req, res) => {
  const prisma = require('../prisma');
  try {
    const invites = await prisma.employeeInvite.findMany({
      orderBy: { created_date: 'desc' },
      take: 500,
    });
    const appUrl = String(process.env.APP_URL || '').replace(/\/$/, '');
    return res.json({
      invites: invites.map((invite) => {
        const active = !invite.used_at &&
          invite.expires_at &&
          new Date(invite.expires_at).getTime() > Date.now();
        return {
          ...invite,
          setup_url: active && appUrl
            ? `${appUrl}/invite?token=${encodeURIComponent(invite.token)}`
            : null,
          token: undefined,
        };
      }),
    });
  } catch {
    return res.status(500).json({
      error: 'Could not load invitations',
    });
  }
});

router.post('/', requireOwnerOrAdmin, async (req, res) => {
  try {
    const { invite, email_sent } = await createInvitation({
      body: req.body,
      actor: req.user,
    });
    const setupUrl = `${String(process.env.APP_URL || '').replace(/\/$/, '')}/invite?token=${encodeURIComponent(invite.token)}`;
    return res.status(201).json({
      id: invite.id,
      email: invite.email,
      expires_at: invite.expires_at,
      email_sent,
      setup_url: setupUrl,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.message || 'Could not create invitation',
    });
  }
});

router.post('/:id/resend', requireOwnerOrAdmin, async (req, res) => {
  try {
    const { invite, email_sent } = await resendInvitation(req.params.id, req.user);
    const setupUrl = `${String(process.env.APP_URL || '').replace(/\/$/, '')}/invite?token=${encodeURIComponent(invite.token)}`;
    return res.json({
      id: invite.id,
      email: invite.email,
      expires_at: invite.expires_at,
      email_sent,
      setup_url: setupUrl,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.message || 'Could not resend invitation',
    });
  }
});

router.post('/:id/revoke', requireOwnerOrAdmin, async (req, res) => {
  try {
    const invite = await revokeInvitation(req.params.id);
    return res.json({
      id: invite.id,
      expires_at: invite.expires_at,
      revoked: true,
    });
  } catch (error) {
    return res.status(error.status || 500).json({
      error: error.message || 'Could not revoke invitation',
    });
  }
});

module.exports = router;
