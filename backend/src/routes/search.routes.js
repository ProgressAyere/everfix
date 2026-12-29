const express = require('express');
const router = express.Router();
const {
  searchEngineers,
  getEngineersByLocation,
  filterOrders,
  getNearbyEngineers
} = require('../controllers/search.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Search engineers with filters
router.get('/engineers', authenticate, searchEngineers);

// Get engineers by location/proximity
router.get('/engineers/nearby', authenticate, getEngineersByLocation);

// Get specific engineer with availability
router.get('/engineers/:engineerId/availability', authenticate, authorize('customer', 'admin'));

// Filter orders (enhanced filtering)
router.get('/orders/filter', authenticate, filterOrders);

// Get nearby engineers for a specific location
router.post('/engineers/calculate-distance', authenticate, getNearbyEngineers);

module.exports = router;
