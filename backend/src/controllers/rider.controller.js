const supabase = require('../config/supabase');

// Valid delivery statuses
const DELIVERY_STATUSES = {
  AWAITING_PICKUP: 'pickup_scheduled',
  PICKED_UP: 'picked_up',
  IN_TRANSIT_TO_ENGINEER: 'in_transit_to_engineer',
  DELIVERED_TO_ENGINEER: 'with_engineer',
  IN_TRANSIT_TO_CUSTOMER: 'in_transit_to_customer',
  DELIVERED: 'delivered'
};

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

/**
 * GET AVAILABLE DELIVERIES
 * GET /api/rider/available
 * Returns orders that need rider pickup and don't have a rider assigned yet
 */
const getAvailableDeliveries = async (req, res) => {
  try {
    const { limit = 50, offset = 0, state, lga } = req.query;

    let query = supabase
      .from('orders')
      .select(`
        *,
        customer:customer_id(id, full_name, phone_number, profile_picture),
        engineer:engineer_id(id, full_name, phone_number, profile_picture)
      `)
      .eq('needs_rider', true)
      .is('rider_id', null) // Not yet assigned to a rider
      .in('status', ['bid_accepted', 'pickup_scheduled']) // Ready for pickup
      .order('created_at', { ascending: false });

    // Optional location filters
    if (state) {
      query = query.eq('pickup_state', state);
    }
    if (lga) {
      query = query.eq('pickup_lga', lga);
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: orders, error, count } = await query;

    if (error) {
      console.error('Database error fetching available deliveries:', error);
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: `Found ${orders?.length || 0} available deliveries`,
      data: orders || [],
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get available deliveries error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch available deliveries'
    });
  }
};

/**
 * ACCEPT DELIVERY (Self-assign to order)
 * POST /api/rider/accept/:orderId
 */
const acceptDelivery = async (req, res) => {
  try {
    const riderId = req.user?.userId;
    const orderId = req.params.orderId;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Check if rider is verified
    const { data: verification } = await supabase
      .from('riders_verification')
      .select('status')
      .eq('user_id', riderId)
      .single();

    if (!verification || verification.status !== 'approved') {
      return res.status(403).json({
        success: false,
        message: 'You must be verified before accepting deliveries'
      });
    }

    // Fetch order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Validation checks
    if (!order.needs_rider) {
      return res.status(400).json({
        success: false,
        message: 'This order does not require rider pickup'
      });
    }

    if (order.rider_id) {
      return res.status(400).json({
        success: false,
        message: 'This order has already been assigned to another rider'
      });
    }

    if (!['bid_accepted', 'pickup_scheduled'].includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'This order is not available for pickup'
      });
    }

    // Assign rider to order
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({
        rider_id: riderId,
        status: 'pickup_scheduled',
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .is('rider_id', null) // Double-check not assigned (race condition protection)
      .select(`
        *,
        customer:customer_id(id, full_name, phone_number),
        engineer:engineer_id(id, full_name, phone_number)
      `)
      .single();

    if (updateError || !updatedOrder) {
      return res.status(409).json({
        success: false,
        message: 'Failed to accept delivery. It may have been assigned to another rider.'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Delivery accepted successfully! You can now pick up the device.',
      data: updatedOrder
    });
  } catch (error) {
    console.error('Accept delivery error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to accept delivery'
    });
  }
};

/**
 * GET MY DELIVERIES
 * GET /api/rider/my-deliveries
 * Returns all deliveries assigned to the authenticated rider
 */
const getMyDeliveries = async (req, res) => {
  try {
    const riderId = req.user?.userId;
    const { status, limit = 50, offset = 0 } = req.query;

    let query = supabase
      .from('orders')
      .select(`
        *,
        customer:customer_id(id, full_name, phone_number, profile_picture),
        engineer:engineer_id(id, full_name, phone_number, profile_picture, rating)
      `)
      .eq('rider_id', riderId)
      .order('created_at', { ascending: false });

    // Optional status filter
    if (status) {
      query = query.eq('status', status);
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    const { data: deliveries, error, count } = await query;

    if (error) {
      console.error('Database error fetching rider deliveries:', error);
      throw error;
    }

    // Separate into active and completed
    const active = deliveries?.filter(d => 
      !['delivered', 'completed', 'cancelled'].includes(d.status)
    ) || [];
    
    const completed = deliveries?.filter(d => 
      ['delivered', 'completed'].includes(d.status)
    ) || [];

    return res.status(200).json({
      success: true,
      data: {
        active,
        completed,
        all: deliveries || []
      },
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get my deliveries error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your deliveries'
    });
  }
};

/**
 * UPDATE DELIVERY STATUS
 * PATCH /api/rider/delivery/:orderId/status
 */
const updateDeliveryStatus = async (req, res) => {
  try {
    const riderId = req.user?.userId;
    const orderId = req.params.orderId;
    const { status, notes, location } = req.body;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Validate status
    const validStatuses = Object.values(DELIVERY_STATUSES);
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid delivery status',
        validStatuses
      });
    }

    // Fetch order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('rider_id', riderId)
      .single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        message: 'Delivery not found or not assigned to you'
      });
    }

    // Update order status
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({
        status,
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: `Delivery status updated to: ${status}`,
      data: updatedOrder
    });
  } catch (error) {
    console.error('Update delivery status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update delivery status'
    });
  }
};

/**
 * GET DELIVERY EARNINGS
 * GET /api/rider/earnings
 * Returns earnings summary for the rider
 */
const getDeliveryEarnings = async (req, res) => {
  try {
    const riderId = req.user?.userId;
    const { period = 'all' } = req.query; // all, today, week, month

    // Calculate date range based on period
    let startDate = null;
    const now = new Date();

    if (period === 'today') {
      startDate = new Date(now.setHours(0, 0, 0, 0)).toISOString();
    } else if (period === 'week') {
      const weekAgo = new Date(now.setDate(now.getDate() - 7));
      startDate = weekAgo.toISOString();
    } else if (period === 'month') {
      const monthAgo = new Date(now.setMonth(now.getMonth() - 1));
      startDate = monthAgo.toISOString();
    }

    // Fetch completed deliveries
    let query = supabase
      .from('orders')
      .select('id, order_code, status, created_at, completed_at')
      .eq('rider_id', riderId)
      .in('status', ['delivered', 'completed']);

    if (startDate) {
      query = query.gte('completed_at', startDate);
    }

    const { data: deliveries, error } = await query;

    if (error) {
      console.error('Database error fetching rider earnings:', error);
      throw error;
    }

    // Calculate earnings (placeholder - integrate with payment system)
    const BASE_DELIVERY_FEE = 1500; // ₦1,500 per delivery
    const totalDeliveries = deliveries?.length || 0;
    const totalEarnings = totalDeliveries * BASE_DELIVERY_FEE;

    // Get total deliveries count (all time)
    const { count: totalAllTime } = await supabase
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('rider_id', riderId)
      .in('status', ['delivered', 'completed']);

    return res.status(200).json({
      success: true,
      data: {
        period,
        totalDeliveries,
        totalEarnings,
        baseDeliveryFee: BASE_DELIVERY_FEE,
        currency: 'NGN',
        allTimeDeliveries: totalAllTime || 0,
        allTimeEarnings: (totalAllTime || 0) * BASE_DELIVERY_FEE,
        deliveries: deliveries || []
      }
    });
  } catch (error) {
    console.error('Get delivery earnings error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch earnings data'
    });
  }
};

module.exports = {
  getAvailableDeliveries,
  acceptDelivery,
  getMyDeliveries,
  updateDeliveryStatus,
  getDeliveryEarnings
};
