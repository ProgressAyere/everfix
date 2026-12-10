const express = require('express');
const router = express.Router();
const { createOrder, listMyOrders, trackOrder } = require('../controllers/order.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/', authenticate, createOrder);
router.get('/', authenticate, listMyOrders);
router.get('/:id', authenticate, trackOrder);

module.exports = router;