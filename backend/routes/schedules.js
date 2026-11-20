const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const classes = await prisma.scheduledClass.findMany();

    res.json(classes);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;