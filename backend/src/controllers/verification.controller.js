const supabase = require('../config/supabase');
const { uploadDocumentSchema, verifyOtpSchema } = require('../validators/verification.validator');

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

// Verification status values
const VERIFICATION_STATUS = {
  UNVERIFIED: 'unverified',
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected'
};

/**
 * UPLOAD VERIFICATION DOCUMENTS
 * POST /api/verification/upload-documents
 * Upload ID documents and selfie for verification
 */
const uploadDocuments = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Validate request data
    const validatedData = uploadDocumentSchema.parse(req.body);

    // Determine which verification table to use based on role
    let verificationTable;
    if (userRole === 'customer') {
      verificationTable = 'customers_verification';
    } else if (userRole === 'engineer') {
      verificationTable = 'engineers_verification';
    } else if (userRole === 'rider') {
      verificationTable = 'riders_verification';
    } else {
      return res.status(403).json({
        success: false,
        message: 'Invalid user role for verification'
      });
    }

    // Check if verification record exists
    const { data: existingRecord } = await supabase
      .from(verificationTable)
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    // Prepare verification data
    const verificationData = {
      user_id: userId,
      full_name: validatedData.fullName,
      identity_type: validatedData.identityType,
      identity_document_url: validatedData.identityDocumentUrl,
      identity_back_url: validatedData.identityBackUrl,
      selfie_url: validatedData.selfieUrl,
      live_photo_url: validatedData.livePhotoUrl,
      verification_status: VERIFICATION_STATUS.PENDING,
      submitted_at: new Date().toISOString()
    };

    // Role-specific fields
    if (userRole === 'engineer') {
      verificationData.certifications = validatedData.certifications;
      verificationData.years_experience = validatedData.yearsExperience;
      verificationData.specializations = validatedData.specializations;
      verificationData.service_areas = validatedData.serviceAreas;
    } else if (userRole === 'rider') {
      verificationData.vehicle_type = validatedData.vehicleType;
      verificationData.vehicle_make = validatedData.vehicleMake;
      verificationData.vehicle_model = validatedData.vehicleModel;
      verificationData.vehicle_plate_number = validatedData.vehiclePlateNumber;
      verificationData.drivers_license_url = validatedData.driversLicenseUrl;
      verificationData.drivers_license_number = validatedData.driversLicenseNumber;
    }

    let result;

    if (existingRecord) {
      // Update existing record
      const { data, error } = await supabase
        .from(verificationTable)
        .update(verificationData)
        .eq('user_id', userId)
        .select()
        .single();

      if (error) throw error;
      result = data;
    } else {
      // Insert new record
      const { data, error } = await supabase
        .from(verificationTable)
        .insert([verificationData])
        .select()
        .single();

      if (error) throw error;
      result = data;
    }

    return res.status(200).json({
      success: true,
      message: 'Verification documents uploaded successfully. Your submission is under review.',
      data: result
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

    console.error('Upload documents error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to upload verification documents'
    });
  }
};

/**
 * GET VERIFICATION STATUS
 * GET /api/verification/status or GET /api/verification/status/:userId
 * Get verification status for user
 */
const getVerificationStatus = async (req, res) => {
  try {
    const requestingUserId = req.user?.userId;
    const requestingUserRole = req.user?.role;
    const targetUserId = req.params.userId || requestingUserId;

    if (!isUuid(targetUserId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    // Authorization check: users can only see their own status unless admin
    if (requestingUserRole !== 'admin' && targetUserId !== requestingUserId) {
      return res.status(403).json({
        success: false,
        message: 'You can only view your own verification status'
      });
    }

    // Get user role to determine which table to query
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('role')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Determine verification table
    let verificationTable;
    if (userData.role === 'customer') {
      verificationTable = 'customers_verification';
    } else if (userData.role === 'engineer') {
      verificationTable = 'engineers_verification';
    } else if (userData.role === 'rider') {
      verificationTable = 'riders_verification';
    } else {
      return res.status(400).json({
        success: false,
        message: 'User role does not require verification'
      });
    }

    // Fetch verification record
    const { data: verification, error } = await supabase
      .from(verificationTable)
      .select('*')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (error) throw error;

    if (!verification) {
      return res.status(200).json({
        success: true,
        data: {
          user_id: targetUserId,
          verification_status: VERIFICATION_STATUS.UNVERIFIED,
          message: 'No verification submission found'
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: verification
    });
  } catch (error) {
    console.error('Get verification status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch verification status'
    });
  }
};

/**
 * SEND OTP FOR PHONE VERIFICATION
 * POST /api/verification/send-otp
 * Send OTP to user's phone number
 */
const sendOtp = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { phoneNumber } = req.body;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    if (!phoneNumber || phoneNumber.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Valid phone number is required'
      });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes expiry

    // Store OTP in database (you could also use Redis for better performance)
    const { data, error } = await supabase
      .from('otp_verifications')
      .insert([
        {
          user_id: userId,
          phone_number: phoneNumber,
          otp_code: otp,
          expires_at: expiresAt.toISOString(),
          is_verified: false
        }
      ])
      .select()
      .single();

    if (error) throw error;

    // TODO: Integrate SMS service (Termii or Twilio)
    // For now, we'll return the OTP in development (remove in production!)
    const isDevelopment = process.env.NODE_ENV === 'development';

    if (isDevelopment) {
      console.log(`📱 OTP for ${phoneNumber}: ${otp}`);
    }

    // In production, send SMS here:
    // await sendSMS(phoneNumber, `Your verification code is: ${otp}`);

    return res.status(200).json({
      success: true,
      message: 'OTP sent successfully to your phone number',
      ...(isDevelopment && { dev_otp: otp }) // Only in development
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send OTP. Please try again.'
    });
  }
};

