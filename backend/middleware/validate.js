/**
 * Lightweight request validation middleware.
 */

function requireBody(fields) {
  return (req, res, next) => {
    const missing = fields.filter((f) => req.body[f] === undefined || req.body[f] === '');
    if (missing.length) {
      return res.status(400).json({
        success: false,
        error: `Missing required fields: ${missing.join(', ')}`,
      });
    }
    next();
  };
}

function requireQuery(fields) {
  return (req, res, next) => {
    const missing = fields.filter((f) => !req.query[f]);
    if (missing.length) {
      return res.status(400).json({
        success: false,
        error: `Missing query params: ${missing.join(', ')}`,
      });
    }
    next();
  };
}

module.exports = { requireBody, requireQuery };
