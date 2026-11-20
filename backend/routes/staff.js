const express = require('express');
const prisma = require('../prisma');
const crypto = require('crypto');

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

router.get('/test-create', async (req, res) => {
  try {
    const profile = await prisma.staffProfile.create({
      data: {
        id: crypto.randomUUID(),
        full_name: `Test Staff ${Date.now()}`,
        job_level: 'EmergencyMedicalResponseInstructor'
      }
    });

    res.json(profile);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.post('/', async (req, res) => {
  try {
    const profile = await prisma.staffProfile.create({
      data: req.body
    });

    res.status(201).json(profile);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;