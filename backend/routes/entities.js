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

    const limit = req.query.limit
      ? parseInt(req.query.limit, 10)
      : undefined;

    let orderBy;

    if (req.query.sort) {
      const field = req.query.sort.startsWith('-')
        ? req.query.sort.substring(1)
        : req.query.sort;

      const direction = req.query.sort.startsWith('-')
        ? 'desc'
        : 'asc';

      orderBy = {
        [field]: direction
      };
    }

    let where = {};

if (req.query.filter) {
  try {
    const rawFilter = JSON.parse(req.query.filter);

    where = {};

    for (const [key, value] of Object.entries(rawFilter)) {
      if (
        value &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        if ('$in' in value) {
          where[key] = {
            in: value.$in
          };
        } else if ('$gte' in value) {
          where[key] = {
            gte: value.$gte
          };
        }
      } else {
        where[key] = value;
      }
    }
  } catch (err) {
    return res.status(400).json({
      error: 'Invalid filter JSON'
    });
  }
}

    const records = await prisma[modelName].findMany({
      where,
      take: limit,
      orderBy
    });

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