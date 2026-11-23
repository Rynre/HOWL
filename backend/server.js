require('dotenv').config();

const express = require('express');
const cors = require('cors');
const prisma = require('./prisma');
const { getAuthHandler, requireEnvironment } = require('./auth');
const authenticationMiddleware = require('./middleware/authentication');

const roleRoutes = require('./routes/roles');
const staffRoutes = require('./routes/staff');
const statsRoutes = require('./routes/stats');
const classRoutes = require('./routes/classes');
const scheduleRoutes = require('./routes/schedules');
const entityRoutes = require('./routes/entities');
const functionRoutes = require('./routes/functions');
const fileRoutes = require('./routes/files');
const invitationRoutes = require('./routes/invitations');

const app = express();

async function start() {
  const env = requireEnvironment();

  app.use(
    cors({
      origin(origin, callback) {
        try {
          if (!origin || env.trustedOrigins.includes(new URL(origin).origin)) {
            callback(null, true);
            return;
          }
        } catch {
          // Invalid origins fall through to the CORS rejection below.
        }
        callback(new Error('Origin is not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  const authHandler = await getAuthHandler();

  app.all('/api/auth/{*splat}', (req, res) => {
    req.url = req.originalUrl || req.url;
    return authHandler(req, res);
  });

  app.use('/files', fileRoutes);
  app.use(express.json());

  const publicFunctions = new Set([
    'issueFormToken',
    'createCertificationInquiry',
    'getPublicInstructors',
    'getPublicCatalog',
    'loginWithUsername',
  ]);

  app.post('/functions/:name', (req, res, next) => {
    if (!publicFunctions.has(req.params.name)) return next();

    const originalUrl = req.url;
    req.url = `/${req.params.name}`;
    return functionRoutes(req, res, (error) => {
      req.url = originalUrl;
      next(error);
    });
  });

  app.get('/health', async (req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;

      res.json({
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: error.message,
      });
    }
  });

  app.get('/api/invitations/:token', async (req, res) => {
    const {
      lookupInvitation,
    } = require('./services/employeeInvitations');
    try {
      const result = await lookupInvitation(req.params.token);
      return res.json(result);
    } catch {
      return res.status(500).json({
        error: 'Could not validate invitation',
      });
    }
  });

  app.post('/api/invitations/claim', async (req, res) => {
    const {
      prepareInvitationClaim,
    } = require('./services/employeeInvitations');
    try {
      const result = await prepareInvitationClaim(req.body);
      return res.json(result);
    } catch (error) {
      return res.status(error.status || 500).json({
        error: error.message || 'Could not prepare invitation claim',
      });
    }
  });

  app.post('/api/invitations/claim/complete', async (req, res) => {
    const {
      completeInvitationClaim,
    } = require('./services/employeeInvitations');
    try {
      const result = await completeInvitationClaim(req.body);
      if (result.status === 'failed') {
        return res.status(400).json(result);
      }
      return res.json(result);
    } catch (error) {
      return res.status(error.status || 500).json({
        status: 'failed',
        message: error.message || 'Could not complete invitation setup',
      });
    }
  });

  app.use(authenticationMiddleware);

  app.get('/auth/me', (req, res) => {
    res.json({
      user: req.user,
      session: req.session,
    });
  });

  app.use('/api/custom-roles', roleRoutes);
  app.use('/api/staff-profiles', staffRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/class-types', classRoutes);
  app.use('/api/scheduled-classes', scheduleRoutes);
  app.use('/entities', entityRoutes);
  app.use('/functions', functionRoutes);
  app.use('/api/invitations', invitationRoutes);

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error('HTTP SERVER ERROR', error);
    res.status(error.status || 500).json({
      error: error.message || 'Internal server error',
    });
  });

  const PORT = Number(process.env.PORT || 3001);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HOWL API running on port ${PORT} (NODE_ENV: ${process.env.NODE_ENV || 'not set'}, Better Auth URL: ${env.betterAuthUrl})`);
  });
}

start().catch((error) => {
  console.error('FAILED TO START HOWL API', error);
  process.exit(1);
});