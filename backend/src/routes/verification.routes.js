const express = require('express');
const router = express.Router();
const {
  uploadDocuments,
  getVerificationStatus,
  sendOtp,
  verifyOtp,
  approveVerification,
  rejectVerification,
  getPendingVerifications
} = require('../controllers/verification.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');

// Upload verification documents (Customer, Engineer, Rider)
router.post(
  '/upload-documents',
  authenticate,
  authorize('customer', 'engineer', 'rider'),
  uploadDocuments
);

// Get verification status (own status or admin can view any)
router.get('/status', authenticate, getVerificationStatus);
router.get('/status/:userId', authenticate, getVerificationStatus);

// Send OTP for phone verification
router.post('/send-otp', authenticate, sendOtp);

// Verify OTP code
router.post('/verify-otp', authenticate, verifyOtp);

// Admin endpoints
router.get(
  '/pending',
  authenticate,
  authorize('admin'),
  getPendingVerifications
);

router.patch(
  '/:userId/approve',
  authenticate,
  authorize('admin'),
  approveVerification
);

router.patch(
  '/:userId/reject',
  authenticate,
  authorize('admin'),
  rejectVerification
);

module.exports = router;
