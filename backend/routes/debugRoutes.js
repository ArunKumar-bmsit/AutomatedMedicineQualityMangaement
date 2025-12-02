const express = require('express');
const router = express.Router();
const { getTopTrainingData, checkTrainingDataset } = require('../controllers/debugController');

router.get('/ml-training-dataset/top', getTopTrainingData);
router.get('/ml-training-dataset/check', checkTrainingDataset);

module.exports = router;
