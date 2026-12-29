const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  changePassword,
  updatePreferences,
  deleteAccount,
  exportUserData
} = require('../controllers/profile.controller');
const { authenticate } = require('../middleware/auth.middleware');

// All routes require authentication
router.use(authenticate);

// Get own profile
router.get('/', getProfile);

// Update profile
router.patch('/', updateProfile);

// Change password
router.post('/change-password', changePassword);

// Update notification preferences
router.patch('/preferences', updatePreferences);

// Export user data (GDPR)
router.get('/export', exportUserData);

// Delete account
router.delete('/', deleteAccount);

module.exports = router;
