const { config } = require('../config/env');

function adminAuthMiddleware(req, res, next) {
  const secret = req.headers['x-admin-secret'] || req.headers['authorization']?.replace('Bearer ', '');
  if (!config.adminApiSecret) {
    return res.status(503).json({ success: false, error: 'Admin API not configured' });
  }
  if (!secret || secret !== config.adminApiSecret) {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  next();
}

module.exports = { adminAuthMiddleware };
