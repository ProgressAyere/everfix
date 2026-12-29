const supabase = require('../config/supabase');
const { createBidSchema } = require('../validators/bid.validator');

// Helper function to validate UUID
const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

// Bid status values
const BID_STATUS = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  REJECTED: 'rejected',
  WITHDRAWN: 'withdrawn'
};

/**
 * CREATE BID (Engineer submits bid on order)
 * POST /api/bids
 */
const createBid = async (req, res) => {
  try {
    const engineerId = req.user?.userId;
    const userRole = req.user?.role;

    // Only engineers can create bids
    if (userRole !== 'engineer') {
      return res.status(403).json({
        success: false,
        message: 'Only engineers can submit bids'
      });
    }

    if (!isUuid(engineerId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    // Validate request data
    const validatedData = createBidSchema.parse(req.body);

    // Check if order exists and is accepting bids
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, customer_id, status, device_brand, device_model')
      .eq('id', validatedData.orderId)
      .single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if order is in correct status (awaiting_bids)
    if (order.status !== 'awaiting_bids') {
      return res.status(400).json({
        success: false,
        message: 'This order is no longer accepting bids',
        currentStatus: order.status
      });
    }

    // Check if engineer is verified
    const { data: engineerVerification } = await supabase
      .from('engineers_verification')
      .select('verification_status')
      .eq('user_id', engineerId)
      .maybeSingle();

    if (!engineerVerification || engineerVerification.verification_status !== 'verified') {
      return res.status(403).json({
        success: false,
        message: 'You must be verified to submit bids. Please complete your verification first.'
      });
    }

    // Check if engineer already has a pending bid on this order
    const { data: existingBid } = await supabase
      .from('bids')
      .select('id, status')
      .eq('order_id', validatedData.orderId)
      .eq('engineer_id', engineerId)
      .eq('status', BID_STATUS.PENDING)
      .maybeSingle();

    if (existingBid) {
      return res.status(400).json({
        success: false,
        message: 'You already have a pending bid on this order. Withdraw your existing bid to submit a new one.'
      });
    }

    // Create bid
    const { data: bid, error: bidError } = await supabase
      .from('bids')
      .insert([
        {
          order_id: validatedData.orderId,
          engineer_id: engineerId,
          bid_amount: validatedData.bidAmount,
          estimated_time: validatedData.estimatedTime,
          message: validatedData.message || null,
          status: BID_STATUS.PENDING
        }
      ])
      .select(`
        *,
        engineer:engineer_id(id, full_name, email, profile_picture, rating, completed_jobs),
        order:order_id(id, order_code, device_brand, device_model, problem_description)
      `)
      .single();

    if (bidError) {
      console.error('Database error creating bid:', bidError);
      throw bidError;
    }

    // TODO: Send notification to customer about new bid
    // This will be implemented when real-time notifications are added

    return res.status(201).json({
      success: true,
      message: 'Bid submitted successfully',
      data: bid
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

    console.error('Create bid error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit bid. Please try again.'
    });
  }
};

/**
 * GET BIDS FOR ORDER (Customer views all bids on their order)
 * GET /api/bids?orderId=xxx
 */
const getBidsForOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const { orderId } = req.query;

    if (!orderId || !isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid order ID is required'
      });
    }

    // Check if order exists
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('id, customer_id, status')
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Authorization: only customer or admin can view bids
    if (userRole !== 'admin' && order.customer_id !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only view bids on your own orders'
      });
    }

    // Fetch all bids for this order
    const { data: bids, error: bidsError } = await supabase
      .from('bids')
      .select(`
        *,
        engineer:engineer_id(
          id, 
          full_name, 
          email, 
          phone_number,
          profile_picture, 
          rating, 
          completed_jobs,
          engineers_verification(specializations, years_experience, certifications)
        )
      `)
      .eq('order_id', orderId)
      .in('status', [BID_STATUS.PENDING, BID_STATUS.ACCEPTED])
      .order('bid_amount', { ascending: true }); // Lowest price first

    if (bidsError) throw bidsError;

    return res.status(200).json({
      success: true,
      data: bids || [],
      count: bids?.length || 0
    });
  } catch (error) {
    console.error('Get bids for order error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch bids'
    });
  }
};

/**
 * GET ENGINEER'S BIDS (Engineer views their own bids)
 * GET /api/bids/my-bids
 */
const getMyBids = async (req, res) => {
  try {
    const engineerId = req.user?.userId;
    const userRole = req.user?.role;
    const { status, limit = 50, offset = 0 } = req.query;

    if (userRole !== 'engineer') {
      return res.status(403).json({
        success: false,
        message: 'Only engineers can view their bids'
      });
    }

    if (!isUuid(engineerId)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid user authentication'
      });
    }

    let query = supabase
      .from('bids')
      .select(`
        *,
        order:order_id(
          id, 
          order_code, 
          device_type,
          device_brand, 
          device_model, 
          problem_description,
          pickup_state,
          pickup_lga,
          status,
          customer:customer_id(id, full_name, phone_number)
        )
      `)
      .eq('engineer_id', engineerId);

    // Optional status filter
    if (status && Object.values(BID_STATUS).includes(status)) {
      query = query.eq('status', status);
    }

    // Pagination
    query = query
      .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1)
      .order('created_at', { ascending: false });

    const { data: bids, error, count } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data: bids || [],
      pagination: {
        total: count,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Get my bids error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your bids'
    });
  }
};

