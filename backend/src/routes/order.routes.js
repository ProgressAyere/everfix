const express = require('express');
const router = express.Router();
const {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  assignEngineer,
  assignRider,
  cancelOrder
} = require('../controllers/order.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Create new order (Customer only)
router.post('/', authenticate, authorize('customer'), createOrder);

// Get all orders (filtered by role)
router.get('/', authenticate, getOrders);

// Get single order details
router.get('/:id', authenticate, getOrderById);

// Update order status
router.patch('/:id/status', authenticate, updateOrderStatus);

// Assign engineer to order (Customer or Admin)
router.patch('/:id/assign-engineer', authenticate, authorize('customer', 'admin'), assignEngineer);

// Assign rider to order (Rider can self-assign, Admin can assign)
router.patch('/:id/assign-rider', authenticate, authorize('rider', 'admin'), assignRider);

// Cancel order (Customer or Admin)
router.delete('/:id', authenticate, authorize('customer', 'admin'), cancelOrder);

module.exports = router;
