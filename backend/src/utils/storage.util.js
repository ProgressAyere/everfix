const crypto = require('crypto');
// IMPORTANT: ../config/supabase must be created with the SERVICE ROLE key.
const supabase = require('../config/supabase');

const REFRESH_DAYS = 30;
const MAX_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
const LOCK_MINUTES = 15;

const isUuid = (v) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v || '');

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

// ---------- Supabase Auth (needed so users.id === auth.uid() for RLS) ----------
const createAuthUser = async ({ email, password, fullName, role }) => {
  const { data, error } = await supabase.auth.admin.createUser({
    email: email.toLowerCase(),
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, role }
  });
  if (error) throw error; // duplicate email => error.code === 'email_exists' (map to 409)
  return data.user;
};

const deleteAuthUser = async (id) => {
  const { error } = await supabase.auth.admin.deleteUser(id);
  if (error) throw error;
};

// Call this wherever your backend changes a password (reset / change password)
const syncAuthPassword = async (userId, newPassword) => {
  const { error } = await supabase.auth.admin.updateUserById(userId, { password: newPassword });
  if (error) throw error;
};

// ---------- Users ----------
const createUser = async (user) => {
  const { data, error } = await supabase
    .from('users')
    .insert([{
      ...(user.id ? { id: user.id } : {}),   // must equal the Supabase auth user id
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

// One call for signup: auth user + users row with the SAME id, rolled back on failure.
// plainPassword goes to Supabase Auth (it hashes it); passwordHash is your own bcrypt hash.
const registerUser = async ({ email, plainPassword, passwordHash, fullName, role }) => {
  if (!ROLE_SEQUENCES[role]) {
    const err = new Error('Invalid role');
    err.status = 400;
    throw err; // blocks 'admin' and anything unknown from public signup
  }

  const authUser = await createAuthUser({ email, password: plainPassword, fullName, role });

  try {
    const number = await getNextUserNumber(role);
    return await createUser({
      id: authUser.id,
      userCode: buildUserCode(role, number),
      email,
      password: passwordHash,
      fullName,
      role
    });
  } catch (err) {
    await deleteAuthUser(authUser.id).catch((e) =>
      console.error('Rollback failed, orphaned auth user:', authUser.id, e)
    );
    throw err;
  }
};

const findUserByEmail = async (email) => {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase())
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  if (!isUuid(data.id)) {
    console.warn('user.id is not a UUID:', data.id);
    return null;
  }

  return data;
};

const findUserById = async (id) => {
  if (!isUuid(id)) return null;
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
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
    .maybeSingle();

  if (error) throw error;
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
    .maybeSingle();

  if (error) throw error;
  return data;
};

const incrementLoginAttempts = async (email, userId = null, ipAddress = null) => {
  const key = email.toLowerCase();
  const current = await getLoginAttempts(key);

  // If a previous lock has expired, start counting from zero again
  const lockExpired = current?.locked_until && new Date(current.locked_until) <= new Date();
  const attempts = (lockExpired ? 0 : current?.attempts || 0) + 1;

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
  return { attempts, lockedUntil };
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
  isUuid,
  getNextUserNumber,
  buildUserCode,
  createAuthUser,
  deleteAuthUser,
  syncAuthPassword,
  registerUser,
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