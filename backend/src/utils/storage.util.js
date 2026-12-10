// --- top of backend/utils/storage.util.js, after imports ---
const isUuid = (v) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || '');
const crypto = require('crypto');
const supabase = require('../config/supabase');

const REFRESH_DAYS = 30;
const MAX_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
const LOCK_MINUTES = 15;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// ---------- User codes ----------
const ROLE_SEQUENCES = {
  customer: 'customer_code_seq',
  engineer: 'engineer_code_seq',
  rider: 'rider_code_seq'
};

const getNextUserNumber = async (role) => {
  const sequence = ROLE_SEQUENCES[role];
  if (!sequence) throw new Error(`No code sequence for role: ${role}`);

  const { data, error } = await supabase.rpc('next_code_number', { seq_name: sequence });
  if (error) throw error;
  return Number(data);
};

const buildUserCode = (role, number) => {
  const prefix = role === 'customer' ? 'CUST' : role === 'engineer' ? 'ENG' : 'RDR';
  return `${prefix}-${new Date().getFullYear()}-${String(number).padStart(4, '0')}`;
};

// ---------- Users ----------
const createUser = async (user) => {
  const { data, error } = await supabase
    .from('users')
    .insert([{
      user_code: user.userCode,
      email: user.email.toLowerCase(),
      password: user.password,
      full_name: user.fullName,
      role: user.role,
      is_verified: user.isVerified ?? false,
      verification_status: user.verificationStatus ?? 'unverified'
    }])
    .select()
    .single();

  if (error) throw error;
  return data;
};

const findUserByEmail = async (email) => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .single();

  // PGRST116 = no rows found; treat as "not found", not an error
  if (error && error.code !== 'PGRST116') throw error;
  if (!data) return null;

  // guard against the old readable-code-in-id bug
  if (!isUuid(data.id)) {
    console.warn('user.id is not a UUID:', data.id);
    return null;
  }

  return data;
};

const findUserById = async (id) => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
};

// ---------- Refresh tokens ----------
const saveRefreshToken = async (userId, token, meta = {}) => {
  const expiresAt = new Date(Date.now() + REFRESH_DAYS * 24 * 60 * 60 * 1000);

  const { error } = await supabase
    .from('refresh_tokens')
    .insert([{
      user_id: userId,
      token: sha256(token),
      expires_at: expiresAt.toISOString(),
      ip_address: meta.ip || null,
      user_agent: meta.userAgent || null
    }]);

  if (error) throw error;
};

const findRefreshToken = async (userId, token) => {
  const { data, error } = await supabase
    .from('refresh_tokens')
    .select('*')
    .eq('user_id', userId)
    .eq('token', sha256(token))
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
};

const revokeRefreshToken = async (userId, token) => {
  const { error } = await supabase
    .from('refresh_tokens')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .eq('token', sha256(token));

  if (error) throw error;
};

const deleteAllRefreshTokens = async (userId) => {
  const { error } = await supabase
    .from('refresh_tokens')
    .delete()
    .eq('user_id', userId);

  if (error) throw error;
};

// ---------- Login attempts ----------
const getLoginAttempts = async (email) => {
  const { data, error } = await supabase
    .from('login_attempts')
    .select('*')
    .eq('email', email.toLowerCase())
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data;
};

const incrementLoginAttempts = async (email, userId = null, ipAddress = null) => {
  const key = email.toLowerCase();
  const current = await getLoginAttempts(key);
  const attempts = (current?.attempts || 0) + 1;
  const lockedUntil = attempts >= MAX_ATTEMPTS
    ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
    : null;

  const { error } = await supabase
    .from('login_attempts')
    .upsert([{
      email: key,
      attempts,
      locked_until: lockedUntil,
      last_ip: ipAddress,
      updated_at: new Date().toISOString()
    }], { onConflict: 'email' });

  if (error) throw error;
};

const resetLoginAttempts = async (email) => {
  const { error } = await supabase
    .from('login_attempts')
    .upsert([{
      email: email.toLowerCase(),
      attempts: 0,
      locked_until: null,
      updated_at: new Date().toISOString()
    }], { onConflict: 'email' });

  if (error) throw error;
};

const isAccountLocked = async (email) => {
  const record = await getLoginAttempts(email);
  if (!record?.locked_until) return false;
  return new Date(record.locked_until) > new Date();
};

module.exports = {
  getNextUserNumber,
  buildUserCode,
  createUser,
  findUserByEmail,
  findUserById,
  saveRefreshToken,
  findRefreshToken,
  revokeRefreshToken,
  deleteAllRefreshTokens,
  getLoginAttempts,
  incrementLoginAttempts,
  resetLoginAttempts,
  isAccountLocked
};
