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
    const classes = await prisma.classType.findMany({
      orderBy: {
        name: 'asc'
      }
    });

    res.json(classes);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const cls = await prisma.classType.findUnique({
      where: {
        id: req.params.id
      }
    });

    if (!cls) {
      return res.status(404).json({
        error: 'Class not found'
      });
    }

    res.json(cls);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;