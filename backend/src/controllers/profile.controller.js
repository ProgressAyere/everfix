const supabase = require('../config/supabase');
const { z } = require('zod');
const bcrypt = require('bcryptjs');

// Validation schemas
const updateProfileSchema = z.object({
  fullName: z.string().trim().min(3, 'Name must be at least 3 characters').max(100).optional(),
  phoneNumber: z.string().trim().min(10).max(20).regex(/^[\d\s\+\-\(\)]+$/).optional(),
  profilePicture: z.string().url('Invalid image URL').optional(),
  // Location for future use
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional()
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
});

const updatePreferencesSchema = z.object({
  emailNotifications: z.boolean().optional(),
  smsNotifications: z.boolean().optional(),
  pushNotifications: z.boolean().optional()
});

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * GET OWN PROFILE
 * GET /api/profile
 * Get current user's profile
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Fetch user profile
    const { data: user, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    if (error || !user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Fetch role-specific data
    let verificationData = null;
    if (userRole === 'customer') {
      const { data } = await supabase
        .from('customers_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verificationData = data;
    } else if (userRole === 'engineer') {
      const { data } = await supabase
        .from('engineers_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verificationData = data;
    } else if (userRole === 'rider') {
      const { data } = await supabase
        .from('riders_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verificationData = data;
    }

    // Remove sensitive fields
    delete user.password_hash;
    delete user.refresh_token;

    return res.status(200).json({
      success: true,
      data: {
        user,
        verification: verificationData
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch profile'
    });
  }
};

/**
 * UPDATE PROFILE
 * PATCH /api/profile
 * Update user profile information
 */
const updateProfile = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    const validatedData = updateProfileSchema.parse(req.body);

    // Build update object
    const updates = {
      updated_at: new Date().toISOString()
    };

    if (validatedData.fullName) updates.full_name = validatedData.fullName;
    if (validatedData.phoneNumber) updates.phone_number = validatedData.phoneNumber;
    if (validatedData.profilePicture) updates.profile_picture = validatedData.profilePicture;
    if (validatedData.latitude !== undefined) updates.latitude = validatedData.latitude;
    if (validatedData.longitude !== undefined) updates.longitude = validatedData.longitude;

    // Update user
    const { data: user, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    // Remove sensitive fields
    delete user.password_hash;
    delete user.refresh_token;

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: user
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Update profile error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update profile'
    });
  }
};

/**
 * CHANGE PASSWORD
 * POST /api/profile/change-password
 * Change user password
 */
const changePassword = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    const validatedData = changePasswordSchema.parse(req.body);

    // Fetch current user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('password_hash')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(validatedData.currentPassword, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(validatedData.newPassword, 12);

    // Update password
    const { error: updateError } = await supabase
      .from('users')
      .update({
        password_hash: newPasswordHash,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Change password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to change password'
    });
  }
};

/**
 * UPDATE PREFERENCES
 * PATCH /api/profile/preferences
 * Update notification preferences
 */
const updatePreferences = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    const validatedData = updatePreferencesSchema.parse(req.body);

    // Build preferences object
    const preferences = {};
    if (validatedData.emailNotifications !== undefined) {
      preferences.email_notifications = validatedData.emailNotifications;
    }
    if (validatedData.smsNotifications !== undefined) {
      preferences.sms_notifications = validatedData.smsNotifications;
    }
    if (validatedData.pushNotifications !== undefined) {
      preferences.push_notifications = validatedData.pushNotifications;
    }

    // Update user preferences
    const { data: user, error } = await supabase
      .from('users')
      .update({
        notification_preferences: preferences,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select('notification_preferences')
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Preferences updated successfully',
      data: user.notification_preferences
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message
        }))
      });
    }

    console.error('Update preferences error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update preferences'
    });
  }
};

/**
 * DELETE ACCOUNT
 * DELETE /api/profile
 * Delete user account (soft delete - mark as deleted)
 */
const deleteAccount = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { password } = req.body;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required to delete account'
      });
    }

    // Fetch user
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('password_hash')
      .eq('id', userId)
      .single();

    if (userError || !user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password'
      });
    }

    // Soft delete - mark as deleted
    const { error: deleteError } = await supabase
      .from('users')
      .update({
        is_deleted: true,
        deleted_at: new Date().toISOString(),
        email: `deleted_${userId}@deleted.local`, // Anonymize email
        updated_at: new Date().toISOString()
      })
      .eq('id', userId);

    if (deleteError) throw deleteError;

    return res.status(200).json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    console.error('Delete account error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete account'
    });
  }
};

/**
 * EXPORT USER DATA (GDPR)
 * GET /api/profile/export
 * Export all user data
 */
const exportUserData = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Fetch all user data
    const { data: user } = await supabase
      .from('users')
      .select('*')
      .eq('id', userId)
      .single();

    // Fetch orders
    const { data: orders } = await supabase
      .from('orders')
      .select('*')
      .or(`customer_id.eq.${userId},engineer_id.eq.${userId},rider_id.eq.${userId}`);

    // Fetch ratings
    const { data: ratingsGiven } = await supabase
      .from('ratings')
      .select('*')
      .eq('reviewer_id', userId);

    const { data: ratingsReceived } = await supabase
      .from('ratings')
      .select('*')
      .eq('reviewee_id', userId);

    // Fetch bids (if engineer)
    let bids = null;
    if (userRole === 'engineer') {
      const { data } = await supabase
        .from('bids')
        .select('*')
        .eq('engineer_id', userId);
      bids = data;
    }

    // Fetch verification data
    let verification = null;
    if (userRole === 'customer') {
      const { data } = await supabase
        .from('customers_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verification = data;
    } else if (userRole === 'engineer') {
      const { data } = await supabase
        .from('engineers_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verification = data;
    } else if (userRole === 'rider') {
      const { data } = await supabase
        .from('riders_verification')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      verification = data;
    }

    // Remove sensitive data
    delete user.password_hash;
    delete user.refresh_token;

    const exportData = {
      user,
      verification,
      orders: orders || [],
      ratingsGiven: ratingsGiven || [],
      ratingsReceived: ratingsReceived || [],
      ...(bids && { bids }),
      exportedAt: new Date().toISOString()
    };

    return res.status(200).json({
      success: true,
      message: 'User data exported successfully',
      data: exportData
    });
  } catch (error) {
    console.error('Export user data error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to export user data'
    });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  updatePreferences,
  deleteAccount,
  exportUserData
};
