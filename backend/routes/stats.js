const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const [
      customRoles,
      staffProfiles,
      classTypes,
      scheduledClasses
    ] = await Promise.all([
      prisma.customRole.count(),
      prisma.staffProfile.count(),
      prisma.classType.count(),
      prisma.scheduledClass.count()
    ]);

    res.json({
      customRoles,
      staffProfiles,
      classTypes,
      scheduledClasses
    });
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;