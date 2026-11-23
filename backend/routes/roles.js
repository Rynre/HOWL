const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

router.use((req, res, next) => {
  if (!req.user?.id || !req.session?.id) {
    return res.status(401).json({
      error: { code: 'UNAUTHENTICATED', message: 'Authentication required.' }
    });
  }
  return next();
});

router.get('/', async (req, res) => {
  try {
    const roles = await prisma.customRole.findMany({
      orderBy: {
        created_date: 'desc'
      }
    });

    res.json(roles);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;