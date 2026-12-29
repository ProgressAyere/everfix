const express = require('express');
const router = express.Router();
const {
  submitRating,
  getUserRatings,
  replyToRating,
  reportRating,
  getReportedRatings,
  hideRating
} = require('../controllers/rating.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Submit rating (all authenticated users)
router.post('/', authenticate, submitRating);

// Get ratings for a specific user
router.get('/user/:userId', authenticate, getUserRatings);

// Reply to a rating (reviewee only)
router.post('/:id/reply', authenticate, replyToRating);

// Report inappropriate rating
router.post('/:id/report', authenticate, reportRating);

// Admin: Get all reported ratings
router.get('/reported', authenticate, authorize('admin'), getReportedRatings);

// Admin: Hide rating
router.patch('/:id/hide', authenticate, authorize('admin'), hideRating);

module.exports = router;
