const express = require('express');
const router = express.Router();
const {
  createBid,
  getBidsForOrder,
  getMyBids,
  getBidById,
  withdrawBid,
  updateBid
} = require('../controllers/bid.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Engineer submits bid on order
router.post('/', authenticate, authorize('engineer'), createBid);

// Get bids for specific order (Customer or Admin)
router.get('/', authenticate, getBidsForOrder);

// Get engineer's own bids
router.get('/my-bids', authenticate, authorize('engineer'), getMyBids);

// Get single bid details
router.get('/:id', authenticate, getBidById);

// Engineer withdraws their bid
router.patch('/:id/withdraw', authenticate, authorize('engineer'), withdrawBid);

// Engineer updates their pending bid
router.patch('/:id', authenticate, authorize('engineer'), updateBid);

module.exports = router;
