const express = require('express');
const router = express.Router();
const {
  createOrder,
  listMyOrders,
  trackOrder,
  updateOrderStage
} = require('../controllers/order.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

router.post('/', authenticate, createOrder);
router.get('/', authenticate, listMyOrders);
router.patch(
  '/:id/stage',
  authenticate,
  authorize('customer', 'rider', 'engineer', 'admin'),
  updateOrderStage
);
router.get('/:id', authenticate, trackOrder);

module.exports = router;