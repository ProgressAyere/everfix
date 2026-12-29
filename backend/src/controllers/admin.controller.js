const supabase = require('../config/supabase');

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * GET ALL USERS
 * GET /api/admin/users
 * View all users with filtering
 */
const getAllUsers = async (req, res) => {
  try {
    const { role, isVerified, limit = 50, offset = 0, search } = req.query;

    let query = supabase
      .from('users')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    // Role filter
    if (role) {
      query = query.eq('role', role);
    }

    // Verification filter
    if (isVerified !== undefined) {
      query = query.eq('is_verified', isVerified === 'true');
    }

    // Search filter (name or email)
    if (search) {
      query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%`);
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: users, error, count } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: users || [],
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch users'
    });
  }
};

/**
 * BAN USER
 * PATCH /api/admin/users/:userId/ban
 * Ban a user account
 */
const banUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const { reason, duration } = req.body; // duration in days, null = permanent

    if (!isUuid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const bannedUntil = duration ? new Date(Date.now() + duration * 24 * 60 * 60 * 1000) : null;

    const { data: user, error } = await supabase
      .from('users')
      .update({
        is_banned: true,
        ban_reason: reason,
        banned_until: bannedUntil?.toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: `User banned ${duration ? `for ${duration} days` : 'permanently'}`,
      data: user
    });
  } catch (error) {
    console.error('Ban user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to ban user'
    });
  }
};

/**
 * UNBAN USER
 * PATCH /api/admin/users/:userId/unban
 * Unban a user account
 */
const unbanUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isUuid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    const { data: user, error } = await supabase
      .from('users')
      .update({
        is_banned: false,
        ban_reason: null,
        banned_until: null,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'User unbanned successfully',
      data: user
    });
  } catch (error) {
    console.error('Unban user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to unban user'
    });
  }
};

/**
 * DELETE USER
 * DELETE /api/admin/users/:userId
 * Permanently delete a user
 */
const deleteUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!isUuid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user ID'
      });
    }

    // Note: This will cascade delete related records due to foreign key constraints
    const { error } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete user'
    });
  }
};

/**
 * GET ANALYTICS DASHBOARD
 * GET /api/admin/analytics
 * Get platform statistics
 */
const getAnalytics = async (req, res) => {
  try {
    // Total users by role
    const { data: userStats } = await supabase
      .from('users')
      .select('role')
      .then(result => {
        const stats = { total: result.data?.length || 0, customer: 0, engineer: 0, rider: 0, admin: 0 };
        result.data?.forEach(user => {
          stats[user.role] = (stats[user.role] || 0) + 1;
        });
        return { data: stats };
      });

    // Total orders by status
    const { data: orders } = await supabase
      .from('orders')
      .select('status');

    const orderStats = {
      total: orders?.length || 0,
      awaiting_bids: 0,
      in_progress: 0,
      completed: 0,
      cancelled: 0
    };

    orders?.forEach(order => {
      if (order.status === 'awaiting_bids') orderStats.awaiting_bids++;
      else if (['bid_accepted', 'pickup_scheduled', 'picked_up', 'in_transit_to_engineer', 'with_engineer', 'in_repair'].includes(order.status)) orderStats.in_progress++;
      else if (['completed', 'delivered'].includes(order.status)) orderStats.completed++;
      else if (order.status === 'cancelled') orderStats.cancelled++;
    });

    // Pending verifications
    const verificationTables = ['customers_verification', 'engineers_verification', 'riders_verification'];
    let pendingVerifications = 0;

    for (const table of verificationTables) {
      const { count } = await supabase
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq('verification_status', 'pending');
      
      pendingVerifications += count || 0;
    }

    // Active users (logged in last 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: activeUsers } = await supabase
      .from('users')
      .select('id', { count: 'exact', head: true })
      .gte('updated_at', sevenDaysAgo);

    return res.status(200).json({
      success: true,
      data: {
        users: userStats,
        orders: orderStats,
        pendingVerifications,
        activeUsers: activeUsers || 0
      }
    });
  } catch (error) {
    console.error('Get analytics error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch analytics'
    });
  }
};

/**
 * GET ALL ORDERS (ADMIN VIEW)
 * GET /api/admin/orders
 * View all orders with full details
 */
const getAllOrders = async (req, res) => {
  try {
    const { status, limit = 50, offset = 0 } = req.query;

    let query = supabase
      .from('orders')
      .select(`
        *,
        customer:customer_id(id, full_name, email, phone_number),
        engineer:engineer_id(id, full_name, email, phone_number),
        rider:rider_id(id, full_name, email, phone_number)
      `, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (status) {
      query = query.eq('status', status);
    }

    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: orders, error, count } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: orders || [],
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get all orders error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
};

/**
 * CANCEL ORDER (ADMIN)
 * DELETE /api/admin/orders/:orderId
 * Admin can cancel any order
 */
const cancelOrderAdmin = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason } = req.body;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .update({
        status: 'cancelled',
        cancellation_reason: reason || 'Cancelled by admin',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: order
    });
  } catch (error) {
    console.error('Cancel order admin error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel order'
    });
  }
};

module.exports = {
  getAllUsers,
  banUser,
  unbanUser,
  deleteUser,
  getAnalytics,
  getAllOrders,
  cancelOrderAdmin
};
