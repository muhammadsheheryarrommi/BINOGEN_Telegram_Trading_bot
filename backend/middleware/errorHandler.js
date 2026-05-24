const { sanitizeForClient } = require('../utils/sanitizeError');
const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const clientMessage = sanitizeForClient(err);

  logger.error('http', 'Request error', {
    statusCode,
    path: req.path,
    method: req.method,
    code: err.code,
    message: err.message,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });

  res.status(statusCode).json({
    success: false,
    error: clientMessage,
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack, code: err.code }),
  });
};

module.exports = errorHandler;
