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
    const staff = await prisma.staffProfile.findMany();

    res.json(staff);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.post('/', async (req, res) => {
  try {
    const profile = await prisma.staffProfile.create({
      data: {
        ...req.body,
        user_id: req.user.id
      }
    });

    res.status(201).json(profile);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;