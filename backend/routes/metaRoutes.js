const express = require('express');
const router = express.Router();
const { getApiInfo } = require('../controllers/metaController');

router.get('/', getApiInfo);

module.exports = router;
