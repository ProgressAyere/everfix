const express = require('express');
const router = express.Router();
const { createOrder, listMyOrders, trackOrder } = require('../controllers/order.controller');
const auth = require('../middleware/auth.middleware');

router.post('/', auth, createOrder);
router.get('/', auth, listMyOrders);
router.get('/:id', auth, trackOrder);

module.exports = router;