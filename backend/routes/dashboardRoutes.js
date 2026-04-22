const express = require('express');
const router = express.Router();

const {
  getReport,
  getWeeklyReport 
} = require('../controllers/dashboardController');

router.get('/report', getReport);

router.get('/weekly', getWeeklyReport);

module.exports = router;