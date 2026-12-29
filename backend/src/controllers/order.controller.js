const { createOrderSchema } = require('../validators/order.validator');
const supabase = require('../config/supabase');

// Valid order statuses
const ORDER_STATUSES = {
  AWAITING_BIDS: 'awaiting_bids',
  BID_ACCEPTED: 'bid_accepted',
  PICKUP_SCHEDULED: 'pickup_scheduled',
  PICKED_UP: 'picked_up',
  IN_TRANSIT_TO_ENGINEER: 'in_transit_to_engineer',
  WITH_ENGINEER: 'with_engineer',
  IN_REPAIR: 'in_repair',
  REPAIR_COMPLETED: 'repair_completed',
  IN_TRANSIT_TO_CUSTOMER: 'in_transit_to_customer',
  DELIVERED: 'delivered',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

// Generate unique order code
const generateOrderCode = async () => {
  const year = new Date().getFullYear();
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `ORD-${year}-${random}`;
};

/**
 * CREATE NEW ORDER (Customer only)
 * POST /api/orders
 */
const createOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;

    // Only customers can create orders
    if (userRole !== 'customer') {
      return res.status(403).json({
        success: false,
        message: 'Only customers can create orders'
      });
    }

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Validate request data
    const validatedData = createOrderSchema.parse(req.body);
    
    // Generate unique order code
    const orderCode = await generateOrderCode();

    // Create order in database
    const { data: order, error } = await supabase
      .from('orders')
      .insert([
        {
          order_code: orderCode,
          customer_id: userId,
          device_type: validatedData.deviceType || 'phone',
          device_brand: validatedData.deviceBrand,
          device_model: validatedData.deviceModel,
          device_color: validatedData.deviceColor,
          device_condition: validatedData.deviceCondition,
          problem_description: validatedData.issueDescription,
          additional_info: validatedData.additionalInfo,
          pickup_address: validatedData.pickupAddress,
          pickup_lga: validatedData.pickupLga,
          pickup_state: validatedData.pickupState,
          pickup_phone: validatedData.pickupPhone,
          pickup_date: validatedData.scheduledPickupAt,
          needs_rider: validatedData.needsRider || false,
          status: ORDER_STATUSES.AWAITING_BIDS
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Database error creating order:', error);
      throw error;
    }

    return res.status(201).json({
      success: true,
      message: 'Order created successfully. Engineers can now bid on your repair request.',
      data: order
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

    console.error('Create order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create order. Please try again.'
    });
  }
};

/**
 * GET ALL ORDERS (Filtered by user role)
 * GET /api/orders
 */
const getOrders = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const { status, limit = 50, offset = 0 } = req.query;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    let query = supabase.from('orders').select(`
      *,
      customer:customer_id(id, full_name, email, phone_number),
      engineer:engineer_id(id, full_name, email, phone_number),
      rider:rider_id(id, full_name, email, phone_number),
      bids(count)
    `, { count: 'exact' });

    // Filter based on user role
    if (userRole === 'customer') {
      query = query.eq('customer_id', userId);
    } else if (userRole === 'engineer') {
      // Engineers see: orders awaiting bids + orders assigned to them
      query = query.or(`status.eq.${ORDER_STATUSES.AWAITING_BIDS},engineer_id.eq.${userId}`);
    } else if (userRole === 'rider') {
      // Riders see: orders needing pickup + orders assigned to them
      query = query.or(`needs_rider.eq.true,rider_id.eq.${userId}`);
    } else if (userRole === 'admin') {
      // Admin sees all orders (no filter)
    } else {
      return res.status(403).json({
        success: false,
        message: 'Invalid user role'
      });
    }

    // Optional status filter
    if (status) {
      query = query.eq('status', status);
    }

    // Pagination
    query = query.range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

    // Order by most recent
    query = query.order('created_at', { ascending: false });

    const { data: orders, error, count } = await query;

    if (error) {
      console.error('Database error fetching orders:', error);
      throw error;
    }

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
    console.error('Get orders error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch orders'
    });
  }
};

/**
 * GET SINGLE ORDER DETAILS
 * GET /api/orders/:id
 */
