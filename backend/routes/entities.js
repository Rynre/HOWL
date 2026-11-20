const express = require('express');
const prisma = require('../prisma');

const router = express.Router();

const MODEL_MAP = {
  StaffProfile: 'staffProfile',
  CustomRole: 'customRole',
  ClassType: 'classType',
  ScheduledClass: 'scheduledClass'
};

router.get('/:entity', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const records = await prisma[modelName].findMany();

    res.json(records);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.post('/:entity', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const record = await prisma[modelName].create({
      data: req.body
    });

    res.status(201).json(record);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.patch('/:entity/:id', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    const record = await prisma[modelName].update({
      where: {
        id: req.params.id
      },
      data: req.body
    });

    res.json(record);
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

router.delete('/:entity/:id', async (req, res) => {
  try {
    const modelName = MODEL_MAP[req.params.entity];

    if (!modelName) {
      return res.status(404).json({
        error: 'Unknown entity'
      });
    }

    await prisma[modelName].delete({
      where: {
        id: req.params.id
      }
    });

    res.json({
      success: true
    });
  } catch (error) {
    res.status(500).json({
      error: error.message
    });
  }
});

module.exports = router;
