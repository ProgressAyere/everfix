const express = require('express');
const router = express.Router();
const {
  getAvailableDeliveries,
  acceptDelivery,
  getMyDeliveries,
  updateDeliveryStatus,
  getDeliveryEarnings
} = require('../controllers/rider.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Get available deliveries (orders needing riders)
router.get('/available', authenticate, authorize('rider'), getAvailableDeliveries);

// Accept a delivery (self-assign to order)
router.post('/accept/:orderId', authenticate, authorize('rider'), acceptDelivery);

// Get my active and completed deliveries
router.get('/my-deliveries', authenticate, authorize('rider'), getMyDeliveries);

// Update delivery status (picked_up, in_transit, delivered)
router.patch('/delivery/:orderId/status', authenticate, authorize('rider'), updateDeliveryStatus);

// Get earnings summary
router.get('/earnings', authenticate, authorize('rider'), getDeliveryEarnings);

module.exports = router;
