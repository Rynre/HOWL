const express = require('express');

const router = express.Router();

router.post('/:name', async (req, res) => {
  if (req.params.name === 'loginWithUsername') {
    return res.json({
      data: {
        status: 'ok',
        access_token: 'dev-token',
        user: {
          id: 'dev-user',
          full_name: 'Developer',
          email: 'dev@example.com',
          role: 'admin'
        }
      }
    });
  }

  res.json({
    data: {
      error: `Function "${req.params.name}" not implemented`
    }
  });
});

module.exports = router;