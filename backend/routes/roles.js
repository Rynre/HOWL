const express = require('express');
const crypto = require('crypto');
const prisma = require('../prisma');

const router = express.Router();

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

router.get('/test', async (req, res) => {
  try {
    const role = await prisma.customRole.create({
      data: {
        id: crypto.randomUUID(),
        name: `Role ${Date.now()}`,
        description: 'Created through Express API'
      }
    });

    res.json(role);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;