const express = require('express');
const router = express.Router();
const {
  createOrder,
  listMyOrders,
  trackOrder,
  updateOrderStage
} = require('../controllers/order.controller');
const { authenticate } = require('../middleware/auth.middleware');

const patch = { stage };
if (role === 'rider' && stage === 'on_the_way') patch.rider_id = userId;

const { data: order, error } = await supabase
  .from('orders')
  .update(patch)
  .eq('id', orderId)
  .select()
  .single();

router.post('/', authenticate, createOrder);
router.get('/', authenticate, listMyOrders);
router.patch('/:id/stage', authenticate, updateOrderStage);
router.get('/:id', authenticate, trackOrder);
router.patch('/:id/stage', authenticate, authorize('customer', 'rider', 'engineer', 'admin'), updateOrderStage);

module.exports = router;