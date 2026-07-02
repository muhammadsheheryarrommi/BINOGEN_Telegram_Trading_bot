const express = require('express');
const router = express.Router();
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const {
  getStrategies,
  startSession,
  validateSession,
  getActiveSession,
  getSessionHistory,
} = require('../controllers/sessionController');

router.get('/strategies', getStrategies);

router.use(telegramAuthMiddleware);

router.post('/start', startSession);
router.get('/validate', validateSession);
router.get('/active', getActiveSession);
router.get('/history', getSessionHistory);

module.exports = router;
