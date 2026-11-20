const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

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

module.exports = router;