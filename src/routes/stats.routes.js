const express = require('express');
const {
  getOverviewStats,
  getCourseStats,
} = require('../controllers/stats.controller');

const router = express.Router();

router.get('/overview', getOverviewStats);
router.get('/courses', getCourseStats);

module.exports = router;
