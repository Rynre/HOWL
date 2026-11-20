require('dotenv').config();

const express = require('express');
const cors = require('cors');
const prisma = require('./prisma');


const roleRoutes = require('./routes/roles');
const staffRoutes = require('./routes/staff');
const statsRoutes = require('./routes/stats');
const classRoutes = require('./routes/classes');
const scheduleRoutes = require('./routes/schedules');
const entityRoutes = require('./routes/entities');
const functionRoutes = require('./routes/functions');

const app = express();

app.use(cors());
app.use(express.json());

// Route modules
app.use('/api/custom-roles', roleRoutes);
app.use('/api/staff-profiles', staffRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/class-types', classRoutes);
app.use('/api/scheduled-classes', scheduleRoutes);
app.use('/entities', entityRoutes);
app.use('/functions', functionRoutes);

// Health check
app.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      message: error.message
    });
  }
});

const PORT = 3001;

app.listen(PORT, () => {
  console.log(`HOWL API running on http://localhost:${PORT}`);
});