/**
 * VERIFY OTP
 * POST /api/verification/verify-otp
 * Verify OTP code for phone verification
 */
const verifyOtp = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const validatedData = verifyOtpSchema.parse(req.body);

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Fetch OTP record
    const { data: otpRecord, error } = await supabase
      .from('otp_verifications')
      .select('*')
      .eq('user_id', userId)
      .eq('phone_number', validatedData.phoneNumber)
      .eq('otp_code', validatedData.otpCode)
      .eq('is_verified', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired OTP code'
      });
    }

    // Check if OTP is expired
    const now = new Date();
    const expiresAt = new Date(otpRecord.expires_at);

    if (now > expiresAt) {
      return res.status(400).json({
        success: false,
        message: 'OTP code has expired. Please request a new one.'
      });
    }

    // Mark OTP as verified
    await supabase
      .from('otp_verifications')
      .update({ is_verified: true, verified_at: new Date().toISOString() })
      .eq('id', otpRecord.id);

    // Update user's phone verification status
    await supabase
      .from('users')
      .update({ 
        phone_number: validatedData.phoneNumber,
        phone_verified: true
      })
      .eq('id', userId);

    return res.status(200).json({
      success: true,
      message: 'Phone number verified successfully'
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

    console.error('Verify OTP error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify OTP'
    });
  }
};

/**
 * ADMIN: APPROVE VERIFICATION
 * PATCH /api/verification/:userId/approve
 * Admin approves a user's verification
 */
const approveVerification = async (req, res) => {
  try {
    const adminId = req.user?.userId;
    const targetUserId = req.params.userId;
    const { notes } = req.body;

    if (!isUuid(targetUserId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    // Get user role
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('role')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Determine verification table
    let verificationTable;
    if (userData.role === 'customer') {
      verificationTable = 'customers_verification';
    } else if (userData.role === 'engineer') {
      verificationTable = 'engineers_verification';
    } else if (userData.role === 'rider') {
      verificationTable = 'riders_verification';
    } else {
      return res.status(400).json({
        success: false,
        message: 'User role does not require verification'
      });
    }

    // Update verification status to verified
    const { data, error } = await supabase
      .from(verificationTable)
      .update({
        verification_status: VERIFICATION_STATUS.VERIFIED,
        verified_at: new Date().toISOString(),
        verified_by: adminId,
        admin_notes: notes || null
      })
      .eq('user_id', targetUserId)
      .select()
      .single();

    if (error) throw error;

    // Update user's is_verified status
    await supabase
      .from('users')
      .update({ is_verified: true })
      .eq('id', targetUserId);

    return res.status(200).json({
      success: true,
      message: 'Verification approved successfully',
      data
    });
  } catch (error) {
    console.error('Approve verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to approve verification'
    });
  }
};

/**
 * ADMIN: REJECT VERIFICATION
 * PATCH /api/verification/:userId/reject
 * Admin rejects a user's verification
 */
const rejectVerification = async (req, res) => {
  try {
    const adminId = req.user?.userId;
    const targetUserId = req.params.userId;
    const { reason } = req.body;

    if (!isUuid(targetUserId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required (minimum 10 characters)'
      });
    }

    // Get user role
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('role')
      .eq('id', targetUserId)
      .single();

    if (userError || !userData) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Determine verification table
    let verificationTable;
    if (userData.role === 'customer') {
      verificationTable = 'customers_verification';
    } else if (userData.role === 'engineer') {
      verificationTable = 'engineers_verification';
    } else if (userData.role === 'rider') {
      verificationTable = 'riders_verification';
    } else {
      return res.status(400).json({
        success: false,
        message: 'User role does not require verification'
      });
    }

    // Update verification status to rejected
    const { data, error } = await supabase
      .from(verificationTable)
      .update({
        verification_status: VERIFICATION_STATUS.REJECTED,
        rejected_at: new Date().toISOString(),
        rejected_by: adminId,
        rejection_reason: reason
      })
      .eq('user_id', targetUserId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Verification rejected',
      data
    });
  } catch (error) {
    console.error('Reject verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reject verification'
    });
  }
};

/**
 * ADMIN: GET ALL PENDING VERIFICATIONS
 * GET /api/verification/pending
 * Get all users with pending verification status
 */
const getPendingVerifications = async (req, res) => {
  try {
    const { role, limit = 50, offset = 0 } = req.query;

    // Determine which tables to query
    let tables = [];
    if (!role || role === 'customer') {
      tables.push({ name: 'customers_verification', role: 'customer' });
    }
    if (!role || role === 'engineer') {
      tables.push({ name: 'engineers_verification', role: 'engineer' });
    }
    if (!role || role === 'rider') {
      tables.push({ name: 'riders_verification', role: 'rider' });
    }

    const allPending = [];

    // Fetch pending verifications from each table
    for (const table of tables) {
      const { data, error } = await supabase
        .from(table.name)
        .select(`
          *,
          user:user_id(id, full_name, email, phone_number, created_at)
        `)
        .eq('verification_status', VERIFICATION_STATUS.PENDING)
        .order('submitted_at', { ascending: true })
        .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

      if (!error && data) {
        allPending.push(...data.map(item => ({ ...item, role: table.role })));
      }
    }

    // Sort by submission date
    allPending.sort((a, b) => new Date(a.submitted_at) - new Date(b.submitted_at));

    return res.status(200).json({
      success: true,
      data: allPending,
      count: allPending.length
    });
  } catch (error) {
    console.error('Get pending verifications error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch pending verifications'
    });
  }
};

module.exports = {
  uploadDocuments,
  getVerificationStatus,
  sendOtp,
  verifyOtp,
  approveVerification,
  rejectVerification,
  getPendingVerifications
};
