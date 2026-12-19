const express = require('express');
const {
  getEnrollments,
  createEnrollment,
  updateEnrollment,
  deleteEnrollment,
} = require('../controllers/enrollment.controller');

const router = express.Router();

router.get('/', getEnrollments);
router.post('/', createEnrollment);
router.put('/:id', updateEnrollment);
router.delete('/:id', deleteEnrollment);

module.exports = router;