/**
 * GET SINGLE BID DETAILS
 * GET /api/bids/:id
 */
const getBidById = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const userRole = req.user?.role;
    const bidId = req.params.id;

    if (!isUuid(bidId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bid ID'
      });
    }

    // Fetch bid with related data
    const { data: bid, error } = await supabase
      .from('bids')
      .select(`
        *,
        engineer:engineer_id(
          id, 
          full_name, 
          email, 
          phone_number,
          profile_picture, 
          rating, 
          completed_jobs,
          engineers_verification(specializations, years_experience, certifications)
        ),
        order:order_id(
          id, 
          order_code, 
          customer_id,
          device_type,
          device_brand, 
          device_model, 
          problem_description,
          pickup_address,
          pickup_state,
          pickup_lga,
          status
        )
      `)
      .eq('id', bidId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return res.status(404).json({
          success: false,
          message: 'Bid not found'
        });
      }
      throw error;
    }

    // Authorization: engineer, customer, or admin
    const isEngineer = bid.engineer_id === userId;
    const isCustomer = bid.order.customer_id === userId;
    const isAdmin = userRole === 'admin';

    if (!isEngineer && !isCustomer && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to view this bid'
      });
    }

    return res.status(200).json({
      success: true,
      data: bid
    });
  } catch (error) {
    console.error('Get bid by ID error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch bid details'
    });
  }
};

/**
 * WITHDRAW BID (Engineer withdraws their bid)
 * PATCH /api/bids/:id/withdraw
 */
const withdrawBid = async (req, res) => {
  try {
    const engineerId = req.user?.userId;
    const userRole = req.user?.role;
    const bidId = req.params.id;

    if (userRole !== 'engineer') {
      return res.status(403).json({
        success: false,
        message: 'Only engineers can withdraw bids'
      });
    }

    if (!isUuid(bidId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bid ID'
      });
    }

    // Fetch bid
    const { data: bid, error: fetchError } = await supabase
      .from('bids')
      .select('id, engineer_id, status, order_id')
      .eq('id', bidId)
      .single();

    if (fetchError || !bid) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found'
      });
    }

    // Check if engineer owns this bid
    if (bid.engineer_id !== engineerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only withdraw your own bids'
      });
    }

    // Can't withdraw if already accepted
    if (bid.status === BID_STATUS.ACCEPTED) {
      return res.status(400).json({
        success: false,
        message: 'Cannot withdraw an accepted bid. Please contact support.'
      });
    }

    // Can't withdraw if already withdrawn or rejected
    if (bid.status === BID_STATUS.WITHDRAWN || bid.status === BID_STATUS.REJECTED) {
      return res.status(400).json({
        success: false,
        message: 'This bid has already been withdrawn or rejected'
      });
    }

    // Update bid status to withdrawn
    const { data: updatedBid, error: updateError } = await supabase
      .from('bids')
      .update({
        status: BID_STATUS.WITHDRAWN,
        withdrawn_at: new Date().toISOString()
      })
      .eq('id', bidId)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Bid withdrawn successfully',
      data: updatedBid
    });
  } catch (error) {
    console.error('Withdraw bid error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to withdraw bid'
    });
  }
};

/**
 * UPDATE BID (Engineer updates pending bid)
 * PATCH /api/bids/:id
 */
const updateBid = async (req, res) => {
  try {
    const engineerId = req.user?.userId;
    const userRole = req.user?.role;
    const bidId = req.params.id;
    const { bidAmount, estimatedTime, message } = req.body;

    if (userRole !== 'engineer') {
      return res.status(403).json({
        success: false,
        message: 'Only engineers can update bids'
      });
    }

    if (!isUuid(bidId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid bid ID'
      });
    }

    // Validate at least one field to update
    if (!bidAmount && !estimatedTime && !message) {
      return res.status(400).json({
        success: false,
        message: 'At least one field must be provided to update'
      });
    }

    // Fetch bid
    const { data: bid, error: fetchError } = await supabase
      .from('bids')
      .select('id, engineer_id, status')
      .eq('id', bidId)
      .single();

    if (fetchError || !bid) {
      return res.status(404).json({
        success: false,
        message: 'Bid not found'
      });
    }

    // Check ownership
    if (bid.engineer_id !== engineerId) {
      return res.status(403).json({
        success: false,
        message: 'You can only update your own bids'
      });
    }

    // Can only update pending bids
    if (bid.status !== BID_STATUS.PENDING) {
      return res.status(400).json({
        success: false,
        message: 'Only pending bids can be updated'
      });
    }

    // Build update object
    const updateData = { updated_at: new Date().toISOString() };
    if (bidAmount !== undefined) updateData.bid_amount = bidAmount;
    if (estimatedTime !== undefined) updateData.estimated_time = estimatedTime;
    if (message !== undefined) updateData.message = message;

    // Update bid
    const { data: updatedBid, error: updateError } = await supabase
      .from('bids')
      .update(updateData)
      .eq('id', bidId)
      .select(`
        *,
        engineer:engineer_id(id, full_name, rating, completed_jobs)
      `)
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Bid updated successfully',
      data: updatedBid
    });
  } catch (error) {
    console.error('Update bid error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update bid'
    });
  }
};

module.exports = {
  createBid,
  getBidsForOrder,
  getMyBids,
  getBidById,
  withdrawBid,
  updateBid
};
