const express = require('express');
const router = express.Router();
const { trainModel, predict } = require('../controllers/mlController');

router.post('/train', trainModel);
router.post('/predict', predict);

module.exports = router;
