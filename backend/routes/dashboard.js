const express = require('express');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const { getDashboardSummary } = require('../controllers/dashboardController');

const router = express.Router();
router.use(telegramAuthMiddleware);
router.get('/summary', getDashboardSummary);

module.exports = router;
