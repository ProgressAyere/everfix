const express = require('express');
const router = express.Router();
const {
  updateAvailabilityStatus,
  getEngineerAvailability
} = require('../controllers/engineer.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Update engineer availability status (online/offline/busy)
router.patch('/availability', authenticate, authorize('engineer'), updateAvailabilityStatus);

// Get engineer availability status
router.get('/:engineerId/availability', authenticate, getEngineerAvailability);

module.exports = router;
