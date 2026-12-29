const express = require('express');
const router = express.Router();
const {
  getAllUsers,
  banUser,
  unbanUser,
  deleteUser,
  getAnalytics,
  getAllOrders,
  cancelOrderAdmin
} = require('../controllers/admin.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// All routes require admin role
router.use(authenticate, authorize('admin'));

// User management
router.get('/users', getAllUsers);
router.patch('/users/:userId/ban', banUser);
router.patch('/users/:userId/unban', unbanUser);
router.delete('/users/:userId', deleteUser);

// Analytics dashboard
router.get('/analytics', getAnalytics);

// Order management
router.get('/orders', getAllOrders);
router.delete('/orders/:orderId', cancelOrderAdmin);

module.exports = router;