const getOrderById = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const orderId = req.params.id;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Fetch order with related data
    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        customer:customer_id(id, full_name, email, phone_number, profile_picture),
        engineer:engineer_id(id, full_name, email, phone_number, profile_picture, rating, completed_jobs),
        rider:rider_id(id, full_name, email, phone_number, profile_picture, rating),
        bids(*, engineer:engineer_id(id, full_name, email, rating, completed_jobs))
      `)
      .eq('id', orderId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          message: 'Order not found'
        });
      }
      throw error;
    }

    // Authorization check: user must be related to the order
    const isAuthorized = 
      userRole === 'admin' ||
      order.customer_id === userId ||
      order.engineer_id === userId ||
      order.rider_id === userId;

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this order'
      });
    }

    return res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order by ID error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch order details'
    });
  }
};

/**
 * UPDATE ORDER STATUS
 * PATCH /api/orders/:id/status
 */
const updateOrderStatus = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const orderId = req.params.id;
    const { status, notes } = req.body;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    // Validate status
    const validStatuses = Object.values(ORDER_STATUSES);
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status value',
        validStatuses
      });
    }

    // Fetch current order
    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (fetchError) {
      if (fetchError.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          message: 'Order not found'
        });
      }
      throw fetchError;
    }

    // Authorization check
    const isAuthorized = 
      userRole === 'admin' ||
      (userRole === 'customer' && order.customer_id === userId && status === ORDER_STATUSES.CANCELLED) ||
      (userRole === 'engineer' && order.engineer_id === userId) ||
      (userRole === 'rider' && order.rider_id === userId);

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to update this order'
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
      message: 'Order status updated successfully',
      data: updatedOrder
    });
  } catch (error) {
    console.error('Update order status error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update order status'
    });
  }
};

/**
 * ASSIGN ENGINEER TO ORDER (After bid accepted)
 * PATCH /api/orders/:id/assign-engineer
 */
const assignEngineer = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const orderId = req.params.id;
    const { engineerId, bidId } = req.body;

    if (!isUuid(orderId) || !isUuid(engineerId) || !isUuid(bidId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid ID format'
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

    // Only customer or admin can assign engineer
    if (userRole !== 'admin' && order.customer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the customer can assign an engineer'
      });
    }

    // Verify bid exists and belongs to this order
    const { data: bid, error: bidError } = await supabase
      .from('bids')
      .select('*')
      .eq('id', bidId)
      .eq('order_id', orderId)
      .eq('engineer_id', engineerId)
      .single();

    if (bidError || !bid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bid selection'
      });
    }

    // Update order: assign engineer and change status
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({
        engineer_id: engineerId,
        accepted_bid_id: bidId,
        status: ORDER_STATUSES.BID_ACCEPTED,
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (updateError) throw updateError;

    // Update bid status to accepted
    await supabase
      .from('bids')
      .update({ status: 'accepted' })
      .eq('id', bidId);

    // Reject other bids
    await supabase
      .from('bids')
      .update({ status: 'rejected' })
      .eq('order_id', orderId)
      .neq('id', bidId);

    return res.status(200).json({
      success: true,
      message: 'Engineer assigned successfully',
      data: updatedOrder
    });
  } catch (error) {
    console.error('Assign engineer error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign engineer'
    });
  }
};

/**
 * ASSIGN RIDER TO ORDER
 * PATCH /api/orders/:id/assign-rider
 */
const assignRider = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const orderId = req.params.id;
    const { riderId } = req.body;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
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

    // Check if order needs a rider
    if (!order.needs_rider) {
      return res.status(400).json({
        success: false,
        message: 'This order does not require rider pickup'
      });
    }

    // Rider can self-assign or admin can assign
    const isRiderSelfAssign = userRole === 'rider' && userId === riderId;
    const isAdminAssign = userRole === 'admin';

    if (!isRiderSelfAssign && !isAdminAssign) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized to assign rider'
      });
    }

    // Update order with rider
    const { data: updatedOrder, error: updateError } = await supabase
      .from('orders')
      .update({
        rider_id: riderId || userId,
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Rider assigned successfully',
      data: updatedOrder
    });
  } catch (error) {
    console.error('Assign rider error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign rider'
    });
  }
};

/**
 * CANCEL ORDER
 * DELETE /api/orders/:id
 */
const cancelOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const orderId = req.params.id;
    const { cancellationReason } = req.body;

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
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

    // Only customer or admin can cancel
    if (userRole !== 'admin' && order.customer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the customer can cancel this order'
      });
    }

    // Can't cancel if already in certain statuses
    const nonCancellableStatuses = [
      ORDER_STATUSES.REPAIR_COMPLETED,
      ORDER_STATUSES.DELIVERED,
      ORDER_STATUSES.COMPLETED,
      ORDER_STATUSES.CANCELLED
    ];

    if (nonCancellableStatuses.includes(order.status)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled in its current status'
      });
    }

    // Update order to cancelled
    const { data: cancelledOrder, error: cancelError } = await supabase
      .from('orders')
      .update({
        status: ORDER_STATUSES.CANCELLED,
        cancellation_reason: cancellationReason || 'Cancelled by customer',
        cancelled_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq('id', orderId)
      .select()
      .single();

    if (cancelError) throw cancelError;

    return res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: cancelledOrder
    });
  } catch (error) {
    console.error('Cancel order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel order'
    });
  }
};

module.exports = {
  createOrder,
  getOrders,
  getOrderById,
  updateOrderStatus,
  assignEngineer,
  assignRider,
  cancelOrder
};
