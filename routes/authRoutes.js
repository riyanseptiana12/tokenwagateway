const express = require('express');
const router = express.Router();
const { generateToken, validateToken } = require('../controllers/authController');

router.post('/token', generateToken);
router.post('/validate', validateToken);

module.exports = router;
