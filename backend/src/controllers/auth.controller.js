const { signUpSchema, signInSchema } = require('../validators/auth.validator');
const { hashPassword, comparePassword } = require('../utils/password.util');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken
} = require('../utils/jwt.util');
const {
  registerUser,
  findUserByEmail,
  findUserById,
  saveRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
  deleteAllRefreshTokens,
  incrementLoginAttempts,
  resetLoginAttempts,
  isAccountLocked,
  reactivateUser
} = require('../utils/storage.util');

// Fail fast if secrets are missing
if (!process.env.JWT_SECRET || !process.env.JWT_REFRESH_SECRET) {
  throw new Error('Missing JWT_SECRET or JWT_REFRESH_SECRET');
}

const REFRESH_DAYS = parseInt(process.env.JWT_REFRESH_EXPIRES_IN) || 30;
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  // 'strict' only works when the site and API share the same domain.
  // If your Next.js app and API are on different domains, use 'none' (requires secure: true).
  sameSite: 'strict',
  maxAge: REFRESH_DAYS * 24 * 60 * 60 * 1000
};

const toUserResponse = (user) => ({
  id: user.id,
  userCode: user.user_code,
  email: user.email,
  fullName: user.full_name,
  role: user.role,
  isVerified: user.is_verified,
  verificationStatus: user.verification_status,
  createdAt: user.created_at,
  updatedAt: user.updated_at
});

const handleValidationError = (error, res) => {
  if (error.name === 'ZodError') {
    const issues = error.issues || error.errors || []; // issues = Zod v4, errors = Zod v3
    res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: issues.map((e) => ({
        field: e.path.join('.'),
        message: e.message
      }))
    });
    return true;
  }
  return false;
};

// A real bcrypt compare against a throwaway hash, so "unknown email" takes as
// long as "wrong password" and attackers can't tell which emails exist.
let dummyHash = null;
const burnPasswordCheck = async (password) => {
  if (!dummyHash) dummyHash = await hashPassword('timing-safe-dummy-password');
  await comparePassword(password, dummyHash);
};

// Sign Up
const signUp = async (req, res) => {
  try {
    const { email, password, fullName, role } = signUpSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase();

    const existingUser = await findUserByEmail(normalizedEmail);
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    const hashedPassword = await hashPassword(password);

    // Creates the Supabase auth user AND the users row with the same id
    // (required for RLS), and rolls back the auth user if anything fails.
    // Also rejects any role other than customer / engineer / rider.
    const created = await registerUser({
      email: normalizedEmail,
      plainPassword: password,
      passwordHash: hashedPassword,
      fullName,
      role
    });

    const accessToken = generateAccessToken(created.id, created.email, created.role);
    const refreshToken = generateRefreshToken(created.id);

    await saveRefreshToken(created.id, refreshToken, {
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: toUserResponse(created),
        accessToken
      }
    });
  } catch (error) {
    if (handleValidationError(error, res)) return;

    // Two signups racing for the same email: caught by Supabase Auth or the unique index
    if (error.code === 'email_exists' || error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'User with this email already exists'
      });
    }
    if (error.status === 400 && error.message === 'Invalid role') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: [{ field: 'role', message: 'Invalid role' }]
      });
    }

    console.error('Sign up error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Sign In
const signIn = async (req, res) => {
  try {
    const { email, password } = signInSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase();

    if (await isAccountLocked(normalizedEmail)) {
      return res.status(423).json({
        success: false,
        message: 'Account temporarily locked due to multiple failed login attempts. Please try again later.'
      });
    }

    const user = await findUserByEmail(normalizedEmail);
    // Admins must use /api/auth/admin/login (password + security questions).
    // Here they look exactly like an unknown email.
    if (!user || user.role === 'admin') {
      await burnPasswordCheck(password);
      await incrementLoginAttempts(normalizedEmail, null, req.ip);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      await incrementLoginAttempts(normalizedEmail, user.id, req.ip);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.is_deactivated) {
      const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
      const withinGracePeriod =
        user.deactivated_at && Date.now() - new Date(user.deactivated_at).getTime() < THIRTY_DAYS_MS;

      if (!withinGracePeriod) {
        return res.status(403).json({
          success: false,
          message: 'This account has been deactivated. Please contact support.'
        });
      }
      // Correct password within 30 days: bring the account back
      await reactivateUser(user.id);
      user.is_deactivated = false;
    }

    await resetLoginAttempts(normalizedEmail);

    const accessToken = generateAccessToken(user.id, user.email, user.role);
    const refreshToken = generateRefreshToken(user.id);

    await saveRefreshToken(user.id, refreshToken, {
      ip: req.ip,
      userAgent: req.headers['user-agent']
    });

    res.cookie('refreshToken', refreshToken, COOKIE_OPTIONS);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: toUserResponse(user),
        accessToken
      }
    });
  } catch (error) {
    if (handleValidationError(error, res)) return;
    console.error('Sign in error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Sign Out
const signOut = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (refreshToken) {
      const decoded = verifyRefreshToken(refreshToken);
      await revokeRefreshToken(decoded.userId, refreshToken);
    }
  } catch (error) {
    // Token invalid or already revoked: nothing to do
  }

  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
};

// Refresh Access Token
const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token not provided'
      });
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token'
      });
    }

    const storedToken = await findRefreshToken(decoded.userId, refreshToken);
    if (!storedToken) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token'
      });
    }

    const user = await findUserById(decoded.userId);
    if (!user || user.is_deactivated) {
      return res.status(401).json({
        success: false,
        message: 'Account not available'
      });
    }

    const accessToken = generateAccessToken(user.id, user.email, user.role);

    res.status(200).json({
      success: true,
      message: 'Access token refreshed',
      data: { accessToken }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

// Log out of every device
const logoutAllDevices = async (req, res) => {
  try {
    await deleteAllRefreshTokens(req.user.userId);

    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict'
    });

    res.status(200).json({
      success: true,
      message: 'Logged out from all devices'
    });
  } catch (error) {
    console.error('Logout all error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

module.exports = {
  signUp,
  signIn,
  signOut,
  refreshAccessToken,
  logoutAllDevices
};