const express = require('express');
const { telegramAuthMiddleware } = require('../middleware/telegramAuth');
const { getReferrals, validateReferral } = require('../controllers/referralController');

const router = express.Router();
router.use(telegramAuthMiddleware);
router.get('/', getReferrals);
router.post('/validate', validateReferral);

module.exports = router;
