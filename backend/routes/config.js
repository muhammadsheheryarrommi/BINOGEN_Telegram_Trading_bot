const express = require('express');

const router = express.Router();

/**
 * Public app config for the Mini App (no auth required).
 * Registration URL is read at runtime so buttons work without a frontend rebuild.
 */
router.get('/public', (req, res) => {
  res.status(200).json({
    success: true,
    affiliateRegistrationUrl: (process.env.AFFILIATE_REGISTRATION_URL || '').trim(),
    webappUrl: (process.env.WEBAPP_URL || '').trim(),
  });
});

module.exports = router;
