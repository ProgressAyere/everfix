const { createOrderSchema } = require('../validators/order.validator');
const supabase = require('../config/supabase');

const ROLE_RULES = {
  customer: { from: ['pending', 'assigned'], to: ['cancelled'] },
  rider: [
    { from: ['assigned'], to: ['on_the_way'] },
    { from: ['on_the_way'], to: ['picked_up'] },
    { from: ['repaired'], to: ['returning'] },
    { from: ['returning'], to: ['completed'] }
  ],
  engineer: [
    { from: ['picked_up'], to: ['in_repair'] },
    { from: ['in_repair'], to: ['repaired'] }
  ]
};

const canMove = (role, from, to) => {
  if (role === 'admin') return true;
  const rules = Array.isArray(ROLE_RULES[role]) ? ROLE_RULES[role] : [ROLE_RULES[role]];
  return rules.some(r => r && r.from.includes(from) && r.to.includes(to));
};

const isUuid = (value) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value || '');

const buildOrderCode = async () => {
  const year = new Date().getFullYear();

  const { data, error } = await supabase.rpc('next_code_number', {
    seq_name: 'order_code_seq'
  });

  if (error) throw error;

  return `ORD-${year}-${String(data).padStart(4, '0')}`;
};

const createOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Authenticated user id is invalid'
      });
    }

    const data = createOrderSchema.parse(req.body);
    const orderCode = await buildOrderCode();

    const { data: order, error } = await supabase
      .from('orders')
      .insert([
        {
          order_code: orderCode,
          user_id: userId,
          device_brand: data.deviceBrand,
          device_model: data.deviceModel,
          issue_description: data.issueDescription,
          pickup_address: data.pickupAddress,
          pickup_lga: data.pickupLga,
          pickup_state: data.pickupState,
          pickup_phone: data.pickupPhone,
          scheduled_pickup_at: data.scheduledPickupAt || null,
          status: 'pending'
        }
      ])
      .select()
      .single();

    if (error) throw error;

    const { error: historyError } = await supabase
      .from('order_status_history')
      .insert([
        {
          order_id: order.id,
          status: 'pending',
          note: 'Order created',
          changed_by: userId
        }
      ]);

    if (historyError) {
      console.error('Order history insert failed:', historyError);
    }

    return res.status(201).json({
      success: true,
      message: 'Order created successfully',
      data: order
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.errors.map((item) => ({
          field: item.path.join('.'),
          message: item.message
        }))
      });
    }

    console.error('Create order error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

const listMyOrders = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Authenticated user id is invalid'
      });
    }

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      data
    });
  } catch (error) {
    console.error('List orders error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

const trackOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const orderId = req.params.id;

    if (!isUuid(userId)) {
      return res.status(401).json({
        success: false,
        message: 'Authenticated user id is invalid'
      });
    }

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order id'
      });
    }

    const { data: order, error } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw error;

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const { data: history, error: historyError } = await supabase
      .from('order_status_history')
      .select('*')
      .eq('order_id', order.id)
      .order('created_at', { ascending: true });

    if (historyError) throw historyError;

    return res.status(200).json({
      success: true,
      data: {
        order,
        history: history || []
      }
    });
  } catch (error) {
    console.error('Track order error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

const ALLOWED_STAGES = [
  'pending',
  'assigned',
  'on_the_way',
  'picked_up',
  'in_repair',
  'repaired',
  'returning',
  'completed',
  'cancelled'
];

const updateOrderStage = async (req, res) => {
  try {
    const orderId = req.params.id;
    const { stage } = req.body || {};

    if (!isUuid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order id'
      });
    }

    if (!stage || !ALLOWED_STAGES.includes(stage)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid stage value'
      });
    }

    const { data: current, error: readError } = await supabase
      .from('orders')
      .select('id, stage, customer_id, rider_id, engineer_id')
      .eq('id', orderId)
      .maybeSingle();

    if (readError) throw readError;

    if (!current) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    const role = req.user?.role;
    const userId = req.user?.userId;

    if (!canMove(role, current.stage, stage)) {
      return res.status(403).json({
        success: false,
        message: `Role ${role} may not move order from ${current.stage} to ${stage}`
      });
    }

    if (role === 'customer' && current.customer_id !== userId) {
      return res.status(403).json({ success: false, message: 'Not your order' });
    }

    if (role === 'rider' && stage === 'on_the_way' && current.rider_id) {
      return res.status(403).json({ success: false, message: 'Order already taken' });
    }

    if (role === 'rider' && stage !== 'on_the_way' && current.rider_id !== userId) {
      return res.status(403).json({ success: false, message: 'Not your order' });
    }

    if (role === 'engineer' && current.engineer_id !== userId) {
      return res.status(403).json({ success: false, message: 'Not your order' });
    }

    const patch = { stage, last_changed_by: userId };

    if (role === 'rider' && stage === 'on_the_way') {
      patch.rider_id = userId;
    }

    let query = supabase
      .from('orders')
      .update(patch)
      .eq('id', orderId);

    if (role === 'rider' && stage === 'on_the_way') {
      query = query.is('rider_id', null);
    }

    const { data: order, error } = await query.select().single();

    if (error) {
      const status = error.code === '42501' || error.code === 'P0001' ? 403 : 400;
      return res.status(status).json({
        success: false,
        message: error.message
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Order stage updated successfully',
      data: order
    });
  } catch (error) {
    console.error('Update order stage error:', error);

    return res.status(500).json({
      success: false,
      message: 'Internal server error'
    });
  }
};

module.exports = {
  createOrder,
  listMyOrders,
  trackOrder,
  updateOrderStage
};